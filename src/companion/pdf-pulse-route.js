import { frameBeats } from './pdf-pulse-map.js';
import { scoreRows, systemBarNumbers } from './studio/map.js';

// Keep one set of rectangles for the printed score. Only the clock's
// itinerary revisits them. A return copies written beats once, never other
// returns, even if an opening sign is missing or pages arrive mid-playback.
export function pulseRoute(frames, selected, resumeReturn = false) {
  const queue = [], section = [];
  let next = 0, started = false;
  function visit(entry, replay = false) {
    if (entry.point === selected && replay === resumeReturn) started = true;
    if (started) queue.push(replay ? { ...entry, replay } : entry);
  }
  function extend(pages) {
    while (next < frames.length && frames[next].page <= pages.length) {
      const frame = frames[next++];
      for (const point of frameBeats(pages[frame.page - 1].beats, frame.section)) {
        const entry = { point, frame };
        if (point.repeatStart) section.length = 0;
        visit(entry);
        // After the second ending, an implicit repeat begins with the
        // next measure. The first ending belongs only to the first pass.
        if (!point.ending) section.push(entry);
        if (point.repeatEnd) {
          for (const prior of section) visit(prior, true);
          section.length = 0;
        }
      }
    }
  }
  return { queue, extend };
}

export function loopBar(frame, visible, selected) {
  const points = visible.filter(p => p.index === selected.index);
  const pivot = points.indexOf(selected);
  return points.slice(pivot).concat(points.slice(0, pivot)).map(point => ({ point, frame }));
}

// A manual start identifies a printed bar, never a partial beat or an
// estimated bar width. Refuse a pin between systems or outside their cuts.
export function pinnedRange(block, systems, movement) {
  const { page, x, y } = block.pdfStart;
  const hits = [];
  for (const row of systems || []) {
    if (row.movement !== movement || row.page !== page || y < row.top || y > row.bottom) continue;
    const i = row.cuts.findIndex(cut => cut > x) - 1;
    if (i < 0) continue;
    const start = systemBarNumbers(row)[i];
    hits.push({ movement, start, end: start + block.end - block.start, second: row.alternates?.includes(i) });
  }
  if (hits.length === 1) return hits[0];
}

// The block itself is the repeat. Visit each printed bar once, including
// both endings, without taking a return that could lead outside the block.
export function loopStudyBlock(frames, pages, block, score, selected) {
  // The scanner counts through the PDF as one movement. A manual pin
  // can disambiguate a later movement even without a saved score map.
  if (!score && !block.pdfStart && block.movement !== 1) return [];
  const range = block.pdfStart
    ? pinnedRange(block, score?.systems ?? pages[block.pdfStart.page - 1]?.systems, score ? block.movement : 1)
    : block;
  if (!range) return [];
  const byPage = new Map(), queue = [];
  for (const frame of frames) {
    const page = pages[frame.page - 1];
    if (!page || frame.section) continue;
    const bars = [];
    for (const point of page.beats) {
      if (bars.at(-1)?.index !== point.index) bars.push({ index: point.index, points: [] });
      bars.at(-1).points.push(point);
    }
    byPage.set(frame.page, { frame, bars });
  }
  let next = range.start;
  function append(frame, points, number) {
    const first = points[0], prior = queue.at(-1);
    if (range.second && number === range.start && first.ending !== 2) return true;
    if (prior?.frame === frame && prior.point.index >= first.index) return false;
    if (number === next) next++;
    else if (number !== next - 1 || first.ending !== 2 || prior?.point.ending !== 1) return false;
    for (const point of points) queue.push({ frame, point });
    return true;
  }
  if (score) {
    // Numbering can restart in a new movement. Match the complete printed
    // cells of the saved map and reject missing, split or merged measures.
    for (const row of scoreRows(score, range)) {
      const page = byPage.get(row.page);
      if (!page) return [];
      const inside = p => p.y >= row.top && p.y <= row.bottom &&
        p.x >= row.cuts[0] && p.x < row.cuts.at(-1);
      const matches = page.bars.filter(bar => bar.points.some(inside));
      if (matches.length !== row.numbers.length) return [];
      for (const [i, { points }] of matches.entries()) {
        if (!points.every(p => inside(p) && p.x >= row.cuts[i] && p.x < row.cuts[i + 1])) return [];
        if (!append(page.frame, points, row.numbers[i])) return [];
      }
    }
  } else {
    for (const { frame, bars } of byPage.values()) {
      for (const { points } of bars) {
        const { number } = points[0];
        if (number >= range.start && number <= range.end && !append(frame, points, number)) return [];
      }
    }
  }
  if (next !== range.end + 1 || queue.at(-1)?.point.ending === 1) return [];
  const pivot = queue.findIndex(entry => entry.point === selected);
  // Starting in the middle shortens only this pass. Rest at the printed end.
  return pivot > 0 ? queue.slice(pivot) : queue;
}
