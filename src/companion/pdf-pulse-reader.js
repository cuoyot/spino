// Render one clean full page at a time. Never sample the displayed crop,
// notebook annotations, or the pulse overlay itself.
export function readPulsePages(pdf, start, onPage, onError) {
  let worker, rendering, stopped = false, rejectPending;
  function cancel() {
    stopped = true;
    rendering?.cancel();
    worker?.terminate();
    rejectPending?.();
  }
  async function scan() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    try {
      for (let page = start; page <= pdf.numPages && !stopped; page++) {
        const source = await pdf.getPage(page);
        if (stopped) return;
        const { width, height } = source.getViewport({ scale: 1 });
        const scale = Math.min(1660 / width, 4200 / height, Math.sqrt(4200000 / (width * height)));
        const viewport = source.getViewport({ scale });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        rendering = source.render({ canvasContext: context, viewport });
        await rendering.promise;
        rendering = null;
        source.cleanup();
        if (stopped) return;
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        // Transfer ownership so the pixel buffer isn't duplicated on mobile.
        const result = await new Promise((resolve, reject) => {
          worker ||= new Worker(new URL('./pdf-pulse-worker.js', import.meta.url), { type: 'module' });
          rejectPending = reject;
          worker.onmessage = event => resolve(event.data);
          worker.onerror = worker.onmessageerror = reject;
          worker.postMessage({ width: image.width, height: image.height, data: image.data }, [image.data.buffer]);
        });
        rejectPending = null;
        if (stopped) return;
        onPage(page, result);
      }
    } finally {
      canvas.width = canvas.height = 0;
      worker?.terminate();
    }
  }
  scan().catch(error => { if (!stopped) onError(error); });
  return cancel;
}
