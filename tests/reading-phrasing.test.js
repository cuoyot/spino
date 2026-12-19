import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateStudy, variantsFor, pitchToMidi } from '../src/reading/studies.js';
import { pickStudy, sample } from '../src/reading/flow.js';
import { phraseScore } from '../src/reading/phrasing.js';

test('a returning motif, a melodic arch and an approach by step improve an otherwise equal line', () => {
  const score = notes => phraseScore({
    meter: '4/4', key: 'C', windows: { R: ['C4', 'G4'] },
    bars: notes.split(' ').map(row => ({
      events: Array.from(row, (name, at) => ({ hand: 'R', at, dur: 1, notes: [name+'4'] })),
    })),
  });
  assert.ok(score('CDED CEDC CDEG FEDC') > score('CDED CEDC CDGG FEDC'), 'echo');
  assert.ok(score('CDED CEDC') > score('CDED CEEC'), 'approach by step');
  assert.ok(score('EDCD GFDC') > score('EDCD EDDC'), 'arch');
});

function countMusic(totals, study) {
  const events = study.bars.flatMap(b => b.events);
  const last = events.filter(e => e.notes.length &&
    (!study.windows.R || study.level === 5 || e.hand === 'R')).at(-1);
  if (last.notes.at(-1)[0] === study.key[0]) totals.tonic++;
  for (const bar of study.bars) {
    const pair = bar.events.filter(e => e.at === 0 && e.notes.length);
    if (pair.length !== 2) continue;
    const [a, b] = pair.map(e => pitchToMidi(e.notes[0]));
    totals.pairs++;
    if ([0, 3, 4, 7, 8, 9].includes(Math.abs(a-b) % 12)) totals.consonant++;
  }
}

test('the picker improves endings and downbeats across the same 52 tasks and seeds', t => {
  const before = { tonic: 0, pairs: 0, consonant: 0 }, after = { ...before };
  let total = 0;
  for (let level = 1; level <= 20; level++) for (const variant of variantsFor(level)) {
    const model = sample(level, variant);
    const plan = s => JSON.stringify([s.windows, s.moves.map(m=>[m.hand,m.to,m.travel,m.finger])]);
    const setup = plan(model);
    for (let seed = 0; seed < 64; seed++) {
      // The old picker took the first compatible seed.
      let first = seed, original;
      do {
        original = generateStudy(level, first++, { variant });
      } while (first < seed + 96 && plan(original) !== setup);
      assert.equal(plan(original), setup);
      countMusic(before, original);
      const { study, fresh } = pickStudy(level, variant, new Set(), seed);
      assert.ok(fresh);
      assert.equal(plan(study), setup);
      assert.ok(study.seed >= seed && study.seed < seed + 96);
      countMusic(after, study);
      total++;
    }
  }
  t.diagnostic(JSON.stringify({ total, before, after }));
  assert.ok(after.tonic - before.tonic > total * 0.1);
  assert.equal(after.pairs, before.pairs);
  assert.ok(after.consonant - before.consonant > before.pairs * 0.08);
});

test('each choice is an unseen reproducible recipe, even as the shortlist runs out', () => {
  const seen = new Set();
  for (let i = 0; i < 16; i++) {
    const choice = pickStudy(8, 'changes', seen, 0);
    const { study, fresh } = choice;
    assert.ok(fresh && !seen.has(study.fingerprint));
    assert.deepEqual(pickStudy(8, 'changes', seen, 0), choice);
    assert.deepEqual(generateStudy(8, study.seed, { variant: 'changes' }), study);
    seen.add(study.fingerprint);
  }
  const alwaysSeen = { has: () => true };
  assert.equal(pickStudy(8, 'changes', alwaysSeen, 0).fresh, false);
});
