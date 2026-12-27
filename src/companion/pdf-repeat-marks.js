import { strokes } from './pdf-staves.js';

// Search outwards from a stroke, omitting the staff lines. Old impressions
// can push the two dots towards opposite edges of their respective spaces.
function dot({ width, ink }, { top, space }, edge, direction, gap) {
  const y = top + gap * space;
  const first = Math.ceil(y - .34 * space), last = Math.floor(y + .34 * space);
  let start, size = 0, area = 0;
  for (let d = Math.ceil(.12 * space); d <= 1.65 * space; d++) {
    const x = edge + direction * d;
    if (x < 0 || x >= width) break;
    let hits = 0;
    for (let row = first; row <= last; row++) hits += ink[row * width + x];
    if (hits < .12 * space) {
      if (size) break;
    } else {
      start ??= d;
      size++;
      area += hits;
    }
  }
  if (size < .16 * space || size > .68 * space || area < .035 * space ** 2 || area > .32 * space ** 2) return;
  const center = start + (size - 1) / 2;
  if (center < .28 * space || center > 1.18 * space) return;
  return edge + direction * center;
}

function hasDots(image, staff, line, direction) {
  const edge = line.x + direction * (line.thickness - 1) / 2;
  const a = dot(image, staff, edge, direction, 1.5);
  if (a == null) return false;
  const b = dot(image, staff, edge, direction, 2.5);
  if (b == null || Math.abs(a - b) > .23 * staff.space) return false;
  // Another vertical stroke in a double bar also fills both middle spaces.
  const x = Math.round((a + b) / 2);
  return [.5, 3.5].every(gap => !image.ink[Math.round(staff.top + gap * staff.space) * image.width + x]);
}

// The grid can anchor a double bar at either stroke or at the page margin.
// Classify both sides separately so a closing repeat can also open the next.
export function detectRepeatMarks(image, { bars, staves }) {
  return bars.map((x, i) => {
    let start = false, end = false;
    for (const staff of staves) {
      const { space } = staff;
      const lines = strokes(image, { ...staff, left: Math.max(0, Math.floor(x - 2 * space)),
        right: Math.min(image.width - 1, Math.ceil(x + 2 * space)) })
        .filter(line => Math.abs(line.x - x) <= 1.5 * space);
      // Dotted chords at ordinary thin barlines must not trigger a jump.
      if (!lines.some(line => Math.abs(line.x - x) < .6 * space)) continue;
      for (const line of lines) {
        if (lines.length === 1 && line.thickness < .34 * space) continue;
        if (i < bars.length - 1) start ||= hasDots(image, staff, line, 1);
        if (i > 0) end ||= hasDots(image, staff, line, -1);
      }
    }
    return { start, end };
  });
}
