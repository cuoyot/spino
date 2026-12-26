// Coordinates and thresholds use the local distance between two staff lines.
// Locate the head at one end of a stem, including stems joined by a beam.
function stemHead({ ink, width, height }, { top, space }, x, start, end) {
  function head(edge, direction) {
    const center = x + direction * .55 * space;
    const pitch = Math.round(((edge - top) / space + direction * .17) * 2) / 2;
    const y = top + pitch * space;
    // A beam continues past the head's outline. Compare the candidate with
    // a strip just beyond its outer edge to prefer compact filled or open ovals.
    let inside = 0, outside = 0, total = 0;
    for (let j = Math.max(0, Math.round(y - .43 * space)); j <= y + .43 * space && j < height; j++) {
      for (let k = 0; k < space; k++) {
        const col = Math.round(center + direction * (k - .46 * space));
        const beyond = Math.round(center + direction * (.73 * space + k / 3));
        if (col >= 0 && col < width) inside += ink[j * width + col];
        if (beyond >= 0 && beyond < width) outside += ink[j * width + beyond];
        total++;
      }
    }
    return { x: center, score: (inside - .68 * outside) / Math.max(1, total) };
  }
  const down = head(start, 1), up = head(end, -1);
  return down.score > up.score ? down : up;
}

function classifyGroup(group, prior, { top, space }) {
  const { start, end, low, high, ink, vertical } = group;
  const w = (end - start) / space, h = (high - low + 1) / space;
  const mid = ((high + low) / 2 - top) / space;
  const area = ink / space ** 2, x = (start + end - 1) / 2;
  // The opening in a whole note can split the projection into two lobes,
  // even when several whole notes are stacked on the same beat.
  if (prior && w > .4 && w < .9 && area > .28 && (end - prior.start) / space > 1.5 &&
      (end - prior.start) / space < 2.2 && Math.abs((end - start) - (prior.end - prior.start)) < .24 * space &&
      Math.abs(low - prior.low) + Math.abs(high - prior.high) < .5 * space && h < 2.5) {
    return { x: (prior.start + end - 1) / 2, score: .5 };
  }
  // Reject the tall straight strokes of accidentals and the narrow dots
  // of repeats. A quarter rest has a wider, curved central stroke.
  const curved = w > .9 && w < 1.25 && h > 2.3 && h < 3.25 && area > .9 && Math.abs(mid - 2) < .42;
  const chord = w > 1.65 && w < 2.2 && area > .8 && h < 3.3;
  if (vertical > (curved || chord ? 2.6 : 1.9) * space) return;
  const block = h > .28 && h < .74 && w > .86 && w < 1.8 && area > .35;
  const rest = h > 1.4 && w > .64 && w < 1.65 && Math.abs(mid - 2) < .85 && area > .2 * h && area < 1.25;
  const whole = h >= .74 && h < 1.3 && w > .86 && w < 2.25 && area > .4;
  if (block || rest || whole || chord) return { x, score: .4, measureRest: block && mid < 1.5 };
}

function staffEvents(image, staff, { left, right, after = left, first }) {
  const { ink, width, height } = image;
  const { top, bottom, space } = staff;
  const from = Math.ceil(Math.max(left + (first ? 3.5 : .3) * space, after + .25 * space, 0));
  const to = Math.floor(Math.min(right - .3 * space, width));
  const y0 = Math.max(0, Math.round(top - 3.5 * space)), y1 = Math.min(height, Math.round(bottom + 3.5 * space));
  const events = [];
  // Project the region inside the staff without its five lines. Independent
  // groups reveal rests and stemless notes that have no long vertical stroke.
  let group, prior;
  for (let x = from; x <= to; x++) {
    let count = 0, low = y1, high = y0, start = 0, run = 0, longest = 0;
    for (let y = y0; y <= y1; y++) {
      if (x < to && y < y1 && ink[y * width + x]) {
        if (!run) start = y;
        run++;
        const line = (y - top) / space;
        if (line > .15 && line < 3.85 && Math.abs(line - Math.round(line)) > .1) {
          count++; low = Math.min(low, y); high = y;
        }
      } else if (run) {
        // Joined barlines can reach the crop boundary on either side of a staff.
        const barline = (x - left < 1.5 * space || right - x < 1.5 * space) &&
          (start === y0 || Math.abs(start - top) < .15 * space) &&
          (y === y1 || Math.abs(y - bottom) < .15 * space);
        // A ledger-line note may have a stem extending outside this staff's
        // search band. Follow only the same unbroken stroke, for up to one stem.
        if (!barline && run > .5 * space && run < 3 * space) {
          if (start === y0) while (start > 0 && run < 4 * space && ink[(start - 1) * width + x]) { start--; run++; }
          if (y === y1) while (y < height && run < 4 * space && ink[y * width + x]) { y++; run++; }
        }
        if (!barline && run >= 1.32 * space) {
          const note = stemHead(image, staff, x, start, y - 1);
          // Short strokes often belong to accidentals. Accept a broken
          // stem only with strong evidence of a filled head at the end.
          const threshold = run < 1.9 * space ? .73 : run < 2.65 * space ? .57 : run < 3 * space ? .47 : .34;
          if (note.score > threshold && note.x >= from && note.x > left + .85 * space && note.x < right - .85 * space) events.push(note);
        }
        longest = Math.max(longest, run);
        run = 0;
      }
    }
    if (count > .17 * space) {
      group ||= { start: x, low, high, ink: 0, vertical: 0 };
      group.low = Math.min(group.low, low);
      group.high = Math.max(group.high, high);
      group.vertical = Math.max(group.vertical, longest);
      group.ink += count;
    } else if (group) {
      group.end = x;
      const event = classifyGroup(group, prior, staff);
      if (event) events.push(event);
      prior = group;
      group = null;
    }
  }
  return events;
}

function mergeEvents(events, space) {
  if (!events.length) return [];
  // A full-bar rest can be centred over a moving part on the other staff.
  const moving = events.some(event => !event.measureRest);
  const merged = [];
  for (const event of events.sort((a, b) => a.x - b.x)) {
    if (moving && event.measureRest) continue;
    const previous = merged.at(-1);
    if (!previous || event.x - previous.x > .85 * space) merged.push(event);
    else if (event.score > previous.score) merged[merged.length - 1] = event;
  }
  return merged.map(event => event.x);
}

export function detectMeasureOnsets(image, { staves }, bounds) {
  const groups = staves.map(staff => staffEvents(image, staff, bounds));
  const events = mergeEvents(groups.flat(), staves[0].space);
  const hands = groups.length > 1 ? groups.map((group, i) => mergeEvents(group, staves[i].space)) : [];
  return { events, hands };
}

export function detectOnsets(image, system, bounds) {
  return detectMeasureOnsets(image, system, bounds).events;
}
