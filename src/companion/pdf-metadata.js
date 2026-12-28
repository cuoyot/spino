import { loadPDF, readableError } from './pdf-document.js';
import { pdfHeaderLines, suggestScoreDetails } from './score-metadata.js';
import { ui } from './locale.js';

// Rasterise only the header, with bounded memory even for unusually large PDF pages.
export async function readScannedHeader(page, { signal, onProgress = () => {}, firstStaff = .42 }) {
  signal.throwIfAborted();
  const viewport = page.getViewport({ scale: 1 });
  const scale = Math.min(1800 / viewport.width, 2400 / viewport.height);
  const rendered = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(rendered.width);
  canvas.height = Math.ceil(rendered.height * Math.min(.42, firstStaff));
  const rendering = page.render({ canvasContext: canvas.getContext('2d'), viewport: rendered, background: 'white' });
  const cancel = () => rendering.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await rendering.promise;
    signal.throwIfAborted();
    const { recognizeHeader } = await import('./score-ocr.js');
    return await recognizeHeader(canvas, rendered.height, { signal, onProgress });
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = canvas.height = 0;
  }
}

export async function readScoreDetails(base64, { signal, onValidated, onProgress }) {
  signal.throwIfAborted();
  const task = loadPDF(base64);
  let validated = false;
  const abort = () => { void task.destroy(); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    const pdf = await task.promise, page = await pdf.getPage(1);
    signal.throwIfAborted(); validated = true; onValidated(pdf.numPages);
    onProgress(ui('Reading title and composer…', 'Leyendo título y compositor…'));
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    signal.throwIfAborted();
    const lines = pdfHeaderLines(content.items, viewport);
    const metadata = await pdf.getMetadata().catch(() => ({}));
    const suggested = suggestScoreDetails(lines, metadata.info);
    if (suggested.title && suggested.composer) return { ...suggested, method: 'text' };
    onProgress(ui('Preparing local OCR…', 'Preparando OCR local…'));
    const ocr = suggestScoreDetails(await readScannedHeader(page, { signal, onProgress }));
    const tempo = /\d/.test(suggested.tempoMark) || !ocr.tempoMark ? suggested : ocr;
    return { title: suggested.title || ocr.title, composer: suggested.composer || ocr.composer,
      bpm: tempo.bpm, tempoMark: tempo.tempoMark, method: 'ocr' };
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    if (!validated) throw readableError(error);
    throw error;
  } finally {
    signal.removeEventListener('abort', abort);
    await task.destroy();
  }
}
