import test from 'node:test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';
import { emptyData, beginSession, finishBlock, saveSession, block, validateData } from '../src/companion/model.js';

test('saved practice fits a phone, retains actions and returns to history', async t => {
  const data = emptyData();
  data.preferences.language = 'es';
  data.preferences.name = 'Pianista';
  data.works.push({id:'a', title:'FÜR ELISE', composer:'Beethoven', stage:'En estudio', notes:'', passage:'', target:null, bpm:60});
  const active = beginSession({title:'Práctica de piano · Tarde', context:'midi',
    blocks:[block('reading'),block('repertoire',{workId:'a'})]});
  for (const ms of [880520,1568510]) {
    active.elapsedMs += ms;
    active.blockElapsedMs = ms;
    finishBlock(active);
  }
  const session = saveSession(data, active, {mood:4});
  validateData(data);
  const {send, evaluate, url, errors} = await openBrowser(t, {companion:true, language:'es'});
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const action = name => click(`[data-action="${name}"]`);
  async function wait(selector) {
    for(let i=0;i<100;i++) {
      if(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)) return;
      await new Promise(resolve => setTimeout(resolve,50));
    }
    assert.fail(selector + ' ' + JSON.stringify(errors));
  }
  const resize = (width,height) => send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
  await resize(384,750);
  await send('Page.navigate',{url});
  await wait('.cp-today');
  await evaluate(`new Promise(resolve => {
    const q=indexedDB.open('cuaderno-piano',1);
    q.onsuccess=()=>{
      const tx=q.result.transaction('state','readwrite');
      tx.objectStore('state').put(${JSON.stringify(data)},'current');
      tx.oncomplete=()=>{q.result.close();resolve(true);};
    };
  })`);
  await send('Page.reload');
  await wait('.cp-today');
  await action('progress');
  const open = () => click(`[data-action=session-detail][data-id="${session.id}"]`);
  await open();
  await wait('.cp-saved-detail');
  for(const [w,h] of [[320,640],[384,750],[750,384],[800,1280],[1280,800]]) {
    await resize(w,h);
    if (process.env.DETAIL_CAPTURE) {
      await evaluate('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
      await mkdir(process.env.DETAIL_CAPTURE,{recursive:true});
      const {data} = await send('Page.captureScreenshot',{format:'png'});
      await writeFile(`${process.env.DETAIL_CAPTURE}/${w}x${h}.png`, Buffer.from(data,'base64'));
    }
    const layout = await evaluate(`(() => {
      const p=document.querySelector('.cp-page');
      return [p.scrollWidth-p.clientWidth,p.scrollHeight-p.clientHeight,
        [...p.querySelectorAll('button')].filter(b=>b.checkVisibility()).map(b=>b.dataset.action)];
    })()`);
    assert.equal(layout[0],0);
    assert.equal(layout[1],0);
    assert.deepEqual(layout[2],['profile-back','share-practice','repeat-session']);
    await click('.cp-work-menu summary');
    assert.ok(await evaluate(`[...document.querySelectorAll('.cp-work-menu-items button')].every(b=>b.offsetHeight>=44)`));
    await evaluate("document.querySelector('.cp-work-menu-items button').focus()");
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});
    assert.ok(await evaluate("document.activeElement.matches('.cp-work-menu:not([open]) summary')"));
  }
  await resize(384,750);
  for(const [name,selector] of [['edit-saved-practice','#saved-practice-form'],['edit-session-notes','textarea[name=notes]'],['delete-session','#cp-confirm']]) {
    await click('.cp-work-menu summary');
    await action(name);
    await wait('#cp-dialog[open] '+selector);
    if (name === 'edit-session-notes') {
      await evaluate("document.querySelector('#cp-dialog textarea[name=notes]').value='Repetir el salto'");
      await click('#cp-dialog button[type=submit]');
      await wait('.cp-result-note');
      assert.equal(await evaluate("document.querySelector('.cp-result-note p').textContent"), 'Repetir el salto');
    } else {
      await click('#cp-dialog [data-action=close-dialog]');
    }
    await wait('.cp-saved-detail');
  }
  await action('profile-back');
  await wait('[data-view=progress]');
  await open();
  await wait('.cp-result-note');
  await action('repeat-session');
  await wait('[data-view=prepare]');
  assert.deepEqual(errors,[]);
});
