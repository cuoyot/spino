import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateStudy, variantsFor, lengthRange, validateStudy, studyFingerprint, pitchToMidi,
} from '../src/reading/studies.js';

const events = score => score.bars.flatMap(b => b.events);
const attacks = (score, hand) => events(score).filter(e => e.notes.length && !e.tieIn && (!hand || e.hand === hand));
const notes = (score, hand) => attacks(score, hand).map(e => e.notes[0]);
const staff = p => 'CDEFGAB'.indexOf(p[0]) + Number(p.at(-1)) * 7;
const intervals = pitches => pitches.slice(1).map((p, i) => Math.abs(staff(p) - staff(pitches[i])) + 1);
const piece = (level, variant, seed = 0) => generateStudy(level, seed, { variant });

test('all reading variants meet written limits over 1,000 seeds per variant', () => {
  for (let level = 1; level <= 28; level++) {
    const [min, max] = lengthRange(level);
    for (const variant of variantsFor(level)) {
      const scores = new Set();
      for (let seed = 0; seed < 1000; seed++) {
        const bars = min + seed % (max - min + 1);
        // Generation validates all voice sums, bar and pulse budgets, ties,
        // hand positions across every bar line and planned event boundaries.
        const s = generateStudy(level, seed, { variant, bars });
        assert.equal(s.bars.length, bars);
        assert.equal(s.beats, (bars - Number(variant === 'pickup')) * (s.meter === '4/4' ? 4 : 3));
        assert.match(s.fingerprint, /^[0-9a-z]{14}$/);
        assert.equal(events(s).filter(e => e.move).length, s.moves.length);
        if (level < 12) assert.equal(s.moves.length, 0);
        if (level <= 2) {
          const pitches = notes(s);
          assert.equal(pitches.length, 8);
          assert.deepEqual([...new Set(intervals(pitches))].sort(), [1, 2]);
          assert.ok(pitches.every(p => (level === 1 ? ['C4', 'D4', 'E4'] : ['F3', 'G3', 'A3']).includes(p)));
        }
        if (level === 8) {
          const left = attacks(s, 'L');
          assert.equal(left.length, 4);
          const changed = left.filter((e, i) => i && left[i - 1].notes[0] !== e.notes[0]);
          assert.equal(changed.length, 2);
          assert.deepEqual(left.filter(e => e.target), changed);
          assert.equal(left[0].notes[0], left[3].notes[0]);
        }
        if (level === 12) {
          const shifts = s.moves;
          for (const move of shifts) {
            assert.equal(move.following.length, 2);
            assert.equal(move.at - move.prepare, move.travel + 1);
            assert.equal(move.travel, variant === 'twoRests' ? 2 : variant === 'detached' ? 0 : 1);
            assert.ok(!move.from.includes(move.note));
          }
        }
        if (level === 14 && variant === 'leadingTone') {
          const pitches = notes(s);
          assert.equal(pitches.filter(n => n === 'G#4').length, 2);
          for (const [i, p] of pitches.entries()) if (p === 'G#4') assert.equal(pitches[i + 1], 'A4');
        }
        scores.add(s.fingerprint);
      }
      assert.ok(scores.size >= 50, variant + ' needs more fresh material');
    }
  }
});

test('same music has the same fingerprint even with new hints, display or tempo', () => {
  const score = piece(12, 'oneRest', 1057);
  assert.deepEqual(score, piece(12, 'oneRest', 1057));
  const clone = structuredClone(score);
  clone.bpm = 90;
  clone.seed++;
  clone.noteSize = 14;
  for (const event of events(clone)) {
    delete event.target;
    delete event.finger;
  }
  assert.equal(studyFingerprint(clone), score.fingerprint);
  clone.bars[0].events[0].notes = ['A4'];
  assert.notEqual(studyFingerprint(clone), score.fingerprint);
});

test('a third, a fourth and a fifth are distinct steps, never implicit moves', () => {
  for (const [level, variant, max, count] of [[3, 'range', 2], [3, 'third', 3, 1], [3, 'thirds', 3, 2], [6, 'fourth', 4, 2], [6, 'fifth', 5, 2]]) {
    const score = piece(level, variant);
    const distance = intervals(notes(score));
    assert.equal(Math.max(...distance), max);
    if (count) assert.equal(distance.filter(n => n === max).length, count);
    assert.deepEqual(score.moves, []);
  }
  assert.equal(notes(piece(6, 'lowC'), 'L').includes('C3'), true);
});

test('holds, rests, relay and sustained bass are separate skills', () => {
  assert.ok(attacks(piece(4, 'halves')).some(e => e.dur === 2));
  assert.ok(attacks(piece(4, 'whole')).some(e => e.dur === 4));
  const rests = events(piece(4, 'rests'));
  assert.ok(rests.some((e, i) => !e.notes.length && rests[i + 1]?.target));
  for (const variant of variantsFor(5)) {
    const a = attacks(piece(5, variant));
    assert.equal(a.length, 16);
    assert.equal(a.filter(e => e.target).length, 2);
    for (const [index, e] of a.entries()) {
      assert.equal(e.at, index % 4);
      if (e.target) {
        assert.notEqual(e.hand, a[index - 1].hand);
        assert.equal(e.at, variant === 'beatRelay' ? 2 : 0);
      }
    }
  }
  assert.deepEqual(notes(piece(7, 'slow'), 'L'), Array(4).fill('C3'));
  assert.equal(attacks(piece(7, 'slow'), 'R').length, 8);
  assert.equal(attacks(piece(7, 'quarters'), 'R').length, 16);
  assert.deepEqual(notes(piece(8, 'changes', 1053), 'L'), ['C3', 'C3', 'G3', 'C3']);
  assert.deepEqual(notes(piece(9, 'rootFifth'), 'L'), Array(4).fill(['C3', 'G3']).flat());
});

test('subdivision and triple metre keep their own beats and bass attacks', () => {
  assert.equal(attacks(piece(10, 'onePair')).filter(e => e.dur === 0.5).length, 2);
  assert.equal(attacks(piece(10, 'pairs')).filter(e => e.dur === 0.5).length, 4);
  assert.equal(attacks(piece(10, 'overBass'), 'L').length, 4);
  const waltz = piece(11, 'waltzBass');
  assert.equal(waltz.meter, '3/4');
  assert.equal(waltz.beats, 12);
  assert.ok(attacks(waltz, 'L').every(e => e.dur === 3));
});

test('explicit movement covers release, landing, opposite hand and return', () => {
  const score = piece(12, 'oneRest', 1057);
  assert.deepEqual(score.moves, [{
    from: ['C4', 'G4'], to: ['D4', 'A4'], hand: 'R', at: 8, finger: 5, note: 'A4',
    distance: 1, prepare: 6, travel: 1, following: ['G4', 'F4'], unmarked: false,
  }]);
  assert.deepEqual(score.bars[1].events[3].notes, []);
  assert.ok(attacks(piece(12, 'detached')).some(e => e.detached));
  assert.equal(piece(12, 'leftShift').moves[0].hand, 'L');
  assert.equal(piece(12, 'leftShift').moves[0].distance, -1);
  assert.equal(piece(12, 'unmarked').moves[0].unmarked, true);
  assert.deepEqual(notes(piece(12, 'overPedal'), 'L'), Array(4).fill('C3'));
  const [out, back] = piece(12, 'return').moves;
  assert.deepEqual(out.from, back.to);
  assert.deepEqual(out.to, back.from);
});

test('written spelling, bass voicings and dyads agree with the harmony', () => {
  assert.equal(pitchToMidi('C4'), 60);
  assert.equal(pitchToMidi('F#4'), 66);
  assert.equal(pitchToMidi('Bb4'), 70);
  assert.throws(() => pitchToMidi('X4'), RangeError);
  for (const [variant, key, required] of [['sharp', 'G', 'F#4'], ['flatBass', 'F', 'Bb4']]) {
    const score = piece(13, variant);
    assert.equal(score.key, key);
    assert.ok(notes(score).filter(p => p === required).length >= 2);
  }
  assert.ok(!notes(piece(14, 'natural')).some(n => n.includes('#')));
  for (const [variant, chord] of [['tonic', ['C3', 'E3', 'G3']], ['dominant', ['G3', 'B3', 'D4']], ['subdominant', ['F3', 'A3', 'C4']]]) {
    assert.deepEqual(new Set(notes(piece(15, variant), 'L')), new Set(chord));
  }
  assert.ok(attacks(piece(16, 'heldDyad'), 'L').every(e => e.dur === 4 && e.notes.length === 2));
});

test('ties, compound beats, partial measures and complete phrases', () => {
  const tie = piece(17, 'barTie');
  const i = tie.bars.findIndex(b => b.events.at(-1).tieOut);
  assert.ok(tie.bars[i + 1].events[0].tieIn);
  assert.deepEqual(tie.bars[i].events.at(-1).notes, tie.bars[i + 1].events[0].notes);
  const compound = piece(18, 'compoundBass');
  assert.equal(compound.meter, '6/8');
  assert.ok(compound.bars.every(b => b.events.filter(e => e.hand === 'L').map(e => e.at).join() === '0,1.5'));
  const pickup = piece(19, 'pickup');
  assert.equal(pickup.bars[0].beats, 1);
  assert.equal(pickup.bars.at(-1).beats, 3);
  assert.ok(events(piece(19, 'syncopation')).some(e => e.at === 1.5 && e.tieOut));
  for (const variant of variantsFor(20)) {
    const s = piece(20, variant);
    assert.ok(s.bars.length >= 8);
    assert.deepEqual(events(s).filter(e => e.dynamic).map(e => e.dynamic), ['p', 'f']);
    assert.equal(s.moves.length, 1);
  }
});

test('invalid recipes and damaged scores are rejected rather than expanded silently', () => {
  assert.throws(() => generateStudy(0, 0), RangeError);
  assert.throws(() => generateStudy(1, NaN), RangeError);
  assert.throws(() => generateStudy(1, 3, { bars: 8 }), RangeError);
  assert.throws(() => generateStudy(1, 3, { variant: 'oneRest' }), RangeError);
  const patch = (level, variant, mutate) => {
    const score = piece(level, variant);
    mutate(score);
    assert.throws(() => validateStudy(score), RangeError);
  };
  patch(1, 'steps', s => { s.bars[1].events[0].notes = ['F4']; });
  patch(1, 'steps', s => { s.bars[0].events.at(-1).notes = ['C4']; s.bars[1].events[0].notes = ['E4']; });
  patch(4, 'whole', s => { s.bars[0].events[0].dur = 2; });
  patch(7, 'slow', s => { s.bars[0].events[0].move = true; });
  patch(8, 'changes', s => { for (const e of events(s)) delete e.target; });
  patch(8, 'changes', s => { for (const e of attacks(s, 'L')) e.notes = ['C3']; });
  patch(8, 'changes', s => { attacks(s, 'L')[0].notes = ['F3']; });
  patch(13, 'sharp', s => { events(s).find(e => e.notes[0] === 'F#4').notes = ['F4']; });
  patch(18, 'groups', s => { s.meter = '3/4'; });
  patch(12, 'oneRest', s => { s.moves[0].travel = 0; });
  patch(12, 'detached', s => { for (const e of events(s)) delete e.detached; });
  patch(17, 'barTie', s => { delete events(s).find(e => e.tieIn).tieIn; });
});
