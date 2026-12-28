import { detectSystemGrids, estimateSkew } from './pdf-staves.js';
import { detectMeters } from './pdf-meter.js';
import { detectMeasureOnsets } from './pdf-onsets.js';
import { detectBeamGroups } from './pdf-beams.js';
import { detectRepeatMarks } from './pdf-repeat-marks.js';
import { firstEnding } from './pdf-volta.js';

function straighten(image, skew) {
  if (!skew) return image;
  const { width, ink } = image;
  const offsets = Int32Array.from({ length: width }, (_, x) => Math.round((x - width / 2) * skew) * width);
  const aligned = new Uint8Array(ink.length);
  for (let row = 0; row < ink.length; row += width) {
    for (let x = 0; x < width; x++) aligned[row + x] = ink[row + x + offsets[x]] || 0;
  }
  return { ...image, ink: aligned };
}

// Prefer a clear strip near the middle of a brace or below a single staff.
// Keep the row level across the whole system even when individual stems cross it.
function guideRow({ ink, width, height, rgba }, [upper, lower], next) {
  const { left, right, bottom, space } = upper;
  const target = lower ? (bottom + lower.top) / 2 : bottom + 2.2 * space;
  const limit = Math.min(height - 1, (lower || next)?.top ?? height);
  let best = Infinity, row = target;
  for (let y = Math.ceil(bottom + space); y <= Math.min(limit - space, target + 1.6 * space); y++) {
    let count = 0;
    for (let x = Math.ceil(left); x < right; x += 2) {
      for (let dy = -2; dy <= 2; dy++) {
        const i = Math.round(y + dy * space * .35) * width + x;
        // Avoid coloured fingering cues as well as black notes and beams.
        if (ink[i] || (rgba && Math.min(rgba[4*i], rgba[4*i+1], rgba[4*i+2]) < 155)) count++;
      }
    }
    const cost = count / (right - left) + .01 * Math.abs(y - target) / space;
    if (cost < best) { row = y; best = cost; }
  }
  return Math.min(height - space / 2, row);
}

function* writtenBars(image, system) {
  const { bars, staves } = system, { space } = staves[0];
  const meters = detectMeters(image, system);
  for (let i = 0; i + 1 < bars.length; i++) {
    const left = bars[i], right = bars[i + 1];
    // A courtesy signature beyond the last barline announces the next line.
    const sign = meters.find(m => m.x >= left && m.x < right && m.right < right - space);
    if (i === bars.length - 2 && right - left < 3.2 * space &&
        meters.some(m => m.x > left && m.right >= right - space)) continue;
    yield { left, right, sign, i };
  }
}

// Beat corrections were stored by page and ordinal. Match each old start
// at most once on its original staff. New bars use keys beyond that range.
function editKeys(image, previous, legacy) {
  let starts = [], next = 0;
  function keyFor(staves, left) {
    const match = starts.findIndex(old => Math.abs(old.left - left) <= staves[0].space &&
      old.staves.some(a => staves.some(b => a.top === b.top)));
    return match < 0 ? next++ : starts.splice(match, 1)[0].index;
  }
  for (const grid of legacy ? [legacy, previous] : [previous]) {
    const updated = [];
    for (const system of grid) {
      for (const { left } of writtenBars(image, system)) {
        updated.push({ index: keyFor(system.staves, left), staves: system.staves, left });
      }
    }
    starts = updated;
  }
  return keyFor;
}

export function scanPulsePage(binary) {
  const skew = estimateSkew(binary);
  const image = straighten(binary, skew);
  const { systems, previous, legacy } = detectSystemGrids(image);
  const keyFor = previous && editKeys(image, previous, legacy);
  const measures = [], rows = [];
  let ordinal = 0;
  for (const [index, system] of systems.entries()) {
    const { staves } = system, { space } = staves[0];
    const y = guideRow(image, staves, systems[index + 1]?.staves[0]);
    const offset = measures.length;
    const marks = detectRepeatMarks(image, system);
    let opening;
    for (const { left, right, sign, i } of writtenBars(image, system)) {
      let editIndex = keyFor ? keyFor(staves, left) : ordinal++;
      const bounds = { left, right, after: sign?.right ?? left, first: !i };
      const { events, hands } = detectMeasureOnsets(image, system, bounds);
      // A forward repeat after the clef and time signature can look like
      // the end of an empty measure. Keep the next bar's original edit key.
      if (!i && marks[i + 1].start && !marks[i + 1].end &&
          right - left < 12 * space && !events.length) {
        opening = { left, sign, editIndex };
        continue;
      }
      const groups = detectBeamGroups(image, system, bounds, hands.length ? hands : [events]);
      const inset = !i && !sign ? 5 : 1.8;
      const fallback = Math.min(bounds.after + space * inset, left + .35 * (right - left));
      const first = events[0] < right - space * .75 ? events[0] : fallback;
      const meter = sign || opening?.sign;
      const bar = { left: opening?.left ?? left, right, y, space, paired: staves.length === 2,
        meter: meter && meter.numerator + '/' + meter.denominator, first, events, hands, groups };
      if (opening && previous?.[index]?.staves === staves && !previous[index].bars.includes(left)) {
        editIndex = opening.editIndex;
      }
      opening = null;
      if (keyFor || editIndex !== measures.length) bar.editIndex = editIndex;
      if (marks[i].start) bar.repeatStart = true;
      if (marks[i + 1].end) {
        bar.repeatEnd = true;
        if (firstEnding(image, staves[0], left, right)) bar.ending = 1;
      }
      measures.push(bar);
    }
    // Only the accepted measures contribute cuts. A courtesy time signature
    // at the right margin must not become an extra bar in Studio.
    if (measures.length === offset) continue;
    const { width, height } = image;
    const prev = systems[index - 1]?.staves.at(-1), next = systems[index + 1]?.staves[0];
    const top = staves[0].top, bottom = staves.at(-1).bottom;
    const margin = Math.abs(skew) * width / 2;
    rows.push({
      offset,
      top: Math.max(0, top - space * 8 - margin, prev ? (prev.bottom + top) / 2 - space - margin : 0) / height,
      bottom: Math.min(height, bottom + space * 5 + margin, next ? (bottom + next.top) / 2 + margin : height) / height,
      cuts: [measures[offset].left / width, ...measures.slice(offset).map(m => m.right / width)],
    });
  }
  // Printed notes below the heading can confuse OCR on scanned editions.
  const firstStaff = systems.length ? systems[0].staves[0].top / image.height : undefined;
  return { width: image.width, height: image.height, skew, firstStaff, measures, rows };
}

export function scanPrintedPage({ width, height, data }) {
  // Dense black ink survives a coloured highlighter. Ignore bright pen marks.
  const ink = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < ink.length; i++, p += 4) {
    ink[i] = Math.max(data[p], data[p + 1], data[p + 2]) < 180 ? 1 : 0;
  }
  return scanPulsePage({ width, height, ink, rgba: data });
}
