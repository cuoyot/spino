import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';

async function openBook(t) {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion:true, language:'es' });
  const size = (width,height) => send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
  const wait = selector => evaluate(`new Promise((resolve,reject)=>{
    let n=0;
    const timer=setInterval(()=>{
      if(document.querySelector(${JSON.stringify(selector)})){clearInterval(timer);resolve(true);}
      else if(++n>600){clearInterval(timer);reject(Error(${JSON.stringify(selector)}));}
    },20);
  })`);
  const click = async selector => {
    await wait(selector);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const select = (key,value) => evaluate(`(()=>{
    const element=document.querySelector('[data-${key}]');
    element.value=${JSON.stringify(value)};
    element.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  async function visit() {
    await click('.cp-nav [data-action=practice]');
    await evaluate("__sr.midi.simulateDevices(['Test MIDI'])");
    await click('[data-action=reading-path]');
    await wait('.rp-midi');
  }
  await size(820,1180);
  await send('Page.navigate',{url});
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65});
  await visit();
  return { send, evaluate, errors, wait, click, select, visit };
}

test('a MIDI key starts a full count-in before the score and the guide survives delayed frames', {timeout:30000}, async t=>{
  const { evaluate,errors,wait,click,select }=await openBook(t);
  await click('[data-rp=map]');
  await select('page','2');
  await wait('.reading-guide:not([hidden])');
  assert.equal(await evaluate("document.querySelector('.rp-page-head h2').textContent"),'El gato en la escalera');
  const staffTop=()=>evaluate("document.querySelector('[data-paper] .vf-stave').getBoundingClientRect().top");
  const readyTop=await staffTop();
  const result=await evaluate(`(async()=>{
    const guide=document.querySelector('[data-paper] .reading-guide');
    const score=document.querySelector('[data-paper] svg');
    const x=()=>guide.getBoundingClientRect().left;
    const cells=[...document.querySelectorAll('[data-paper] .beat-cell')];
    const positions=cells.map(cell=>cell.getBoundingClientRect().left);
    const accents=cells.map((cell,i)=>cell.dataset.beat==='1'?i:null).filter(i=>i!=null);
    const frame=window.requestAnimationFrame.bind(window);
    const next=()=>new Promise(frame);
    const midi=__sr.midi, trigger=performance.now();
    midi.simulateNote(48,true,trigger);
    midi.simulateNote(48,false);
    while(!guide.getAnimations().length && performance.now()-trigger<2000)await next();
    const motion=guide.getAnimations()[0];
    if(!motion)throw Error('The initiating note did not start the count-in');
    const countTop=score.querySelector('.vf-stave').getBoundingClientRect().top;
    const track=motion.effect.getKeyframes().map(k=>({x:new DOMMatrix(k.transform).m41,t:k.computedOffset*motion.effect.getTiming().duration}));
    const count=[];
    while(performance.now()<motion.startTime){
      const label=document.querySelector('.rp-beat').textContent;
      if(count.length<4 && /^[1-4]$/.test(label) && count.at(-1)!==label){
        count.push(label);
        midi.simulateNote(50);
        midi.simulateNote(50,false);
      }
      await next();
    }
    const start=motion.startTime;
    const times=[80,1000,2000,3000,4000,4450,5600,7000];
    [64,62,60,62,64,64,62,60].forEach((key,i)=>{
      const delay=start+times[i]-performance.now();
      setTimeout(()=>midi.simulateNote(key,true,start+times[i]),delay+5);
      setTimeout(()=>midi.simulateNote(key,false,start+times[i]+200),delay+205);
    });
    const samples=[];
    // Hold the player's frame callbacks across an entire pulse change. The
    // compositor should stay on one cell, then switch directly to the next.
    const stopAt=start+1350;
    window.requestAnimationFrame=fn=>frame(function hold(now){
      if(now<stopAt)frame(hold);
      else fn(now);
    });
    try {
      do {await next();samples.push({t:motion.currentTime,x:x()});}
      while(performance.now()<stopAt-20);
    } finally {window.requestAnimationFrame=frame;}
    await next();
    return {count,countTop,duration:start-trigger,positions,accents,track,samples,sameScore:score.isConnected,sameGuide:guide.isConnected};
  })()`);
  assert.ok(result.sameScore && result.sameGuide);
  assert.equal(result.countTop,readyTop);
  assert.equal(await staffTop(),readyTop);
  assert.deepEqual(result.count,['1','2','3','4']);
  assert.ok(result.duration>3900 && result.duration<5500);
  assert.equal(result.positions.length,8);
  assert.deepEqual(result.accents,[0,4]);
  assert.equal(result.track.length,9);
  for(const [i,cell] of result.track.entries()){
    assert.ok(Math.abs(cell.t-i*1000)<.01);
  }
  assert.ok(result.samples.length>3 && result.samples.some(s=>s.t<800) && result.samples.some(s=>s.t>1100));
  for(const sample of result.samples){
    if(sample.t<0 || Math.abs(sample.t-1000)<20)continue;
    const i=Math.floor(sample.t/1000);
    assert.ok(Math.abs(sample.x-result.positions[i])<1,JSON.stringify(sample));
  }
  await wait('.rp-metrics');
  assert.equal(await staffTop(),readyTop);
  const summary=await evaluate("document.querySelector('.rp-page-result').innerText");
  assert.match(summary,/8\/8/);
  assert.match(summary,/6\/8/);
  assert.doesNotMatch(summary,/extra/i);
  assert.match(summary,/Compás 2 · pulso 2 · Se detectó Mi4 antes de tiempo/);
  assert.equal(await evaluate("document.querySelector('.reading-guide').hidden"),true);
  if(process.env.SPINO_GUIDE_EVIDENCE)await writeFile(process.env.SPINO_GUIDE_EVIDENCE+'/motion.json',JSON.stringify({result,summary},null,2)+'\n');
  assert.deepEqual(errors,[]);
});

test('the sustain pedal gives a count-in and the guide meets the first note on the downbeat', {timeout:20000}, async t=>{
  const {evaluate,errors,wait,click}=await openBook(t);
  const count=await evaluate(`(async()=>{
    const guide=document.querySelector('[data-paper] .reading-guide');
    const x=()=>guide.getBoundingClientRect().left;
    const first=x();
    const start=performance.now();
    __sr.midi.simulateControl(64,127);
    __sr.midi.simulateControl(64,0);
    const next=()=>new Promise(requestAnimationFrame);
    while(!guide.getAnimations().length && performance.now()-start<2000)await next();
    const motion=guide.getAnimations()[0];
    // The animation start can move as the audio output latency settles.
    // Sample the actual transition from the last count to the first playing beat.
    const counter=document.querySelector('.rp-beat');
    while(counter.textContent!=='4' && performance.now()-start<5000)await next();
    const lastCount=counter.textContent;
    const trackVisible=!document.querySelector('[data-paper] .beat-track').hidden;
    const countOpacity=getComputedStyle(guide).opacity;
    while(counter.textContent==='4' && performance.now()-start<5500)await next();
    while(motion.currentTime<40 && performance.now()-start<5500)await next();
    return {duration:performance.now()-start,first,trackVisible,countOpacity,
      downbeat:x(),playingOpacity:getComputedStyle(guide).opacity,lastCount,beat:counter.textContent};
  })()`);
  assert.deepEqual([count.lastCount,count.beat],['4','1']);
  assert.ok(count.duration>3900 && count.duration<5500);
  assert.ok(count.trackVisible);
  assert.deepEqual([count.countOpacity,count.playingOpacity],['0','1']);
  assert.ok(Math.abs(count.downbeat-count.first)<1);
  await click('[data-rp=play]');
  await wait('[data-rp=play]:not(.is-playing)');
  assert.equal(await evaluate("document.querySelector('.reading-guide').getAnimations().length"),0);
  assert.deepEqual(errors,[]);
});

test('the chosen visual aid survives page turns and reload without assisting a level check', {timeout:20000}, async t=>{
  const { send,evaluate,errors,wait,click,select,visit }=await openBook(t);
  for(const aid of ['start','pulse','none','names','focus','intervals']){
    await click('[data-rp=prepare]');
    await select('aid',aid);
    await click('[data-rp=done]');
    await click('[data-rp=nextPage]');
    await click('[data-rp=prepare]');
    assert.equal(await evaluate("document.querySelector('[data-aid]').value"),aid);
    await click('[data-rp=done]');
    await click('[data-rp=previousPage]');
  }
  await click('[data-rp=prepare]');
  await select('aid','start');
  await send('Page.reload');
  await visit();
  await click('[data-rp=map]');
  await click('[data-rp="level:3"]');
  await click('[data-rp=prepare]');
  assert.equal(await evaluate("document.querySelector('[data-aid]').value"),'start');
  await click('[data-rp=done]');
  await click('[data-rp=map]');
  await click('[data-rp=checkLevel]');
  await wait('.cp-session [data-session-clock]');
  await click('[data-rp=prepare]');
  await wait('[data-rp=help]');
  assert.equal(await evaluate("!!document.querySelector('[data-aid],.reading-guide:not([hidden]),[data-paper] .beat-track:not([hidden])')"),false);
  assert.deepEqual(errors,[]);
});
