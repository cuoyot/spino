import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBrowser} from './browser.js';
test('quick practice opens an untimed single-hand reader directly and retains pending session', {timeout:60000},async t=>{
 const {send,evaluate,url,errors}=await openBrowser(t,{companion:true});
 const wait=c=>evaluate(`new Promise((resolve,reject)=>{let n=0;const t=setInterval(()=>{if(${c}){clearInterval(t);resolve();}else if(++n>500){clearInterval(t);reject(Error('Quick practice timeout'));}},20);})`);
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await send('Page.navigate',{url});await wait(`document.querySelector('.cp-today')`);
 await evaluate(`document.querySelector('.cp-nav [data-action=practice]').click();document.querySelector('[data-action=quick-practice]').click()`);await wait(`document.querySelector('#app-shell').hidden`);
 assert.equal(await evaluate(`__sr.settings.timing`),'wait');assert.equal(await evaluate(`__sr.settings.input`),'piano');assert.ok(['treble','bass'].includes(await evaluate(`__sr.settings.clef`)));assert.ok(Number.isInteger(await evaluate(`__sr.settings.kbLo`)));
 assert.equal(await evaluate(`document.querySelector('#cp-dialog').open`),false);
 const firstIndex=await evaluate(`__sr.line.idx`);
 await evaluate(`(()=>{const s=__sr,n=s.line.notes[s.line.idx],key=document.querySelector('#piano [data-midi="'+n.midi+'"]');key.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}));key.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));})()`);
 await wait(`__sr.line.idx>${firstIndex}`);
 const currentCell=()=>evaluate(`(()=>{
   const active=document.querySelector('#staff .beat-highlight').getBoundingClientRect();
   return [...document.querySelectorAll('#staff .beat-cell')].findIndex(cell=>{
     const r=cell.getBoundingClientRect();
     return Math.abs(r.x-active.x)<1 && Math.abs(r.y+r.height/2-active.y-active.height/2)<1;
   });
 })()`);
 assert.equal(await currentCell(),1,'The next target lights immediately');
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 const secondIndex=await evaluate(`__sr.line.idx`);
 await evaluate(`(()=>{const s=__sr,n=s.line.notes[s.line.idx],key=document.querySelector('#piano [data-midi="'+n.midi+'"]');key.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:2}));key.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:2}));})()`);
 await wait(`__sr.line.idx>${secondIndex}`);
 assert.equal(await currentCell(),2,'Reduced motion highlights the next target directly');
 const wrongBefore=await evaluate(`Number(document.querySelector('#s-wrong').textContent)`);
 const pausedIndex=await evaluate(`__sr.line.idx`);
 await evaluate(`document.querySelector('#start').click();(()=>{const midi=__sr.line.notes[__sr.line.idx].midi,key=[...document.querySelectorAll('#piano [data-midi]')].find(k=>Number(k.dataset.midi)!==midi);key.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:3}));key.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:3}));})()`);
 await wait(`Number(document.querySelector('#s-wrong').textContent)===${wrongBefore+1}`);
 assert.equal(await evaluate(`__sr.waiting.paused`),false,'An incorrect tap also resumes');
 assert.equal(await evaluate(`__sr.line.idx`),pausedIndex,'Wrong answer does not advance');
 assert.equal(await currentCell(),2,'A wrong key keeps the same target lit');
 const read=()=>evaluate(`new Promise(resolve=>{const r=indexedDB.open('cuaderno-piano');r.onsuccess=()=>{const q=r.result.transaction('state').objectStore('state').get('current');q.onsuccess=()=>{r.result.close();resolve(q.result);};};})`);
 const first=await read();assert.equal(first.active.blocks.length,1);assert.equal(first.active.context,'mobile');
 await evaluate(`document.querySelector('#practice-return').click();document.querySelector('[data-action=quick-later]').click();document.querySelector('[data-action=quick-practice]').click()`);
 assert.equal((await read()).active.id,first.active.id);assert.equal(await evaluate(`document.querySelector('#app-shell').hidden`),false);
 assert.deepEqual(errors,[]);
});
