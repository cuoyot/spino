import test from 'node:test';
import assert from 'node:assert/strict';
import { createPdfPulseClock } from '../src/companion/pdf-pulse-clock.js';

// Mix only the audio already scheduled before each animation frame. A delayed
// callback cannot retroactively fill a silence or cancel a click we heard.
function player(t, rate, seconds = 20, drawMs = 0) {
  const audio = new Float32Array(seconds * rate), ticks = [], sources = [], frames = [];
  const callbacks = new Map(), origin = 7;
  let id = 0, cursor = 0, paintMs = 0;
  t.mock.method(performance, 'now', () => cursor * 1000 / rate + paintMs);
  globalThis.requestAnimationFrame = fn => { callbacks.set(++id, fn); return id; };
  globalThis.cancelAnimationFrame = key => callbacks.delete(key);
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const frame = when => Math.max(cursor, Math.round((when - origin) * rate));
  const context = {
    sampleRate: rate, destination: {}, get currentTime() { return origin + cursor / rate; },
    createGain() {
      return { gain: { value: 1 }, connect(to) { this.output = to; }, disconnect() { this.output = null; } };
    },
    createBuffer(channels, length, sampleRate) {
      assert.equal(channels, 1);
      assert.equal(sampleRate, rate);
      const data = new Float32Array(length);
      return { length, sampleRate, duration: length / rate, getChannelData: () => data };
    },
    createBufferSource() {
      return {
        connect(to) { this.output = to; },
        disconnect() { this.output = null; },
        start(when, offset = 0) {
          this.begin = frame(when);
          this.offset = Math.round(offset * rate);
          this.end = this.begin + this.buffer.length - this.offset;
          sources.push(this);
        },
        // A second Web Audio stop replaces a pending stop on the same node.
        stop(when = 0) { this.end = Math.min(this.begin + this.buffer.length - this.offset, frame(when)); },
      };
    },
  };
  const clock = createPdfPulseClock(context, tick => {
    ticks.push(tick);
    paintMs = drawMs;
  }, (...args) => frames.push(args));
  function advance(to, interval = 1 / 30) {
    const target = Math.round(to * rate);
    while (cursor < target) {
      const next = Math.min(target, cursor + Math.round(interval * rate));
      for (const source of sources) {
        if (source.end <= cursor || source.begin >= next || !source.output?.output) continue;
        const pcm = source.buffer.getChannelData(0);
        for (let i = Math.max(cursor, source.begin); i < Math.min(next, source.end); i++) {
          audio[i] += pcm[i - source.begin + source.offset] * source.output.gain.value;
        }
      }
      cursor = next;
      for (const source of sources) {
        if (source.end <= cursor && source.output) source.onended?.();
      }
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const run of pending) run(cursor * 1000 / rate);
      paintMs = 0;
    }
  }
  return { audio, ticks, frames, clock, advance, sources, callbacks };
}

function attacks(audio) {
  const frames = [];
  // At eight clicks per beat the tails touch. The envelope resets to zero
  // exactly once per attack and rises on the next sample.
  for (let i = 0; i + 1 < audio.length; i++) {
    if (audio[i] === 0 && audio[i + 1] > .0001) frames.push(i);
  }
  return frames;
}

// Only the tail changes pitch on an accented beat.
function isAccent(audio, start, rate) {
  let cycles = 0;
  // Even the shortest subdivision (240 BPM, eight per beat) lasts 31.25 ms.
  for (let i = start + Math.round(.021 * rate); i < start + .030 * rate; i++) {
    if (audio[i] > 0 && audio[i + 1] <= 0) cycles++;
  }
  return cycles > 11;
}

const settings = { pattern: [0, 1, 2], loop: true, countIn: 4, bpm: 136, subdivision: 1, volume: 1 };
const lead = .08;
for (const rate of [44100, 48000]) for (const bpm of [30,60,73,90,120,136,138,157,160,240]) for (const subdivision of [1,2,3,4,8]) {
  test(`PDF 3/8 at ${bpm} BPM, subdivision ${subdivision} and ${rate} Hz stays in phase across buffers`, t => {
    const period = 60 / bpm, beats = 36;
    const { audio, ticks, clock, advance, sources } = player(t, rate, Math.ceil(lead + (4 + beats) * period));
    clock.configure({ ...settings, bpm, subdivision });
    const queued = Math.max(...sources.map(s => s.end)) / rate - lead;
    assert.ok(queued >= 4 && queued <= 8, `queued ${queued} seconds`);
    advance(lead + (4 + beats) * period);
    clock.stop();
    assert.deepEqual(ticks.slice(0, 4).map(t => t.countIn), [4, 3, 2, 1]);
    const frames = attacks(audio);
    assert.equal(frames.length, 4 + beats * subdivision);
    frames.forEach((frame, i) => {
      const beat = i < 4 ? i : 4 + (i - 4) / subdivision;
      const expected = Math.round((lead + beat * period) * rate);
      assert.ok(Math.abs(frame - expected) <= 1, `attack ${i} at sample ${frame}, expected ${expected}`);
      const accent = i < 4 ? i === 0 : (i - 4) % (3 * subdivision) === 0;
      assert.equal(isAccent(audio, frame, rate), accent, `accent ${i}`);
    });
  });
}

test('a stalled animation skips stale highlights and rejoins the audio grid without replaying missed clicks', t => {
  const rate = 48000, period = 60 / settings.bpm;
  const { audio, ticks, frames, clock, advance } = player(t, rate);
  clock.configure({ ...settings, countIn: 0 });
  advance(lead + period / 2);
  advance(lead + 6.5 * period, 3);
  assert.deepEqual(ticks.map(t => t.index), [0, 6]);
  assert.equal(attacks(audio).length, 7);
  const [index, duration, elapsed, loop] = frames.at(-1);
  assert.equal(index, 6);
  assert.equal(duration, period * 1000);
  assert.ok(Math.abs(elapsed - duration / 2) <= 1000 / rate);
  assert.equal(loop, true);

  // Exceed the entire pre-rendered window and resume halfway through a beat.
  advance(lead + 30.5 * period, 12);
  advance(lead + 31.5 * period);
  clock.stop();
  assert.deepEqual(ticks.map(t => t.index), [0, 6, 30, 31]);
  const resumed = attacks(audio).filter(f => f >= (lead + 30.5 * period) * rate);
  assert.deepEqual(resumed, [Math.round((lead + 31 * period) * rate)]);
});

test('muting preserves the visual count and unmuting uses the existing beat grid', t => {
  const rate = 44100, period = 60 / settings.bpm;
  const { audio, ticks, clock, advance, callbacks } = player(t, rate, 5);
  clock.configure({ ...settings, volume: 0 });
  advance(lead + 1.5 * period);
  assert.ok(audio.every(v => v === 0));
  assert.deepEqual(ticks.map(t => t.countIn), [4, 3]);
  clock.adjust({ bpm: settings.bpm, subdivision: 1, volume: 1 });
  advance(lead + 5.5 * period);
  clock.stop();
  advance(5);
  assert.equal(callbacks.size, 0);
  assert.deepEqual(ticks.map(t => t.countIn ?? t.index), [4, 3, 2, 1, 0, 1]);
  assert.deepEqual(attacks(audio), [2, 3, 4, 5].map(i => Math.round((lead + i * period) * rate)));
});

test('tempo and subdivision changes during the count preserve the next beat and appended page', t => {
  const rate = 48000;
  const { audio, ticks, clock, advance, callbacks } = player(t, rate, 10);
  clock.configure({ ...settings, bpm: 120, pattern: [0, 1], loop: false });
  advance(lead + .25);
  clock.adjust({ bpm: 60, subdivision: 2, volume: 1 });
  clock.appendBeats([0, 1, 2]);
  advance(10);
  assert.equal(ticks.pop().ended, true);
  assert.deepEqual(ticks.map(t => t.countIn ?? t.index), [4, 3, 2, 1, 0, 1, 2, 3, 4]);
  assert.equal(callbacks.size, 0);
  const times = [0, .5, 1.5, 2.5, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8];
  assert.deepEqual(attacks(audio), times.map(t => Math.round((lead + t) * rate)));
  clock.stop();
});

test('a second tempo change just before a queued transition cannot extend a previous buffer', t => {
  const rate = 48000;
  const { audio, clock, advance } = player(t, rate, 2);
  clock.configure({ ...settings, bpm: 120, countIn: 0 });
  advance(lead + .2);
  clock.adjust({ bpm: 100, subdivision: 1, volume: 1 });
  advance(lead + .48);
  clock.adjust({ bpm: 150, subdivision: 1, volume: 1 });
  advance(lead + 1.8);
  clock.stop();
  assert.deepEqual(attacks(audio), [0, .5, 1.1, 1.5].map(t => Math.round((lead + t) * rate)));
  const peak = start => Math.max(...audio.subarray(start, start + rate * .01));
  assert.equal(peak(Math.round((lead + .5) * rate)), peak(Math.round(lead * rate)));
});

test('selecting another bar during the count changes the loop accent without repeating the count', t => {
  const rate = 48000;
  const { audio, ticks, clock, advance } = player(t, rate, 5);
  clock.configure({ ...settings, bpm: 120, loop: false });
  advance(lead + .65);
  clock.adjust({ pattern: [2, 0, 1], loop: true, bpm: 120, subdivision: 1, volume: 1 });
  advance(lead + 4.25);
  clock.stop();
  assert.deepEqual(ticks.map(t => t.countIn ?? t.index), [4, 3, 2, 1, 0, 1, 2, 3, 4]);
  assert.deepEqual(attacks(audio).map(f => isAccent(audio, f, rate)),
    [true, false, false, false, false, true, false, false, true]);
});

test('a slow page draw does not move the beat origin forward', t => {
  const { clock, advance, frames } = player(t, 48000, 2, 65);
  clock.configure({ ...settings, bpm: 120, countIn: 0 });
  advance(lead + .01, 1);
  assert.ok(Math.abs(frames.at(-1)[2] - 75) < .001);
  advance(lead + .1, 1);
  assert.ok(Math.abs(frames.at(-1)[2] - 100) < .001);
  clock.stop();
});

test('zero-rest Studio count-ins and full repeats follow the initial partial pass without a gap', t => {
  const rate = 48000, period = 60 / 157;
  const { audio, ticks, clock, advance } = player(t, rate);
  const repeat = { pattern: [0, 1, 2, 0, 1, 2], countIn: 4 };
  clock.configure({ ...settings, bpm: 157, pattern: [1, 2], loop: false, subdivision: 2, repeat });
  advance(lead + 4.5 * period);
  // A slow page turn straddles the restart. The next frame must show just
  // the current count, while the audio still includes every intervening beat.
  advance(lead + 7.5 * period, 2);
  assert.deepEqual(ticks.at(-1), { restart: true, countIn: 3 });
  advance(lead + 25.9 * period);
  clock.stop();
  const expected = [];
  for (let i = 0; i < 26; i++) {
    const count = i < 4 || (i >= 6 && (i - 6) % 10 < 4);
    expected.push(i);
    if (!count) expected.push(i + .5);
  }
  const frames = attacks(audio);
  assert.equal(frames.length, expected.length);
  for (const [i, beat] of expected.entries()) {
    assert.ok(Math.abs(frames[i] - Math.round((lead + beat * period) * rate)) <= 1, 'beat ' + beat);
    assert.equal(isAccent(audio, frames[i], rate), [0, 6, 10, 13, 16, 20, 23].includes(beat));
  }
  assert.deepEqual(ticks.slice(-10).map(t => t.countIn ?? t.index), [4, 3, 2, 1, 0, 1, 2, 3, 4, 5]);
});

test('enabling or removing Studio rest during playback cuts only future passes', t => {
  const rate = 44100;
  const { audio, ticks, clock, advance, callbacks } = player(t, rate, 8);
  clock.configure({ ...settings, bpm: 120, loop: false, countIn: 0 });
  advance(lead + .7);
  const repeat = { pattern: settings.pattern, countIn: 4 };
  clock.setRepeat(repeat);
  advance(lead + 2.8);
  clock.setRepeat(null);
  advance(7);
  assert.deepEqual(ticks.at(-1), { ended: true });
  assert.equal(callbacks.size, 0);
  assert.deepEqual(attacks(audio), Array.from({ length: 10 }, (_, i) => Math.round((lead + i / 2) * rate)));
  clock.stop();
});
