import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {addDays,localDate,weekOf} from '../src/companion/model.js';
import {openBrowser} from './browser.js';

async function historySource() {
  const source=await readFile('src/companion/performance-history.js','utf8');
  return source.replace("import {localDate, weekOf} from './model.js';",[addDays,localDate,weekOf].join('\n'));
}

test('local comparison summaries survive reopening without replacing media or crossing notebooks',{timeout:45000}, async t=>{
  // Use only the media and history modules, in a disposable browser profile.
  const {send,evaluate,url,errors}=await openBrowser(t,{rootDirectory:'src/companion'});
  await send('Page.navigate',{url:new URL('/performance-history.css',url).href});
  const source=await historySource();
  const outcome=await evaluate(`(async()=>{
    const {openMediaStore}=await import('/media-store.js');
    const history=await import(URL.createObjectURL(new Blob([${JSON.stringify(source)}],{type:'text/javascript'})));
    const take={id:'a',kind:'audio',workId:'',title:'Synthetic take',createdAt:'2026-12-17T12:00:00Z',
      blob:new Blob(['original'],{type:'audio/wav'})};
    const settings={assetId:'file-score',assetHash:'score',scoreTitle:'Example',start:0,end:7,partIds:['p1'],
      repeats:false,bpm:null,result:{score:82,bpm:96,correct:8,expected:11,evaluated:10,extra:0,
        paired:8,onTime:7,events:[{measure:2,kind:'missing'}]}};
    const store=await openMediaStore();
    let rows=await store.index();
    const bind=()=>history.bindPerformanceHistory(()=>rows);
    await bind();
    await store.put(take);
    rows=await store.index();
    await history.savePerformance({...settings,record:take});
    const saved=await store.get('a');
    await history.savePerformance({...settings,record:saved});
    const scoreCount=()=>history.currentPerformances().reduce((n,g)=>n+g.count,0);
    const original=await (await store.get('a')).blob.text();
    await bind();
    const reopened=scoreCount();
    localStorage.setItem('spino.recovered-notebook','other');
    const other=await openMediaStore('other-media');
    await other.put(take);
    rows=await other.index();
    await bind();
    const isolated=scoreCount();
    let rejected=false;
    try{await history.savePerformance({...settings,record:saved});}catch{rejected=true;}
    localStorage.removeItem('spino.recovered-notebook');
    rows=await store.index();
    await bind();
    const restored=scoreCount();
    await store.replaceTrim({...take,mediaTakeId:'trimmed',blob:new Blob(['trimmed'],{type:'audio/wav'})},'a');
    rows=await store.index();
    const afterTrim=scoreCount();
    let staleRejected=false;
    try{await history.savePerformance({...settings,record:saved});}catch{staleRejected=true;}
    await history.savePerformance({...settings,record:await store.get('a')});
    const revised=scoreCount();
    await store.remove('a');
    rows=await store.index();
    const removed=scoreCount();
    await store.clear();
    await store.put(take);
    rows=await store.index();
    await bind();
    const erased=scoreCount();
    store.close();
    other.close();
    return {original,reopened,isolated,rejected,restored,afterTrim,staleRejected,revised,removed,erased};
  })()`);
  assert.deepEqual(outcome,{original:'original',reopened:1,isolated:0,rejected:true,restored:1,
    afterTrim:0,staleRejected:true,revised:1,removed:0,erased:0});
  assert.deepEqual(errors,[]);
});

test('Repertoire shows saved weekly medians for unlinked takes after reload',{timeout:60000},async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
  const folder=process.env.PERFORMANCE_HISTORY_CAPTURE;
  if(folder) await mkdir(folder,{recursive:true});
  const ready=()=>evaluate(`new Promise((resolve,reject)=>{
    let n=0; const id=setInterval(()=>{
      if(document.querySelector('.cp-today')){clearInterval(id);resolve(true);}
      else if(++n>500){clearInterval(id);reject(Error('App did not open.'));}
    },30);
  })`);
  await send('Page.navigate',{url});
  await ready();
  const media=await readFile('src/companion/media-store.js','utf8');
  const source=await historySource();
  await evaluate(`(async()=>{
    const load=source=>import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
    const {openMediaStore}=await load(${JSON.stringify(media)});
    const history=await load(${JSON.stringify(source)});
    const store=await openMediaStore();
    let rows=await store.index();
    await history.bindPerformanceHistory(()=>rows);
    for (const [id,day,correct,onTime,score] of [['one',14,7,6,67],['two',21,9,8,87],['three',22,9,10,93]]) {
      const record={id,kind:'audio',workId:'',title:'Take '+id,createdAt:'2026-12-'+day+'T12:00:00',
        blob:new Blob(['original'],{type:'audio/wav'})};
      await store.put(record);
      rows=await store.index();
      await history.savePerformance({record,assetId:'file-digest',assetHash:'digest',
        scoreTitle:'Study in C · ' + 'x'.repeat(38),start:0,end:7,partIds:['Piano'],bpm:null,
        result:{score,correct,expected:10,extra:0,paired:10,onTime,bpm:96,
          events:[{measure:2,kind:'missing'}]}});
    }
    store.close();
  })()`);
  await send('Page.reload');
  await ready();
  await evaluate(`document.querySelector('[data-action=progress]').click()`);
  await evaluate(`document.querySelector('[data-action=progress-section][data-id=repertoire]').click()`);
  const values=await evaluate(`[...document.querySelectorAll('[data-performance-week]')].map(w=>[
    w.dataset.performanceWeek,w.querySelector('.ph-meter strong').lastChild.previousSibling.textContent,
    w.querySelectorAll('[data-action=media-play]').length])`);
  assert.deepEqual(values,[['2026-12-21','90',2],['2026-12-14','67',1]]);
  assert.match(await evaluate(`document.querySelector('[data-performance-bars]').textContent`),/3 · 3\/3/);
  await evaluate(`document.querySelector('[data-performance-week] summary').click()`);
  for(const [width,height] of [[320,640],[390,844],[844,390],[768,1024],[1024,768]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
    assert.ok(await evaluate(`[...document.querySelectorAll('.cp-page,.ph-history,.ph-week,.ph-play')].every(el=>el.scrollWidth<=el.clientWidth+1)`));
    if(folder) {
      const png=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(join(folder,`performance-${width}x${height}.png`),Buffer.from(png.data,'base64'),{flag:'wx'});
    }
  }
  assert.deepEqual(errors,[]);
});
