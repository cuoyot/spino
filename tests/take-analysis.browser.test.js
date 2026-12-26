import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {openBrowser} from './browser.js';
import {encodeMidi} from '../src/companion/midi-recording.js';

// Generated test signals. No microphone, MIDI device or existing files are used.
const times = Array.from({length: 16}, (_, i) => 200 + i * 625 + [0, -18, 12, 0][i % 4]);
const durationMs = 10400;
function wav(silent) {
  const rate = 16000, frames = rate * durationMs / 1000;
  const bytes = Buffer.alloc(44 + 2 * frames);
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36);
  bytes.writeUInt32LE(bytes.length - 44, 40);
  if (!silent) times.forEach((start, i) => {
    for (let j = 0; j < rate * .35; j++) {
      const t = j / rate, angle = 2 * Math.PI * 440 * t;
      const amplitude = (7200 + 500 * i) * Math.min(1, t * 250) * Math.exp(-13 * t);
      bytes.writeInt16LE(Math.round(amplitude * (Math.sin(angle) + .25 * Math.sin(2 * angle))), 44 + 2 * (start * 16 + j));
    }
  });
  return bytes.toString('base64');
}

async function fixtures() {
  const events = times.flatMap((time, i) => [
    {time, data: [144, 60, 42 + i * 4]}, {time: time + 170, data: [128, 60, 0]},
    {time: time + 12, data: [144, 64, 36]}, {time: time + 190, data: [128, 64, 0]},
  ]);
  const midi = Buffer.from(await encodeMidi(events, durationMs).arrayBuffer()).toString('base64');
  return [
    ['pulses', 'Repeated attacks', 'audio/wav', wav(false)],
    ['chords', 'Repeated chords', 'audio/midi', midi],
    ['silent', 'Silence', 'audio/wav', wav(true)],
    ['invalid', 'Unreadable audio', 'audio/wav', Buffer.from('Invalid audio fixture').toString('base64')],
  ].map(([id, title, type, data]) => ({id, title, type, data, durationMs, workId: '', workTitle: '',
    kind: type === 'audio/midi' ? 'midi' : 'audio', sessionId: null, draft: false, createdAt: new Date().toISOString()}));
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

async function snapshot() {
  const rows = (database, store) => new Promise((resolve, reject) => {
    const open = indexedDB.open(database);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, query = db.transaction(store).objectStore(store).getAll();
      query.onsuccess = () => { db.close(); resolve(query.result); };
      query.onerror = () => reject(query.error);
    };
  });
  const recordings = await rows('spino-local-media', 'recordings');
  const media = await Promise.all(recordings.map(async ({blob, ...record}) => {
    const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return {...record, type: blob.type, bytes: blob.size,
      sha256: Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('')};
  }));
  const notebook = JSON.stringify(await rows('cuaderno-piano', 'state'));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(notebook));
  return {media, notebookHash: Array.from(new Uint8Array(hash))};
}

test('saved take analysis uses local audio and MIDI, handles silence and leaves the notebook intact', {timeout: 120000}, async t => {
  const {send, evaluate, url, errors} = await openBrowser(t, {companion: true, language: process.env.TAKE_LANGUAGE || 'en'});
  const folder = process.env.TAKE_CAPTURE, frames = [];
  if (folder) await mkdir(folder, {recursive: true});
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{
    let n=0; const timer=setInterval(()=>{
      if (${condition}) {clearInterval(timer);resolve(true);}
      else if (++n>800) {clearInterval(timer);reject(Error('Timeout waiting for '+${JSON.stringify(condition)}+' '+(document.querySelector('[data-take-error]')?.textContent||'')));}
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
  const checkLayouts = async state => {
    for (const [width, height] of [[320, 640], [390, 844], [844, 390], [768, 1024], [1024, 768]]) {
      await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: true});
      await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
      const box = await evaluate(`(()=>{
        const panel=${query(dialog)}, r=panel.getBoundingClientRect();
        const close=panel.querySelector('[data-take-close]').getBoundingClientRect();
        const overflow=[panel,...panel.querySelectorAll('[data-take-results],[data-take-row]')].some(e=>e.scrollWidth>e.clientWidth+1);
        return {left:r.left, top:r.top, right:r.right, bottom:r.bottom, overflow,
          closeVisible:close.width>0&&close.height>0&&close.left>=-1&&close.right<=innerWidth+1&&close.top>=-1&&close.bottom<=innerHeight+1};
      })()`);
      const file = `${state}-${width}x${height}.png`;
      if (folder) {
        const shot = await send('Page.captureScreenshot', {format: 'png'});
        await writeFile(join(folder, file), Buffer.from(shot.data, 'base64'), {flag: 'wx'});
      }
      frames.push({state, width, height, file, box});
      assert.ok(box.left >= -1 && box.top >= -1 && box.right <= width + 1 && box.bottom <= height + 1
        && box.closeVisible && !box.overflow, JSON.stringify(frames.at(-1)));
    }
  };

  await send('Page.navigate', {url});
  await wait(query('.cp-today'));
  await evaluate(`(${seed})(${JSON.stringify(await fixtures())})`);
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=multimedia]');
  await wait(query('.cp-media-list [data-action=media-analyze][data-id="pulses"]'));
  // First launch imports catalogue manifests asynchronously after Today is visible.
  // Wait for that independent writer before watching every IndexedDB change.
  await evaluate(`new Promise((resolve,reject)=>{
    const request=indexedDB.open('cuaderno-piano');
    request.onsuccess=()=>{
      const db=request.result;
      const check=()=>{
        const read=db.transaction('state').objectStore('state').get('repertoire-library-v2');
        read.onsuccess=()=>{
          if(read.result?.legacyMigration){db.close();resolve(true);}
          else setTimeout(check,100);
        };
        read.onerror=()=>reject(read.error);
      };
      check();
    };
    request.onerror=()=>reject(request.error);
  })`);
  const before = await evaluate(`(${snapshot})()`);
  assert.equal(before.media.length, 4);
  await evaluate(`window.takeWrites=[];window.takeMicRequests=0;
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>{takeMicRequests++;throw Error('Unexpected capture');}});
    for(const action of ['put','add','delete','clear']){
      const original=IDBObjectStore.prototype[action];
      IDBObjectStore.prototype[action]=function(...args){
        if(['recordings','state','assets'].includes(this.name))takeWrites.push([this.name,action]);
        return original.apply(this,args);
      };
    }`);

  await analyze('pulses');
  await wait(`document.querySelectorAll('${dialog} [data-take-row]').length>=4`);
  await checkLayouts('audio');
  await evaluate(`(()=>{const input=${query('[data-take-bpm]')};input.value='108';input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await click('[data-take-apply]');
  await wait(`${query('[data-take-bpm]')}?.value==='108' && ${query('[data-take-auto]')} && ${query('[data-take-row]')}`);
  await evaluate(`window.takePlayed=false;document.addEventListener('playing',event=>{if(event.target.tagName==='AUDIO')takePlayed=true;},true)`);
  await click('[data-take-listen]');
  await wait('takePlayed');
  await closeReview();

  await analyze('chords');
  await wait(`document.querySelectorAll('${dialog} [data-take-row]').length>=4`);
  assert.equal(await evaluate(`Number(${query('.ta-stats div:nth-child(2) strong')}.textContent)`), times.length);
  assert.match(await evaluate(`${query('[data-take-row] strong')}.textContent`), /4.*4/);
  await checkLayouts('midi');
  await evaluate(`window.midiExcerptStarted=false;
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.context instanceof AudioContext) window.midiExcerptStarted=true;
      return start.apply(this,args);
    }`);
  await click('[data-take-listen]');
  await wait('midiExcerptStarted');
  await click('[data-take-listen]');
  await evaluate(`(()=>{const slider=${query('[data-take-slider]')};slider.value=slider.max;slider.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await wait(`Number(${query('[data-take-row]')}.dataset.takeRow)>0`);
  await closeAnalysis();
  await click('#cp-media-capture [data-media=analyze]');
  await wait(query(`${dialog} [data-take-row]`));
  await send('Input.dispatchKeyEvent', {type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27});
  await send('Input.dispatchKeyEvent', {type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27});
  await wait(`!${query(dialog)} && ${query('#cp-media-capture:not([hidden]) [data-media=analyze]')}`);
  await click('#cp-media-capture [data-media=close]');
  await wait(`${query('#cp-media-capture')}.hidden`);
  await analyze('silent', 'empty');
  assert.equal(await evaluate(`!!${query('[data-take-row]')}`), false);
  await closeReview();
  await analyze('invalid', 'error');
  await closeReview();

  assert.deepEqual(await evaluate('takeWrites'), []);
  assert.equal(await evaluate('takeMicRequests'), 0);
  assert.deepEqual(await evaluate(`(${snapshot})()`), before);
  assert.deepEqual(errors, []);
  if (folder) {
    const hash = async file => createHash('sha256').update(await readFile(file)).digest('hex');
    const files = ['src/companion/take-metrics.js', 'src/companion/take-audio.js', 'tests/take-analysis.browser.test.js'];
    const evidence = {date: new Date().toISOString(), kind: 'responsive-browser-synthetic-recordings', nativeAcceptance: false,
      frames, signals: {times, durationMs, wavHz: 440, midiKeys: [60, 64]}, media: before.media,
      buildIndexSha256: await hash(join(process.env.SPINO_BROWSER_ROOT || 'dist', 'index.html')),
      sources: Object.fromEntries(await Promise.all(files.map(async file => [file, await hash(file)]))),
      unchanged: true, microphoneRequested: false, errors};
    await writeFile(join(folder, 'verification.json'), JSON.stringify(evidence, null, 2), {flag: 'wx'});
  }
});
