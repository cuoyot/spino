import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAudio } from '../src/companion/take-audio.js';

const rate = 16000;
function noise(buffer, amplitude) {
  let seed = 42;
  for (let i = 0; i < buffer.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    buffer[i] += amplitude * (seed / 2147483648 - 1);
  }
  return buffer;
}

// Independent synthetic test tones only. Include attack, decay, release and
// optional stretched partials to exercise more than exact sine frequencies.
function tone(buffer, offsetMs, key, {
  gain = .1, length = 400, partials = [1, .53, .28, .18, .14, .09],
  decay = 4, stretch = 0, tuning = 440
} = {}) {
  const hz = tuning * 2 ** ((key - 69) / 12), start = Math.round(offsetMs * rate / 1000);
  const duration = Math.round(length * rate / 1000);
  for (let p = 1; p <= partials.length; p++) {
    const f = hz * p * Math.sqrt(1 + stretch * p * p);
    if (f >= rate / 2) break;
    for (let i = 0; i < duration && start + i < buffer.length; i++) {
      const t = i / rate;
      buffer[start + i] += Math.sin(2 * Math.PI * f * t) * gain * partials[p - 1]
        * Math.exp(-decay * t) * Math.min(1, t / .003, (duration - i) / (.02 * rate));
    }
  }
}

test('silence, very short buffers and steady background noise have no attacks', () => {
  for (const data of [new Float32Array(0), new Float32Array(100).fill(.1),
    new Float32Array(2 * rate), noise(new Float32Array(4 * rate), .01)]) {
    assert.deepEqual(detectAudio(data, rate), []);
  }
  assert.throws(() => detectAudio(new Float32Array(0), 0), RangeError);
});

test('piano endpoints, stretched overtones and a missing fundamental resolve to one key', () => {
  for (const [key, params] of [[21, {}], [108, {}], [49, {stretch: .0005, tuning: 442}],
    [41, {partials: [0, 1, .75, .35, .2, .1]}]]) {
    const data = noise(new Float32Array(rate), .002);
    tone(data, 150, key, params);
    const events = detectAudio(data, rate);
    assert.deepEqual(events.map(a => a.pitches), [[key]]);
    assert.ok(Math.abs(events[0].time - 150) <= 12);
    assert.ok(events[0].confidence >= .4 && events[0].confidence <= 1);
  }
});

test('simultaneous notes share an attack, including small offsets', () => {
  const data = new Float32Array(rate);
  for (const [delay, key] of [[300, 48], [302, 55], [304, 64]]) tone(data, delay, key);
  const events = detectAudio(data, rate);
  assert.deepEqual(events.map(a => a.pitches), [[48, 55, 64]]);
  assert.ok(Math.abs(events[0].time - 300) <= 12);
});

test('repeated keys remain separate at 100 ms spacing', () => {
  const data = noise(new Float32Array(2 * rate), .001);
  for (let i = 0; i < 10; i++) tone(data, 100 + 100 * i, 69, {length: 95});
  const events = detectAudio(data, rate);
  assert.equal(events.length, 10);
  events.forEach((a, i) => {
    assert.deepEqual(a.pitches, [69]);
    assert.ok(Math.abs(a.time - 100 - 100 * i) <= 10);
  });
});

test('a short gap allows a soft repeat after an accent', () => {
  const data = noise(new Float32Array(2 * rate), .001);
  for (let i = 0; i < 7; i++) {
    tone(data, 75 + i * 250, 60, {length: 180, gain: i % 2 ? .05 : .14});
  }
  const events = detectAudio(data, rate);
  assert.equal(events.length, 7);
  events.forEach((a, i) => {
    assert.deepEqual(a.pitches, [60]);
    assert.ok(Math.abs(a.time - 75 - 250 * i) <= 10);
  });
});

test('a quieter attack survives a long ringing bass tone without duplicating it', () => {
  const data = noise(new Float32Array(2 * rate), .001);
  tone(data, 0, 40, {length: 1700, decay: .01});
  tone(data, 545, 61, {length: 940, gain: .01});
  const events = detectAudio(data, rate);
  assert.deepEqual(events.map(a => a.pitches), [[40], [61]]);
  assert.ok(events[0].time < 10 && Math.abs(events[1].time - 545) <= 12);
});

test('slightly detuned unison strings do not generate new attacks on every beat', () => {
  const data = noise(new Float32Array(3 * rate), .001);
  for (const tuning of [438, 441, 442.7]) tone(data, 150, 60, {tuning, gain: .04, length: 2100, decay: 1.5});
  assert.deepEqual(detectAudio(data, rate).map(a => a.pitches), [[60]]);
});

test('reports attack RMS in dBFS and monotonic progress while leaving samples unchanged', () => {
  const data = new Float32Array(3 * rate);
  tone(data, 250, 69, {partials: [1], gain: .2, decay: 0});
  tone(data, 1080, 69, {partials: [1], gain: .02, decay: 0});
  const snapshot = data.slice(), progress = [];
  const events = detectAudio(data, rate, fraction => progress.push(fraction));
  assert.equal(events.length, 2);
  assert.ok(Math.abs(events[0].level - 20 * Math.log10(.2 / Math.SQRT2)) < 1.5);
  assert.ok(Math.abs(events[0].level - events[1].level - 20) < 1);
  assert.deepEqual(data, snapshot);
  assert.equal(progress[0], 0);
  assert.equal(progress.at(-1), 1);
  assert.ok(progress.every((x, i) => !i || x > progress[i - 1]));
});

test('a short broad noise burst gets low confidence and no invented pitch', () => {
  const data = new Float32Array(rate);
  noise(data.subarray(4000, 4320), .1);
  const events = detectAudio(data, rate);
  assert.deepEqual(events.map(a => a.pitches), [[]]);
  assert.ok(events[0].confidence < .4);
});
