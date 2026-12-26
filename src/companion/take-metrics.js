import {decodeMidi, midiNotes} from './midi-recording.js';

// A chord is one timing observation. Limit the window from its first attack,
// so a fast run cannot turn into one chord by chaining near neighbours.
export function midiAttacks(arrayBuffer) {
  const {events, durationMs} = decodeMidi(arrayBuffer);
  const groups = [];
  for (const note of midiNotes(events, durationMs)) {
    let group = groups.at(-1);
    if (!group || note.time - group.time > 35 || group.pitches.includes(note.midi)) {
      group = {time: note.time, level: 0, confidence: 1, pitches: [], velocities: [], durationsMs: [], noteOffsetsMs: []};
      groups.push(group);
    }
    group.pitches.push(note.midi);
    group.velocities.push(note.velocity);
    group.durationsMs.push(Math.round(1000 * note.duration));
    group.noteOffsetsMs.push(note.time - group.time);
    group.level = Math.max(group.level, note.velocity);
  }
  return groups;
}

const clamp = x => Math.max(0, Math.min(1, x));
const sorted = values => values.sort((a, b) => a - b);
function quantile(values, q) {
  if (!values.length) return null;
  const index = q * (values.length - 1), i = Math.floor(index);
  return values[i] + (values[Math.ceil(index)] - values[i]) * (index - i);
}
const median = values => quantile(sorted(values), .5);
const usable = a => a.confidence >= .4;
const subdivisions = [1, 2, 3, 4, 5, 6, 8, 12];

// Nearby time differences cancel the unknown starting phase. Sampling bounds
// the cost of the search even for a long recording with many repeated notes.
function intervals(anchors, contrast = 0) {
  const pairs = [];
  const stride = Math.max(1, (anchors.length - 1) / 384);
  for (let cursor = 0; cursor < anchors.length - 1; cursor += stride) {
    const i = Math.floor(cursor), a = anchors[i];
    for (let j = i + 1; j <= i + 4 && j < anchors.length; j++) {
      const b = anchors[j], dt = b.time - a.time;
      if (dt > 3000) break;
      if (dt < 45) continue;
      const accent = contrast * Math.min(a.relativeLevel, b.relativeLevel);
      pairs.push({dt, weight: Math.min(a.confidence, b.confidence) * (1 + 5 * accent ** 3) / Math.sqrt(j - i)});
    }
  }
  return pairs;
}

// Prefer recurring whole beats. Allow divisions, with less support for
// increasingly complex explanations. The beat unit remains ambiguous without
// a score, especially for perfectly even streams of identical notes.
function pulseSupport(pairs, period) {
  let total = 0, support = 0;
  for (const {dt, weight} of pairs) {
    const beats = dt / period;
    const tolerance = Math.min(42 + dt * .02, period * .105, dt * .22);
    let best = 0;
    for (let division = 1; division <= 4; division++) {
      const ticks = Math.round(beats * division);
      if (!ticks) continue;
      const distance = Math.abs(dt - ticks * period / division) / tolerance;
      const strength = division === 1 ? 1 : division === 2 ? .55 : division === 3 ? .44 : .38;
      const span = 1 + .2 * Math.max(0, ticks / division - 1);
      best = Math.max(best, strength / ((1 + distance * distance) * span));
    }
    support += weight * best;
    total += weight;
  }
  return total ? support / total : 0;
}

function estimatePulse(anchors, pairs) {
  if (anchors.length < 6 || pairs.length < 8 || anchors.at(-1).time - anchors[0].time < 1400) return null;
  let bpm = 0, best = 0;
  for (let candidate = 40; candidate <= 210; candidate++) {
    const score = pulseSupport(pairs, 60000 / candidate);
    if (score > best) { best = score; bpm = candidate; }
  }
  // A short sequence admits many chance alignments.
  if (best < .5 + Math.max(0, 12 - anchors.length) * .025) return null;
  const center = bpm;
  for (let i = -9; i <= 9; i++) {
    const candidate = center + i / 10;
    if (candidate < 40 || candidate > 210) continue;
    const score = pulseSupport(pairs, 60000 / candidate);
    if (score > best) { best = score; bpm = candidate; }
  }
  return {bpm, confidence: clamp((best - .4) / .5) * Math.min(1, anchors.length / 12)};
}

// Use the simplest division that explains recurring intervals. A finer grid
// can always shrink the reported distances and needs evidence of its own.
function inferDivision(pairs, period) {
  let best = -Infinity, division = 1;
  for (const d of subdivisions) {
    const step = period / d;
    if (step < 65) break;
    let support = 0, total = 0;
    for (const {dt, weight} of pairs) {
      const ticks = Math.round(dt / step);
      if (ticks > 0 && Math.abs(dt - ticks * step) <= Math.min(period * .09, step * .27, 70)) support += weight;
      total += weight;
    }
    const score = support / total - .1 * Math.log2(d);
    if (score > best) { best = score; division = d; }
  }
  return division;
}

// A circular average handles onsets falling on opposite sides of the wrap.
// Anchor the phase near the start of the phrase to leave subsequent drift visible.
function inferPhase(anchors, period, division) {
  if (anchors.length < 3) return null;
  const step = period / division;
  const first = anchors.slice(0, 6);
  let x = 0, y = 0, weight = 0;
  for (const a of first) {
    const angle = 2 * Math.PI * a.time / step;
    x += a.confidence * Math.cos(angle);
    y += a.confidence * Math.sin(angle);
    weight += a.confidence;
  }
  if (Math.hypot(x, y) < weight * .35) return null;
  const mean = Math.atan2(y, x) * step / (2 * Math.PI);
  const offset = median(first.map(a => a.time - Math.round((a.time - mean) / step) * step));
  return offset + Math.round((anchors[0].time - offset) / step) * step;
}

// Estimate a local slope from many pairs rather than calling every adjacent
// interval a beat. Ignore isolated ornaments, long silences and poor matches.
function localBpm(anchors, period, division) {
  if (!period || !division || anchors.length < 4 || anchors.at(-1).time - anchors[0].time < 1.5 * period) return null;
  const samples = [];
  for (const {dt} of intervals(anchors)) {
    const beats = Math.round(dt * division / period) / division;
    if (beats >= .5 && Math.abs(dt - beats * period) <= Math.min(.22 * beats, .45 / division) * period) {
      samples.push(60000 * beats / dt);
    }
  }
  return samples.length >= 3 ? median(samples) : null;
}

function summarizeRun(run, result, index, observedPeriod, observedDivision) {
  const {beatMs, subdivision, segments} = result;
  const phase = subdivision ? inferPhase(run.filter(usable), beatMs, subdivision) : null;
  if (phase != null) result.phaseMs ??= phase;
  for (const a of run) {
    a.run = index;
    if (phase == null || !usable(a)) continue;
    a.beat = (a.time - phase) / beatMs;
    a.gridBeat = Math.round(a.beat * subdivision) / subdivision;
    a.gridTimeMs = phase + a.gridBeat * beatMs;
    a.offsetMs = a.time - a.gridTimeMs;
  }

  const windowMs = beatMs ? beatMs * 8 : 5000;
  let start = 0;
  for (let i = 1; i <= run.length; i++) {
    if (i < run.length && (run[i].time - run[start].time < windowMs || run.length - i < 4)) continue;
    const slice = run.slice(start, i);
    segments.push({startMs: slice[0].time, endMs: slice.at(-1).time, count: slice.length,
      bpm: localBpm(slice.filter(usable), observedPeriod, observedDivision), level: median(slice.map(a => a.level))});
    start = i;
  }
}

// All times are milliseconds. Dynamics stay in the source units (velocity or
// dBFS). Offsets describe the nearest inferred grid, never accuracy to a score.
export function analyzeAttacks(input, {bpm = null} = {}) {
  const attacks = input.filter(a => a && Number.isFinite(a.time) && a.time >= 0 && Number.isFinite(a.level))
    .map(a => ({...a, confidence: Number.isFinite(a.confidence) ? clamp(a.confidence) : 1,
      offsetMs: null, gridTimeMs: null, beat: null, gridBeat: null}))
    .sort((a, b) => a.time - b.time);
  const levels = sorted(attacks.map(a => a.level));
  const low = quantile(levels, .1), high = quantile(levels, .9);
  const dynamics = {low, median: quantile(levels, .5), high, range: levels.length ? high - low : null};
  for (const a of attacks) a.relativeLevel = dynamics.range ? clamp((a.level - low) / dynamics.range) : .5;

  const anchors = attacks.filter(usable), pairs = intervals(anchors, clamp(dynamics.range / 8));
  const pulse = estimatePulse(anchors, pairs);
  const estimatedBpm = pulse?.bpm ?? null;
  bpm = Number.isFinite(bpm) && bpm >= 30 && bpm <= 240 ? bpm : estimatedBpm;
  const beatMs = bpm ? 60000 / bpm : null;
  // Keep the observed tempo independent from a manually chosen reference.
  // A small tempo difference should not manufacture tuplets to hide drift.
  const observedPeriod = estimatedBpm ? 60000 / estimatedBpm : beatMs;
  const observedDivision = observedPeriod && pairs.length ? inferDivision(pairs, observedPeriod) : null;
  const subdivision = observedDivision && Math.abs(beatMs - observedPeriod) > observedPeriod * .2
    ? inferDivision(pairs, beatMs) : observedDivision;
  const result = {attacks, bpm, estimatedBpm, tempoConfidence: pulse?.confidence ?? 0,
    phaseMs: null, beatMs, subdivision, segments: [], dynamics};
  const gap = Math.max(2500, 4 * (beatMs || 0));
  let start = 0, run = 0;
  for (let i = 1; i <= attacks.length; i++) {
    if (i < attacks.length && attacks[i].time - attacks[i - 1].time < gap) continue;
    summarizeRun(attacks.slice(start, i), result, run++, observedPeriod, observedDivision);
    start = i;
  }
  const offsets = attacks.map(a => a.offsetMs).filter(Number.isFinite);
  const center = median(offsets);
  result.timing = {medianMs: center, spreadMs: median(offsets.map(t => Math.abs(t - center))), count: offsets.length};
  return result;
}
