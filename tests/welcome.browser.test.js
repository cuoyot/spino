import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { headerPDF } from './score-metadata-fixture.js';

async function start(t, language) {
  const {send, evaluate, url, errors} = await openBrowser(t, {companion:true, language, onboarding:true});
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{
    let n=0;
    const timer=setInterval(()=>{
      if (${condition}) {clearInterval(timer); resolve(true);}
      else if (++n>700) {clearInterval(timer); reject(Error(${JSON.stringify(condition)}));}
    },20);
  })`);
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const notebook = () => evaluate(`new Promise(resolve=>{
    const r=indexedDB.open('cuaderno-piano',1);
    r.onsuccess=()=>{const db=r.result,q=db.transaction('state').objectStore('state').get('current');
      q.onsuccess=()=>{resolve(q.result);db.close()}};
  })`);
  await send('Page.navigate',{url});
  await wait(`document.querySelector('.cp-today')`);
  await evaluate('new Promise(resolve=>setTimeout(resolve,650))');
  assert.equal(await evaluate('document.querySelector("#cp-walkthrough").open'),false);
  assert.equal(await evaluate("localStorage.getItem('spino.walkthrough.v1')"),null);
  await click('.cp-profile-nav');
  await click('[data-action=welcome]');
  await wait(`document.querySelector('#cp-walkthrough[open] .cp-welcome')`);
  assert.equal(await evaluate('document.querySelectorAll(".cp-intents button").length'),3);
  return {send,evaluate,errors,wait,click,notebook};
}

test('welcome fits both orientations, edits the profile and opens a score before starting practice', async t=>{
  const {send,evaluate,errors,wait,click,notebook} = await start(t,'es-ES');
  assert.equal(await evaluate("document.querySelector('[data-start=reading] strong').textContent"), 'Quiero practicar la lectura de partituras');
  const folder=process.env.SPINO_WELCOME_EVIDENCE;
  if (folder) await mkdir(folder,{recursive:true});
  for (const [width,height] of [[320,568],[390,844],[844,390],[800,1280],[1180,820],[740,360]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
    const boxes = await evaluate(`[...document.querySelectorAll('.cp-welcome button')].map(b=>{
      const r=b.getBoundingClientRect();return [r.left,r.right,r.top,r.height,r.bottom,b.scrollWidth-b.clientWidth];
    })`);
    for (const [left,right,top,h,bottom,overflow] of boxes) {
      assert.ok(left>=0 && right<=width && top>=0 && h>=44 && overflow<=1,JSON.stringify({width,boxes}));
      if (width>=360) assert.ok(bottom<=height,JSON.stringify({width,boxes}));
    }
    if (folder) await writeFile(folder+'/'+width+'x'+height+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }
  await click('[data-start=profile]');
  await click('#cp-dialog [data-action=close-dialog]');
  await wait(`!document.querySelector('#cp-dialog').open && document.querySelector('.cp-welcoming[open]')`);
  await click('[data-start=profile]');
  await evaluate(`const form=document.querySelector('#profile-identity-form');form.elements.language.value='hu';form.elements.level.value='2';form.requestSubmit()`);
  await wait(`document.querySelector('#cp-tour-title').textContent.includes('Mivel')`);
  await click('[data-start=reading]');
  await wait(`document.querySelector('.rp[open][data-screen=play] [data-paper] svg')`);
  assert.equal((await notebook()).active,null);
  await click('[data-rp=prepare]');
  await wait(`document.querySelector('.rp[open][data-input=manual] .rp-setup [data-aid]')`);
  assert.equal(await evaluate(`!!document.querySelector('.rp [data-rp^="source:"]')`),false);
  assert.equal((await notebook()).preferences.language,'hu');
  assert.equal((await notebook()).active,null);
  await click('[data-rp=done]');
  await click('[data-rp=play]');
  await wait(`document.querySelector('.rp .is-playing')`);
  await wait(`document.querySelector('.rp[open][data-screen=play][data-input=manual] [data-rp=play]')`);
  assert.equal(await evaluate(`!!document.querySelector('.rp-keys')`),false);
  if(await evaluate(`document.querySelector('#rp-nav').hidden`))await click('[data-rp=map]');
  await wait(`document.querySelector('.rp[open] [data-rp="session"]')`);
  const state=await notebook();
  assert.equal(state.active.blocks[0].readingPath.level,1);
  assert.equal(state.active.blocks[0].readingPath.source,'manual');
  assert.equal(state.active.context,'piano');
  assert.deepEqual(errors,[]);
});

test('first PDF cancels safely and opens the saved score for annotations', async t=>{
  const {evaluate,errors,wait,click,notebook}=await start(t,'de-AT');
  assert.equal((await notebook()).preferences.language,'de');
  await click('[data-start=pdf]');
  await click('#cp-dialog [data-action=close-dialog]');
  assert.equal((await notebook()).works.length,0);
  assert.equal(await evaluate('document.querySelector("#cp-walkthrough").open'),true);
  await click('[data-start=pdf]');
  await evaluate(`(()=>{
    const input=document.querySelector('#cp-dialog [name=score]'),files=new DataTransfer();
    files.items.add(new File([Uint8Array.from(atob('${headerPDF()}'),c=>c.charCodeAt(0))],'sheet.pdf',{type:'application/pdf'}));
    input.files=files.files;input.dispatchEvent(new Event('change'));
  })()`);
  await wait(`document.querySelector('#cp-dialog [name=score]').validity.valid`);
  assert.equal((await notebook()).works.length,0);
  await evaluate("document.querySelector('#cp-dialog form').requestSubmit()");
  await wait(`document.querySelector('.pdf-paper')?.getAttribute('aria-busy')==='false'`);
  assert.equal((await notebook()).works.length,1);
  await click('[data-pdf=close]');
  assert.equal(await evaluate('document.querySelector("#cp-walkthrough").open'),false);
  assert.deepEqual(errors,[]);
});

test('a new Hungarian notebook opens the repertoire, and an existing notebook skips first use even without the marker',async t=>{
  const {evaluate,send,errors,wait,click,notebook}=await start(t,'hu-HU');
  const before=await notebook();
  assert.equal(before.preferences.language,'hu');
  await click('[data-start=repertoire]');
  await wait(`document.querySelector('.cp-repertoire-page [data-action=add-work]')`);
  assert.deepEqual(await notebook(),before);
  await evaluate("localStorage.removeItem('spino.walkthrough.v1')");
  await send('Page.reload');
  await wait(`document.querySelector('.cp-today')`);
  await evaluate('new Promise(resolve=>setTimeout(resolve,650))');
  assert.equal(await evaluate('document.querySelector("#cp-walkthrough").open'),false);
  assert.deepEqual(await notebook(),before);
  assert.deepEqual(errors,[]);
});
