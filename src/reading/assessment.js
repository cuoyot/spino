import { variantsFor, pitchToMidi } from './studies.js';

// A written pitch, a simultaneous group and a focal event have separate denominators.
// Keep performance data inside this evaluation. Nothing returned contains raw MIDI.
function timeline(study, quarter) {
  const groups = new Map(), previous = {}, rests = [];
  let start = 0;
  study.bars.forEach((bar, index) => {
    for (const event of [...bar.events].sort((a, b) => a.at - b.at)) {
      const time = (start + event.at) * quarter, duration = event.dur * quarter;
      const before = previous[event.hand];
      if (!event.notes.length) {
        rests.push({ time, duration, bar: index, before, at: event.at, hand: event.hand });
        continue;
      }
      if (event.tieIn && before) {
        before.duration += duration;
        before.target ||= event.target;
        before.tied = true;
        continue;
      }
      if (!groups.has(time)) groups.set(time, { time, bar: index, voices: [] });
      const voice = { ...event, time, duration, bar: index, slots: event.notes.map(note => ({ note, midi: pitchToMidi(note) })) };
      groups.get(time).voices.push(voice);
      previous[event.hand] = voice;
    }
    start += bar.beats;
  });
  return { groups: [...groups.values()], rests };
}

function nearest(list, key, distance) {
  return list.reduce((best, item) => distance(item, key) < distance(best, key) ? item : best);
}

const pitchDistance = (slot, played) => Math.abs(slot.midi - played.midi);

// Reserve the first press in the closest written voice, even on an error.
// A later correction must not replace the first press or fill the other staff.
function assign(voices, played) {
  const voice = nearest(voices, played, (v, p) => Math.min(...v.slots.map(slot => pitchDistance(slot, p))));
  const open = voice.slots.filter(slot => !slot.press);
  if (!open.length) return false;
  const slot = nearest(open, played, pitchDistance);
  slot.press = played;
  return true;
}

function thresholds(result) {
  const sufficient = result.total >= 16 && result.targets >= 2;
  const passed = sufficient && result.completed && result.continuous && result.holdsCorrect &&
    result.correct * 10 >= result.total * 9 && result.onTime * 5 >= result.groups * 4 &&
    result.extras <= Math.floor(result.total / 8) && result.targetsHit === result.targets;
  return { ...result, sufficient, passed };
}

/**
 * Times and key durations are in milliseconds from the end of the count-in.
 * A positive latencyMs is the measured input delay. A missing release where
 * duration matters requires a learner check before recording a successful take.
 * Request a written cue only for an on-screen result. It is not a notebook field.
 */
export function evaluatePerformance(study, {
  bpm, events = [], completed = false, interrupted = false, latencyMs = 0, click = false, includeCue = false,
} = {}) {
  if (!Number.isFinite(bpm) || bpm <= 0) throw new RangeError('Expected a positive tempo');
  const beat = 60000 / bpm, quarter = study.meter === '6/8' ? beat / 1.5 : beat;
  const { groups, rests } = timeline(study, quarter);
  const presses = events.filter(e => Number.isInteger(e?.midi) && e.midi >= 0 && e.midi <= 127 && Number.isFinite(e.time))
    .map(e => ({ midi: e.midi, time: e.time - latencyMs, duration: e.duration }))
    .sort((a, b) => a.time - b.time);
  // An exact sequence of single notes already identifies each attack. Crossing
  // a half-beat boundary changes its timing, not its pitch or its position.
  const exactMelody = presses.length === groups.length && groups.every(({ voices }, i) =>
    voices.length === 1 && voices[0].slots.length === 1 && voices[0].slots[0].midi === presses[i].midi);
  const late = new Set(), extra = [];
  const finished = completed === true && !interrupted;
  let correct = 0, total = 0, onTime = 0, targets = 0, targetsHit = 0;
  let continuous = finished && presses.length > 0, holdsCorrect = true;
  let focusBar = null, focusIssue = null, reviewBar = null;
  // Give one concrete cue for the highlighted bar. Prefer a written entry to
  // a stray press nearby. Only the score supplies the note and its position.
  const flag = (bar, reason, event, note) => {
    if (focusBar !== null && (bar > focusBar || (bar === focusBar && focusIssue.reason !== 'extraEntry'))) return;
    focusBar = bar;
    focusIssue = { reason, at: event?.at, note };
  };
  const ask = bar => { reviewBar = Math.min(reviewBar ?? bar, bar); };

  let index = 0, phase = 0, missedAt = null;
  for (const [i, group] of groups.entries()) {
    const { time, bar, voices } = group;
    const prev = i ? time - groups[i - 1].time : beat;
    const next = groups[i + 1] ? groups[i + 1].time - time : beat;
    const expected = time + phase;
    const tolerance = Math.min(beat * 0.25, prev * 0.46, next * 0.46);
    const start = expected - Math.min(beat, prev) / 2;
    const end = expected + Math.min(beat, next) / 2;
    const times = [];
    if (exactMelody) {
      const press = presses[index++];
      voices[0].slots[0].press = press;
      times.push(press.time);
    }
    // Chords, omissions, corrections and extra keys still need disjoint windows.
    while (!exactMelody && index < presses.length && presses[index].time <= end) {
      const press = presses[index++];
      if (press.time < start || !assign(voices, press)) {
        extra.push(press);
        flag(bar, 'extraEntry');
      } else {
        times.push(press.time);
      }
    }
    const spread = times.at(-1) - times[0];
    const aligned = spread <= Math.min(130, beat * 0.18);
    let timed = aligned;
    for (const voice of voices) {
      voice.phase = phase;
      voice.ok = true;
      for (const { midi, press, note } of voice.slots) {
        total++;
        if (press?.midi === midi) correct++;
        else {
          voice.ok = false;
          flag(bar, press ? 'differentNote' : 'missingNote', voice, note);
        }
        if (!press || Math.abs(press.time - expected) > tolerance) {
          timed = false;
          voice.ok = false;
          if (press) flag(bar, press.time > expected ? 'lateNote' : 'earlyNote', voice, note);
          if (press?.time > expected + tolerance) late.add(bar);
        }
      }
    }
    if (timed) onTime++;
    if (!aligned) {
      if (times.length) flag(bar, 'splitEntry', voices[0]);
      for (const voice of voices) voice.ok = false;
    }
    if (!times.length) {
      missedAt ??= expected;
    } else {
      if (missedAt !== null && times[0] - missedAt > beat) continuous = false;
      missedAt = null;
      // Track modest drift only after an on-time attack. Gaps never reset the clock.
      if (!click && timed) {
        const offset = (times[0] + times.at(-1)) / 2 - expected;
        const bound = Math.min(beat, next) * 0.06;
        phase += Math.max(-bound, Math.min(bound, offset));
      }
    }
  }
  if (index < presses.length) {
    extra.push(...presses.slice(index));
    if (groups.length) flag(groups.at(-1).bar, 'extraEntry');
  }
  if (missedAt !== null && groups.at(-1).time + phase - missedAt >= beat) continuous = false;

  const voices = groups.flatMap(group => group.voices);
  const grace = beat / 4;
  for (const voice of voices) {
    if (!voice.tied && !(voice.dur > 1 && [4, 7, 11, 16, 17].includes(study.level))) continue;
    for (const { midi, press, note } of voice.slots) {
      if (!press || press.midi !== midi) continue;
      const reattack = presses.some(p => p !== press && p.midi === midi && p.time >= press.time &&
        p.time < voice.time + voice.phase + voice.duration - grace);
      if (reattack || (Number.isFinite(press.duration) && press.duration < voice.duration - grace)) {
        holdsCorrect = voice.ok = false;
        flag(voice.bar, 'shortHold', voice, note);
      } else if (!Number.isFinite(press.duration)) ask(voice.bar);
    }
  }
  for (const rest of rests) {
    const { before, bar } = rest;
    const start = rest.time + (before?.phase ?? 0);
    const stop = start + rest.duration;
    const duringRest = e => e.time > start - grace && e.time < stop - grace;
    let broken = exactMelody
      ? presses.some((e, i) => groups[i].voices[0].hand === rest.hand && duringRest(e))
      : extra.some(duringRest);
    for (const { press } of before?.slots ?? []) {
      if (!press) continue;
      if (!Number.isFinite(press.duration)) ask(bar);
      else if (press.time + press.duration > start + grace) broken = true;
    }
    if (broken) {
      flag(bar, 'brokenRest', rest);
      holdsCorrect = false;
    }
  }
  for (const [i, voice] of voices.entries()) {
    if (!voice.target && !voice.move) continue;
    targets++;
    let hit = voice.ok;
    if (voice.move) {
      const approach = voices.slice(0, i).findLast(v => v.hand === voice.hand);
      const recovery = voices.slice(i + 1).filter(v => v.hand === voice.hand).slice(0, 2);
      hit = hit && approach?.ok && recovery.length === 2 && recovery.every(v => v.ok);
    }
    if (hit) targetsHit++;
    else if (voice.move) flag(voice.bar, 'moveEntry', voice);
  }
  return thresholds({
    correct, total, onTime, groups: groups.length, extras: extra.length, continuous, holdsCorrect,
    targets, targetsHit, completed: finished, focusBar, focusStudy: focusBar === null ? null : 0,
    ...(includeCue && focusIssue ? { focusIssue } : {}),
    lateBars: [...late], needsReview: reviewBar !== null, reviewBar, reviewStudy: reviewBar === null ? null : 0,
  });
}

// Keep separate counts until the check has enough music. Rounding each short
// piece independently would change both the accuracy and extra-note thresholds.
export function combinePerformances(results) {
  const focus = results.findIndex(r => r.focusBar != null);
  const review = results.findIndex(r => r.needsReview);
  const totals = {};
  for (const key of ['correct', 'total', 'onTime', 'groups', 'extras', 'targets', 'targetsHit']) {
    totals[key] = results.reduce((sum, r) => sum + r[key], 0);
  }
  return thresholds({
    ...totals,
    completed: results.length > 0 && results.every(r => r.completed),
    continuous: results.length > 0 && results.every(r => r.continuous),
    holdsCorrect: results.every(r => r.holdsCorrect),
    focusStudy: focus < 0 ? null : focus, focusBar: results[focus]?.focusBar ?? null,
    ...(results[focus]?.focusIssue ? { focusIssue: results[focus].focusIssue } : {}),
    lateBars: results[focus]?.lateBars ?? [],
    needsReview: review !== -1, reviewStudy: review < 0 ? null : review, reviewBar: results[review]?.reviewBar ?? null,
  });
}

export function gradeManual(answers) {
  return Array.isArray(answers) && answers.length === 3 && [0, 1, 2].every(i => answers[i] === 'yes');
}

// Check exposure before filtering on level, day or input. Seeing even one
// fragment of a group during practice makes that group a repeat.
export function* freshEligibleReadings(attempts) {
  const seen = new Set(), exposed = new Set();
  for (const attempt of attempts) {
    if (!attempt?.id || seen.has(attempt.id)) continue;
    seen.add(attempt.id);
    const pieces = attempt.fingerprints?.length ? attempt.fingerprints : [attempt.fingerprint];
    if (!Array.isArray(pieces) || pieces.some(p => typeof p !== 'string' || !p)) continue;
    const fresh = new Set(pieces).size === pieces.length && pieces.every(p => !exposed.has(p));
    for (const piece of pieces) exposed.add(piece);
    if (!fresh || attempt.discarded || attempt.eligible !== true ||
      !(attempt.bpm > 0) || !Number.isFinite(attempt.bpm) || !/^\d{4}-\d\d-\d\d$/.test(attempt.day)) continue;
    yield attempt;
  }
}

export function progressFor(attempts, level, source, bpm) {
  const variants = variantsFor(level);
  const tempos = new Map();
  const createTrack = tempo => ({ bpm: tempo, recent: [], covered: new Set(), passes: 0, successes: 0, confirmed: false });
  let best = createTrack(bpm);
  for (const attempt of freshEligibleReadings(attempts)) {
    if (attempt.level !== level || attempt.source !== source) continue;
    if (!tempos.has(attempt.bpm)) tempos.set(attempt.bpm, createTrack(attempt.bpm));
    const track = tempos.get(attempt.bpm);
    track.recent.push(attempt);
    if (track.recent.length > 4) track.recent.shift();
    if (attempt.passed !== true) continue;
    track.covered.add(attempt.variant);
    track.passes++;
    const successes = track.recent.filter(a => a.passed === true);
    // Two independent passes unlock a recommendation. Three in a rolling
    // window fill the meter. Coverage and a later day still gate confirmation.
    track.successes = Math.max(track.successes, Math.min(2, track.passes), Math.min(3, successes.length));
    if (successes.length >= 3 && successes.some(a => a.day < attempt.day) &&
      variants.every(v => track.covered.has(v))) track.confirmed = true;
    // Do not mix tempos, erase milestones after a failed take or present a
    // confirmed level as 0/3 when the learner tries a different speed.
    if (track.confirmed !== best.confirmed ? track.confirmed :
      track.successes > best.successes || (track.successes === best.successes && track.bpm === bpm)) best = track;
  }
  const missing = variants.find(v => !best.covered.has(v));
  const nextVariant = missing ?? variants[best.passes % variants.length];
  return {
    successes: best.successes, confirmed: best.confirmed, canAdvance: best.passes >= 2, nextVariant,
    ...(missing && best.successes >= 3 ? { missingVariant: missing } : {}),
    ...(best.bpm === bpm ? {} : { evidenceBpm: best.bpm }),
  };
}

// A learner can only add one result to the next four-reading window.
// Keep earned milestones separate from today's next useful step.
export function needsAnotherDay(attempts,level,source,bpm,today){
  const recent=[...freshEligibleReadings(attempts)]
    .filter(a=>a.level===level&&a.source===source&&a.bpm===bpm)
    .slice(-3).filter(a=>a.passed);
  return recent.length>=2&&recent.every(a=>a.day===today);
}
