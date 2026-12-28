// VexFlow's default staff space is 10 logical units. Scale the entire engraving
// at the end so changing the viewport never reduces a reader's chosen size.
const PRESETS = {
  10: { bar: 140, cap: 4 },
  12: { bar: 160, cap: 3 },
  14: { bar: 180, cap: 2 },
};

// Use the viewport, not the available paper width. A docked tablet index
// must not switch the music to phone engraving.
export const phoneScore = (width,height) => Math.min(width,height)<600;

export const engravingScale = (size,phone) => ((PRESETS[size] ? Number(size) : 12) - (phone ? 2 : 0)) / 10;

// Scales use four evenly spaced quarter notes per measure. Keep the two
// staves on the same grid and fit whole measures when changing the spacing.
export function techniqueBars(width,scale,{size,wide},grand,aid) {
  const available = width / scale - (grand ? 144 : 120);
  const normal = Math.max(available >= (aid === 'names' ? 280 : 200) ? 2 : 1,Math.min(4,Math.floor(available / PRESETS[size].bar)));
  return wide ? Math.max(1,Math.floor(normal / 1.36)) : normal;
}

export function writtenInterval(from, to) {
  if (!from || !to) return null;
  const line = pitch => Number(pitch.at(-1)) * 7 + 'CDEFGAB'.indexOf(pitch[0]);
  const steps = line(to) - line(from);
  if (!steps) return from === to ? '=' : null;
  return (steps > 0 ? '↑' : '↓') + (Math.abs(steps) + 1);
}

// Use one grid for both hands and every help mode. A short subdivision gets
// more than half the distance of a quarter so its accidental and cue fit.
function barLayout(bar, preset, wide, fullBar, available, compound, phone) {
  const unit = compound ? 0.5 : 1;
  const pulses = Array.from({ length: Math.ceil(bar.beats / unit) }, (_, i) => i * unit);
  const starts = [...new Set([...pulses, ...bar.events.map(e => e.at)])].sort((a,b) => a - b);
  const runs = starts.map((at, i) => {
    const end = starts[i + 1] ?? bar.beats;
    const chord = bar.events.some(e => e.at === at && e.notes.length > 1);
    const accidental = bar.events.some(e => e.at === at && e.notes.some(n => n.length > 2));
    const minimum = phone && !wide ? (chord ? 40 : accidental ? 29 : 22) : (chord ? 46 : accidental ? 38 : 32);
    return { at, end, min:minimum, weight: Math.sqrt(end - at) };
  });
  const min = runs.reduce((n, r) => n + r.min, 0);
  const weight = runs.reduce((n, r) => n + r.weight, 0);
  // Use the spare room first before forcing a single simple bar to scroll.
  // Never reduce the minimum clearance between events or the staff size.
  const preferred = Math.max(min, preset.bar * bar.beats / fullBar, 64);
  const required = wide ? preferred * 1.36 : Math.max(min, Math.min(preferred, available));
  function place(left, width) {
    let edge = left;
    for (const run of runs) {
      run.w = run.min + (width - min) * run.weight / weight;
      run.x = edge + run.w / 2;
      edge += run.w;
    }
    const xAt = time => {
      const i = runs.findIndex(run => time < run.end);
      if (i < 0) return left + width;
      const run = runs[i];
      const next = runs[i + 1]?.x ?? left + width;
      return run.x + (next - run.x) * (time - run.at) / (run.end - run.at);
    };
    return { left, width, xAt, runs };
  }
  return { required, place };
}

export function scoreLayout(study, { width, size = 12, wide = false, header = 70, paged = false, phone = false, meterWidth = 0 }) {
  const preset = PRESETS[size] ?? PRESETS[12];
  const scale = engravingScale(size,phone);
  const events = study.bars.flatMap(bar => bar.events);
  const hands = ['R', 'L'].filter(hand => events.some(e => e.hand === hand));
  const hasMoves = events.some(e => e.move);
  const hasDynamics = events.some(e => e.dynamic) || ['pedal','crescendo','slur'].includes(study.sign);
  const grand = hands.length === 2;
  const left = phone ? 5 : grand ? 24 : 9;
  const leading = left + header;
  const trailing = phone ? 10 : 14;
  const fullBar = study.meter === '4/4' ? 4 : 3;
  const pickup = study.bars[0].beats < fullBar;
  const available = Math.floor(width / scale) - leading - trailing;
  const fits = study.bars.map(bar => barLayout(bar, preset, wide, fullBar, available, study.meter === '6/8', phone));
  const usable = Math.max(available, ...fits.map(b => b.required));
  const bassMoves = grand && events.some(e => e.move && e.hand === 'L');
  const staffGap = 98 + (hasDynamics ? 25 : 0) + (bassMoves ? 24 : 0);
  const staffTop = hasMoves || study.sign ? 53 : phone ? 28 : 32;
  const staffBottom = staffTop + (grand ? staffGap : 0) + 40;
  const rowHeight = staffBottom + (hasDynamics && !grand ? 68 : 46);
  // Choose whole systems together. A local "fit as many as possible"
  // decision can strand a landing on the next line, or leave a single
  // stretched bar at the end of an otherwise evenly spaced phrase.
  // Tablet pages can use a longer line when every bar retains its full
  // preferred width. The wide setting always preserves the requested gap.
  const cap = paged && !wide ? Math.max(preset.cap, Math.min(phone ? 7 : 4, Math.floor(available / preset.bar))) : preset.cap;
  const breaks = [{ cost:0 }];
  for (let end = 1; end <= fits.length; end++) {
    let used = 0;
    for (let count = 1; count <= Math.min(end,cap); count++) {
      const first = end - count;
      used += fits[first].required;
      if (used > usable + .001) break;
      const splitMove = study.bars[first].events.some(e => e.move);
      const cost = breaks[first].cost + 10 + (splitMove ? 16 : 0) + (1 - used / usable) ** 2;
      if (!breaks[end] || cost < breaks[end].cost) breaks[end] = { cost,first,count,used };
    }
  }
  const rows = [], bars = [];
  for (let end = fits.length; end; end = breaks[end].first) rows.unshift(breaks[end]);
  const widest = Math.max(...rows.map(row => row.used));
  // With the same line breaks a wider measure choice also uses the margins.
  const content = wide || phone ? usable : Math.max(widest, usable * .91);
  const logicalWidth = content + leading + trailing;
  let beat = 0;
  for (const [index,row] of rows.entries()) {
    row.index = index;
    row.top = index * rowHeight;
    row.bars = [];
    const { first, count, used } = row;
    // On phones the metre only consumes space on the opening system.
    let x = leading - (index && phone ? meterWidth : 0);
    const rowWidth = content + leading - x;
    for (let b = first; b < first + count; b++) {
      const raw = study.bars[b];
      const barWidth = fits[b].required * rowWidth / used;
      const bar = {
        index:b, number:b + (study.firstBarNumber ?? (pickup ? 0 : 1)), row:row.index, start:beat, end:beat + raw.beats,
        ...fits[b].place(x, barWidth),
      };
      row.bars.push(bar);
      bars.push(bar);
      x += barWidth;
      beat += raw.beats;
    }
  }
  return { scale, logicalWidth, left, phone, staffGap, staffTop, staffBottom, rowHeight, rows, bars, hands, fullBar, hasDynamics };
}

// The final slot in a bar must reach the next onset, including the space
// on the far side of the barline. Only a system turn ends at the edge.
export function cursorX(bars, bar, beat) {
  const next = bars[bar.index + 1];
  const last = bar.runs.at(-1);
  const local = beat - bar.start;
  if (local < last.at) return bar.xAt(local);
  // Only half a slot remains at the end of a system. Reach the edge at
  // playing speed, then hold there until the next system begins.
  if (next?.row !== bar.row || next.number !== bar.number+1) return last.x + last.w * Math.min(.5, (local - last.at) / (last.end - last.at));
  return last.x + (next.runs[0].x - last.x) * (local - last.at) / (last.end - last.at);
}

// Equal offsets on two different systems give a clean line break. Interpolating
// between those positions would send the guide diagonally across the score.
export function guidePath(rows) {
  const first = rows[0].bars[0];
  const points = [{ beat:-first.runs[0].end / 2, x:first.left, top:0 }];
  for (const { bars, top } of rows) {
    for (const bar of bars) {
      for (const run of bar.runs) points.push({ beat:bar.start + run.at, x:run.x, top });
    }
    const last = bars.at(-1), run = last.runs.at(-1);
    const x = last.left + last.width;
    points.push({ beat:last.end - (run.end - run.at) / 2, x, top }, { beat:last.end, x, top });
  }
  return points;
}

// Beat labels consume only sounding time. A quarter-note pickup in 4/4 is 4,
// and six eighths in compound metre have two strong beats, not six.
export function beatMarks(study, bar) {
  const raw = study.bars[bar.index];
  const compound = study.meter === '6/8';
  const subdivision = compound || raw.events.some(e => e.dur % 1 || e.at % 1);
  const marks = [];
  for (let at = 0; at < raw.beats; at += subdivision ? .5 : 1) {
    if (at === study.extraPulse) continue;
    const phase = (at > study.extraPulse ? at - 1 : at) + (!bar.number ? (study.meter === '4/4' ? 4 : 3) - raw.beats : 0);
    const beat = phase / (compound ? 1.5 : 1);
    if (!Number.isInteger(beat) && !compound && !raw.events.some(e => e.at === at)) continue;
    const label = Number.isInteger(beat) ? String(beat + 1) : compound ? '·' : '+';
    marks.push({ at, label });
  }
  return marks;
}

// A return or skipped ending is a hard cut in the guide animation, even if
// both bars share the same staff. Keep physical rows intact for pagination.
export function performanceLayout(plan, route) {
  if (!route) return { visits:plan.bars, lines:plan.rows };
  const visits = [], lines = [];
  let start = 0;
  route.forEach((number, index) => {
    const printed = plan.bars[number-1];
    const prior = visits.at(-1);
    if (!prior || prior.row !== printed.row || prior.number+1 !== number) {
      lines.push({ top:plan.rows[printed.row].top, bars:[] });
    }
    const end = start + (printed.end-printed.start);
    const visit = { ...printed, index, written:printed.index, start, end };
    visits.push(visit);
    lines.at(-1).bars.push(visit);
    start = end;
  });
  return { visits, lines };
}
