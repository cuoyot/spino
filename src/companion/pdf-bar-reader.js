import { beatCount, groupBeats } from './pdf-pulse-map.js';
import { pdfHeaderLines, suggestTempo } from './score-metadata.js';

// A lone page number or fingering must not shift the score.
function printedPickup(rows,labels) {
  let matches=0;
  for (const row of rows.slice(1)) {
    const near=labels.filter(l=>Math.abs(l.x-row.cuts[0])<.035 &&
      l.y>=row.top && l.y<row.top+(row.bottom-row.top)*.42);
    if (near.some(l=>l.number===row.start)) return false;
    if (near.some(l=>l.number===row.start-1)) matches++;
  }
  if (matches>=2) return true;
}

export function startsWithPickup(rows, labels) {
  return printedPickup(rows, labels) === true;
}

function printedNumbers(items,viewport) {
  return items.flatMap(item=>{
    if (!/^\d{1,4}$/.test(item.str?.trim())) return [];
    const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
    return [{number:Number(item.str),x:x/viewport.width,y:y/viewport.height}];
  });
}

// Retain only derived numbers and geometry, never the PDF, text, pixels or
// annotations. A replacement PDF with the same filename has a different hash.
const recent = new Map();
const maxPages = 32;

export function numberedSystems(rows, page, start, measures = []) {
  return rows.map(({ offset, top, bottom, cuts }) => {
    const row = { movement: 1, page, start: measures[offset]?.number ?? start + offset, top, bottom, cuts };
    const alternates = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      if (measures[offset + i]?.ending === 2) alternates.push(i);
    }
    if (alternates.length) row.alternates = alternates;
    return row;
  });
}

// Compare the playing area after the clef and signature, not the full
// width. Require a short opening, a regular neighbourhood and corroboration
// from a return to the opening or the printed numbers.
function pickupLength(measures, printed) {
  const first = measures[0];
  if (!first?.meter || !first.events.length || printed === false) return;
  const count = beatCount(first.meter);
  if (count < 2) return;
  const neighbours = measures.slice(1, 6).filter(m => !m.meter && !m.repeatEnd && m.events.length);
  if (neighbours.length < 2) return;
  const widths = neighbours.map(m => (m.right - m.first) / m.space).sort((a,b) => a - b);
  const typical = widths[Math.floor(widths.length / 2)];
  if (widths.filter(w => Math.abs(w - typical) < typical * .25).length < 2) return;
  const length = (first.right - first.first) / first.space / typical * count;
  const group = first.groups.find(g => g.count === first.events.length && Math.abs(g.x - first.first) < first.space);
  const beats = group ? groupBeats(group, first.meter) : Math.round(length);
  if (!Number.isInteger(beats) || beats < 1 || beats > count / 2 || Math.abs(length - beats) > (group ? .65 : .34)) return;
  const boundary = measures.slice(1).find(m => m.repeatStart || m.repeatEnd);
  if (!printed && !group && (!boundary?.repeatEnd || boundary.repeatStart || !boundary.ending ||
      first.events.length > 2 * beats)) return;
  return beats;
}

// Keep the cached raster analysis independent of its position in the score.
// Both tools consume these same numbers, including a volta across a page turn.
export function numberScorePage(scan, page, start = 1, previous) {
  let number = start - 1;
  let alternate = previous?.nextEnding;
  let opening = previous?.openPickup;
  const measures = scan.measures.map(bar => {
    const ending = alternate ? 2 : bar.ending;
    if (!alternate) number++;
    alternate = ending === 1;
    return { ...bar, number, ...(ending && { ending }) };
  });
  if (page === 1 && measures.length) {
    const rows = numberedSystems(scan.rows, page, start, measures);
    // Some editions advance their printed references at the second ending.
    // Check both conventions before interpreting a number as a contradiction.
    const labels = scan.labels || [];
    const shared = printedPickup(rows, labels);
    const separate = printedPickup(numberedSystems(scan.rows, page, start), labels);
    const printed = shared === true || separate === true ? true : shared ?? separate;
    const beats = pickupLength(measures, printed);
    if (printed || beats) {
      for (const bar of measures) bar.number--;
      number--;
      start--;
    }
    if (beats) {
      const { meter } = measures[0];
      measures[0].partial = beats;
      opening = { meter, beats };
    }
  }
  for (const [i, bar] of measures.entries()) {
    if (!opening) break;
    if ((bar.repeatStart && (page !== 1 || i)) || (bar.meter && bar.meter !== opening.meter)) opening = null;
    if (opening && bar.repeatEnd) {
      bar.partial = beatCount(opening.meter) - opening.beats;
      opening = null;
    }
  }
  return { ...scan, page, start, measures, nextStart: number + 1, nextEnding: alternate,
    openPickup: opening, systems: numberedSystems(scan.rows, page, start, measures) };
}

// Read the original page, independently of zoom, crops and annotations.
// Studio needs the complete map. Playback can consume the first page at once.
export async function* readScorePages(pdf, hash, {
  page = 1, start = 1, previous, signal, active = () => true,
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
    if (page === 1) {
      const { items } = await source.getTextContent().catch(() => ({ items: [] }));
      if (result.rows.length >= 3) result.labels = printedNumbers(items, size);
      const header = pdfHeaderLines(items, size);
      result.tempo = suggestTempo(header, 240).bpm;
      result.imageHeader = !header.some(line => line.y < result.firstStaff && /\p{L}{2}/u.test(line.text));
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
      previous = numberScorePage(result, page, start, previous);
      start = previous.nextStart;
      yield previous;
    }
  } finally {
    signal?.removeEventListener('abort', cancel);
    if (context) context.canvas.width = context.canvas.height = 0;
    worker?.terminate();
  }
}
