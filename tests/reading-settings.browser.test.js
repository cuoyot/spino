import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { variantsFor } from '../src/reading/studies.js';
import { openBrowser } from './browser.js';
import { inspectSettings, inspectSessionReturn, settingsViews } from './reading-settings-layout.js';

async function openNotebook(t,language){
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language});
  const wait=selector=>evaluate(`new Promise((resolve,reject)=>{
    const selector=${JSON.stringify(selector)};
    let n=0;
    function poll(){
      if(document.querySelector(selector))return resolve(true);
      if(++n>300)return reject(Error('Missing '+selector));
      setTimeout(poll,20);
    }
    poll();
  })`);
  async function click(selector){
    await wait(selector);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  }
  const action=key=>click('[data-rp="'+key+'"]');
  async function index(open){
    if(await evaluate("document.querySelector('#rp-nav').hidden")===open)await action('map');
  }
  const paint=()=>evaluate("document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))");
  async function resize(width,height){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await paint();
  }
  async function visit(){
    await click('.cp-nav [data-action=practice]');
    await click('[data-action=reading-path]');
    await wait('.rp [data-paper] svg');
  }
  await send('Page.navigate',{url});
  await visit();
  return {send,evaluate,errors,action,index,paint,resize,visit};
}

for(const language of ['es','ca','en','de','hu']){
  test('Reading settings fit the available score area · '+language,{timeout:90000},async t=>{
    const {send,action,index,resize,paint,evaluate,errors}=await openNotebook(t,language);
    const folder=process.env.SPINO_SETTINGS_EVIDENCE;
    if(folder)await mkdir(folder,{recursive:true});
    const failures=[],measurements=[];
    for(const level of [1,3,18]){
      await index(true);
      await action('chapter:'+Math.floor((level-1)/4));
      await action('level:'+level);
      const theme=level===3?'light':'dark';
      await evaluate(`document.documentElement.dataset.theme='${theme}'`);
      await action('prepare');
      const variants=await evaluate("Array.from(document.querySelectorAll('#rp-nav [data-page] option[value^=\"variant:\"]'),o=>o.value)");
      assert.deepEqual(variants,variantsFor(level).map(v=>'variant:'+v));
      assert.equal(await evaluate("document.querySelector('.rp-list [aria-pressed=true]').dataset.rp"),'level:'+level);
      for(const [width,height,docked=false] of settingsViews){
        await resize(width,height);
        await index(docked);
        await paint();
        const key=[language,'level'+level,theme,width+'x'+height,docked?'open':'closed'].join('-');
        const result=await evaluate('('+inspectSettings.toString()+')(document)');
        measurements.push({key,...result});
        if(result.issues.length)failures.push({key,...result});
        if(folder&&(result.issues.length||language==='es'&&[390,844,820,1180,1366].includes(width))){
          const shot=await send('Page.captureScreenshot',{format:'png'});
          await writeFile(folder+'/'+key+'.png',Buffer.from(shot.data,'base64'));
        }
      }
      await action('done');
    }
    if(folder)await writeFile(folder+'/'+language+'.json',JSON.stringify(measurements,null,2)+'\n');
    assert.deepEqual(errors,[]);
    assert.deepEqual(failures,[]);
  });
}

test('Score settings follow page changes and keep note size, spacing and visual aids after reload',{timeout:30000},async t=>{
  const {send,resize,action,index,evaluate,paint,visit,errors}=await openNotebook(t,'es');
  const choose=async (selector,value)=>{
    await evaluate(`(()=>{
      const field=document.querySelector('${selector}');
      field.value='${value}';
      field.dispatchEvent(new Event('change',{bubbles:true}));
    })()`);
    await paint();
  };
  const settings=()=>evaluate(`(()=>{
    const panel=document.querySelector('.rp-setup');
    return {
      choices:Array.from(panel.querySelectorAll('button[aria-pressed=true]'),b=>b.dataset.rp).sort(),
      aid:panel.querySelector('[data-aid]').value,
      metronome:panel.querySelector('[data-rp=metro]').checked,
    };
  })()`);
  const title=()=>evaluate("document.querySelector('.rp-page-head h2').textContent");
  await resize(1366,1024);
  await index(true);
  await choose('#rp-nav [data-page]','2');
  assert.equal(await title(),'El gato en la escalera');
  await action('prepare');
  assert.equal((await settings()).metronome,true);
  await action('metro');
  await action('size:12');
  await action('wide:1');
  await choose('[data-aid]','pulse');
  const chosen={choices:['size:12','wide:1'],aid:'pulse',metronome:false};
  assert.deepEqual(await settings(),chosen);
  await action('done');
  assert.equal(await title(),'El gato en la escalera');
  await index(true);
  await choose('#rp-nav [data-page]','variant:steps');
  assert.notEqual(await title(),'El gato en la escalera');
  assert.equal(await evaluate("!!document.querySelector('.rp [data-paper] svg')"),true);
  await action('prepare');
  assert.deepEqual(await settings(),chosen);
  await action('done');
  await send('Page.reload');
  await visit();
  await action('prepare');
  assert.deepEqual(await settings(),{...chosen,metronome:true});
  assert.deepEqual(errors,[]);
});

test('Session opens a real paused block and Continue restores the same piece and tempo',{timeout:30000},async t=>{
  const {resize,evaluate,errors}=await openNotebook(t,'es');
  await resize(1366,1024);
  assert.equal(await evaluate('('+inspectSessionReturn.toString()+')(document)'),64);
  assert.deepEqual(errors,[]);
});
