import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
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
  await send('Page.navigate',{url});
  await click('.cp-nav [data-action=practice]');
  await click('[data-action=reading-path]');
  await wait('.rp [data-paper] svg');
  return {send,evaluate,errors,action,index,paint,resize};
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
      assert.equal(await evaluate("!!document.querySelector('[data-variant]')"),level!==1);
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

test('Session opens a real paused block and Continue restores the same piece and tempo',{timeout:30000},async t=>{
  const {resize,evaluate,errors}=await openNotebook(t,'es');
  await resize(1366,1024);
  assert.equal(await evaluate('('+inspectSessionReturn.toString()+')(document)'),64);
  assert.deepEqual(errors,[]);
});
