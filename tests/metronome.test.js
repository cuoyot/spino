import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/metronome-processor.js', import.meta.url), 'utf8');
function processor(sampleRate, config) {
  const beats = [], scope = {sampleRate, currentFrame:0, AudioWorkletProcessor:class {constructor(){this.port={postMessage:value=>beats.push(value)}}}, registerProcessor(name, constructor){scope.Processor=constructor}};
  vm.createContext(scope); vm.runInContext(source, scope);
  const node = new scope.Processor({processorOptions:{config}});
  return {node,scope,beats};
}
test('free practice starts on the first rendered sample without a message round trip', () => {
  const {node, scope, beats} = processor(48000, {bpm:73, beats:4, startNow:true, subdivision:2});
  scope.currentFrame = 1280;
  const audio = new Float32Array(128);
  node.process([], [[audio]]);
  assert.ok(audio[1] > 0);
  assert.equal(beats.length, 1);
  assert.equal(beats[0].time, 1280 / 48000);
  assert.equal(beats[0].step, 0);
});
for (const rate of [44100,48000]) test(`audio-thread pulse has no accumulated drift at ${rate} Hz`, () => {
  const {node,scope,beats} = processor(rate), bpm=137, subdivision=4, origin=.017;
  node.port.onmessage({data:{bpm,subdivision,beats:7,origin,volume:.7}});
  // Render without dispatching any interface callbacks, using irregular quanta.
  let energy=0;
  while(scope.currentFrame<rate*60) {
    const out=new Float32Array(scope.currentFrame%3===0?128:256);
    node.process([],[[out]]); energy+=out.reduce((sum,value)=>sum+Math.abs(value),0);scope.currentFrame+=out.length;
  }
  assert.ok(energy>0);assert.ok(beats.length>500);
  for(let i=0;i<beats.length;i++) {
    assert.equal(beats[i].step,i);
    const expected=origin+i*60/bpm/subdivision;
    assert.ok(Math.abs(beats[i].time-expected)<=.51/rate,`${i}: audio sample differs from the beat grid`);
    assert.equal(beats[i].accent,i%(7*subdivision)===0);
  }
  node.port.onmessage({data:null});const out=new Float32Array(128);node.process([],[[out]]);assert.ok(out.every(v=>v===0));
});

test('visual and muted modes generate silence; count-in remains audible when exercise clicks are off',()=>{
  for(const volume of [0,1]) {
    const {node,scope,beats}=processor(48000);node.port.onmessage({data:{bpm:120,beats:4,origin:1,firstStep:-2,enabled:false,volume}});
    let before=0,after=0;
    for(;scope.currentFrame<96000;scope.currentFrame+=128){const out=new Float32Array(128);node.process([],[[out]]);const energy=out.reduce((n,v)=>n+Math.abs(v),0);if(scope.currentFrame<48000)before+=energy;else after+=energy;}
    assert.equal(after,0);assert.equal(before>0,volume>0);assert.deepEqual(beats.map(b=>b.step),[-2,-1,0,1]);
  }
});


test('late audio startup anchors free clicks and skips stale generated count-in beats',()=>{
 for(const startNow of [false,true]) {
  const {node,scope,beats}=processor(48000);
  node.port.onmessage({data:{bpm:60,beats:4,origin:.05,volume:1,startNow}});
  scope.currentFrame=8832;
  for(;scope.currentFrame<48000*3;scope.currentFrame+=128)node.process([],[[new Float32Array(128)]]);
  if(startNow){assert.equal(beats[0].time,8832/48000);assert.equal(beats[0].step,0)}
  else {assert.equal(beats[0].step,1);assert.ok(Math.abs(beats[0].time-1.05)<1/48000)}
  for(let i=1;i<beats.length;i++)assert.ok(Math.abs(beats[i].time-beats[i-1].time-1)<=1/48000);
 }
 const {node,scope,beats}=processor(48000);node.port.onmessage({data:{bpm:120,beats:4,origin:0}});node.process([],[[new Float32Array(128)]]);scope.currentFrame=96000;node.process([],[[new Float32Array(128)]]);
 assert.deepEqual(beats.map(b=>b.step),[0,4]);
});

test('PDF click follows changing meters, appends the next page, and stops after the last beat', () => {
  const {node, scope, beats} = processor(48000);
  node.port.onmessage({data: {startNow: true, origin: 0, bpm: 120, pattern: [0,1], subdivision: 8}});
  for (; scope.currentFrame < 48000*4; scope.currentFrame += 128) {
    if (scope.currentFrame === 128) node.port.onmessage({data: {appendBeats: [0,1,2,3]}});
    const out = new Float32Array(128);
    node.process([], [[out]]);
    if (scope.currentFrame > 144000) assert.ok(out.every(v => v === 0));
  }
  assert.equal(beats.pop().ended, true);
  assert.deepEqual(beats.map(b => b.time), [0,.5,1,1.5,2,2.5]);
  assert.deepEqual(beats.map(b => b.accent), [true,false,true,false,false,false]);
});

test('PDF bar loop retains accents and phase during tempo and subdivision changes', () => {
  const {node, scope, beats} = processor(48000);
  node.port.onmessage({data: {startNow: true, bpm: 120, pattern: [1,0], subdivision: 1, loop: true}});
  for (; scope.currentFrame < 48000*3; scope.currentFrame += 128) {
    if (scope.currentFrame === 128) node.port.onmessage({data:{settings:{bpm:60, subdivision:8, volume:0}}});
    const out = new Float32Array(128);
    node.process([], [[out]]);
    if (scope.currentFrame > 128) assert.ok(out.every(v => v === 0));
  }
  assert.deepEqual(beats.map(b => b.time), [0,.5,1.5,2.5]);
  assert.deepEqual(beats.map(b => b.beat), [1,0,1,0]);
  assert.deepEqual(beats.map(b => b.index), [0,1,2,3]);
});

function render({node, scope}, frames) {
  const audio = new Float32Array(frames);
  for (let offset = 0; offset < frames; offset += 128) {
    const out = audio.subarray(offset, offset + 128);
    node.process([], [[out]]);
    scope.currentFrame += out.length;
  }
  return audio;
}

test('a late start or resumed device keeps the click rounded to the current sample and skips older clicks', () => {
  for (const delayedStart of [true,false]) {
    const player = processor(48000), { node, scope, beats } = player;
    node.port.onmessage({data:{ origin:63.75 / 48000, bpm:120, beats:4 }});
    if (!delayedStart) render(player,128);
    scope.currentFrame = 48064;
    const audio = render(player,128);
    assert.ok(audio.some(v => v !== 0));
    assert.deepEqual(beats.map(b => b.step),delayedStart ? [2] : [0,2]);
    assert.equal(beats.at(-1).time,48064 / 48000);
  }
});

test('free tempo, meter and subdivision edits keep the next beat without repeating beat one', () => {
  const player = processor(48000), { node, beats } = player;
  node.port.onmessage({data:{ startNow:true, bpm:120, beats:4, subdivision:2 }});
  render(player,4800);
  node.port.onmessage({data:{settings:{ bpm:80, subdivision:4 }}});
  node.port.onmessage({data:{settings:{ bpm:60, subdivision:3, beats:3 }}});
  const audio = render(player,120000);
  const positions = [0,12000,24000,40000,56000,72000,88000,104000,120000];
  assert.deepEqual(beats.map(b => Math.round(b.time * 48000)),positions);
  assert.deepEqual(beats.map(b => b.beat),[0,0,1,1,1,2,2,2,0]);
  assert.deepEqual(beats.filter(b => b.accent).map(b => b.time),[0,2.5]);
  for (const position of positions.slice(1)) assert.ok(audio[position - 4800 + 1] > 0);
});

test('free volume changes neither restart nor re-round a fractional tempo grid', () => {
  const rate = 44100, bpm = 137, period = rate * 60 / bpm;
  const player = processor(rate), { node, beats } = player;
  node.port.onmessage({data:{ startNow:true, bpm, beats:4 }});
  render(player,128);
  for (let i=1;i<=16;i++) {
    const volume = i % 2;
    node.port.onmessage({data:{settings:{ volume, bpm, beats:4, subdivision:1 }}});
    const audio = render(player,Math.round(period));
    assert.equal(audio.some(v => v !== 0),!!volume);
    assert.equal(beats[i].time,Math.round(i*period) / rate);
  }
});

test('PDF count-in plays four whole clicks once before subdivided loops, or stays silent at zero volume', () => {
  for (const volume of [0, 1]) {
    const player = processor(48000), {node, scope, beats} = player;
    node.port.onmessage({data: {startNow: true, countIn: 4, bpm: 120, pattern: [1,0], subdivision: 8, loop: true, volume}});
    scope.currentFrame = 8832;
    const audio = render(player, 8 * 24000);
    assert.deepEqual(beats.slice(0, 4).map(b => b.countIn), [4,3,2,1]);
    assert.deepEqual(beats.slice(4).map(b => b.index), [0,1,2,3]);
    assert.deepEqual(beats.slice(4).map(b => b.beat), [1,0,1,0]);
    for (let i = 0; i < 8; i++) {
      assert.equal(beats[i].time, (8832 + i * 24000) / 48000);
      for (let j = 0; j < 8; j++) {
        const start = i * 24000 + j * 3000;
        const audible = audio.subarray(start, start + 3000).some(v => v !== 0);
        assert.equal(audible, volume > 0 && (i >= 4 || j === 0));
      }
    }
  }
});

test('PDF count-in keeps the next beat on time when adjusting tempo and appending music', () => {
  const player = processor(48000), {node, beats} = player;
  node.port.onmessage({data: {startNow: true, countIn: 4, bpm: 120, pattern: [0], subdivision: 8}});
  render(player, 12000);
  node.port.onmessage({data: {settings: {bpm: 60, subdivision: 2, volume: 1}}});
  node.port.onmessage({data: {appendBeats: [1]}});
  render(player, 6 * 48000);
  assert.equal(beats.pop().ended, true);
  assert.deepEqual(beats.map(b => b.time), [0,.5,1.5,2.5,3.5,4.5]);
  assert.deepEqual(beats.map(b => b.countIn ?? b.index), [4,3,2,1,0,1]);
  assert.equal(beats[4].step, 0);
});

test('choosing a new loop during the PDF count-in keeps the original four ticks', () => {
  const player = processor(48000), {node, beats} = player;
  node.port.onmessage({data: {startNow: true, countIn: 4, bpm: 120, pattern: [0,1]}});
  render(player, 36000);
  node.port.onmessage({data: {settings: {bpm: 120, subdivision: 8, volume: 1, pattern: [2,0], loop: true}}});
  render(player, 132000);
  assert.deepEqual(beats.map(b => b.time), [0,.5,1,1.5,2,2.5,3]);
  assert.deepEqual(beats.slice(0,4).map(b => b.countIn), [4,3,2,1]);
  assert.deepEqual(beats.slice(4).map(b => b.beat), [2,0,2]);
});

test('stopping a PDF count-in clears the active click and cancels playback', () => {
  const player = processor(48000), {node, beats} = player;
  node.port.onmessage({data: {startNow: true, countIn: 4, bpm: 120, pattern: [0]}});
  assert.ok(render(player, 128).some(v => v !== 0));
  node.port.onmessage({data: null});
  assert.ok(render(player, 3 * 48000).every(v => v === 0));
  assert.deepEqual(beats.map(b => b.countIn), [4]);
});

test('PDF 3/8 at 136 BPM keeps three beats per bar with one or two clicks per beat', () => {
  const rate = 48000, framesPerBeat = rate * 60 / 136;
  for (const subdivision of [1, 2]) {
    const player = processor(rate), {node, beats} = player;
    node.port.onmessage({data: {startNow: true, countIn: 4, bpm: 136, pattern: [0,1,2], subdivision, loop: true}});
    const audio = render(player, Math.round(7 * framesPerBeat) + 128);
    assert.deepEqual(beats.slice(0, 4).map(b => b.countIn), [4,3,2,1]);
    assert.deepEqual(beats.slice(4).map(b => b.beat), [0,1,2,0]);
    assert.ok(Math.abs(beats[7].time - beats[4].time - 180 / 136) <= 1 / rate);

    // Detect separate click attacks in the samples, including unreported subdivisions.
    const attacks = [];
    let lastLoud = -rate;
    for (let frame = 0; frame < audio.length; frame++) {
      if (Math.abs(audio[frame]) < .01) continue;
      if (frame - lastLoud > rate * .005) attacks.push(frame);
      lastLoud = frame;
    }
    assert.equal(attacks.length, 4 + 3 * subdivision + 1);
    attacks.forEach((frame, i) => {
      const beat = i < 4 ? i : 4 + (i - 4) / subdivision;
      assert.ok(Math.abs(frame - Math.round(beat * framesPerBeat)) <= 1, `Unexpected click time at beat ${beat}`);
    });
  }
});
