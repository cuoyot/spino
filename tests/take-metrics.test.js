import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeMidi} from '../src/companion/midi-recording.js';
import {analyzeAttacks, midiAttacks} from '../src/companion/take-metrics.js';

const close = (actual, expected, tolerance = .001) =>
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < tolerance, `${actual} ≈ ${expected}`);
const attack = (time, level = -19) => ({time, pitches: [60], level, confidence: .9});
const run = (count, spacing, start = 218) => Array.from({length: count}, (_, i) => attack(start + spacing * i));

test('MIDI groups close strikes from the first onset, preserving individual velocity, delay and pedal duration', async () => {
  const events = [
    {time: 120, data: [144, 60, 36]}, {time: 143, data: [144, 64, 87]},
    {time: 165, data: [144, 67, 55]}, {time: 181, data: [144, 67, 77]},
    {time: 190, data: [176, 64, 127]}, {time: 230, data: [128, 60, 0]},
    {time: 300, data: [144, 64, 0]}, {time: 540, data: [176, 64, 0]},
  ];
  const groups = midiAttacks(await encodeMidi(events, 680).arrayBuffer());
  assert.deepEqual(groups.map(a => a.time), [120, 165, 181]);
  assert.deepEqual(groups[0], {time: 120, pitches: [60, 64], velocities: [36, 87], durationsMs: [420, 397],
    noteOffsetsMs: [0, 23], confidence: 1, level: 87});
  assert.deepEqual(groups[1].durationsMs, [16]);
  assert.deepEqual(groups[2].durationsMs, [499]);
  assert.throws(() => midiAttacks(new ArrayBuffer(0)), /Invalid/);
});

test('recorded MIDI tempo is derived from onsets, independent of the encoding timebase', async () => {
  const notes = run(12, 750).map(a => ({time: a.time, data: [144, 60, 92]}));
  const result = analyzeAttacks(midiAttacks(await encodeMidi(notes, 9000).arrayBuffer()));
  close(result.estimatedBpm, 80);
  close(result.phaseMs, 218);
  assert.equal(result.subdivision, 1);
  assert.equal(result.timing.count, 12);
  assert.ok(result.tempoConfidence > .5);
});

test('empty, short, unstructured and low-confidence takes do not invent a pulse', () => {
  for (const data of [[], run(4, 600), run(10, 0), run(15, 500).map(a => ({...a, confidence: .15})),
    [0, 332, 729, 973, 1811, 1941, 2118, 3020, 3650, 4909, 5048, 5720].map(t => attack(t))]) {
    const result = analyzeAttacks(data);
    assert.equal(result.bpm, null);
    assert.equal(result.phaseMs, null);
    assert.deepEqual(result.timing, {medianMs: null, spreadMs: null, count: 0});
    assert.ok(result.attacks.every(a => a.offsetMs === null));
  }
  assert.deepEqual(analyzeAttacks([]).dynamics, {low: null, median: null, high: null, range: null});
  assert.equal(analyzeAttacks(run(3, 0), {bpm: 120}).phaseMs, null);
});

test('signed distances preserve early and late attacks and ignore uncertain transients', () => {
  const data = run(16, 500);
  data[2].time -= 33;
  data[6].time += 33;
  data.push({...attack(1273), confidence: .15});
  const result = analyzeAttacks(data.reverse(), {bpm: 120});
  assert.equal(result.timing.count, 16);
  close(result.phaseMs, 218);
  close(result.attacks[2].offsetMs, -33);
  close(result.attacks[7].offsetMs, 33);
  assert.equal(result.attacks[3].offsetMs, null);
  assert.equal(result.attacks[2].gridTimeMs, 1218);
  assert.equal(result.attacks[2].gridBeat, 2);
  assert.ok(data.every(a => !Object.hasOwn(a, 'gridBeat')));
});

test('a repeating accent supports a metrical pulse across eighths, triplets and sixteenths', () => {
  for (const division of [2, 3, 4]) {
    const data = run(division * 10, 500 / division).map((a, i) => ({...a, level: i % division ? -27 : -12}));
    const result = analyzeAttacks(data);
    close(result.bpm, 120);
    assert.equal(result.subdivision, division);
    assert.ok(result.attacks.every(a => Math.abs(a.offsetMs) < .001));
  }
});

test('mixed values and occasional rests do not count as off-beat errors', () => {
  const times = [0, 250, 500, 1000, 1500, 1750, 2000, 2125, 2250, 2375, 2500, 3000, 3500, 4000, 4500];
  const result = analyzeAttacks(times.map(t => attack(t + 361)));
  close(result.bpm, 120);
  assert.equal(result.subdivision, 4);
  close(result.attacks[7].gridBeat, 4.25);
  close(result.timing.spreadMs, 0);
});

test('manual pulse disambiguates equal subdivisions and preserves independent observed tempo', () => {
  for (const division of [2, 3, 4, 5, 6]) {
    const result = analyzeAttacks(run(36, 500 / division), {bpm: 120});
    assert.equal(result.subdivision, division);
    assert.ok(result.attacks.every(a => Math.abs(a.offsetMs) < .001));
  }
  const drift = analyzeAttacks(run(18, 60000 / 110), {bpm: 120});
  close(drift.estimatedBpm, 110);
  assert.equal(drift.bpm, 120);
  assert.equal(drift.subdivision, 1);
  close(drift.attacks[2].offsetMs - drift.attacks[1].offsetMs, 60000 / 110 - 500);
  close(drift.segments[0].bpm, 110);
});

test('long pauses split the take and allow a fresh phase without a slow segment', () => {
  const result = analyzeAttacks([...run(8, 500), ...run(8, 500, 8654)]);
  assert.deepEqual(result.segments.map(s => s.bpm), [120, 120]);
  assert.equal(result.attacks[8].run, 1);
  close(result.attacks[8].offsetMs, 0);
  assert.equal(result.segments[1].startMs, 8654);
});

test('local slopes distinguish a tempo change from isolated jitter', () => {
  const result = analyzeAttacks([...run(8, 500), ...run(8, 60000 / 108, 4218)]);
  close(result.segments[0].bpm, 120);
  close(result.segments.at(-1).bpm, 108);
  const jitter = run(28, 500).map((a, i) => ({...a, time: a.time + [13, -31, 6, 42, 10, -16, -7, 15][i % 8]}));
  const measured = analyzeAttacks(jitter);
  close(measured.bpm, 120, 1);
  assert.ok(measured.timing.spreadMs > 5 && measured.timing.spreadMs < 40);
});

test('robust dynamics preserve negative dBFS and keep a flat take at mid-level', () => {
  const data = run(11, 500).map((a, i) => ({...a, level: -30 + i * 2}));
  const result = analyzeAttacks(data);
  assert.deepEqual(result.dynamics, {low: -28, median: -20, high: -12, range: 16});
  assert.deepEqual([0, 5, 10].map(i => result.attacks[i].relativeLevel), [0, .5, 1]);
  assert.ok(analyzeAttacks(run(11, 500)).attacks.every(a => a.relativeLevel === .5));
});
