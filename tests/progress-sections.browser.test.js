import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {openBrowser} from './browser.js';
import {emptyData, addDays, localDate, beginSession, saveSession, block} from '../src/companion/model.js';
test('Progress separates activity, repertoire and technique',async t=>{
 const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
 const wait=async selector=>{for(let n=0;n<300;n++){try{if(await evaluate(`!!document.querySelector('${selector}')`))return;}catch(error){if(!/navigated|closed|context/.test(error.message))throw error;}await new Promise(r=>setTimeout(r,30));}throw Error('Progress navigation timeout');};
 await send('Page.navigate',{url});await wait('.cp-today');
 const data=emptyData();data.works=[{id:'piece',title:'Synthetic piece',composer:'',stage:'En estudio',notes:'',passage:'Bars 1–8',target:null,bpm:60}];
 data.works.push({...data.works[0],id:'alpha',title:'Arabesque',passage:''},{...data.works[0],id:'new',title:'A long title '.repeat(9),passage:''});
 for(const [workId,offset,minutes] of [['alpha',0,2],['piece',-2,45]]){
  const start=new Date(addDays(localDate(),offset)+'T00:00:00').getTime();
  const session=beginSession({title:'Synthetic practice',context:'piano',blocks:[block('repertoire',{workId})]},start);
  session.elapsedMs=session.blockElapsedMs=minutes*60000;
  saveSession(data,session,{},start+session.elapsedMs);
 }
 data.events.push({id:'audition',date:addDays(localDate(),2),time:'18:30',title:'Winter performance',type:'Audición',workIds:['new'],place:'',notes:''});
 await evaluate(`new Promise(r=>{const q=indexedDB.open('cuaderno-piano',1);q.onsuccess=()=>{const tx=q.result.transaction('state','readwrite');tx.objectStore('state').put(${JSON.stringify(data)},'current');tx.oncomplete=r}})`);
 await send('Page.navigate',{url:'about:blank'});await send('Page.navigate',{url});await wait('.cp-today');await evaluate(`document.querySelector('[data-action=progress]').click()`);
 for(const section of ['activity','repertoire','technique']){
  await evaluate(`document.querySelector('[data-action=progress-section][data-id=${section}]').click()`);
  assert.equal(await evaluate(`document.querySelector('.cp-progress-sections [aria-current]').dataset.id`),section);
  assert.equal(await evaluate(`!!document.querySelector('.cp-time-overview')`),section==='activity');
  if(section==='repertoire')assert.match(await evaluate(`document.querySelector('.cp-progress-page').textContent`),/Bars 1–8/);
  for(const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]){
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
   assert.equal(await evaluate(`document.querySelector('.cp-page').scrollWidth<=document.querySelector('.cp-page').clientWidth+1`),true);
   if(section==='repertoire'){
    assert.equal(await evaluate(`[...document.querySelectorAll('.cp-piece-row,.cp-piece-tools,.cp-piece-trend')].every(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1)`),true);
    assert.equal(await evaluate(`[...document.querySelectorAll('.cp-piece-trend')].every(el=>{
     const stats=el.previousElementSibling.getBoundingClientRect(),bars=el.getBoundingClientRect();
     return stats.right<=bars.left && stats.bottom>bars.top && bars.bottom>stats.top;
    })`),true);
   }
   if(process.env.PROGRESS_CAPTURE){await mkdir(process.env.PROGRESS_CAPTURE,{recursive:true});const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(`${process.env.PROGRESS_CAPTURE}/${section}-${width}x${height}.png`,Buffer.from(shot.data,'base64'));}
  }
 }
 await evaluate(`document.querySelector('[data-action=progress-section][data-id=repertoire]').click()`);
 const first=()=>evaluate(`document.querySelector('.cp-piece-row [data-action=work-detail]').dataset.id`);
 assert.equal(await first(),'piece');
 for(const [order,id] of [['title','new'],['recent','alpha'],['event','new'],['time','piece']]){
  await evaluate(`{const s=document.querySelector('[data-piece-sort]');s.value='${order}';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
  assert.equal(await first(),id);
  assert.equal(await evaluate(`document.activeElement.matches('[data-piece-sort]')`),true);
  if(order==='event'){
   await evaluate(`document.querySelector('.cp-piece-event').click()`);await wait('.cp-event-detail');
   assert.equal(await evaluate(`document.querySelector('[data-action=close-event]').textContent.trim()`),'Cerrar');
   await evaluate(`document.querySelector('[data-action=close-event]').click()`);await wait('.cp-piece-progress');
   assert.equal(await first(),'new');
  }
 }
 await evaluate(`document.querySelector('.cp-piece-trend').click()`);await wait('.cp-time-filters');
 assert.equal(await evaluate(`document.querySelector('[data-time-filter=workId]').value`),'piece');
 assert.equal(await evaluate(`document.querySelector('.cp-time-ranges [aria-pressed=true]').dataset.id`),'3m');
 await evaluate(`document.querySelector('[data-action=profile-back]').click()`);await wait('.cp-piece-progress');
 await evaluate(`document.querySelector('[data-action=work-detail]').click()`);
 assert.match(await evaluate(`document.querySelector('.cp-content').textContent`),/Bars 1–8/);assert.deepEqual(errors,[]);
 await evaluate(`document.querySelector('[data-action=close-work]').click()`);await wait('.cp-piece-progress');
});
