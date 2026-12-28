import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

test('a late MIDI connection enables automatic grading and the count-in survives blocked UI', {timeout:45000}, async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es-ES'});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.tracks=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(at,offset,duration){
      if(this.context instanceof AudioContext && duration>15){
        window.audio=this.context;
        tracks.push({at,offset,duration,buffer:this.buffer,loop:this.loop});
      }
      return start.apply(this,arguments);
    };
  `});
  await send('Page.navigate',{url});
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65});
  const result=await evaluate(`(async()=>{
    const wait=async selector=>{
      for(let i=0;i<1300;i++){
        const node=document.querySelector(selector);
        if(node)return node;
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      throw Error(selector);
    };
    (await wait('.cp-nav [data-action=practice]')).click();
    (await wait('[data-action=reading-path]')).click();
    if((await wait('#rp-nav')).hidden){
      (await wait('[data-rp=map]')).click();
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    (await wait('[data-rp=checkLevel]')).click();
    await wait('.cp-session [data-session-clock]');
    await new Promise(resolve=>requestAnimationFrame(resolve));
    (await wait('[data-rp=prepare]')).click();
    await wait('[data-rp=help]');
    (await wait('[data-rp=done]')).click();
    __sr.midi.simulateDevices(['USB test']);
    await wait('.rp-midi');
    const play=document.querySelector('[data-rp=play]');
    const label=play.textContent;
    const score=document.querySelector('.reading-staves svg').getAttribute('aria-label');
    const notes=Array.from(score.matchAll(/(Do|Re|Mi)4/g),m=>({Do:60,Re:62,Mi:64}[m[1]]));
    play.click();
    for(let i=0;i<100 && !tracks.length;i++)await new Promise(r=>setTimeout(r,10));
    const track=tracks[0];
    // Simulate the player hearing the downbeat. The render clock can be
    // ahead of audible output, when MIDI input would still be ignored.
    const stamp=audio.getOutputTimestamp();
    const audible=stamp.performanceTime>0
      ? stamp.contextTime+(performance.now()-stamp.performanceTime)/1000
      : audio.currentTime-audio.baseLatency-(audio.outputLatency||0);
    notes.forEach((key,i)=>{
      const delay=(track.at+4+i-audible)*1000+80;
      setTimeout(()=>__sr.midi.simulateNote(key),delay);
      setTimeout(()=>__sr.midi.simulateNote(key,false),delay+400);
    });
    const until=performance.now()+1250;
    while(performance.now()<until){} // Longer than a beat, including a scheduled click.
    const metrics=await wait('.rp-metrics');
    // Replay the captured source through Web Audio and measure the waveform.
    const rate=audio.sampleRate;
    const offline=new OfflineAudioContext(1,21*rate,rate);
    const copy=offline.createBufferSource();
    copy.buffer=track.buffer;
    copy.loop=track.loop;
    copy.connect(offline.destination);
    copy.start(0,track.offset,track.duration);
    const samples=(await offline.startRendering()).getChannelData(0);
    const attacks=[], energy=[];
    for(let i=0;i<samples.length;i++){
      if(Math.abs(samples[i])<.005)continue;
      attacks.push(i);
      let sum=0;
      for(let j=0;j<rate*.1;j++)sum+=samples[i+j]**2;
      energy.push(sum);
      i+=Math.floor(rate*.1);
    }
    return {label,attacks,energy,rate,tracks:tracks.length,score,values:Array.from(metrics.querySelectorAll('b'),b=>b.textContent)};
  })()`);
  assert.equal(result.label,'Empezar lectura');
  assert.equal(result.tracks,1);
  assert.equal(result.attacks.length,20);
  assert.ok(result.attacks.every((frame,i)=>frame-result.attacks[0]===i*result.rate));
  assert.ok(result.energy.every(value=>Math.abs(value/result.energy[0]-1)<.001));
  assert.deepEqual(result.values.slice(0,2),['16/16','16/16'],result.score);
  assert.deepEqual(errors,[]);
});

test('piano input follows MIDI devices between takes and elapsed time ignores wall clock changes', async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true});
  await send('Page.navigate',{url});
  const result=await evaluate(`(async()=>{
    const wait=async selector=>{
      for(let i=0;i<300;i++){
        const node=document.querySelector(selector);
        if(node)return node;
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      throw Error(selector);
    };
    (await wait('.cp-nav [data-action=practice]')).click();
    __sr.midi.simulateDevices(['USB test']);
    (await wait('[data-action=reading-path]')).click();
    await wait('.rp[data-input=midi] .rp-midi');
    (await wait('[data-rp=prepare]')).click();
    await wait('.rp-setup');
    if(document.querySelector('.rp [data-rp^="source:"],.rp-keys'))throw Error('Unexpected input picker or virtual keyboard');
    const score=()=>document.querySelector('.rp [data-paper] svg').getAttribute('aria-label');
    const original=score();
    __sr.midi.simulateDevices([]);
    await wait('.rp[data-input=manual] .rp-setup');
    (await wait('[data-rp=done]')).click();
    __sr.midi.simulateDevices(['USB reconnected']);
    await wait('.rp[data-input=midi] .rp-midi');
    __sr.midi.simulateDevices([]);
    await wait('.rp[data-input=manual] [data-rp=play]');
    (await wait('[data-rp=play]')).click();
    await wait('[data-rp=play].is-playing');
    // Connecting a device now must not switch scoring halfway through this take.
    __sr.midi.simulateDevices(['USB during take']);
    const before=Date.now;
    Date.now=()=>before()+3600000;
    await new Promise(resolve=>setTimeout(resolve,1100));
    const time=document.querySelector('[data-session-clock]').textContent;
    const manual=document.querySelector('.rp').dataset.input;
    Date.now=before;
    return {manual,time,sameScore:score()===original,playing:!!document.querySelector('[data-rp=play].is-playing')};
  })()`);
  assert.equal(result.manual,'manual');
  assert.ok(result.sameScore && result.playing);
  assert.match(result.time,/^0+:0[1-9]$/);
  assert.deepEqual(errors,[]);
});
