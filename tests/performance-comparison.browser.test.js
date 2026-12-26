import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {openBrowser} from './browser.js';
import {encodeMidi} from '../src/companion/midi-recording.js';

// Generated test signals. No microphone, MIDI device or existing files are used.
const exercise = ['EFGA','BCBA','GFED'];
const pitches = {C:72,D:62,E:64,F:65,G:67,A:69,B:71};
const order = [0,1,0,2];
const keys = order.flatMap(i=>[...exercise[i]].map(k=>pitches[k]));
const phrase = bar => [...bar].map(step=>`<note><pitch><step>${step}</step><octave>${step==='C'?5:4}</octave></pitch><duration>1</duration><type>quarter</type></note>`).join('');
const xml = `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">
  <measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
    <barline location="left"><repeat direction="forward"/></barline>${phrase(exercise[0])}</measure>
  <measure number="2"><barline location="left"><ending number="1" type="start"/></barline>${phrase(exercise[1])}
    <barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline></measure>
  <measure number="3"><barline location="left"><ending number="2" type="start"/></barline>${phrase(exercise[2])}
    <barline location="right"><ending number="2" type="discontinue"/></barline></measure></part></score-partwise>`;
const times = keys.map((_,i)=>200+i*625+({8:-114,11:122}[i]||0));
const played = keys.with(10,65);
const durationMs = 10400;
function wav() {
  const rate = 16000, frames = rate * durationMs / 1000;
  const bytes = Buffer.alloc(44 + 2 * frames);
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36);
  bytes.writeUInt32LE(bytes.length - 44, 40);
  times.forEach((start, i) => {
    for (let j = 0; j < rate * .35; j++) {
      const t = j / rate, angle = 2 * Math.PI * 440 * 2 ** ((played[i]-69)/12) * t;
      const amplitude = (7200 + 500 * i) * Math.min(1, t * 250) * Math.exp(-13 * t);
      bytes.writeInt16LE(Math.round(amplitude * (Math.sin(angle) + .25 * Math.sin(2 * angle))), 44 + 2 * (start * 16 + j));
    }
  });
  return bytes.toString('base64');
}

async function fixtures(){
  const midi = async perfect => {
    const events = (perfect?keys:played).flatMap((key,i)=>{
      const time=perfect?200+i*625:times[i];
      return [{time,data:[144,key,68]}, {time:time+215,data:[128,key,0]}];
    });
    return Buffer.from(await encodeMidi(events,durationMs).arrayBuffer()).toString('base64');
  };
  return [['prior','midi',await midi(false)],['latest','midi',await midi(true)],['wav','audio',wav()]]
    .map(([id,kind,data])=>({id,title:'Etude · '+id,kind,data,type:kind==='midi'?'audio/midi':'audio/wav',
      durationMs, workId:'', workTitle:'', sessionId:null, draft:false,
      createdAt:new Date(Date.now()-(id==='prior'?7:0)*86400000).toISOString()}));
}

function seedScore(xml) {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('cuaderno-piano');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result, tx=db.transaction('assets','readwrite');
      tx.objectStore('assets').add({id:'trial-score',format:'musicxml',base64:btoa(xml),name:'Etude.musicxml'});
      tx.oncomplete=()=>{db.close();resolve(true);};
      tx.onabort=()=>reject(tx.error);
    };
  });
}
function seed(takes) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('spino-local-media');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(['meta', 'recordings'], 'readwrite');
      const installation = tx.objectStore('meta').get('installation');
      installation.onsuccess = () => {
        for (const {data, type, ...take} of takes) {
          const blob = new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], {type});
          tx.objectStore('recordings').add({...take, installation: installation.result, blob});
        }
      };
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onabort = () => reject(tx.error);
    };
  });
}

test('score comparison on a repeat with two endings, saved MIDI and WAV, and weekly progress', {timeout: 120000}, async t => {
  const {send, evaluate, url, errors} = await openBrowser(t, {companion: true, language: process.env.TAKE_LANGUAGE || 'en'});
  const folder = process.env.PERFORMANCE_CAPTURE, frames = [];
  if (folder) await mkdir(folder, {recursive: true});
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{
    let n=0; const timer=setInterval(()=>{
      if (${condition}) {clearInterval(timer);resolve(true);}
      else if (++n>800) {clearInterval(timer);reject(Error('Timeout waiting for '+${JSON.stringify(condition)}+' '+(document.querySelector('[data-pr-error]')?.textContent||'')));}
    },25);
  })`);
  const query = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const click = async selector => {
    await wait(`${query(selector)} && !${query(selector)}.disabled`);
    const result = await send('Runtime.evaluate', {expression: `${query(selector)}.click()`, userGesture: true});
    assert.equal(result.exceptionDetails, undefined, selector);
  };
  const dialog = 'dialog[data-take-analysis][open]';
  const analyze = async (id, state = 'results') => {
    await click(`.cp-media-list [data-action=media-analyze][data-id="${id}"]`);
    await wait(query(`${dialog} [data-take-${state}]`));
  };
  const closeAnalysis = async () => {
    await click(`${dialog} [data-take-close]`);
    await wait(`!${query(dialog)} && ${query('#cp-media-capture:not([hidden]) [data-media=analyze]')}`);
  };
  const closeReview = async () => {
    await closeAnalysis();
    await click('#cp-media-capture [data-media=close]');
    await wait(`${query('#cp-media-capture')}.hidden`);
  };
  const change = (selector,value) => evaluate(`(()=>{const e=${query(selector)};e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change'));})()`);
  const checkLayouts = async state => {
    for(const [width,height] of [[320,640],[390,844],[844,390],[768,1024],[1024,768]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
      await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
      const box = await evaluate(`(()=>{const e=${query(dialog)}, r=e.getBoundingClientRect();
        return [r.left,r.right,r.top,r.bottom,e.scrollWidth-e.clientWidth];})()`);
      const file=`${state}-${width}x${height}.png`;
      if(folder){
        const shot=await send('Page.captureScreenshot',{format:'png'});
        await writeFile(join(folder,file),Buffer.from(shot.data,'base64'),{flag:'wx'});
      }
      frames.push({state,width,height,box});
      assert.ok(box[0]>=-1&&box[1]<=width+1&&box[2]>=-1&&box[3]<=height+1&&box[4]<=1,JSON.stringify(frames.at(-1)));
    }
  };
  await send('Page.navigate',{url});
  await wait(query('.cp-today'));
  await evaluate(`(${seedScore})(${JSON.stringify(xml)})`);
  await evaluate(`(${seed})(${JSON.stringify(await fixtures())})`);
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=multimedia]');
  const results={};
  for (const id of ['prior','latest','wav']) {
    await analyze(id);
    await click('[data-compare-score]');
    await wait(query('option[value="trial-score"]'));
    if(id==='wav'){
      const openFile=source=>evaluate(`(()=>{
        const el=${query('[data-pr-file]')}, data=new DataTransfer();
        data.items.add(new File([${JSON.stringify(source)}],'External.musicxml'));
        el.files=data.files;el.dispatchEvent(new Event('change'));
      })()`);
      await openFile('Unreadable file');
      await wait(query('[data-pr-error]:not(:empty)'));
      await openFile(xml);
    }else await change('[data-pr-asset]','trial-score');
    await wait(query('[data-pr-form]:not([hidden])'));
    assert.equal(await evaluate(`${query('[data-pr-last]')}.value`),'3');
    await change('[data-pr-tempo]','96');
    if (id==='prior') await checkLayouts('settings');
    await click('[data-pr-compare]');
    await wait(query('[data-pr-save]'));
    assert.equal(await evaluate(`${query('[data-pr-order]')}.textContent`),'1 → 2 → 1 → 3');
    await wait(query('[data-sheet-score] svg'));
    results[id]=await evaluate(`Array.from(document.querySelectorAll('[data-pr-result] .ta-stats strong'),e=>e.textContent)`);
    if(id==='prior'){
      const second='[data-performance-sheet][data-measure="0"][data-visit="2"]';
      await wait(query(second+' [data-sheet-mark][data-kind=wrong]'));
      await click('[data-sheet-mark][data-kind=wrong]');
      for(const v of ['early','late'])assert.ok(await evaluate(`!!${query('[data-sheet-event][data-timing='+v+']')}`));
      await checkLayouts('second-pass');
      await click('[data-sheet-listen]');
      await change('[data-sheet-bar]','0');
      await wait(query('[data-performance-sheet][data-visit="1"] [data-sheet-event]'));
      assert.equal(await evaluate(`!!${query('[data-sheet-event][data-kind=wrong]')}`),false);
      await change('[data-sheet-bar]','2');
      await wait(query(second+' [data-sheet-mark][data-kind=wrong]'));
    }
    assert.equal(results[id][1],id==='latest'?'16 / 16':'15 / 16',JSON.stringify(results));
    assert.equal(results[id][0],id==='latest'?'100 / 100':'92 / 100');
    assert.equal(results[id][2],id==='latest'?'16 / 16':'14 / 16');
    await click('[data-pr-save]');
    await wait(query('[data-pr-save][hidden]'));
    if(id==='prior'){
      await click('[data-pr-edit]');
      await click('[data-pr-repeats]');
      await click('[data-pr-compare]');
      await wait(query('[data-pr-order]'));
      assert.equal(await evaluate(`${query('[data-pr-order]')}.textContent`),'1 → 2 → 3');
      await click('[data-pr-back]');
    }
    await closeReview();
  }
  await send('Page.reload',{ignoreCache:true});
  await wait(query('.cp-today'));
  await click('[data-action=progress]');
  await click('[data-action=progress-section][data-id=repertoire]');
  await wait(query('[data-performance-week]'));
  assert.equal(await evaluate("document.querySelectorAll('[data-performance-series]').length"),2);
  assert.equal(await evaluate("document.querySelectorAll('[data-performance-week]').length"),3);
  assert.deepEqual(errors,[]);
  if(folder){
    const hash=async file=>createHash('sha256').update(await readFile(file)).digest('hex');
    const evidence={date:new Date().toISOString(),kind:'responsive-browser-synthetic-recordings',nativeAcceptance:false,
      frames,results,errors,order,keys,played,times,buildIndexSha256:await hash(join(process.env.SPINO_BROWSER_ROOT||'dist','index.html'))};
    await writeFile(join(folder,'verification.json'),JSON.stringify(evidence,null,2),{flag:'wx'});
  }
});
