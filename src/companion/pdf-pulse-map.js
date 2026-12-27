// The tempo mark and the beat guide use the same grouping in compound time.
const compound = (n, d) => d >= 8 && n >= 6 && n % 3 === 0;

export function beatUnit(meter) {
  const [n, d] = meter.split('/').map(Number);
  if (compound(n, d)) return 'dotted-quarter';
  return d === 2 ? 'half' : d === 8 ? 'eighth' : 'quarter';
}

export function beatCount(meter) {
  const [n, d] = meter.split('/').map(Number);
  return compound(n, d) ? n / 3 : n;
}

export function groupBeats(group, signature) {
  const [n, d] = signature.split('/').map(Number);
  const quarters = group.mixedQuarter ? 1 : group.count / (2 ** group.beams);
  return quarters * beatCount(signature) * d / (n * 4);
}

function guidePositions({ first, right, events, hands, space, groups }, signature, count) {
  const step = (right - first) / count;
  const grid = Array.from({ length: count }, (_, i) => first + step * i);
  // Keep the entire group of eight 32nd notes on a single quarter beat.
  // A change of note density can shift a beat far from the proportional grid.
  const candidates = [first];
  for (const group of groups) {
    const span = groupBeats(group, signature);
    if (span === 1) candidates.push(group.x);
    // Four beamed eighths can cover two quarter beats. Follow the stems
    // from that hand even when the other hand has extra offbeat notes.
    else if (!group.mixedQuarter && Number.isInteger(span) && span > 1 && span <= count && group.count % span === 0) {
      const xs = hands.find(hand => hand.includes(group.x));
      if (!xs) continue;
      const start = xs.indexOf(group.x);
      for (let i = 0; i < span; i++) candidates.push(xs[start + i * group.count / span]);
    }
  }
  const starts = [first];
  for (const x of candidates.sort((a,b) => a - b)) if (x - starts.at(-1) > space && x < right - space) starts.push(x);
  if (starts.length === count) return starts;
  // One hand often keeps a regular pulse while the other alternates between
  // sustained notes and fast runs. Prefer the regular hand when it spans the bar.
  let best = .4, anchors;
  for (const xs of [...hands, events]) {
    if (xs === events && anchors) break;
    if (!xs.length || xs.length % count || Math.abs(xs[0] - first) > space) continue;
    const stride = xs.length / count;
    const candidates = grid.map((_, i) => xs[i * stride]);
    const gaps = candidates.map((x, i) => ((candidates[i + 1] ?? right) - x) / step);
    if (gaps.some(gap => gap < .38 || gap > 1.65)) continue;
    const missed = starts.filter(s => !candidates.some(c => Math.abs(s - c) < space)).length;
    const cost = gaps.reduce((sum, gap) => sum + Math.abs(1 - gap), 0) / count + .16 * missed;
    if (cost < best) { best = cost; anchors = candidates; }
  }
  if (anchors) return anchors;
  // Ambiguous rhythm: interpolate only inside this bar, snapping to nearby
  // printed events. A long note can span several beats without a new onset.
  return grid.map(x => {
    let nearest = x, distance = step * .22;
    for (const onset of events) if (Math.abs(onset - x) < distance) {
      nearest = onset;
      distance = Math.abs(onset - x);
    }
    return nearest;
  });
}

// Full-page normalized coordinates survive zoom, rotation and clipped frames.
// Carry a detected change across both line and page breaks.
export function mapPulsePage(scan, previous, override = '', edits = []) {
  const { width, height, skew, measures } = scan;
  // Edits identify the printed interval even when two endings share a number.
  let meter = previous?.meter, number = scan.start == null ? previous?.number ?? 0 : scan.start - 1;
  const beats = [];
  for (const [index, bar] of measures.entries()) {
    meter = bar.meter || meter;
    const editIndex = bar.editIndex ?? index;
    const edit = edits.find(e => e.bar === editIndex);
    const signature = edit?.meter || override || meter || '4/4';
    const manual = edit?.positions?.every(x => x * width > bar.left && x * width < bar.right)
      ? edit.positions.map(x => x * width) : null;
    const full = beatCount(signature);
    const count = bar.partial && !edit?.meter && signature === meter && manual?.length !== full ? bar.partial : full;
    const positions = manual?.length === count ? manual : guidePositions(bar, signature, count);
    number = bar.number ?? number + 1;
    // The pickup completes the closing measure. Its first click is weak,
    // even if an earlier manual correction already shortened the pickup.
    const offset = number === 0 && meter && beatUnit(meter) === beatUnit(signature)
      ? Math.max(0, beatCount(meter) - count) : 0;
    // Each strip begins at its notehead and spans the printed beat. Limit the
    // gutter by staff size so widely spaced passages stay visually connected.
    const edges = positions.map((x, i) => x - Math.min(.54 * bar.space,
      (x - (positions[i - 1] ?? bar.left)) * .42));
    edges.push(bar.right);
    for (const [i, x] of positions.entries()) {
      const span = edges[i + 1] - edges[i];
      const gap = Math.min(span * .14, bar.space * (i === positions.length - 1 ? .65 : .42));
      const w = span - gap;
      const center = edges[i] + w / 2;
      beats.push({ number, index, editIndex, beat: offset + i, signature, estimated: !edit?.meter && !override && !meter,
        ending: bar.ending, repeatStart: !i && bar.repeatStart, repeatEnd: i === count - 1 && bar.repeatEnd,
        x: x / width, left: edges[i] / width, y: (bar.y + (center - width / 2) * skew) / height,
        w: w / width, h: bar.space * .83 / height });
    }
  }
  return { meter, number, beats };
}

export function moveBeat(scan, beats, selected, direction) {
  const { width } = scan;
  const { space, left, right } = scan.measures[selected.index];
  const positions = beats.filter(b => b.index === selected.index).map(b => b.x);
  const i = positions.indexOf(selected.x);
  if (i < 0) return null;
  const edge = positions[i + direction] ?? (direction < 0 ? left : right) / width;
  const step = Math.min(.5 * space / width, direction * (edge - selected.x) - .65 * space / width);
  if (step < 1e-8) return null;
  positions[i] += direction * step;
  return positions;
}

export function frameBeats(beats, section) {
  if (!section) return beats;
  return beats.filter(p => p.x >= section.x && p.x <= section.x + section.w &&
    p.y >= section.y && p.y <= section.y + section.h);
}
