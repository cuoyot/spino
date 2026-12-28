import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../src/reading/player.js';
import { ac } from '../src/audio.js';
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

function setup(t, { nativeMidi = false } = {}) {
  let now=0, tick=null;
  notes.length=0;
  clicks=0;
  globalThis.window={AudioContext:FakeContext};
  t.mock.method(performance,'now',()=>now);
  globalThis.requestAnimationFrame=fn=>{tick=fn;return 1;};
  globalThis.cancelAnimationFrame=()=>{tick=null;};
  t.mock.method(globalThis,'setTimeout',()=>0); // Safety releases in holdNote.
  const beats=[], ended=[], takes=[], inputs=[];
  const player=createPlayer({
    nativeMidi,
    onBeat:(beat,count)=>beats.push([beat,count]),
    onEnd:events=>takes.push(events),
    onInput:(midi,pos)=>inputs.push([midi,pos]),
    onInterrupt:()=>assert.fail('Preview triggered an assessment interruption'),
    onListenEnd:reason=>ended.push(reason),
  });
  t.after(()=>{
    player.destroy();
    delete globalThis.window;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  return {player,beats,ended,takes,inputs,advance:ms=>{now+=ms;tick?.();}};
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

const openingBar={meter:'4/4',beats:4,bars:[{beats:4}]};
test('a MIDI start counts a full bar and ignores all keys until the first performed chord', t=>{
  const {player,advance,takes,inputs,beats}=setup(t);
  player.play(openingBar,60,'midi',false,{timestamp:0,received:0});
  simulateNote(64);
  advance(80);
  advance(1000);
  simulateNote(64,false);
  advance(1000);
  simulateNote(67);
  advance(1000);
  advance(999);
  simulateNote(62);
  assert.deepEqual(inputs,[]);
  assert.deepEqual(beats.slice(1,5),[[-4,1],[-3,2],[-2,3],[-1,4]]);
  advance(1);
  simulateNote(60);
  simulateNote(64);
  advance(500);
  simulateNote(60,false);
  advance(500);
  simulateNote(62);
  advance(3100);
  assert.deepEqual(inputs,[[60,0],[64,0],[62,1]]);
  assert.deepEqual(takes[0].map(e=>[e.midi,e.time]),[[60,0],[64,0],[62,1000]]);
  assert.equal(takes[0][0].duration,500);
});

test('a pickup counts one whole bar in phase before entering on beat four',t=>{
  const {player,advance,beats}=setup(t);
  player.play({meter:'4/4',beats:5,bars:[{beats:1},{beats:4}]},60,'manual',true);
  advance(80);
  for(let i=0;i<4;i++)advance(1000);
  assert.deepEqual(beats.slice(1),[[-4,4],[-3,1],[-2,2],[-1,3],[0,0]]);
});

test('notebook save and audio resume delays do not eat into the count-in', async t=>{
  const {player,advance,takes,beats}=setup(t);
  const context=ac(false);
  let resume;
  context.state='suspended';
  context.resume=()=>new Promise(resolve=>{resume=()=>{context.state='running';resolve();};});
  t.after(()=>{context.state='running';delete context.resume;});
  advance(170);
  simulateNote(64,true,120);
  const start=player.play(openingBar,60,'midi',true,{timestamp:100,received:130});
  advance(130);
  simulateNote(67,true,210);
  simulateNote(64,false,260);
  resume();
  await start;
  advance(80);
  assert.deepEqual(beats.at(-1),[-4,1]);
  advance(4030);
  simulateNote(62,true,4370); // Delayed receipt of an early press.
  simulateNote(60,true,4380);
  advance(4100);
  assert.deepEqual(takes[0],[{midi:60,time:0}]);
});

test('a cancelled count-in cannot leak a key or shorten a retry', t=>{
  const {player,advance,beats}=setup(t);
  player.play(openingBar,60,'midi',false);
  simulateNote(64);
  advance(3050);
  assert.deepEqual(player.stop(),[]);
  advance(50);
  player.play(openingBar,60,'midi',false);
  advance(80);
  assert.deepEqual(beats.at(-1),[-4,1]);
  advance(4000);
  simulateNote(60);
  assert.deepEqual(player.stop(),[{midi:60,time:0}]);
});

test('Android timestamp deltas survive the count-in and fall back on reset or missing timestamps', t=>{
  const {player,advance}=setup(t,{nativeMidi:true});
  const epoch=87654321;
  advance(1000);
  const trigger={timestamp:epoch, received:1000};
  advance(200);
  player.play(openingBar,60,'midi',false,trigger);
  advance(4100);
  simulateNote(67,true,epoch+4270);
  simulateNote(64,true,epoch+4280);
  advance(900);
  simulateNote(64,false,epoch+5180);
  advance(200);
  simulateNote(62,true,epoch+5100);
  advance(700);
  simulateNote(60,true,Date.now());
  assert.deepEqual(player.stop(),[
    {midi:64,time:0,duration:900}, {midi:62,time:1120}, {midi:60,time:1820},
  ]);
  player.play(openingBar,60,'midi',false);
  advance(4080);
  simulateNote(60,true,null);
  advance(100);
  simulateNote(60,false,null);
  assert.deepEqual(player.stop(),[{midi:60,time:0,duration:100}]);
});

test('sign examples demonstrate expression, held notes, measured tremolo and actual return visits', async t=>{
  const {courseStudy}=await import('../src/reading/course.js');
  const {player}=setup(t);
  const play=seed=>{
    const cues=[];
    assert.ok(player.listen(courseStudy(seed),60,(key,gain,duration,start)=>{
      cues.push({key,gain,duration,at:Math.round((start-.08)*1000)});
      return {stop(){}};
    }));
    player.stop();
    return cues;
  };
  const dynamics=play(-9101);
  assert.ok(dynamics[0].gain<dynamics[4].gain);
  assert.deepEqual(play(-9102).map(c=>c.key),[64,65,67,64,67,65,64,64,64,65,67,64,67,65,64,64]);
  assert.ok(play(-9103)[1].duration<1);
  assert.deepEqual(play(-9104).map(c=>c.gain),[.12,.18,.24,.30]);
  assert.ok(play(-9105)[2].gain>play(-9105)[3].gain);
  assert.ok(play(-9107)[0].duration>1);
  assert.deepEqual(play(-9110).map(c=>c.duration),[4,3,2,1]);
  assert.deepEqual(play(-9111).map(c=>c.at),[0,1000,2000,4000]);
  assert.deepEqual(play(-9112).map(c=>c.at),[0,500,1000,2000,3000,4000,4500,5000,6000,7000]);
});
