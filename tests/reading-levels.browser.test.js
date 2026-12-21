import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';

test('The notebook opens directly on the score and every level is playable from the sidebar', {timeout:30000}, async t=>{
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
  await wait('.rp-notebook [data-paper] svg');
  await evaluate("window.notebook=document.querySelector('.rp-notebook'); true");
  const openMenu=async()=>{
    if(await evaluate("document.querySelector('#rp-nav').hidden"))await click('[data-rp=map]');
  };
  await openMenu();
  await click('.rp-list [data-rp="level:4"]');
  assert.match(await text('.rp-trail'),/Sonido y silencio/);
  await openMenu();
  assert.equal(await text('.rp-detail h2'),'Sonido y silencio');
  await click('.rp-list [data-rp="level:1"]');
  assert.match(await text('.rp-exercise-info'),/1 compás · \d+ bpm$/);
  assert.equal(await text('.rp-folio'),'Página 1 / 7');
  assert.equal(await evaluate("!!document.querySelector('.rp-header [data-rp=prepare]')"),true);
  assert.equal(await evaluate("!!document.querySelector('.rp-notebook [data-aid],.rp-notebook [data-rp=checkLevel]')"),false);
  for(const [width,height] of [[320,640],[390,844],[740,360],[768,1024],[820,1180],[1024,1366],[1180,820],[1366,1024]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
    await openMenu();
    const buttons=await evaluate(`Array.from(document.querySelectorAll('.rp-list button'),el=>{
      const r=el.getBoundingClientRect();
      return [r.left,r.right,r.height,el.scrollWidth-el.clientWidth];
    })`);
    assert.equal(buttons.length,4);
    for(const [left,right,h,overflow] of buttons)
      assert.ok(left>=0 && right<=width && h>=44 && overflow<=1,JSON.stringify({width,buttons}));
    if(width<1080)await click('[data-rp=closeMenu]');
    assert.equal(await evaluate("notebook.scrollWidth<=notebook.clientWidth+1"),true);
    assert.equal(await evaluate("document.querySelector('.rp-intro').offsetTop>=0"),true);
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
  await checkScore(1);
  await openMenu();
  await click('[data-rp="chapter:4"]');
  await click('[data-rp=closeMenu]');
  await openMenu();
  assert.equal(await evaluate("document.querySelector('.rp-list [aria-pressed=true]')?.dataset.rp"),'level:1');
  for(let n=1;n<=28;n++){
    await openMenu();
    if(n%4===1)await click('[data-rp="chapter:'+Math.floor((n-1)/4)+'"]');
    await click('.rp-list [data-rp="level:'+n+'"]');
    await checkScore(n);
    assert.equal(await evaluate("notebook===document.querySelector('.rp-notebook')"),true);
    assert.equal(await evaluate("notebook.scrollHeight<=notebook.clientHeight+1"),true);
    assert.equal(await evaluate("document.querySelector('.rp-folio').textContent.startsWith('Página 1 /')"),true);
  }
  await click('[data-rp=exit]');
  assert.equal(await evaluate("!!document.querySelector('dialog.rp')"),false);
  assert.deepEqual(errors,[]);
});
