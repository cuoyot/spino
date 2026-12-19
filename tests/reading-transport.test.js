import test from 'node:test';
import assert from 'node:assert/strict';
import { clockFor } from '../src/reading/flow.js';
import { cursorX, scoreLayout } from '../src/reading/notation-layout.js';
import { outputClock, scheduleStudy } from '../src/reading/transport.js';

const study = (meter, lengths) => ({
  meter, beats:lengths.reduce((a,b)=>a+b), bars:lengths.map(beats=>({ beats, events:[] })),
});

test('each count-in and pulse lies within half a sample of the absolute grid', () => {
  for (const sampleRate of [44100,48000,96000]) for (const bpm of [30,60,73,137,160]) {
    for (const score of [study('4/4',Array(32).fill(4)),study('3/4',[3,3]),study('6/8',[3,3]),study('4/4',[1,4,3])]) {
      const clock = clockFor(score,bpm);
      const calls = [];
      const track = scheduleStudy({currentTime:7.123,sampleRate},clock,true,(accent,time)=>{
        const call = { accent,time };
        calls.push(call);
        return {stop(){call.stopped=true;}};
      });
      assert.equal(calls.length,clock.count + score.beats / clock.unit);
      for (const [i,call] of calls.entries()) {
        const step=i-clock.count;
        assert.ok(Math.abs((call.time - track.start - step*60/bpm)*sampleRate) <= .500001);
        assert.equal(call.accent,(step+clock.pickup)%clock.perBar===0);
      }
      track.stop();
      assert.ok(calls.every(call=>call.stopped));
    }
  }
});

test('muting preserves the count-in, direct MIDI starts immediately, failed scheduling cancels earlier clicks',()=>{
  const context={currentTime:10,sampleRate:48000},clock=clockFor(study('4/4',[4]),60);
  const clicks=[];
  const click=(_,time)=>{clicks.push(time);return {stop(){clicks.pop();}};};
  scheduleStudy(context,clock,false,click).stop();
  assert.equal(clicks.length,0);
  const muted=scheduleStudy(context,clock,false,click);
  assert.deepEqual(clicks,[10.08,11.08,12.08,13.08]);
  muted.stop();
  const live=scheduleStudy(context,clock,true,click,10);
  assert.deepEqual(clicks,[10,11,12,13]);
  live.stop();
  assert.throws(()=>scheduleStudy(context,clock,true,(accent,t)=>{
    if(clicks.length===3)throw Error('device unavailable');
    return click(accent,t);
  }));
  assert.equal(clicks.length,0);
});

test('output timestamps interpolate delayed frames and never reverse the playhead',()=>{
  const context={currentTime:2.1,getOutputTimestamp:()=>({contextTime:2,performanceTime:3000})};
  const read=outputClock(context);
  assert.equal(read(3005),2005);
  assert.equal(read(3020),2020);
  context.currentTime=3.1;
  context.getOutputTimestamp=()=>({contextTime:3,performanceTime:4000});
  assert.equal(read(4020),3020);
  context.getOutputTimestamp=()=>({contextTime:2.95,performanceTime:4020});
  assert.equal(read(4021),3020);
  assert.equal(outputClock({currentTime:10,baseLatency:.01,outputLatency:.03})(9000),9960);
});

test('cursor crosses the barline at constant velocity between consecutive quarter notes',()=>{
  const {bars}=scoreLayout(study('4/4',[4,4,4,4]),{width:800,size:14});
  assert.equal(bars[0].row,bars[1].row);
  assert.notEqual(bars[1].row,bars[2].row);
  const stride=bars[0].runs[1].x-bars[0].runs[0].x;
  for(let i=0;i<420;i++){
    const beat=i/60;
    const x=cursorX(bars,bars[Math.floor(beat/4)],beat);
    assert.ok(Math.abs(x-bars[0].runs[0].x-stride*beat)<1e-8);
  }
  assert.equal(cursorX(bars,bars[1],8),bars[1].left+bars[1].width);
});
