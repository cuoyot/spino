import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, useFrameAudio } from './browser.js';
import { beginSession, block, emptyData, validateData } from '../src/companion/model.js';
import { warmupPassSeconds } from '../src/companion/warmups.js';

test('Hanon keeps a single count-in when a faster exercise starts on a new page', { timeout: 30000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  // Three bars per page put the change of exercise exactly on a page boundary.
  await send('Emulation.setDeviceMetricsOverride', { width: 970, height: 560, deviceScaleFactor: 1, mobile: true });
  await useFrameAudio(send);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    let time=1000, id=0;
    const frames=new Map();
    performance.now=()=>time;
    requestAnimationFrame=fn=>{frames.set(++id,fn);return id;};
    cancelAnimationFrame=id=>frames.delete(id);
    window.frameAt=at=>{time=at;const batch=[...frames.values()];frames.clear();batch.forEach(fn=>fn(time));};
    window.loops=[];
    for (const action of ['start','stop']) {
      const original=AudioBufferSourceNode.prototype[action];
      AudioBufferSourceNode.prototype[action]=function(...args){
        if(this.loop) {
          const barMs = 1000*this.buffer.duration/this.playbackRate.value;
          loops.push([action,Math.round(args[0]*1e6)/1000,Math.round(barMs*1000)/1000]);
        }
        return original.apply(this,args);
      };
    }
  ` });
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{
    let n=0;const timer=setInterval(()=>{
      if(${condition}){clearInterval(timer);resolve();}
      else if(++n>500){clearInterval(timer);reject(Error('Hanon timing timeout'));}
    },20);
  })`);
  await send('Page.navigate', { url });
  await wait(`document.querySelector('.cp-today')`);
  const fixture = emptyData();
  const warmup = block('warmup', { target:'hanon-1', exercises:['hanon-1','hanon-2'], minutes:3,
    bpm:60, figures:'2', hand:'both', presentation:'page' });
  fixture.active = beginSession({ title:'Hanon timing', context:'piano', blocks:[warmup] });
  validateData(fixture);
  await evaluate(`new Promise((resolve,reject)=>{
    const q=indexedDB.open('cuaderno-piano');q.onerror=reject;
    q.onsuccess=()=>{
      const db=q.result,tx=db.transaction('state','readwrite');
      tx.objectStore('state').put(${JSON.stringify(fixture)},'current');
      tx.oncomplete=()=>{db.close();resolve();};tx.onabort=reject;
    };
  })`);
  await send('Page.reload');
  await wait(`document.querySelector('[data-action=resume-session]')`);
  await evaluate(`document.querySelector('[data-action=resume-session]').click();document.querySelector('[data-action=open-reader]').click()`);
  await wait(`document.querySelector('[data-warmup-start]')`);
  await evaluate(`document.querySelector('[data-warmup-start]').click()`);
  await wait(`__sr.timed && __sr.layout.page`);

  const first = await evaluate('__sr.timed.t0');
  const page = await evaluate('__sr.layout.endBeat');
  const beats = warmupPassSeconds(warmup); // One second per beat at 60 BPM.
  assert.equal(beats % page, 0);
  const turn = end => first + (end + 4 * (end / page - 1)) * 1000;
  for (let end = page; end < beats; end += page) {
    await evaluate(`frameAt(${turn(end)})`);
    assert.equal(await evaluate('__sr.layout.startBeat'), end);
  }
  const boundary = turn(beats);
  await evaluate(`frameAt(${boundary - 900})`);
  await evaluate(`frameAt(${boundary - 1})`);
  assert.equal(await evaluate('__sr.settings.bpm'), 60);
  // A delayed frame must not move the audio handoff or add a second bar of count-in.
  await evaluate(`frameAt(${boundary + 80})`);
  assert.deepEqual(await evaluate('[__sr.layout.startBeat,__sr.line.warmIndex,__sr.settings.bpm]'), [beats,1,64]);
  const change = boundary, period = 60000 / 64;
  assert.deepEqual(await evaluate('loops'), [
    ['start',first-4000,4000], ['stop',change,4000], ['start',change,4*period],
  ]);
  const count = at => evaluate(`frameAt(${at});Number(document.querySelector('#count-in:not([hidden])')?.textContent || 0)`);
  assert.equal(await count(change + period - 1), 4);
  for (let i=1;i<=4;i++) assert.equal(await count(change + i*period + 1), 4-i);
  const downbeat = change + 4*period;
  assert.equal(await evaluate('__sr.layout.litBeat'), beats);
  await evaluate(`frameAt(${downbeat + period - 1})`);
  assert.equal(await evaluate('__sr.layout.litBeat'), beats);
  await evaluate(`frameAt(${downbeat + period + 1})`);
  assert.equal(await evaluate('__sr.layout.litBeat'), beats + 1);
  // Turning off the metronome must also remove the silent count-in at a page break.
  const turnWithoutClicks = await evaluate(`(()=>{
    const click=id=>document.querySelector('[data-managed="'+id+'"]').click();
    click('options'); click('metronome'); click('timer');
    const end=__sr.layout.endBeat, origin=__sr.timed.t0;
    frameAt(origin + (end + 1) * __sr.timed.period + 1);
    frameAt(performance.now()+10);
    return [__sr.layout.startBeat, __sr.layout.litBeat, __sr.timed.t0===origin,
      document.querySelector('#count-in').hidden, document.querySelector('.beat-track').hidden,
      loops.filter(([action])=>action==='start').length];
  })()`);
  assert.deepEqual(turnWithoutClicks, [beats+page, beats+page+1, true, true, true, 2]);
  assert.deepEqual(errors, []);
});
