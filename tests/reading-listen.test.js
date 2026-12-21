import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../src/reading/player.js';
import { simulateNote } from '../src/midi.js';
import { generateStudy, variantsFor } from '../src/reading/studies.js';
import { clockFor } from '../src/reading/flow.js';

// Log just the fundamental of each held piano note. The other oscillators
// are harmonics and any metronome clicks would have no triangle oscillator.
const notes = [];
let clicks = 0;
class FakeContext extends EventTarget {
  state = 'running';
  sampleRate = 48000;
  get currentTime() { return performance.now()/1000; }
  connect(node) { return node; }
  createBuffer(_, length) {return {length,getChannelData:()=>new Float32Array(length)};}
  createBufferSource() {return {connect(){},disconnect(){},start(){clicks++;},stop(){}};}
  createBiquadFilter() { return {frequency:{},connect:this.connect}; }
  createGain() {
    return {disconnect(){},gain:{setValueAtTime(){}, exponentialRampToValueAtTime(){}, setTargetAtTime(){}, cancelScheduledValues(){}},connect:this.connect};
  }
  createOscillator() {
    return {
      frequency:{}, connect:this.connect,
      start(when) {
        if (!this.type) clicks++;
        if (this.type !== 'triangle') return;
        const midi = Math.round(69 + 12 * Math.log2(this.frequency.value/440));
        this.note = {midi, at:Math.round(when*1000)};
        notes.push(this.note);
      },
      stop(when) {
        if (!this.note) return;
        if (when === undefined) this.note.cancelled = true;
        else this.note.released = Math.round(when*1000)-150;
      },
    };
  }
}

function setup(t) {
  let now=0, tick=null;
  notes.length=0;
  clicks=0;
  globalThis.window={AudioContext:FakeContext};
  t.mock.method(performance,'now',()=>now);
  globalThis.requestAnimationFrame=fn=>{tick=fn;return 1;};
  globalThis.cancelAnimationFrame=()=>{tick=null;};
  t.after(()=>{delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame;});
  t.mock.method(globalThis,'setTimeout',()=>0); // Safety releases in holdNote.
  const beats=[], ended=[], takes=[];
  const player=createPlayer({
    onBeat:(beat,count)=>beats.push([beat,count]),
    onEnd:events=>takes.push(events),
    onInterrupt:()=>assert.fail('Preview triggered an assessment interruption'),
    onListenEnd:reason=>ended.push(reason),
  });
  t.after(()=>{player.destroy();delete globalThis.window;});
  return {player,beats,ended,takes,advance:ms=>{now+=ms;tick?.();}};
}

test('listen uses compound pulses, both hands, chords, rests and ties without accepting input', t=>{
  const {player,beats,ended,takes,advance}=setup(t);
  const study={meter:'6/8',beats:6,windows:{R:['C4','G4'],L:['C3','G3']},bars:[
    {beats:3,events:[
      {hand:'R',at:0,notes:['E4','G4'],dur:.5},
      {hand:'L',at:0,notes:['C3'],dur:3},
      {hand:'R',at:.5,notes:[],dur:1},
      {hand:'R',at:1.5,notes:['D4'],dur:1.5,tieOut:true},
    ]},
    {beats:3,events:[
      {hand:'L',at:0,notes:['G3'],dur:3},
      {hand:'R',at:0,notes:['D4'],dur:1.5,tieIn:true},
      {hand:'R',at:1.5,notes:['C4'],dur:1.5},
    ]},
  ]};
  assert.ok(player.listen(study,100));
  assert.ok(player.listening && player.playing);
  player.press(null,1);
  simulateNote(69);
  advance(80);
  for(let i=0;i<12;i++)advance(200);
  assert.deepEqual(notes.map(({midi,at,released})=>({midi,at:at-80,released:released-80})),[
    {midi:64,at:0,released:200},{midi:67,at:0,released:200},{midi:48,at:0,released:1200},
    {midi:62,at:600,released:1800},{midi:55,at:1200,released:2400},{midi:60,at:1800,released:2400},
  ]);
  assert.deepEqual(beats[3],[1.5,0]);
  assert.equal(clicks,0);
  assert.deepEqual(ended,[undefined]);
  assert.deepEqual(takes,[]);
  assert.ok(!player.listening && !player.playing);
  assert.deepEqual(player.stop(),[]);
});

test('preview cancellation and teardown release future notes, a delayed frame keeps playing', t=>{
  const {player,ended,takes,advance}=setup(t);
  const study=generateStudy(1,326);
  player.listen(study,60);
  advance(100);
  player.stop();
  advance(1500);
  assert.ok(notes.length>1);
  assert.ok(notes.every(note=>note.cancelled));
  assert.deepEqual(ended,[]);
  player.listen(study,60);
  advance(850);
  assert.deepEqual(ended,[]);
  assert.ok(player.playing);
  player.listen(study,60);
  player.destroy();
  advance(8000);
  assert.ok(notes.every(note=>note.released!==undefined));
  assert.deepEqual(ended,[]);
  assert.deepEqual(takes,[]);
});

test('normal practice still records MIDI after interrupting a preview', t=>{
  const {player,ended,takes,advance}=setup(t);
  const study=generateStudy(1,812);
  player.listen(study,120);
  player.play(study,120,'midi',false);
  assert.ok(player.playing && !player.listening);
  for(let i=0;i<4;i++)advance(500);
  advance(80);
  simulateNote(60);
  advance(250);
  simulateNote(60,false);
  for(let i=0;i<8;i++)advance(500);
  assert.deepEqual(takes,[[{midi:60,time:0,duration:250}]]);
  assert.ok(clicks>0);
  assert.deepEqual(ended,[]);
});

test('all generated lesson variants play one attack per untied pitch', t=>{
  const {player,takes,advance,ended}=setup(t);
  let count=0;
  for(let level=1;level<=28;level++)for(const variant of variantsFor(level)){
    const study=generateStudy(level,4100+level,{variant});
    const {duration}=clockFor(study,120);
    const expected=study.bars.flatMap(b=>b.events).reduce((sum,e)=>sum+(e.tieIn?0:e.notes.length),0);
    notes.length=0;
    assert.ok(player.listen(study,120));
    advance(80);
    for(let ms=0;ms<duration;ms+=50)advance(50);
    assert.equal(notes.length,expected,variant);
    assert.ok(notes.every(n=>n.released>n.at));
    assert.equal(ended.length,++count);
  }
  assert.deepEqual(takes,[]);
  assert.equal(clicks,0);
});

test('a late frame during MIDI practice preserves the clock and the take', t=>{
  const {player,advance,takes}=setup(t);
  player.play({meter:'4/4',beats:4,bars:[{beats:4}]},60,'midi',false);
  advance(4080);
  simulateNote(60);
  advance(1000);
  simulateNote(62);
  assert.ok(player.playing);
  advance(3100);
  assert.deepEqual(takes[0].map(e=>[e.midi,e.time]),[[60,0],[62,1000]]);
  assert.equal(player.playing,false);
});

test('a MIDI key can start the clock and counts once, including a chord at zero', t=>{
  const {player,advance,takes}=setup(t);
  const study={meter:'4/4',beats:4,bars:[{beats:4}]};
  player.play(study,60,'midi',false,60);
  simulateNote(64);
  advance(500);
  simulateNote(60,false);
  advance(500);
  simulateNote(62);
  advance(3100);
  assert.deepEqual(takes[0].map(e=>[e.midi,e.time]),[[60,0],[64,0],[62,1000]]);
  assert.equal(takes[0][0].duration,500);
});
