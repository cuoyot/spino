import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser } from '../../../../../tests/browser.js';
import { emptyData } from '../../../../../src/companion/model.js';
import { emptyMap } from '../../../../../src/companion/studio/map.js';

test('1867 print, two returns across three systems and a page turn', { timeout: 95000 }, async t => {
  const {send, evaluate, url, errors} = await openBrowser(t, {companion:true});
  const dir = process.env.PDF_PULSE_CAPTURE;
  await mkdir(dir, {recursive:true});
  const bytes = await readFile(process.env.PDF_TEMPO_SCORE);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'cf0d9c4d346953799f198b372e2f12a60ad62542185bd38bc234028fad6eacd6');
  const data = emptyData(), work = {id:'repeat-study', title:'Für Elise', composer:'Ludwig van Beethoven',
    addedAt:'2026-12-27T00:00:00Z',assetId:'score',stage:'En estudio',onStand:true,notes:'',passage:'',bpm:138,target:null};
  data.works.push(work);
  const asset = { id:work.assetId, type:'application/pdf', format:'pdf', name:'Für Elise.pdf',
    base64:bytes.toString('base64'), annotations:{version:1,marks:[]} };
  const block = {id:'theme',name:'A',kind:'section',movement:1,start:0,end:23,parent:'',cue:'',note:'',link:'',relation:''};
  const snapshot = {revision:1, map:{...emptyMap(),blocks:[block]}};
  const query = s => 'document.querySelector('+JSON.stringify(s)+')';
  async function wait(q, attempts=280) {
    for(let i=0;i<attempts;i++) {
      if(await evaluate('Boolean('+q+')')) return;
      await delay(50);
    }
    assert.fail(q+' '+await evaluate('document.body.innerText.slice(-450)')+JSON.stringify(errors));
  }
  async function click(s) {
    await wait(query(s));
    await evaluate(query(s)+'.click()');
  }
  async function resize(width,height) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await delay(330);
  }
  async function views(name,selector) {
    for (const [w,h] of [[390,844],[844,390],[1024,768],[768,1024]]) {
      await resize(w,h);
      await evaluate(query(selector)+'.scrollIntoView({block:"center"})');
      await delay(260);
      const shot=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(dir+'/'+name+'-'+w+'x'+h+'.png',Buffer.from(shot.data,'base64'));
    }
  }
  await resize(768,1024);
  await send('Page.navigate',{url});
  await wait(query('.cp-today'));
  await evaluate(`new Promise((resolve,reject)=>{
    const req=indexedDB.open('cuaderno-piano');
    req.onsuccess=()=>{
      const tx=req.result.transaction(['state','assets'],'readwrite'),state=tx.objectStore('state');
      state.put(${JSON.stringify(data)},'current');
      state.put('review','study-generation');
      state.put(${JSON.stringify(snapshot)},${JSON.stringify(['study-v1','review',work.id,work.addedAt])});
      tx.objectStore('assets').put(${JSON.stringify(asset)});
      tx.oncomplete=()=>{req.result.close();resolve()};
      tx.onabort=()=>reject(tx.error);
    };
  })`);
  await send('Page.reload');
  await wait(query('.cp-today'));
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=work-detail][data-id=repeat-study]');
  await click('[data-action=open-studio]');
  await click('[data-study=locate]');
  await wait(query('.st-score figure[data-system="6"] canvas:not([hidden])'));
  const numbers = await evaluate("[...document.querySelectorAll('.st-numbers span')].map(n=>Number(n.textContent))");
  const range = (a,b) => Array.from({length:b-a+1},(_,i)=>a+i);
  console.log('Studio',numbers);
  assert.deepEqual(numbers,[...range(0,8),...range(8,22),22,23]);
  await views('studio','.st-score figure[data-system="2"]');
  await click('[data-study=back]');
  await click('[data-action=open-pdf]');
  await wait(query('.pdf-paper[aria-busy=false]'));
  await click('[data-pulse=toggle]');
  await wait(query('.pdf-pulses rect.is-current'));
  await evaluate(`{
    const f=document.querySelector('.pulse-tempo input');
    f.value='240';f.dispatchEvent(new Event('change'));
    window.visits=[];
    const svg=document.querySelector('.pdf-pulses');
    new MutationObserver(()=>{
      if(!svg.classList.contains('is-playing'))return;
      const {bar,ending,beat}=svg.querySelector('rect.is-current').dataset;
      const key=[+bar,Number(ending||0),+beat];
      if(key.some((v,i)=>visits.at(-1)?.[i]!==v))visits.push(key);
    }).observe(svg,{subtree:true,attributes:true,attributeFilter:['class']});
  }`);
  await click('[data-pulse=toggle]');
  await views('tempo','.pdf-pulses rect[data-ending="1"]');
  await wait(query('.pdf-paper[aria-busy=false]'));
  const coords=await evaluate(`(()=>{const b=document.querySelector('[data-pulse=play]').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,id:1}})()`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[coords]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait('visits.some(([n])=>n===23)',950);
  await click('[data-pulse=play]');
  const visits=await evaluate('visits');
  await writeFile(dir+'/results.json',JSON.stringify({numbers,visits},null,0)+'\n');
  const full=(a,b)=>range(a,b).flatMap(n=>[1,2,3].map(beat=>[n,0,beat]));
  const ending=(n,pass,count=3)=>range(1,count).map(beat=>[n,pass,beat]);
  const expected=[[0,0,3],...full(1,7),...ending(8,1,2),[0,0,3],...full(1,7),...ending(8,2),
    ...full(9,21),...ending(22,1),...full(9,21),...ending(22,2),[23,0,1]];
  assert.deepEqual(visits.slice(0,expected.length),expected);
  assert.deepEqual(errors,[]);
});
