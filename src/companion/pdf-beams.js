// Find the free end of the stem beside a known notehead. An upward stem is
// normally on the right, a downward stem on the left.
function stemTip({ ink, width, height }, { top, bottom, space }, onset, sign) {
  const first = Math.max(0, Math.round(top - 4 * space));
  const last = Math.min(height - 1, Math.round(bottom + 4 * space));
  const center = onset + sign * .55 * space;
  let best = 2.45 * space, tip;
  for (let x = Math.round(center - .18 * space); x <= center + .18 * space; x++) {
    let run = 0;
    for (let y = first; y <= last; y++) {
      run = ink[y * width + x] ? run + 1 : 0;
      if (run > best) {
        best = run;
        tip = { x, y: sign > 0 ? y - run + 1 : y };
      }
    }
  }
  return tip;
}

function beamCount({ ink, width }, a, b, sign, space) {
  if (!a || !b || b.x - a.x < space || Math.abs(b.y - a.y) > .5 * (b.x - a.x)) return 0;
  // Follow the slope of the two tips. A beam is a thick band of ink
  // between the stems, with parallel bands for the faster subdivisions.
  let beams = 0;
  for (let n = 0; n < 3; n++) {
    let hits = 0;
    for (let i = 1; i <= 7; i++) {
      const x = Math.round(a.x + (b.x - a.x) * i / 8);
      const y = a.y + (b.y - a.y) * i / 8;
      for (const depth of [.12, .25, .38]) {
        if (ink[Math.round(y + sign * (depth + n * .77) * space) * width + x]) hits++;
      }
    }
    if (hits < 17) break;
    beams++;
  }
  return beams;
}

export function detectBeamGroups(image, { staves }, bounds, hands) {
  const groups = [];
  for (const [index, staff] of staves.entries()) {
    const xs = (hands[index] ?? []).filter(x => x > bounds.after && x < bounds.right);
    if (xs.length < 2) continue;
    for (const sign of [1, -1]) {
      const tips = xs.map(x => stemTip(image, staff, x, sign));
      const links = tips.map((tip, i) => beamCount(image, tip, tips[i + 1], sign, staff.space));
      for (let i = 0; i < links.length; i++) {
        if (!links[i]) continue;
        const start = i;
        while (links[i]) i++;
        // An eighth and two sixteenths (in either order) fill a quarter.
        // The extra band connects only the two faster stems.
        const beams = links[start], count = i - start + 1;
        if (count === 3 && beams + links[start + 1] === 3) {
          groups.push({ x: xs[start], count, beams, mixedQuarter: true });
          continue;
        }
        // Secondary beams can break between pairs while the outer beam
        // remains continuous. Reject other mixed values and irregular spacing.
        const spacing = (xs[i] - xs[start]) / (count - 1);
        const regular = links.slice(start, i).every((n, k) =>
          (n === beams || (n < beams && k % 2 === 1 && count % 2 === 0)) &&
          Math.abs(xs[start + k + 1] - xs[start + k] - spacing) < .35 * spacing);
        if (regular) groups.push({ x: xs[start], count, beams });
      }
    }
  }
  return groups.sort((a, b) => a.x - b.x).filter((g, i) => !i ||
    g.x - groups[i - 1].x > .6 * staves[0].space ||
    g.beams !== groups[i - 1].beams || g.count !== groups[i - 1].count);
}
