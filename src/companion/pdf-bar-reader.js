// Count an opening pickup as bar zero only when multiple printed system
// numbers agree. A lone page number or fingering must not shift the score.
export function startsWithPickup(rows,labels) {
  let matches=0;
  for (const row of rows.slice(1)) {
    const near=labels.filter(l=>Math.abs(l.x-row.cuts[0])<.035 &&
      l.y>=row.top && l.y<row.top+(row.bottom-row.top)*.42);
    if (near.some(l=>l.number===row.start)) return false;
    if (near.some(l=>l.number===row.start-1)) matches++;
  }
  return matches>=2;
}

async function printedNumbers(page,viewport) {
  const {items}=await page.getTextContent();
  return items.flatMap(item=>{
    if (!/^\d{1,4}$/.test(item.str?.trim())) return [];
    const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
    return [{number:Number(item.str),x:x/viewport.width,y:y/viewport.height}];
  });
}

// Retain only derived geometry for recent pages, never the PDF, pixels or
// annotations. A replacement PDF with the same filename has a different hash.
const recent = new Map();
const maxPages = 32;

export function numberedSystems(rows, page, start) {
  return rows.map(({ offset, top, bottom, cuts }) =>
    ({ movement: 1, page, start: start + offset, top, bottom, cuts }));
}

// Read the original page, independently of zoom, crops and annotations.
// Studio needs the complete map. Playback can consume the first page at once.
export async function* readScorePages(pdf, hash, {
  page = 1, start = 1, signal, active = () => true,
} = {}) {
  let worker, rendering, rejectPending, context;
  const stopped = () => signal?.aborted || !active();
  function cancel() {
    rendering?.cancel();
    rejectPending?.(signal.reason);
  }
  async function scan(source, size) {
    context ??= document.createElement('canvas').getContext('2d', { alpha: false, willReadFrequently: true });
    const { width, height } = size;
    // Keep the original metronome grid for saved edits. Retry fine lines on
    // a second grid without exceeding mobile canvas limits.
    let result;
    for (const target of [1660, 2075]) {
      const scale = Math.min(target / width, 4200 / height, Math.sqrt(4200000 / (width * height)));
      const viewport = source.getViewport({ scale });
      const canvas = context.canvas;
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      rendering = source.render({ canvasContext: context, viewport });
      await rendering.promise;
      rendering = null;
      if (stopped()) return;
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      result = await new Promise((resolve, reject) => {
        worker ??= new Worker(new URL('./pdf-pulse-worker.js', import.meta.url), { type: 'module' });
        rejectPending = reject;
        worker.onmessage = event => resolve(event.data);
        worker.onerror = worker.onmessageerror = reject;
        worker.postMessage({ width: image.width, height: image.height, data: image.data }, [image.data.buffer]);
      });
      rejectPending = null;
      if (stopped()) return;
      if (result.rows.length || scale < target / width) break;
    }
    if (page === 1 && result.rows.length >= 3) {
      const labels = await printedNumbers(source, size).catch(() => []);
      result.pickup = startsWithPickup(numberedSystems(result.rows, 1, 1), labels);
    }
    return result;
  }

  signal?.addEventListener('abort', cancel);
  try {
    for (; page <= pdf.numPages && !stopped(); page++) {
      const key = hash && hash + '/' + page;
      let result = recent.get(key);
      if (!result) {
        const source = await pdf.getPage(page);
        try {
          if (stopped()) return;
          result = await scan(source, source.getViewport({ scale: 1 }));
          if (stopped()) return;
        } finally { source.cleanup(); }
      }
      if (key && result.rows.length) {
        recent.delete(key);
        recent.set(key, result);
        if (recent.size > maxPages) recent.delete(recent.keys().next().value);
      }
      if (result.pickup) start = 0;
      yield { ...result, page, start, systems: numberedSystems(result.rows, page, start) };
      start += result.measures.length;
    }
  } finally {
    signal?.removeEventListener('abort', cancel);
    if (context) context.canvas.width = context.canvas.height = 0;
    worker?.terminate();
  }
}
