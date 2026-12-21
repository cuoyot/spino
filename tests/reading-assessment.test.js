import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinePerformances, evaluatePerformance, gradeManual, progressFor } from '../src/reading/assessment.js';
import { readingCopy } from '../src/reading/copy.js';
import { compactScores } from '../src/reading/flow.js';
import { generateStudy, variantsFor, pitchToMidi } from '../src/reading/studies.js';
import { tuneStudy } from '../src/reading/tunes.js';

function piece(level = 8, length = 4) {
  return {
    level, meter: '4/4',
    bars: Array.from({ length }, (_, i) => ({ beats: 4, events: [
      ...['C4', 'D4', 'E4', 'D4'].map((pitch, at) => ({ hand: 'R', at, dur: 1, notes: [pitch] })),
      { hand: 'L', at: 0, dur: 4, notes: [i === 1 || i === 2 ? 'G3' : 'C3'], target: i === 1 || i === 3 },
    ] })),
  };
}

// A virtual keyboard plays every note in the written score, retaining tied keys.
function play(study, bpm = 60) {
  const ms = 60000 / bpm / (study.meter === '6/8' ? 1.5 : 1);
  const events = [];
  let start = 0;
  for (const bar of study.bars) {
    for (const note of bar.events) {
      for (const pitch of note.notes) {
        const midi = pitchToMidi(pitch);
        if (note.tieIn) events.findLast(e => e.midi === midi).duration += note.dur * ms;
        else events.push({ time: (start + note.at) * ms, midi, duration: note.dur * ms });
      }
    }
    start += bar.beats;
  }
  return events;
}

const score = (study, events = play(study), opts = {}) =>
  evaluatePerformance(study, { bpm: 60, completed: true, events, ...opts });

test('a repeated E across a beat boundary is a timing issue in an otherwise exact melody', () => {
  const study = tuneStudy(-102);
  const events = play(study);
  assert.deepEqual(events.map(e=>e.midi), [64,62,60,62,64,64,62,60]);
  // The initiating E is already included, exactly once, at time zero.
  events[5].time = 4450;
  events[6].time = 5700;
  for (const click of [true,false]) {
    const result = score(study, events, { click });
    assert.deepEqual([result.correct,result.total,result.extras], [8,8,0]);
    assert.deepEqual([result.onTime,result.groups,result.targetsHit,result.targets], [6,8,1,2]);
    assert.equal(result.focusBar,1);
    assert.deepEqual(result.lateBars,[]);
  }
  events[5].time = 5600;
  events[6].time = 6000;
  const late = score(study,events,{click:true});
  assert.deepEqual([late.correct,late.extras,late.onTime], [8,0,7]);
  assert.deepEqual(late.lateBars,[1]);
});

test('an octave error, correction, omitted or additional E cannot count as a perfect sequence', () => {
  const study = tuneStudy(-102);
  const events = play(study);
  const wrongStart = [{midi:76,time:0}, ...events.slice(1)];
  assert.equal(score(study,wrongStart).correct,7);
  const corrected = score(study,[...wrongStart,{midi:64,time:90}]);
  assert.deepEqual([corrected.correct,corrected.extras],[7,1]);
  const missing = score(study,events.filter((_,i)=>i!==5));
  assert.deepEqual([missing.correct,missing.extras],[7,0]);
  const additional = score(study,[...events,{midi:64,time:4350}]);
  assert.deepEqual([additional.correct,additional.extras],[8,1]);
});

test('measured reading separates first pitches, timing groups and changes of bass', () => {
  const study = piece();
  const events = play(study);
  const expected = structuredClone(events);
  const result = score(study, events.reverse());
  assert.equal(result.correct, 20);
  assert.equal(result.total, 20);
  assert.equal(result.groups, 16);
  assert.equal(result.onTime, 16);
  assert.equal(result.targetsHit, 2);
  assert.equal(result.targets, 2);
  assert.equal(result.continuous, true);
  assert.equal(result.passed, true);
  assert.deepEqual(result.lateBars, []);
  assert.equal(result.focusBar, null);
  assert.ok(!JSON.stringify(result).includes('midi'));
  assert.deepEqual(events.reverse(), expected, 'no input mutation');
});

test('wrong first notes stay wrong after correction, including octave errors and missing bass', () => {
  const study = piece();
  const events = play(study);
  events[1].midi += 12;
  events.push({ midi: 62, time: 1090 });
  const result = score(study, events);
  assert.equal(result.correct, 19);
  assert.equal(result.onTime, 16);
  assert.equal(result.extras, 1);
  assert.equal(result.focusBar, 0);
  assert.equal(result.passed, true);
  events.splice(events.findIndex(e => e.midi === 55 && e.time === 4000), 1);
  events.push({ midi: 60, time: 4040 });
  const missing = score(study, events);
  assert.equal(missing.extras, 2);
  assert.equal(missing.targetsHit, 1);
  assert.equal(missing.passed, false);
});

test('a late first change cannot be hidden behind the right hand, even with perfect pitch', () => {
  const study = piece();
  const events = play(study);
  events.find(e => e.midi === 55).time += 500;
  const late = score(study, events);
  assert.equal(late.correct, 20);
  assert.equal(late.onTime, 15);
  assert.equal(late.targetsHit, 1);
  assert.equal(late.passed, false);
  assert.equal(late.continuous, true);
  assert.equal(late.focusBar, 1);
  assert.deepEqual(late.lateBars, [1]);
});

test('both the ratio and the rounded extra limit apply to the check as a whole', () => {
  const study = piece();
  const events = play(study);
  events[1].midi++;
  events[2].midi++;
  events.push({ midi: 64, time: 5120 }, { midi: 62, time: 6130 });
  assert.equal(score(study, events).passed, true);
  events.push({ midi: 62, time: 7130 });
  assert.equal(score(study, events).passed, false);
  events.pop();
  events[3].midi++;
  assert.equal(score(study, events).passed, false);
});

test('a missed entry remains in the denominator and a long stop or interruption is inconclusive', () => {
  const study = piece();
  const events = play(study);
  events.splice(1, 2);
  const scored = score(study, events);
  assert.equal(scored.correct, 18);
  assert.equal(scored.onTime, 14);
  assert.equal(scored.total, 20);
  assert.equal(scored.continuous, false);
  assert.equal(scored.passed, false);
  for (const status of [{ completed: false }, { interrupted: true }]) {
    const interrupted = score(study, play(study), status);
    assert.equal(interrupted.completed, false);
    assert.equal(interrupted.passed, false);
  }
  assert.equal(score(study, []).passed, false);
  assert.equal(score(study, []).continuous, false);
});

test('timing follows bounded local drift and explicit device calibration', () => {
  const study = piece();
  const events = play(study);
  for (const event of events) event.time += event.time * 0.025 + 310;
  assert.equal(score(study, events, { latencyMs: 310 }).onTime, 16);
  assert.ok(score(study, events, { latencyMs: 310, click: true }).onTime < 16);
  assert.equal(score(study, events).passed, false);
  assert.throws(() => score(study, [], { bpm: 0 }), RangeError);
});

test('short studies pool across fresh readings, retaining the index of the first problem', () => {
  const study = generateStudy(1, 11);
  const short = score(study);
  assert.equal(short.sufficient, false);
  assert.equal(short.passed, false);
  const second = generateStudy(1, 20);
  const events = play(second);
  events[0].time += 330;
  const two = combinePerformances([short, score(second, events)]);
  assert.equal(two.sufficient, true);
  assert.equal(two.total, 16);
  assert.equal(two.focusStudy, 1);
  assert.equal(two.focusBar, 0);
  assert.deepEqual(two.lateBars, [0]);
  assert.equal(two.passed, false);
  assert.equal(combinePerformances([short, score(second)]).passed, true);
  assert.equal(combinePerformances([]).passed, false);
});

test('rests, ties and holds do not count as missed entries and never earn extra attacks', () => {
  const study = generateStudy(17, 14, { variant: 'barTie' });
  const events = play(study);
  const ideal = score(study, events);
  assert.equal(ideal.total, events.length);
  assert.equal(ideal.holdsCorrect, true);
  const tie = events.find(e => e.time % 4000 + e.duration > 4000);
  assert.ok(tie);
  const wrong = score(study, [...events, { midi: tie.midi, time: tie.time + tie.duration - 400 }]);
  assert.equal(wrong.holdsCorrect, false);
  assert.equal(wrong.passed, false);
  tie.duration = 10;
  assert.equal(score(study, events).holdsCorrect, false);
  delete tie.duration;
  const uncertain = score(study, events);
  assert.equal(uncertain.needsReview, true);
  assert.equal(uncertain.reviewBar, Math.floor(tie.time / 4000));
  const resting = generateStudy(4, 17, { variant: 'rests' });
  const rest = resting.bars[0].events.find(e => !e.notes.length);
  const uninterrupted = score(resting);
  assert.equal(uninterrupted.continuous, true);
  const stray = score(resting, [...play(resting), { midi: 63, time: rest.at * 1000 }]);
  assert.equal(stray.holdsCorrect, false);
});

test('planned moves check preparation, landing and the next two attacks of that voice', () => {
  const study = generateStudy(12, 4, { variant: 'oneRest' });
  const original = play(study);
  const bar = study.bars.findIndex(b => b.events.some(e => e.move));
  const move = study.bars[bar].events.find(e => e.move);
  const landing = original.findIndex(e => e.time === (4 * bar + move.at) * 1000);
  assert.equal(score(study).targetsHit, 1);
  for (const offset of [-1, 0, 1, 2]) {
    const events = structuredClone(original);
    events[landing + offset].midi += 12;
    assert.equal(score(study, events).targetsHit, 0, 'offset ' + offset);
  }
});

test('all generated lesson variants admit an accurate performance at a non-integral beat duration', () => {
  for (let level = 1; level <= 28; level++) {
    for (const variant of variantsFor(level)) {
      for (let seed = 0; seed < 10; seed++) {
        const study = generateStudy(level, seed, { variant });
        const events = play(study, 73);
        const result = score(study, events, { bpm: 73 });
        const id = [level, variant, seed].join('/');
        assert.ok(result.total > 0 && result.targets > 0, id);
        assert.equal(result.correct, events.length, id);
        assert.equal(result.targetsHit, result.targets, id);
        assert.equal(result.onTime, result.groups, id);
        assert.equal(result.needsReview, false, id);
        assert.equal(result.passed, result.sufficient, id);
      }
    }
  }
});

test('manual assessment requires three explicit answers', () => {
  for (const invalid of [null, [], ['yes', 'yes'], ['yes', 'yes', 'notYet'], ['yes', 'yes', 'sometimes'], ['yes', 'yes', 'YES'], Array(3)]) {
    assert.equal(gradeManual(invalid), false);
  }
  assert.equal(gradeManual(['yes', 'yes', 'yes']), true);
});

const attempt = (id, fields = {}) => ({
  id: String(id), level: 8, source: 'midi', bpm: 60, day: '2026-12-19', fingerprint: 'piece' + id,
  variant: 'changes', passed: true, eligible: true, ...fields,
});
const progress = history => progressFor(history, 8, 'midi', 60);

test('progress separates inputs, excludes repeats and honors prior exposure across sources', () => {
  const attempts = [
    attempt(1, { eligible: false }), attempt(2, { fingerprint: 'piece1' }),
    attempt(3), attempt(3), attempt(4, { fingerprint: 'piece3' }),
    attempt(5, { source: 'manual' }), attempt(6, { source: 'touch' }),
    attempt(7, { bpm: 64 }), attempt(8, { level: 9, variant: 'repeat' }),
    attempt(9, { fingerprints: ['piece2b', 'piece5'] }), attempt(10, { fingerprint: 'piece2b' }),
  ];
  assert.deepEqual(progress(attempts), { successes: 1, confirmed: false, canAdvance: false, nextVariant: 'changes' });
  assert.equal(progressFor(attempts, 8, 'manual', 60).successes, 1);
  assert.equal(progressFor(attempts, 8, 'midi', 64).successes, 1);
});

test('two independent successes suggest advancement and confirmation takes another day', () => {
  const history = [attempt(1), attempt(2), attempt(3)];
  assert.equal(progress(history.slice(0, 2)).canAdvance, true);
  assert.equal(progress(history).confirmed, false);
  history.push(attempt(4, { day: '2026-12-30' }));
  assert.equal(progress(history).confirmed, true);
  for (let i = 5; i < 10; i++) history.push(attempt(i, { passed: false, day: '2026-12-31' }));
  assert.equal(progress(history).confirmed, true, 'a rough day does not undo confirmed progress');
  assert.equal(progressFor(history, 8, 'midi', 80).confirmed, true, 'a faster goal preserves the level');
});

test('the last four eligible readings and all core variants matter', () => {
  const history = [attempt(1), attempt(2), attempt(3, { passed: false }), attempt(4, { passed: false }), attempt(5, { day: '2026-12-20' })];
  assert.equal(progress(history).confirmed, false);
  history.push(attempt(6, { day: '2026-12-20' }), attempt(7, { day: '2026-12-20' }));
  assert.equal(progress(history).confirmed, false, 'three successes on only one date within the qualifying window');
  const variants = variantsFor(12);
  const covered = variants.map((variant, i) => attempt(i + 1, { variant, level: 12, day: i % 2 ? '2026-12-19' : '2026-12-20' }));
  const partial = progressFor(covered.slice(0, -1), 12, 'midi', 60);
  assert.equal(partial.confirmed, false);
  assert.equal(partial.nextVariant, variants.at(-1));
  assert.equal(progressFor(covered, 12, 'midi', 60).confirmed, true);
});

test('chord order is free within a small spread, but a broken vertical attack misses its target', () => {
  const study = generateStudy(16, 5, { variant: 'third' });
  const events = play(study);
  const chord = events.find((e, i) => e.time === events[i + 1]?.time);
  const expected = score(study, events);
  chord.time += 60;
  assert.equal(score(study, events).passed, true);
  chord.time += 120;
  const split = score(study, events);
  assert.equal(split.correct, expected.correct);
  assert.equal(split.onTime, expected.onTime - 1);
  assert.equal(split.targetsHit, expected.targetsHit - 1);
  assert.equal(split.passed, false);
});

test('subdivisions narrow the timing tolerance without consuming the next attack', () => {
  const study = generateStudy(18, 18);
  const events = play(study);
  // One pulse is a dotted quarter, or 1000 ms at 60 bpm.
  assert.ok(Math.abs(events[1].time - 1000 / 3) < 1e-6);
  events[1].time += 160;
  const timing = score(study, events);
  assert.equal(timing.correct, events.length);
  assert.equal(timing.onTime, timing.groups - 1);
  assert.deepEqual(timing.lateBars, [0]);
});

test('missing release data is never silently treated as a measured hold', () => {
  const study = generateStudy(7, 23, { variant: 'quarters' });
  const events = play(study);
  const low = events.find(e => e.midi === 48);
  low.duration = 100;
  assert.equal(score(study, events).passed, false);
  delete low.duration;
  const result = score(study, events);
  assert.equal(result.needsReview, true);
  const combined = combinePerformances([score(generateStudy(7, 24)), result]);
  assert.equal(combined.needsReview, true);
  assert.equal(combined.reviewStudy, 1);
  assert.equal(combined.reviewBar, 0);
});

test('assisted work and replays do not displace independent readings from the last four', () => {
  const history = [attempt(1), attempt(2)];
  for (let i = 3; i <= 8; i++) history.push(attempt(i, { eligible: false, passed: false }));
  history.push(attempt(9, { day: '2026-12-20', fingerprint: 'piece3' }));
  assert.equal(progress(history).successes, 2);
  assert.equal(progress(history).confirmed, false);
  history.push(attempt(10, { day: '2026-12-20' }));
  assert.equal(progress(history).confirmed, true);
});

test('the progress meter keeps independent milestones at their earned speed without adding tempos', () => {
  const history = [attempt(1), attempt(2, { bpm: 64 })];
  assert.deepEqual(progressFor(history, 8, 'midi', 64), {
    successes: 1, confirmed: false, canAdvance: false, nextVariant: 'changes',
  });
  assert.equal(progressFor(history, 8, 'manual', 60).successes, 0);
  history.push(attempt(3));
  assert.deepEqual(progressFor(history, 8, 'midi', 64), {
    successes: 2, confirmed: false, canAdvance: true, nextVariant: 'changes', evidenceBpm: 60,
  });
  history.push(attempt(4, { day: '2026-12-20' }));
  for (let id = 5; id < 11; id++) history.push(attempt(id, { day: '2026-12-20', passed: false }));
  assert.deepEqual(progressFor(history, 8, 'midi', 72), {
    successes: 3, confirmed: true, canAdvance: true, nextVariant: 'changes', evidenceBpm: 60,
  });
  assert.equal(progress(history).successes, 3);
  assert.equal(progress(history).evidenceBpm, undefined);
});

test('confirmation beats a full same-day meter and the display never exceeds three', () => {
  const history = [];
  for (let i = 0; i < 10; i++) {
    history.push(attempt(i));
    assert.equal(progress(history).successes, Math.min(3, i + 1));
  }
  assert.equal(progress(history).confirmed, false);
  history.push(attempt(10, { day: '2026-12-20' }));
  for (let i = 11; i < 21; i++) history.push(attempt(i, { day: '2026-12-20', bpm: 64 }));
  assert.equal(progressFor(history, 8, 'midi', 64).evidenceBpm, 60);
  history.push(attempt(21, { day: '2026-12-21', bpm: 64 }));
  assert.equal(progressFor(history, 8, 'midi', 64).evidenceBpm, undefined);
  assert.equal(progressFor(history, 8, 'midi', 64).successes, 3);
});

test('a change of tempo uses the same evidence for the meter and recommended variant', () => {
  const variants = variantsFor(13);
  const history = variants.slice(0, 2).map((variant, i) => attempt(i, { level: 13, variant }));
  const result = progressFor(history, 13, 'midi', 68);
  assert.equal(result.nextVariant, variants[2]);
  assert.equal(result.evidenceBpm, 60);
  assert.equal(result.successes, 2);
  assert.equal(result.confirmed, false);
});

test('the next-day reminder uses only recent successful checks for the same tempo and source',async()=>{
  const {needsAnotherDay}=await import('../src/reading/assessment.js');
  const attempts=['a','b'].map(id=>({id,level:1,source:'midi',bpm:60,day:'2026-12-19',fingerprint:id,eligible:true,passed:true}));
  const due=(day='2026-12-19')=>needsAnotherDay(attempts,1,'midi',60,day);
  assert.equal(due(),true);
  assert.equal(due('2026-12-20'),false);
  for(const field of [{bpm:80},{source:'manual'},{eligible:false},{fingerprint:'a'},{passed:false}]){
    assert.equal(needsAnotherDay([attempts[0],{...attempts[1],...field}],1,'midi',60,'2026-12-19'),false);
  }
});

test('a missing middle note or a rolled triad does not earn the simultaneous target',()=>{
  const study=generateStudy(21,51);
  const hits=play(study);
  const full=score(study,hits);
  assert.ok(full.passed);
  assert.equal(score(study,hits.filter((_,i)=>i!==1)).targetsHit,full.targets-1);
  hits[1].time+=180;
  assert.ok(score(study,hits).targetsHit<full.targets);
});

test('a practice cue locates the written note in the highlighted piece without changing saved evidence', () => {
  const study = tuneStudy(-102);
  const notes = play(study);
  const cue = hits => score(study, hits, { includeCue: true, click: true });
  assert.equal(cue(notes).focusIssue, undefined);
  notes[5].time = 4450;
  const early = cue(notes);
  assert.deepEqual(early.focusIssue, { reason: 'earlyNote', at: 1, note: 'E4' });
  assert.equal(early.correct, 8);
  assert.equal(early.extras, 0);
  const saved = score(study, notes, { click: true });
  assert.ok(!('focusIssue' in saved));
  assert.deepEqual(compactScores(early), compactScores(saved));
  notes[5].time = 5600;
  const late = combinePerformances([score(tuneStudy(-101)), cue(notes)]);
  assert.equal(late.focusStudy, 1);
  assert.equal(late.focusBar, 1);
  assert.deepEqual(late.focusIssue, { reason: 'lateNote', at: 1, note: 'E4' });
  assert.ok(!('focusIssue' in compactScores(late)));
});

test('practice cues distinguish pitch, omission, extra notes, holds and chords in every language', () => {
  const study = tuneStudy(-102);
  const events = play(study);
  const reason = (study, hits) => score(study, hits, { includeCue: true }).focusIssue.reason;
  assert.equal(reason(study, events.slice(1)), 'missingNote');
  assert.equal(reason(study, [...events, { midi: 62, time: 7501 }]), 'extraEntry');
  events[0].midi += 12;
  assert.equal(reason(study, [...events, { midi: 64, time: 90 }]), 'differentNote');
  const chord = generateStudy(16, 5, { variant: 'third' });
  const hits = play(chord);
  hits.find((e, i) => e.time === hits[i + 1]?.time).time += 180;
  assert.equal(reason(chord, hits), 'splitEntry');
  const bass = generateStudy(7, 23, { variant: 'quarters' });
  const held = play(bass);
  held.find(e => e.midi === 48).duration = 100;
  assert.equal(reason(bass, held), 'shortHold');
  delete held.find(e => e.midi === 48).duration;
  assert.equal(score(bass, held, { includeCue: true }).focusIssue, undefined);
  for (const lang of ['en', 'es', 'ca', 'de', 'hu']) {
    const copy = readingCopy(lang);
    for (const key of ['reviewBar', 'reviewBeat']) assert.match(copy[key], /\{n\}/);
    for (const key of ['differentNote', 'missingNote', 'earlyNote', 'lateNote', 'shortHold']) assert.match(copy[key], /\{note\}/);
    for (const key of ['extraEntry', 'brokenRest', 'splitEntry', 'moveEntry']) assert.ok(copy[key]);
  }
});
