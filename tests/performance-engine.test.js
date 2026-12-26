import assert from 'node:assert/strict';
import test from 'node:test';
import { parseScore } from '../src/companion/musicxml-analysis.js';
import { readMusicXML } from '../src/companion/musicxml-document.js';
import { comparePerformance } from '../src/companion/performance-engine.js';
import { detectAudio } from '../src/companion/take-audio.js';
import { encodeMidi } from '../src/companion/midi-recording.js';
import { midiAttacks } from '../src/companion/take-metrics.js';
import { mxlFixture } from './musicxml-fixture.js';

const note = step => '<note><pitch><step>'+step+'</step><octave>4</octave></pitch><duration>1</duration></note>';
const notes = letters => [...letters].map(note).join('');
const barline = (side, body) => '<barline location="'+side+'">'+body+'</barline>';
const start = barline('left','<repeat direction="forward"/>');
const backward = n => '<repeat direction="backward"'+(n?' times="'+n+'"':'')+'/>';
const back = barline('right',backward());
const ending = (n,type) => '<ending number="'+n+'" type="'+type+'"/>';
const bracket = (n,letters,last=false) => barline('left',ending(n,'start'))+notes(letters)+
  barline('right',ending(n,last?'discontinue':'stop')+(last?'':backward()));
function reference(bars) {
  return parseScore('<score-partwise><part-list><score-part id="P"><part-name>Piano</part-name></score-part></part-list><part id="P">'+
    bars.map((bar,i)=>'<measure number="'+(i+1)+'">'+(i?'':'<attributes><divisions>1</divisions></attributes>')+bar+'</measure>').join('')+
    '</part></score-partwise>');
}
const take=(keys,step=500)=>keys.map((p,i)=>({time:i*step+430,pitches:Array.isArray(p)?p:[p],confidence:1}));
const checkOrder=(bars,order)=>assert.deepEqual(comparePerformance(reference(bars),take([60,62,64])).order,order);

test('implicit and explicit repeats, counts and nested sections expand in performance order',()=>{
  checkOrder([notes('C'),notes('D')+back,notes('E'),notes('F')+back],[0,1,0,1,2,3,2,3]);
  checkOrder([notes('C'),start+notes('D'),notes('E')+barline('right',backward(3)),notes('F')],[0,1,2,1,2,1,2,3]);
  checkOrder([start+notes('C'),start+notes('D')+back,notes('E')+back],[0,1,1,2,0,1,1,2]);
  checkOrder([notes('C')+barline('right','<repeat direction="forward"/>'),notes('D'),notes('E'),
    barline('left',backward())+notes('F')],[0,1,2,1,2,3]);
});

test('first and second endings, shared numbered brackets, multiple spans and discontinue',()=>{
  checkOrder([notes('C'),start+notes('D'),bracket(1,'E'),bracket(2,'F',true),notes('G')],[0,1,2,1,3,4]);
  checkOrder([notes('C'),bracket('1, 2','D'),bracket(3,'E',true),notes('F')],[0,1,0,1,0,2,3]);
  checkOrder([start+notes('C'),bracket(1,'D'),bracket(2,'E'),bracket(3,'F',true)],[0,1,0,2,0,3]);
  checkOrder([start+notes('C'),barline('left',ending(1,'start'))+notes('D'),
    notes('E')+barline('right',ending(1,'stop')+backward()),bracket(2,'F',true)],[0,1,2,0,3]);
});

test('visits distinguish errors the second time and preserve written MusicXML anchors',()=>{
  const score=reference([start+notes('CD'),bracket(1,'E'),bracket(2,'F',true)]);
  const performance=take([60,62,64,60,63,65]);
  const r=comparePerformance(score,performance);
  assert.deepEqual(r.order,[0,1,0,2]);
  assert.equal(r.wrong,1);
  assert.equal(r.correct,5);
  assert.equal(r.score,88);
  assert.deepEqual(r.events.find(e=>e.kind==='wrong'),{
    part:'P',measure:0,visit:2,noteIndex:1,staff:1,voice:'1',onset:1,
    pitch:62,step:'D',alter:0,octave:4,played:63,delta:0,kind:'wrong',time:2430,timing:'ok'
  });
  const linear=comparePerformance(score,take([60,62,64,65]),{repeats:false});
  assert.deepEqual(linear.order,[0,1,2]);
  assert.equal(linear.score,100);
});

test('an omitted repeat never earns full credit and the following bar still matches',()=>{
  const score=reference([start+notes('CD'),notes('EF')+back,notes('GA')]);
  const r=comparePerformance(score,take([60,62,64,65,67,69]));
  assert.equal(r.correct,6);
  assert.equal(r.missing,4);
  assert.equal(r.wrong,0);
  assert.ok(r.score>0 && r.score<80);
  assert.deepEqual(r.events.filter(e=>e.kind==='missing').map(e=>e.visit),[2,2,2,2]);
  assert.equal(r.events.at(-1).kind,'correct');
});

test('one whole bar skipped only on the second visit remains visible as missing before ending two',()=>{
  const score=reference([start+notes('CD'),notes('EF'),bracket(1,'GA'),bracket(2,'BA',true)]);
  const r=comparePerformance(score,take([60,62,64,65,67,69,60,62,71,69]));
  assert.deepEqual(r.order,[0,1,2,0,1,3]);
  assert.deepEqual(r.events.filter(e=>e.kind==='missing').map(e=>[e.measure,e.visit,e.pitch,e.time]),
    [[1,2,64,null],[1,2,65,null]]);
  assert.equal(r.events.filter(e=>e.measure===1 && e.visit===1 && e.kind==='correct').length,2);
  assert.equal(r.events.filter(e=>e.measure===3 && e.kind==='correct').length,2);
  assert.equal(r.score,88);
});

test('partial repeats and unsupported navigation fail closed, literal mode remains available',()=>{
  const input=take([60,62,64]);
  const run=(bars,options)=>comparePerformance(reference(bars),input,options);
  assert.throws(()=>run([start+notes('CD'),notes('EF')+back],{start:1}),/^Error: repeats$/);
  assert.throws(()=>run([start+notes('CD'),notes('EF')+back],{end:0}),/^Error: repeats$/);
  assert.throws(()=>run([notes('CD'),bracket(1,'EF'),bracket(3,'GA',true)]),/^Error: repeats$/);
  assert.throws(()=>run([notes('CD'),barline('left',ending(1,'start'))+notes('EF')+back]),/^Error: repeats$/);
  assert.throws(()=>run([notes('CDE')+barline('right',backward(10000))]),/^Error: repeats$/);
  for (const jump of ['<sound dacapo="yes"/>','<sound dalsegno="s"/>','<direction-type><words>D.C. al Fine</words></direction-type>',
    '<direction-type><words>Dal Segno al Coda</words></direction-type>','<direction-type><words>D.S. al Fine</words></direction-type>']) {
    const bars=[notes('CDE')+'<direction>'+jump+'</direction>'];
    assert.throws(()=>run(bars),/^Error: unsupported$/);
    assert.equal(run(bars,{repeats:false}).score,100);
  }
});

test('actual MXL part selection, pickup, tied continuation, tuplets and staff changes',()=>{
  const {xml}=readMusicXML(mxlFixture(),'mxl');
  const score=parseScore(xml);
  const a=take([[60,48],[66,50],67,69,71,72,72]);
  [0,1,6,7,7+1/3,7+2/3,8].forEach((q,i)=>a[i].time=151+q*625);
  const r=comparePerformance(score,a,{partIds:['P'],start:0,end:2});
  assert.equal(r.expected,9);
  assert.equal(r.paired,7);
  assert.equal(r.score,100);
  assert.equal(r.bpm,96);
  assert.equal(r.events.filter(e=>e.pitch===66).length,1);
  assert.equal(r.events.find(e=>e.pitch===67).staff,2);
  assert.equal(r.events.filter(e=>e.measure===2)[0].noteIndex,1);
});

test('a rest, a grace note, a cue and a notated unison cannot create missing keys',()=>{
  const one=notes('C')+'<note><rest/><duration>1</duration></note>'+
    '<note><grace/><pitch><step>A</step><octave>4</octave></pitch></note>'+notes('D')+
    note('D').replace('<note>','<note><chord/>')+note('E').replace('<note>','<note><cue/>')+notes('F');
  const a=take([60,62,65]); a[1].time+=500; a[2].time+=1000;
  const r=comparePerformance(reference([one]),a);
  assert.equal(r.expected,3);
  assert.equal(r.score,100);
});

test('real MIDI stream groups chord timings, preserving note offsets and matching pitches before substitutions',async()=>{
  const bar=notes('C')+note('E').replace('<note>','<note><chord/>')+
    note('G').replace('<note>','<note><chord/>')+notes('DEF');
  const events=[[59,0],[67,10],[64,22],[62,500],[65,810],[64,1000],[65,1500]].flatMap(([p,t])=>[
    {time:t,data:[144,p,80]}, {time:t+150,data:[128,p,0]}
  ]);
  const input=midiAttacks(await encodeMidi(events,2000).arrayBuffer());
  const r=comparePerformance(reference([bar]),input,{bpm:120,source:'midi'});
  assert.equal(r.wrong,1);
  assert.equal(r.missing,0);
  assert.equal(r.extra,1);
  assert.equal(r.correct,5);
  assert.equal(r.paired,4);
  assert.equal(r.onTime,4);
  assert.equal(r.score,80);
  assert.equal(r.events.find(e=>e.pitch===64).delta,22);
  assert.equal(r.events.find(e=>e.kind==='extra').pitch,null);
  assert.equal(r.events.find(e=>e.kind==='wrong').played,59);
});

test('tempo follows the score rather than a stream of eighth notes, with signed timing',()=>{
  const score=reference(['<attributes><divisions>2</divisions></attributes>'+notes('CDEFGABAGFED')]);
  const input=take([60,62,64,65,67,69,71,69,67,65,64,62],300);
  input[1].time-=82;
  input[9].time+=85;
  const r=comparePerformance(score,input);
  assert.equal(r.bpm,100);
  assert.equal(r.toleranceMs,60);
  assert.equal(r.early,1);
  assert.equal(r.late,1);
  assert.equal(r.events[1].delta,-82);
  assert.equal(r.events[9].delta,85);
  assert.equal(r.score,95);
});

test('a local tempo change differs from a fixed click reference',()=>{
  const bar=notes('CDEFGABAGFED');
  const score=reference([bar,bar]);
  const input=take(Array(2).fill([60,62,64,65,67,69,71,69,67,65,64,62]).flat());
  for(let i=12;i<input.length;i++)input[i].time+=(i-12)*60;
  const flexible=comparePerformance(score,input);
  const fixed=comparePerformance(score,input,{bpm:120});
  assert.equal(fixed.late,11);
  assert.ok(flexible.late+flexible.early<fixed.late);
  assert.equal(flexible.correct,24);
  assert.equal(fixed.correct,24);
});

test('real audio detector on synthetic piano harmonics with omission, extra note and substitution',()=>{
  const rate=16000,pcm=new Float32Array(5*rate);
  for(const [key,ms] of [[60,200],[62,700],[65,1200],[65,1700],[71,1980],[67,2200],[71,3200],[69,3700]]){
    const freq=440*2**((key-69)/12);
    for(let i=0;i<rate*.18;i++){
      const t=i/rate, a=2*Math.PI*freq*t;
      pcm[ms*16+i]=.25*Math.min(1,t*400)*Math.exp(-14*t)*(Math.sin(a)+.32*Math.sin(2*a)+.24*Math.sin(3*a));
    }
  }
  const r=comparePerformance(reference([notes('CDEF'),notes('GABA')]),detectAudio(pcm,rate),{source:'audio',bpm:120});
  assert.equal(r.correct,6);
  assert.equal(r.extra,1);
  assert.equal(r.missing,1);
  assert.equal(r.wrong,1);
  assert.equal(r.paired,7);
  assert.equal(r.events.find(e=>e.kind==='wrong').pitch,64);
  assert.equal(r.events.find(e=>e.kind==='missing').pitch,69);
  assert.equal(r.events.at(-1).kind,'correct');
});

test('low confidence, unrelated performances and insufficient evidence never receive a numeric grade',()=>{
  const score=reference([notes('CDEFG')]), seen=take([60,62,64,65,67]);
  seen[2].confidence=.28;
  const r=comparePerformance(score,seen,{source:'audio'});
  assert.equal(r.uncertain,1);
  assert.equal(r.evaluated,4);
  assert.equal(r.paired,4);
  assert.equal(r.wrong,0);
  seen[4].confidence=.2;
  assert.equal(comparePerformance(score,seen,{source:'audio'}).reason,'confidence');
  assert.equal(comparePerformance(score,take([72,74,78,79,80])).score,null);
  assert.equal(comparePerformance(reference([notes('C')]),take([60])).reason,'short');
  assert.throws(()=>comparePerformance(score,[]),/^Error: empty$/);
  assert.throws(()=>comparePerformance(score,seen,{partIds:['?']}),/^Error: range$/);
  assert.throws(()=>comparePerformance(score,seen,{bpm:0}),/^Error: range$/);
  assert.throws(()=>comparePerformance(score,Array(12001)),/^Error: limit$/);
});
