import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canTouch, clockFor, fasterTempo, compactScores, guideFor, keyboardKeys, pickStudy, pitchLabel, sample, stageOrder,
} from '../src/reading/flow.js';
import { gradeManual, progressFor } from '../src/reading/assessment.js';
import { readingAttempts, recordAttempt } from '../src/reading/records.js';
import { generateStudy, pitchToMidi, variantsFor } from '../src/reading/studies.js';

test('a new reading only fills the meter after an independent success in the actual active block', () => {
  const path = { level: 1, variant: 'steps', source: 'manual' };
  const block = { type: 'reading', bpm: 60, readingPath: path };
  const data = { active: { blocks: [block] } };
  const meter = () => progressFor(readingAttempts(data), 1, 'manual', block.bpm);
  const seen = new Set([sample(1).fingerprint]);
  assert.deepEqual(stageOrder, ['guided', 'reduced', 'independent']);
  for (const phase of [...stageOrder, 'independent', 'independent']) {
    const { study, fresh } = pickStudy(1, 'steps', seen, 1046);
    assert.ok(fresh && !seen.has(study.fingerprint));
    seen.add(study.fingerprint);
    const eligible = phase === 'independent';
    const answers = ['yes', 'yes', 'yes'];
    const attempt = {
      ...path, phase, eligible, passed: eligible && gradeManual(answers), id: 'take-' + study.seed,
      bpm: block.bpm, day: '2026-12-19', seed: study.seed, fingerprint: study.fingerprint,
      fingerprints: [study.fingerprint], ...(eligible ? { answers } : {}),
    };
    assert.ok(recordAttempt(block, attempt));
    assert.equal(meter().successes, Math.max(0, seen.size - 3));
    assert.equal(recordAttempt(block, attempt), false);
  }
  assert.equal(meter().successes, 3);
  assert.equal(meter().confirmed, false, 'all examples came from the same day');
  block.bpm = 64;
  assert.equal(meter().successes, 3);
  assert.equal(meter().evidenceBpm, 60);
});

test('previews are deterministic and the bounded picker reports exhaustion without false novelty', () => {
  const sampleA = sample(8);
  assert.deepEqual(sampleA, sample(8, 'changes'));
  const seen = new Set(Array.from({ length: 96 }, (_, i) => generateStudy(8, i).fingerprint));
  const result = pickStudy(8, 'changes', seen, 0);
  assert.equal(result.fresh, false);
  assert.ok(seen.has(result.study.fingerprint));
  const last = generateStudy(8, 0xffffffff);
  const wrapped = pickStudy(8, 'changes', new Set([last.fingerprint]), 0xffffffff);
  assert.equal(wrapped.study.seed, 0);
  assert.equal(wrapped.fresh, true);
});

test('compound meter, pickup and triple meter count in and play with the written beat unit', () => {
  const compound = sample(18);
  const clock = clockFor(compound, 60);
  assert.equal(clock.count, 2);
  assert.equal(clock.unit, 1.5);
  assert.equal(clock.quarterMs, 1000 / 1.5);
  assert.equal(clock.duration, 2000 * compound.bars.length);
  const pickup = sample(19, 'pickup');
  const lead = clockFor(pickup, 60);
  assert.equal(lead.pickup, 3);
  assert.equal(lead.count, 4);
  assert.equal(lead.perBar, 4);
  assert.equal(lead.duration, (pickup.bars.length - 1) * 4000);
  assert.equal(clockFor(sample(11), 80).count, 3);
  assert.equal(clockFor(sample(1), 60).count, 4);
});

test('each level supplies a task-specific guide and only single-hand stationary lines allow touch', () => {
  assert.equal(guideFor(1), 'names');
  assert.equal(guideFor(3), 'intervals');
  assert.equal(guideFor(8), 'focus');
  assert.equal(guideFor(10), 'pulse');
  assert.equal(guideFor(12), 'focus');
  assert.equal(canTouch(sample(1)), true);
  assert.equal(canTouch(sample(5)), false);
  assert.equal(canTouch(sample(10, 'onePair')), true);
  assert.equal(canTouch(sample(10, 'overBass')), false);
  for (const level of [8, 12, 16, 20]) {
    for (const variant of variantsFor(level)) assert.equal(canTouch(sample(level, variant)), false);
  }
});

test('keyboard preparation spans each planned key and lands on complete white-key boundaries', () => {
  for (let level = 1; level <= 28; level++) {
    for (const variant of variantsFor(level)) {
      const study = sample(level, variant);
      const keys = keyboardKeys(study, 'es');
      assert.equal(keys[0].black, false);
      assert.equal(keys.at(-1).black, false);
      let whites = 0;
      for (const [i, key] of keys.entries()) {
        assert.equal(key.midi, keys[0].midi + i);
        assert.equal(key.left, whites);
        if (!key.black) whites++;
      }
      for (const bar of study.bars) for (const event of bar.events) for (const pitch of event.notes) {
        assert.equal(keys.find(k => k.midi === pitchToMidi(pitch))?.used, true);
      }
    }
  }
  assert.equal(pitchLabel('Bb4', 'es'), 'Si♭4');
  assert.equal(pitchLabel('C4', 'ca'), 'Do4');
  assert.equal(pitchLabel('B3', 'de'), 'H3');
  assert.equal(pitchLabel('Bb4', 'hu'), 'B4');
  assert.equal(pitchLabel('F#4', 'en'), 'F♯4');
});

test('stored scores retain exact zeros and omit raw keys, timing streams and device details', () => {
  const evidence = { correct: 0, onTime: 0, targetsHit: 0, continuous: false, focusBar: 0, lateBars: [0] };
  assert.deepEqual(compactScores({
    ...evidence, events: [{ midi: 60, time: 160 }], device: 'private', answers: ['yes'], total: undefined,
  }), evidence);
});

test('new checks cover sixteen notes without changing saved two-bar recipes',async()=>{
  const {generateStudy,variantsFor}=await import('../src/reading/studies.js');
  const {pickStudy}=await import('../src/reading/flow.js');
  for(const level of [1,2]){
    const variant=variantsFor(level)[0];
    for(const seed of [0,103,4294967295]){
      const old=generateStudy(level,seed);
      assert.equal(old.bars.length,2);
      const {study}=pickStudy(level,variant,new Set(),seed,true);
      assert.equal(study.beats,16);
      assert.deepEqual(study,generateStudy(level,study.seed,{variant}));
      assert.equal(old.fingerprint,generateStudy(level,seed).fingerprint);
    }
  }
});

test('a faster repeat is optional and available after a steady MIDI take or self-assessment',()=>{
  const clean={correct:8,total:8,onTime:8,groups:8,extras:0,continuous:true,holdsCorrect:true,needsReview:false};
  assert.equal(fasterTempo(60),64);
  assert.equal(fasterTempo(60,clean),64);
  assert.equal(fasterTempo(158,clean),160);
  assert.equal(fasterTempo(160,clean),null);
  for(const problem of [{extras:1},{correct:7},{onTime:7},{continuous:false},{holdsCorrect:false},{needsReview:true}]) {
    assert.equal(fasterTempo(60,{...clean,...problem}),null);
  }
});
