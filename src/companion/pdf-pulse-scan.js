import { detectSystems, estimateSkew } from './pdf-staves.js';
import { detectMeters } from './pdf-meter.js';
import { detectMeasureOnsets } from './pdf-onsets.js';
import { detectBeamGroups } from './pdf-beams.js';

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

export function scanPulsePage(binary) {
  const skew = estimateSkew(binary);
  const image = straighten(binary, skew);
  const systems = detectSystems(image);
  const measures = [];
  for (const [index, system] of systems.entries()) {
    const { bars, staves } = system, { space } = staves[0];
    const y = guideRow(image, staves, systems[index + 1]?.staves[0]);
    const meters = detectMeters(image, system);
    for (let i = 0; i + 1 < bars.length; i++) {
      const left = bars[i], right = bars[i + 1];
      // A courtesy signature beyond the last barline announces the next line.
      const sign = meters.find(m => m.x >= left && m.x < right && m.right < right - space);
      if (i === bars.length - 2 && right - left < 3.2 * space &&
          meters.some(m => m.x > left && m.right >= right - space)) continue;
      const bounds = { left, right, after: sign?.right ?? left, first: !i };
      const { events, hands } = detectMeasureOnsets(image, system, bounds);
      const groups = detectBeamGroups(image, system, bounds, hands.length ? hands : [events]);
      const inset = !i && !sign ? 5 : 1.8;
      const fallback = Math.min(bounds.after + space * inset, left + .35 * (right - left));
      const first = events[0] < right - space * .75 ? events[0] : fallback;
      measures.push({ left, right, y, space, paired: staves.length === 2,
        meter: sign && sign.numerator + '/' + sign.denominator, first, events, hands, groups });
    }
  }
  return { width: image.width, height: image.height, skew, measures };
}
