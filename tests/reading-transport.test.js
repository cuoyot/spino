import test from 'node:test';
import assert from 'node:assert/strict';
import { clockFor } from '../src/reading/flow.js';
import { cursorX, scoreLayout } from '../src/reading/notation-layout.js';
import { outputClock, scheduleStudy } from '../src/reading/transport.js';

const study = (meter, lengths) => ({
  meter, beats:lengths.reduce((a,b)=>a+b), bars:lengths.map(beats=>({ beats, events:[] })),
});

function device(sampleRate=48000, currentTime=7.123) {
  const sources=[];
  return {
    sampleRate,currentTime,sources,
    createBuffer(channels,length,rate){
      assert.equal(channels,1);
      assert.equal(rate,sampleRate);
      const data=new Float32Array(length);
      return {length,getChannelData:()=>data};
    },
    createBufferSource(){
      const node={
        connect(){},disconnect(){this.disconnected=true;},
        start(time,offset,duration){
          assert.equal(offset,0);
          this.time=time;
          this.frames=Math.round(duration*sampleRate);
          sources.push(this);
        },
        stop(){this.stopped=true;},
      };
      return node;
    }
  };
}

test('the continuous track has every attack on the absolute grid, including fractional periods', () => {
  for (const rate of [44100,48000,96000]) for (const bpm of [30,60,73,137,160]) {
    for (const score of [study('4/4',Array(32).fill(4)),study('3/4',[3,3]),study('6/8',[3,3]),study('4/4',[1,4,3])]) {
      const clock=clockFor(score,bpm);
      const context=device(rate);
      const track=scheduleStudy(context,clock,true);
      assert.equal(context.sources.length,1);
      const [source]=context.sources;
      const data=source.buffer.getChannelData(0);
      const total=clock.count + score.beats / clock.unit;
      const period=rate*clock.pulseMs/1000;
      const tail=Math.round(rate*.08);
      assert.equal(source.frames,Math.round((total-1)*period)+tail);
      assert.equal(source.loop,total>clock.perBar && Number.isInteger(period*clock.perBar));
      let previousEnergy;
      for(let i=0;i<total;i++){
        const step=i-clock.count;
        const frame=Math.round(i*period);
        assert.ok(Math.abs((source.time-track.start-step*60/bpm)*rate+frame)<=.500001);
        const j=source.loop?frame%data.length:frame;
        assert.equal(data[j],0);
        assert.ok(data[j+1]>0);
        const accent=(step+clock.pickup)%clock.perBar===0;
        // The brighter tail has more zero crossings, but the same energy.
        let energy=0, crossings=0;
        for(let k=j;k<j+tail;k++){
          energy+=data[k]**2;
          if(data[k]>0 && data[k-1]<=0)crossings++;
        }
        assert.equal(crossings>100,accent);
        assert.ok(energy>rate*.0004);
        if(previousEnergy)assert.ok(Math.abs(energy/previousEnergy-1)<.001);
        previousEnergy=energy;
      }
      track.stop();
      track.stop();
      assert.ok(source.stopped && source.disconnected);
    }
  }
});

test('muting preserves the count-in and live MIDI keeps its original time grid',()=>{
  const clock=clockFor(study('4/4',[4,4]),60);
  const c=device(48000,10);
  const muted=scheduleStudy(c,clock,false);
  assert.equal(c.sources[0].time,10.08);
  assert.equal(c.sources[0].frames,3.08*48000);
  assert.equal(muted.start,14.08);
  muted.stop();
  const silent=scheduleStudy(c,clock,false,9.98);
  assert.equal(silent.start,9.98);
  assert.equal(c.sources.length,1);
  const live=scheduleStudy(c,clock,true,9.98);
  assert.equal(live.start,9.98);
  assert.deepEqual(c.sources.slice(1).map(s=>s.time),[10,10.98]);
  live.stop();
  assert.ok(c.sources.every(s=>s.stopped && s.disconnected));
});

test('a late live start or allocation failure cleans up already scheduled audio',()=>{
  const clock=clockFor(study('4/4',[4]),60);
  const c=device(48000,10);
  assert.throws(()=>scheduleStudy(c,clock,true,8),/Missed audio start/);
  const allocate=c.createBuffer;
  c.createBuffer=(channels,length,rate)=>{
    if(length>rate)throw Error('device unavailable');
    return allocate(channels,length,rate);
  };
  assert.throws(()=>scheduleStudy(c,clock,true,10),/device unavailable/);
  assert.equal(c.sources.length,2);
  assert.ok(c.sources.every(s=>s.stopped && s.disconnected));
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

test('briefly missing or noisy output samples do not jump or freeze the reading clock',()=>{
  let stamp;
  const context={baseLatency:.005,getOutputTimestamp:()=>stamp};
  const read=outputClock(context);
  let previous;
  for(let frame=0;frame<60;frame++){
    const now=1000+frame*16;
    // The device renders 85 ms ahead but only reports 5 ms of latency.
    context.currentTime=(now+85)/1000;
    const noise=frame===32?80:frame===45?-80:0;
    stamp=frame>=2 && frame<27?{contextTime:0,performanceTime:0}
      :{contextTime:(now+noise)/1000,performanceTime:now};
    const position=read(now);
    if(frame<32)assert.equal(position,now);
    if(frame)assert.ok(Math.abs(position-previous-16)<2,`frame ${frame}: ${position-previous} ms`);
    previous=position;
  }
});

test('a stale output timestamp gives way to the render clock and recovers when output returns',()=>{
  let stamp={contextTime:1,performanceTime:1000};
  const context={baseLatency:.005,outputLatency:.01,getOutputTimestamp:()=>stamp};
  const read=outputClock(context);
  let position;
  for(let frame=0;frame<=320;frame++){
    const now=1000+frame*16;
    context.currentTime=(now+85)/1000;
    if(frame>160)stamp={contextTime:now/1000,performanceTime:now};
    const previous=position;
    position=read(now);
    if(frame)assert.ok(Math.abs(position-previous-16)<=3.01);
    if(frame===160)assert.ok(Math.abs(position-now-70)<.01);
    if(frame===320)assert.ok(Math.abs(position-now)<.01);
  }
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
