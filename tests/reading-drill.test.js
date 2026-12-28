import test from 'node:test';
import assert from 'node:assert/strict';
import { drillStudy } from '../src/reading/drill.js';
import { sample, pickStudy, clockFor } from '../src/reading/flow.js';
import { generateStudy, variantsFor, pitchToMidi, studyFingerprint } from '../src/reading/studies.js';
import { evaluatePerformance } from '../src/reading/assessment.js';
import { scoreLayout } from '../src/reading/notation-layout.js';

test('a review isolates an ordinary bar and preserves original score ownership', () => {
  const score = sample(1, 'steps');
  const copy = structuredClone(score);
  const review = drillStudy(score, 1);
  assert.deepEqual(review.bars, [score.bars[1]]);
  assert.equal(review.targetBar, 0);
  assert.equal(review.barOffset, 1);
  assert.equal(review.firstBarNumber, 2);
  assert.equal(review.beats, 4);
  assert.equal(review.fingerprint, studyFingerprint(review));
  assert.notEqual(review.fingerprint, score.fingerprint);
  review.bars[0].events[0].notes.pop();
  review.windows.R.pop();
  assert.deepEqual(score, copy);
  assert.throws(() => drillStudy(score, -1), RangeError);
  assert.throws(() => drillStudy(score, 2), RangeError);
});

test('each changed bass is heard in context with only that transition marked', () => {
  const score = sample(8, 'changes');
  for (const index of [2, 3]) {
    const review = drillStudy(score, index);
    assert.equal(review.bars.length, 2);
    assert.equal(review.targetBar, 1);
    assert.equal(review.barOffset, index - 1);
    assert.deepEqual(review.bars.flatMap(b => b.events.filter(e => e.target).map(e => e.notes[0])), [index === 2 ? 'G3' : 'C3']);
    assert.equal(clockFor(review, 60).duration, 8000);
    assert.equal(drillStudy(review, 1).firstBarNumber, index);
  }
  assert.equal(score.bars.flatMap(b => b.events.filter(e => e.target)).length, 2);
});

test('a review keeps the move, landing, and the correct starting hand position after a move', () => {
  const score = sample(12, 'oneRest');
  for (const index of [1, 2]) {
    const review = drillStudy(score, index);
    assert.deepEqual(review.bars, score.bars.slice(1, 3));
    assert.deepEqual(review.moves, [{ ...score.moves[0], prepare:2, at:4 }]);
  }
  const after = drillStudy(score, 3);
  assert.deepEqual(after.moves, []);
  assert.deepEqual(after.windows.R, ['D4', 'A4']);
  const back = drillStudy(sample(12, 'return'), 3);
  assert.deepEqual(back.windows.R, ['D4', 'A4']);
  assert.deepEqual(back.moves[0].to, ['C4', 'G4']);
});

test('pickups, shortened endings and ties keep their original pulse', () => {
  const pickup = sample(19, 'pickup');
  for (const index of [0, 1]) {
    const review = drillStudy(pickup, index);
    assert.equal(review.firstBarNumber, 0);
    assert.equal(clockFor(review, 60).count, 4);
    assert.equal(clockFor(review, 60).pickup, 3);
    assert.equal(clockFor(review, 60).duration, 5000);
  }
  const last = drillStudy(pickup, pickup.bars.length - 1);
  assert.equal(clockFor(last, 60).count, 4);
  assert.equal(clockFor(last, 60).duration, 7000);
  const tie = sample(17, 'barTie');
  const i = tie.bars.findIndex(b => b.events.at(-1).tieOut);
  for (const index of [i, i + 1]) assert.deepEqual(drillStudy(tie, index).bars, tie.bars.slice(i, i + 2));
  assert.equal(clockFor(drillStudy(sample(18, 'groups'), 1), 60).duration, 2000);
});

function perfect(review, bpm) {
  const events = [];
  const { quarterMs } = clockFor(review, bpm);
  let start = 0;
  for (const bar of review.bars) {
    for (const event of bar.events) for (const pitch of event.notes) {
      const midi = pitchToMidi(pitch);
      if (event.tieIn) events.findLast(e => e.midi === midi).duration += quarterMs * event.dur;
      else events.push({ time:(start + event.at) * quarterMs, midi, duration:quarterMs * event.dur });
    }
    start += bar.beats;
  }
  return evaluatePerformance(review, { events, bpm, completed:true });
}

test('every bar in all level variants has correct playback, layout and scoring coordinates', () => {
  for (let level = 1; level <= 28; level++) for (const variant of variantsFor(level)) {
    const score = sample(level, variant);
    for (let i = 0; i < score.bars.length; i++) {
      const review = drillStudy(score, i);
      const layout = scoreLayout(review, { width:330, size:14 });
      assert.equal(layout.bars.at(-1).end, review.beats);
      assert.equal(layout.bars[review.targetBar].number, i + (variant === 'pickup' ? 0 : 1));
      assert.equal(review.barOffset + review.targetBar, i);
      const performance = perfect(review, 67);
      assert.equal(performance.correct, performance.total);
      assert.equal(performance.onTime, performance.groups);
      assert.equal(performance.targetsHit, performance.targets);
      assert.equal(performance.focusBar, null);
    }
  }
});

test('a fresh melody respects the hand positions and key shown before practice', () => {
  for (let level = 1; level <= 28; level++) for (const variant of variantsFor(level)) {
    const model = sample(level, variant);
    const plan = s => s.moves.map(m => [m.hand,m.to,m.travel,m.finger]);
    const exposed = new Set([model.fingerprint]);
    for (let seed = 0; seed < 10; seed++) {
      const { study, fresh } = pickStudy(level, variant, exposed, seed);
      assert.equal(fresh, true);
      assert.equal(exposed.has(study.fingerprint), false);
      assert.equal(study.key, model.key);
      assert.equal(study.meter, model.meter);
      assert.deepEqual(study.windows, model.windows);
      assert.deepEqual(plan(study), plan(model));
      exposed.add(study.fingerprint);
    }
  }
  const variant = 'unmarked';
  const exhausted = new Set(Array.from({ length:96 }, (_, seed) => generateStudy(12, seed, { variant }).fingerprint));
  const { study, fresh } = pickStudy(12, variant, exhausted, 0);
  assert.equal(fresh, false);
  assert.deepEqual(study.windows, sample(12, variant).windows);
});
