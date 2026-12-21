import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { readingFinishFlow } from './reading-finish-flow.js';

test('Finish respects the timer, the next block and the last block of a mixed session', {timeout:30000}, async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
  await send('Page.navigate',{url});
  await evaluate(`(async()=>{
    for(const selector of ['.cp-nav [data-action=practice]','[data-action=reading-path]']){
      for(let i=0;i<300&&!document.querySelector(selector);i++)await new Promise(r=>setTimeout(r,20));
      document.querySelector(selector).click();
    }
    return (${readingFinishFlow.toString()})(document);
  })()`);
  assert.deepEqual(errors,[]);
});

test('Finish pauses an individual reading, lets the learner stay, saves for later or opens the practice summary', {timeout:30000}, async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es-ES'});
  const folder=process.env.SPINO_EXIT_EVIDENCE;
  const wait=selector=>evaluate(`new Promise((resolve,reject)=>{
    let n=0;
    const timer=setInterval(()=>{
      if(document.querySelector(${JSON.stringify(selector)})){clearInterval(timer);resolve(true);}
      else if(++n>250){clearInterval(timer);reject(Error(${JSON.stringify(selector)}));}
    },20);
  })`);
  async function click(selector){
    await wait(selector);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  }
  async function capture(name,width,height){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
    const box=await evaluate(`(()=>{
      const exit=document.querySelector('[data-rp=exit]');
      const r=exit.getBoundingClientRect();
      return [r.left,r.right,r.height,exit.scrollWidth-exit.clientWidth];
    })()`);
    assert.ok(box[0]>=0 && box[1]<=width && box[2]>=42 && box[3]<=1,JSON.stringify({name,box}));
    if(folder){
      await mkdir(folder,{recursive:true});
      await writeFile(folder+'/'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
  }
  await send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('spino.theme','light')"});
  await send('Page.navigate',{url});
  await click('.cp-nav [data-action=practice]');
  await click('[data-action=reading-path]');
  await click('[data-rp=prepare]');
  await click('[data-rp=exit]');
  assert.equal(await evaluate("!!document.querySelector('dialog.rp')"),false);
  await click('[data-action=reading-path]');
  await wait('#rp-nav');
  if(await evaluate("document.querySelector('#rp-nav').hidden"))await click('[data-rp=map]');
  await click('[data-rp=checkLevel]');
  await wait('[data-session-clock]');
  await wait('[data-rp=play]');
  for(const [w,h] of [[390,844],[740,360],[1180,820],[800,1150]])await capture('reading-'+w,w,h);
  await click('[data-rp=exit]');
  await capture('exit-tablet',800,1150);
  await capture('exit-phone',390,844);
  await click('[data-rp=stay]');
  await click('[data-rp=play]');
  await wait('[data-rp=play].is-playing');
  await click('[data-rp=exit]');
  assert.equal(await evaluate("!!document.querySelector('[data-rp=play].is-playing')"),false);
  await evaluate("window.dispatchEvent(new Event('spino:back'))");
  assert.equal(await evaluate("!!document.querySelector('.rp-leave')"),false);
  await evaluate("window.dispatchEvent(new Event('spino:back'))");
  await click('[data-rp=later]');
  await wait('.cp-page[data-view=home]');
  assert.equal(await evaluate("!!document.querySelector('dialog.rp')"),false);
  await send('Page.reload',{});
  await wait('.cp-nav');
  const saved=await evaluate(`new Promise(resolve=>{
    const db=indexedDB.open('cuaderno-piano',1);
    db.onsuccess=()=>{const r=db.result.transaction('state').objectStore('state').get('current');
      r.onsuccess=()=>{resolve(r.result.active);db.result.close();}};
  })`);
  assert.equal(saved.runningSince,null);
  assert.ok(saved.blocks[0].readingResume);
  await click('[data-action=resume-session]');
  await click('[data-action=open-reader]');
  // A saved reading reopens directly on the same score.
  await wait('.rp-trail');
  await wait('[data-rp=play]');
  await click('[data-rp=exit]');
  await click('.rp-leave [data-rp=finish]');
  await wait('#finish-form');
  assert.deepEqual(errors,[]);
});
