import test from 'node:test';
import assert from 'node:assert/strict';
import { startPracticePulse } from '../src/reading/transport.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} vs ${expected}`);

function practice({bpm = 60, beats = 4, sampleRate = 48000, enabled = true, countTo = 0,
  at = 1000, t0 = at + 150 + (beats-countTo)*60000/bpm, latency = 0} = {}) {
  const sources = [];
  const state = {t0, countTo};
  const context = {
    sampleRate, currentTime: 3, outputLatency: latency,
    createBuffer(channels, length) {
      const data = new Float32Array(length);
      return {length, getChannelData: () => data};
    },
    createBufferSource() {
      return {
        playbackRate: {}, connect() {}, disconnect() { this.disconnected = true; },
        start(time, offset) { Object.assign(this, {time, offset}); sources.push(this); },
        stop(time) { this.end = time; },
      };
    },
  };
  const clock = startPracticePulse(context, state, {bpm, beats, enabled}, at);
  return {context, clock, sources, state};
}

test('one continuous loop supplies count-in, exercise and page turns at every practice tempo', () => {
  for (const sampleRate of [44100, 48000]) for (const beats of [2,3,4]) {
    for (const bpm of [30,60,73,90,120,157,160]) {
      const {clock, sources, state} = practice({bpm, beats, sampleRate});
      const [source] = sources;
      close(source.time, 3.15);
      close(source.offset, 0);
      assert.equal(source.loop, true);
      close(source.buffer.length / (sampleRate * source.playbackRate.value), beats * 60/bpm);
      const first = state.t0;
      clock.countBar();
      close(state.t0 - first, beats*60000/bpm);
      assert.equal(sources.length, 1);
      clock.stop();
      assert.ok(source.disconnected);
    }
  }
});

test('rapid tempo changes replace one pending boundary, including a large acceleration', () => {
  const {clock, context, sources, state} = practice({bpm:30, at:1000, t0:1000});
  context.currentTime = 3.1;
  for (const bpm of [160, 157, 90, 120]) clock.tempo(bpm);
  close(sources[0].end, 5);
  for (const source of sources.slice(1,-1)) {
    close(source.time, 5);
    close(source.end, source.time);
  }
  close(sources.at(-1).time, 5);
  close(sources.at(-1).offset, .5);
  clock.sync(2999);
  assert.equal(state.period, 2000);
  clock.sync(3000);
  assert.equal(state.period, 500);
  close((3000 - state.t0) / state.period, 1);
  clock.stop();
  assert.ok(sources.every(source => source.disconnected));
});

test('after a delayed frame the playhead goes directly to the audible beat without queuing clicks', () => {
  const {clock, context, sources, state} = practice({t0:1000, latency:.1});
  context.currentTime = 3.5;
  clock.tempo(120);
  context.currentTime = 4.02;
  const now = state.now(2020);
  close(now, 1920);
  clock.sync(now);
  assert.equal(state.period, 1000);
  clock.tempo(60);
  close(sources[1].time, 4);
  close(sources[1].end, 4.5);
  close(sources[2].time, 4.5);
  context.currentTime = 7.6;
  clock.sync(state.now(5600));
  close((state.now(5600) - state.t0) / state.period, 5);
  assert.equal(sources.length, 3);
});

test('a change queued at a page boundary remains on the next count-in', () => {
  const {clock, context, state, sources} = practice({t0:1000});
  context.currentTime = 10.99;
  clock.tempo(120);
  clock.countBar();
  clock.sync(9000);
  close((9000 - state.t0) / state.period, 4);
  clock.sync(10000);
  close((10000 - state.t0) / state.period, 5);
  close(sources[1].time, 12);
  assert.equal(sources.length, 2);
});

test('a silent practice uses the same clock through count-in and tempo changes without creating a source', () => {
  const state = {t0:5150, countTo:0};
  const context = {currentTime:3};
  const clock = startPracticePulse(context, state, {bpm:60, beats:4, enabled:false, countInWhenMuted:false}, 1000);
  context.currentTime = 3.3;
  clock.tempo(120);
  context.currentTime = 4.15;
  clock.sync(state.now(2150));
  assert.equal(state.period,500);
  close((2150 - state.t0) / state.period,-3);
  clock.stop();
});

test('the standalone reader can keep only the count-in without restarting it after a seek or tempo change', () => {
  const {context, sources, clock} = practice({enabled:false});
  close(sources[0].end, 7.15);
  context.currentTime = 4;
  clock.tempo(120);
  close(sources[0].end, 4.15);
  close(sources[1].time, 4.15);
  close(sources[1].end, 5.65);
  context.currentTime = 6;
  clock.tempo(90);
  close(sources[1].end, 5.65);
  assert.equal(sources.length, 2);
  assert.equal(practice({enabled:false, t0:500}).sources.length, 0);
  const seek = practice({countTo:5.5});
  close(seek.sources[0].time, 3.65);
  close(seek.sources[0].offset, 2);
});
