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
    if (end - start < width / 180 + 1) {
      // A smudged line can have two peaks closer than the minimum staff
      // spacing. Keep the stronger one so the other hand is not lost.
      const row = { y: (start + end) / 2, strength: counts[y] };
      const previous = lines.at(-1);
      if (!previous || row.y - previous.y >= Math.max(4, width / 400)) lines.push(row);
      else if (row.strength > previous.strength) lines[lines.length - 1] = row;
    }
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
        // A heavy piano brace can cross three sampled rows on only one
        // staff. Require a longer run at the start to skip that isolated ink.
        if (run >= 1.25 * space) left ??= x - run + 1;
        right = x;
      }
    } else run = 0;
  }
  if (right - left >= 10 * space && count > .55 * (right - left)) return { top, bottom, space, left, right };
}

function staffCandidates(image, lines) {
  const candidates = [];
  for (let i = 0; i + 4 < lines.length; i++) {
    // A long beam can contribute one extra peak, even in the first space.
    // Keep all five actual lines and score only the matching ink.
    const top = lines[i].y;
    for (let end = i + 4; end <= i + 5 && end < lines.length; end++) {
      const bottom = lines[end].y, space = (bottom - top) / 4;
      const recovered = end === i + 5;
      // Retain the original spacing tolerance for five consecutive peaks.
      const spacing = recovered ? space : lines[i + 1].y - top;
      if (spacing < Math.max(4, image.width / 400) || spacing > image.width / 20) continue;
      const inner = lines.slice(i + 1, end);
      const matches = [1, 2, 3].map(j =>
        inner.find(({ y }) => Math.abs(y - top - j * space) <= .85 + .09 * spacing));
      if (!matches.every(Boolean)) continue;
      const strength = lines[i].strength + lines[end].strength + matches.reduce((sum, line) => sum + line.strength, 0);
      candidates.push({ top, bottom, strength, recovered });
      break;
    }
  }
  // A run of ledger lines a space above the staff can look like a sixth
  // line. Prefer the five lines with the most horizontal support.
  return candidates.sort((a, b) => b.strength - a.strength);
}

function findStaves(image, candidates) {
  const staves = [];
  for (const { top, bottom } of candidates) {
    if (staves.some(staff => top <= staff.bottom && bottom >= staff.top)) continue;
    const staff = staffBounds(image, top, bottom);
    if (staff) staves.push(staff);
  }
  return staves.sort((a, b) => a.top - b.top);
}

// Find strokes that span all four spaces. Allow a small break in printed ink.
export function strokes({ width, ink }, { top, bottom, left, right }) {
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

function isBar({ width, ink }, { top, bottom, space }, { x, thickness }, lineMargin = .15, overhang = .25) {
  // A note stem can be as tall as a bar. Reject extensions beyond the staff
  // and noteheads/beams on either side, excluding the horizontal staff ink.
  const center = Math.round(x), side = Math.ceil(thickness / 2 + space * .12);
  let extensions = 0, wings = 0, inside = 0;
  for (let y = Math.floor(top - .65 * space); y <= bottom + .65 * space; y++) {
    const p = y * width + center;
    if (y < top - .18 * space || y > bottom + .18 * space) extensions += ink[p] || 0;
    const line = Math.round((y - top) / space);
    if (Math.abs(y - top - line * space) < Math.max(lineMargin * space, 1)) continue;
    // Inside the staff, even a thin rim can indicate a hollow head.
    // Outside, allow for a slur close to an otherwise clean barline.
    if (ink[p - side] || ink[p + side]) {
      wings++;
      if (y >= top && y <= bottom) inside++;
    }
  }
  return extensions < overhang * space && wings < .37 * space && inside < .24 * space && thickness <= .85 * space;
}

function connectors(image, upper, lower) {
  const { space, left, right } = upper;
  if (Math.abs(lower.left - left) > space || Math.abs(lower.right - right) > space ||
    Math.abs(lower.space - space) > .2 * space || lower.top - upper.bottom > 26 * space) return [];
  // A small gap after the opening stroke can make the staff lines start
  // slightly to its right on an old print.
  const start = Math.max(0, Math.min(left, lower.left) - Math.floor(space * .5));
  const links = strokes(image, { top: upper.bottom, bottom: lower.top, left: start, right })
    .filter(({ x }) => x <= left + .65 * space || [upper, lower].every(staff =>
      staff.lines.some(line => Math.abs(x - line.x) < .3 * space)));
  if (links.length) return links;
  // A warped page can shift the opening stroke sideways by a few pixels.
  // Only allow this tolerance at the margin, never on interior stems.
  const radius = Math.max(1, Math.round(space * .12));
  const first = Math.ceil(upper.bottom), last = Math.floor(lower.top);
  for (let x = Math.max(radius, start); x <= left + .65 * space; x++) {
    let hits = 0;
    for (let y = first; y <= last; y++) {
      const i = y * image.width + x;
      for (let j = i - radius; j <= i + radius; j++) if (image.ink[j]) { hits++; break; }
    }
    if (hits >= (last - first + 1) * .95) return [{ x }];
  }
  return [];
}

// A staff may stand alone, even on a mixed page. A long opening stroke
// continuing into several more staff lines suggests a damaged second hand.
// Request a fresh render instead of silently shifting every later bar.
function missingPartner(image, { left, top, bottom, space }, lines) {
  const margin = { left: Math.max(0, left - Math.floor(space / 2)), right: left + Math.floor(space / 2) };
  for (const direction of [-1, 1]) {
    const edge = direction < 0 ? top : bottom;
    const nearby = lines.filter(({ y }) => {
      const distance = direction * (y - edge) / space;
      return distance > 1.5 && distance < 30;
    });
    if (nearby.length < 3) continue;
    const far = direction < 0 ? nearby.at(-3).y : nearby[2].y;
    if (strokes(image, { ...margin, top: Math.min(top, far), bottom: Math.max(bottom, far) }).length) return true;
  }
  return false;
}

// A warped print can move all five horizontal lines a few pixels. Widen
// their exclusion band only for strokes that line up across both hands.
function recoverPairedBar(image, upper, lower, line, match) {
  if (isBar(image, upper, line, .225) || isBar(image, lower, match, .225)) return true;
  // Old double bars can project past both edges of each staff. Require a
  // thick companion in the pair and clean stroke edges in both hands.
  const doubled = (staff, stroke) => staff.lines.some(other => other !== stroke &&
    Math.abs(other.x - stroke.x) < 1.5 * staff.space &&
    Math.max(other.thickness, stroke.thickness) >= .38 * staff.space);
  if (!doubled(upper, line) || !doubled(lower, match) ||
      !isBar(image, upper, line, .225, .65) || !isBar(image, lower, match, .225, .65)) return false;
  // A final double bar may leave a strip of unused staff to its right.
  return [upper, lower].some(({ top, space, right }) => {
    for (let x = Math.ceil(line.x + 1.5 * space); x < right - space; x++) {
      let occupied = 0;
      for (let i = 0; i < 4; i++) {
        const row = Math.round(top + (i + .5) * space) * image.width;
        if (image.ink[row + x] && ++occupied >= 2) return true;
      }
    }
    return false;
  });
}

function barlines(image, upper, lower, links, additions) {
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
      if (!match) continue;
      if (!isBar(image, upper, line) && !isBar(image, lower, match)) {
        if (additions && recoverPairedBar(image, upper, lower, line, match)) additions.push(x);
        continue;
      }
    } else if (!isBar(image, upper, line)) continue;
    bars.push(x);
  }
  return [...bars, right];
}

// Coordinates are in the full deskewed page's pixels. Each pair of adjacent
// bar positions encloses one measure, in reading order.
function groupStaves(image, staves, lines, previous) {
  const systems = [];
  for (const staff of staves) staff.lines = strokes(image, staff);
  for (let i = 0; i < staves.length; i++) {
    const upper = staves[i], next = staves[i + 1];
    const links = next ? connectors(image, upper, next) : [];
    const lower = links.length ? staves[++i] : null;
    if (lines && !lower && missingPartner(image, upper, lines)) return [];
    const additions = previous && [];
    let bars = barlines(image, upper, lower, links, additions);
    const group = lower ? [upper, lower] : [upper];
    for (const staff of group) delete staff.lines;
    previous?.push({ staves: group, bars });
    if (additions?.length) {
      // Keep every original boundary, including the accepted side of a double.
      bars = bars.slice();
      for (const x of additions) if (bars.every(b => Math.abs(x - b) >= 1.5 * upper.space)) bars.push(x);
      bars.sort((a, b) => a - b);
    }
    systems.push({ staves: group, bars });
  }
  return systems;
}

export function detectSystemGrids(image) {
  const lines = horizontalLines(image), candidates = staffCandidates(image, lines);
  const staves = findStaves(image, candidates);
  const previous = [], systems = groupStaves(image, staves, lines, previous);
  if (!systems.length) return { systems };
  // A page may already contain keys assigned when we first recovered
  // missing staves. Reserve those keys before adding any new barlines.
  let legacy;
  if (candidates.some(c => c.recovered && staves.some(s => s.top === c.top && s.bottom === c.bottom))) {
    const strict = findStaves(image, candidates.filter(c => !c.recovered));
    legacy = groupStaves(image, strict);
  }
  if (systems.some((s, i) => s.bars.length !== previous[i].bars.length)) return { systems, previous, legacy };
  return legacy ? { systems, previous: legacy } : { systems };
}

export function detectSystems(image) {
  return detectSystemGrids(image).systems;
}
