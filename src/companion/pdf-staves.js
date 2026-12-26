// On a sloping scan, the projection with the tallest peaks lines up the most
// staff ink. Sample a fixed number of columns to keep this independent of zoom.
// The return value is the rise in pixels per pixel to the right.
export function estimateSkew({ width, height, ink }) {
  const stride = Math.max(1, Math.floor(width / 96)), columns = [];
  for (let x = 0; x < width; x += stride) {
    const rows = [];
    for (let y = 0; y < height; y++) if (ink[y * width + x]) rows.push(y);
    columns.push({ x: x / width - .5, rows });
  }
  const limit = Math.round(width * .035), counts = new Uint16Array(height + 2 * limit);
  function score(rise) {
    counts.fill(0);
    for (const { x, rows } of columns) {
      const offset = limit - Math.round(rise * x);
      for (const y of rows) counts[y + offset]++;
    }
    let total = 0;
    for (const n of counts) total += n * n * n;
    return total;
  }
  const level = score(0);
  // Skip the angle search on clean digital scores.
  if (!level || counts.filter(n => n > columns.length * .62).length >= 5) return 0;
  let best = level, rise = 0;
  function check(candidate) {
    const value = score(candidate);
    if (value > best) { best = value; rise = candidate; }
  }
  for (let i = -limit; i <= limit; i += 3) check(i);
  const coarse = rise;
  for (let i = coarse - 2; i <= coarse + 2; i++) if (Math.abs(i) <= limit) check(i);
  return best > level * 1.04 ? rise / width : 0;
}

function horizontalLines({ width, height, ink }) {
  // Requiring horizontal neighbours suppresses most text and stems.
  const lines = [];
  const counts = new Uint32Array(height);
  const radius = Math.max(3, Math.round(width / 200));
  for (let y = 0; y < height; y++) {
    const last = (y + 1) * width - radius;
    for (let i = y * width + radius; i < last; i++) {
      if (ink[i] && ink[i - radius] && ink[i + radius]) counts[y]++;
    }
  }
  for (let y = 0; y < height; y++) {
    if (counts[y] <= width * .125 || counts[y - 1] >= counts[y] || counts[y + 1] > counts[y]) continue;
    // Ledger lines and beams can also form peaks, but are typically much
    // shorter than the five full lines nearby.
    let localMax = 0;
    for (let j = Math.max(0, y - radius * 9); j <= Math.min(height - 1, y + radius * 9); j++) {
      localMax = Math.max(localMax, counts[j]);
    }
    if (counts[y] < .6 * localMax) continue;
    let start = y, end = y;
    while (counts[start - 1] >= .85 * counts[y]) start--;
    while (counts[end + 1] >= .85 * counts[y]) end++;
    if (end - start < width / 180 + 1) lines.push({ y: (start + end) / 2, strength: counts[y] });
    y = end;
  }
  return lines;
}

function staffBounds({ width, ink }, top, bottom) {
  const space = (bottom - top) / 4, radius = Math.max(1, Math.round(space * .16));
  const rows = Array.from({ length: 5 }, (_, i) => Math.round(top + i * space) * width);
  // The actual span can be indented or stop partway across the page. Look for
  // a sustained run of simultaneous staff lines, ignoring braces and specks.
  let left, right, count = 0, run = 0;
  for (let x = 0; x < width; x++) {
    let lines = 0;
    for (const row of rows) {
      for (let y = row - radius * width; y <= row + radius * width; y += width) {
        if (ink[y + x]) { lines++; break; }
      }
    }
    if (lines >= 3) {
      count++;
      if (++run >= Math.max(3, space * .7)) {
        left ??= x - run + 1;
        right = x;
      }
    } else run = 0;
  }
  if (right - left >= 10 * space && count > .55 * (right - left)) return { top, bottom, space, left, right };
}

function findStaves(image) {
  const lines = horizontalLines(image), candidates = [], staves = [];
  for (let i = 0; i + 4 < lines.length; i++) {
    const top = lines[i].y, space = lines[i + 1].y - top;
    if (space < Math.max(4, image.width / 400) || space > image.width / 20) continue;
    const bottom = lines[i + 4].y, group = lines.slice(i, i + 5);
    if (group.some(({ y }, j) => Math.abs(y - top - j * (bottom - top) / 4) > .85 + .09 * space)) continue;
    candidates.push({ top, bottom, strength: group.reduce((sum, line) => sum + line.strength, 0) });
  }
  // A run of ledger lines a space above the staff can look like a sixth
  // line. Prefer the five lines with the most horizontal support.
  for (const { top, bottom } of candidates.sort((a, b) => b.strength - a.strength)) {
    if (staves.some(staff => top <= staff.bottom && bottom >= staff.top)) continue;
    const staff = staffBounds(image, top, bottom);
    if (staff) staves.push(staff);
  }
  return staves.sort((a, b) => a.top - b.top);
}

// Find strokes that span all four spaces. Allow a small break in printed ink.
function strokes({ width, ink }, { top, bottom, left, right }) {
  const first = Math.ceil(top), last = Math.floor(bottom), result = [];
  let start;
  for (let x = left; x <= right + 1; x++) {
    let hits = 0;
    if (x <= right) for (let y = first; y <= last; y++) hits += ink[y * width + x];
    if (hits >= (last - first + 1) * .9) start ??= x;
    else if (start != null) {
      result.push({ x: (start + x - 1) / 2, thickness: x - start });
      start = undefined;
    }
  }
  return result;
}

function isBar({ width, ink }, { top, bottom, space }, { x, thickness }) {
  // A note stem can be as tall as a bar. Reject extensions beyond the staff
  // and noteheads/beams on either side, excluding the horizontal staff ink.
  const center = Math.round(x), side = Math.ceil(thickness / 2 + space * .12);
  let extensions = 0, wings = 0, inside = 0;
  for (let y = Math.floor(top - .65 * space); y <= bottom + .65 * space; y++) {
    const p = y * width + center;
    if (y < top - .18 * space || y > bottom + .18 * space) extensions += ink[p] || 0;
    const line = Math.round((y - top) / space);
    if (Math.abs(y - top - line * space) < Math.max(.15 * space, 1)) continue;
    // Inside the staff, even a thin rim can indicate a hollow head.
    // Outside, allow for a slur close to an otherwise clean barline.
    if (ink[p - side] || ink[p + side]) {
      wings++;
      if (y >= top && y <= bottom) inside++;
    }
  }
  return extensions < .25 * space && wings < .37 * space && inside < .24 * space && thickness <= .85 * space;
}

function connectors(image, upper, lower) {
  const { space, left, right } = upper;
  if (Math.abs(lower.left - left) > space || Math.abs(lower.right - right) > space ||
    Math.abs(lower.space - space) > .2 * space || lower.top - upper.bottom > 26 * space) return [];
  return strokes(image, { top: upper.bottom, bottom: lower.top, left, right })
    .filter(({ x }) => x <= left + .65 * space || [upper, lower].every(staff =>
      staff.lines.some(line => Math.abs(x - line.x) < .3 * space)));
}

function barlines(image, upper, lower, links) {
  const { left, right, space } = upper, bars = [left];
  const connected = links.some(({ x }) => x > left + space);
  for (const line of upper.lines) {
    const { x } = line;
    // Double, repeat and final bars each mark a single boundary.
    if (x - left < 3 * space || x - bars.at(-1) < 1.5 * space || right - x < 1.5 * space) continue;
    if (connected) {
      // Piano barlines span the gap. Parallel note stems may share an x
      // position in both hands but will not continue through the gap.
      if (!links.some(link => Math.abs(link.x - x) <= .34 * space)) continue;
    } else if (lower) {
      // Some editions join the two staves only at the left margin.
      const match = lower.lines.find(other => Math.abs(other.x - x) <= .34 * space);
      if (!match || !(isBar(image, upper, line) || isBar(image, lower, match))) continue;
    } else if (!isBar(image, upper, line)) continue;
    bars.push(x);
  }
  return [...bars, right];
}

// Coordinates are in the full deskewed page's pixels. Each pair of adjacent
// bar positions encloses one measure, in reading order.
export function detectSystems(image) {
  const staves = findStaves(image), systems = [];
  for (const staff of staves) staff.lines = strokes(image, staff);
  for (let i = 0; i < staves.length; i++) {
    const upper = staves[i], next = staves[i + 1];
    const links = next ? connectors(image, upper, next) : [];
    const lower = links.length ? staves[++i] : null;
    const bars = barlines(image, upper, lower, links);
    const group = lower ? [upper, lower] : [upper];
    for (const staff of group) delete staff.lines;
    systems.push({ staves: group, bars });
  }
  return systems;
}
