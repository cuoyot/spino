import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';

test('Level titles select details and each practice button opens its own exercise', {timeout:30000}, async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es-ES'});
  const folder=process.env.SPINO_LEVEL_EVIDENCE;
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
  const text=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).innerText`);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
  await send('Page.navigate',{url});
  await click('.cp-nav [data-action=practice]');
  await click('[data-action=reading-path]');
  await click('.rp-list [data-rp="level:4"]');
  assert.equal(await text('.rp-detail h2'),'Sonido y silencio');
  assert.equal(await text('.rp-dock .rp-primary'),'Abrir ejercicio');
  await click('.rp-list [data-rp="level:1"]');
  assert.match(await text('.rp-exercise-info'),/^8 compases · \d+ bpm · \d+:\d\d$/);
  for(const [width,height] of [[320,640],[390,844],[740,360],[1180,820],[860,1150]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
    const buttons=await evaluate(`Array.from(document.querySelectorAll('.rp-practise'),el=>{
      const r=el.getBoundingClientRect();
      return [r.left,r.right,r.height,el.scrollWidth-el.clientWidth];
    })`);
    assert.equal(buttons.length,4);
    for(const [left,right,h,overflow] of buttons)
      assert.ok(left>=0 && right<=width && h>=44 && overflow<=1,JSON.stringify({width,buttons}));
    if(folder){
      await mkdir(folder,{recursive:true});
      await writeFile(folder+'/levels-'+width+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
  }
  async function checkScore(level){
    await wait('[data-rp=play]');
    assert.equal(await text('.rp-header .rp-trail span'),'Nivel '+level);
    assert.equal(await text('[data-rp=play] b'),'Empezar lectura');
  }
  await click('.rp-dock .rp-primary');
  await checkScore(1);
  await click('[data-rp=map]');
  await click('.rp-list [data-rp="level:3"]');
  assert.equal(await text('[data-rp="practise:1"]'),'Reanudar');
  await click('[data-rp="practise:1"]');
  await checkScore(1);
  await click('[data-rp=map]');
  for(let n=1;n<=20;n++){
    if(n%4===1)await click('.rp-chapters [data-rp="level:'+n+'"]');
    await click('[data-rp="practise:'+n+'"]');
    await checkScore(n);
    await click('[data-rp=map]');
  }
  assert.deepEqual(errors,[]);
});
