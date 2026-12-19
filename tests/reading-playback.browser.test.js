import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

test('a late MIDI connection enables automatic grading and the count-in survives blocked UI', {timeout:45000}, async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es-ES'});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.starts=[];
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(at){
      if(this.type==='sine' && [1000,1600].includes(this.frequency.value)){
        window.audio=this.context;
        starts.push(at);
      }
      return start.call(this,at);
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
    (await wait('[data-rp=checkLevel]')).click();
    await wait('[data-rp=play]');
    __sr.midi.simulateDevices(['USB test']);
    await wait('.rp-midi');
    const play=document.querySelector('[data-rp=play]');
    const label=play.textContent;
    const score=document.querySelector('.reading-staves svg').getAttribute('aria-label');
    const notes=Array.from(score.matchAll(/(Do|Re|Mi)4/g),m=>({Do:60,Re:62,Mi:64}[m[1]]));
    play.click();
    for(let i=0;i<100 && !starts.length;i++)await new Promise(r=>setTimeout(r,10));
    const scheduled=starts.slice();
    notes.forEach((key,i)=>{
      const delay=(scheduled[i+4]-audio.currentTime)*1000;
      setTimeout(()=>__sr.midi.simulateNote(key),delay);
      setTimeout(()=>__sr.midi.simulateNote(key,false),delay+400);
    });
    const until=performance.now()+1250;
    while(performance.now()<until){} // Longer than a beat, including a scheduled click.
    const metrics=await wait('.rp-metrics');
    return {label,scheduled,score,values:Array.from(metrics.querySelectorAll('b'),b=>b.textContent)};
  })()`);
  assert.equal(result.label,'Empezar lectura');
  assert.equal(result.scheduled.length,20);
  assert.ok(result.scheduled.every((time,i)=>Math.abs(time-result.scheduled[0]-i)<.00001));
  assert.deepEqual(result.values.slice(0,2),['16/16','16/16'],result.score);
  assert.deepEqual(errors,[]);
});

test('explicit acoustic selection survives reconnection and elapsed time ignores wall clock changes', async t=>{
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
    (await wait('[data-rp=prepare]')).click();
    await wait('[data-rp="source:midi"][aria-pressed=true]');
    (await wait('[data-rp="source:manual"]')).click();
    __sr.midi.simulateDevices([]);
    __sr.midi.simulateDevices(['USB test']);
    await wait('[data-rp="source:manual"][aria-pressed=true]');
    (await wait('[data-rp="begin:guided"]')).click();
    await wait('[data-rp=play]');
    const before=Date.now;
    Date.now=()=>before()+3600000;
    await new Promise(resolve=>setTimeout(resolve,1100));
    const time=document.querySelector('[data-session-clock]').textContent;
    const manual=document.querySelector('.rp').dataset.input;
    Date.now=before;
    return {manual,time};
  })()`);
  assert.equal(result.manual,'manual');
  assert.match(result.time,/^0+:0[1-9]$/);
  assert.deepEqual(errors,[]);
});
