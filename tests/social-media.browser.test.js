import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { emptyData, beginSession, finishBlock, saveSession, block } from '../src/companion/model.js';

test('photo, story and square sharing export one cover and keep the remaining files in order', async (t) => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true, language: 'es' });
  const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const wait = async (expression) => {
    for (let i = 0; i < 180; i++) {
      if (await evaluate('Boolean(' + expression + ')')) return;
      await new Promise((resolve) => setTimeout(resolve, 70));
    }
    assert.fail('Timed out waiting for ' + expression + ' ' + JSON.stringify(errors));
  };
  const enabled = "document.querySelector('#ss7-share:not(:disabled)')";
  const shot = async (name) => {
    const dir = process.env.SOCIAL_CAPTURE;
    if (!dir) return;
    await mkdir(dir, { recursive: true });
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(dir + '/' + name + '.png', Buffer.from(data, 'base64'));
  };
  const size = async (width, height) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, mobile: true, deviceScaleFactor: 1 });
  await size(390, 844);
  await send('Page.navigate', { url });
  await wait("document.querySelector('.cp-today')");
  const notebook = emptyData();
  notebook.preferences.language = 'es';
  const session = beginSession({ title: 'Not included', context: 'piano', blocks: [block('free')] });
  session.elapsedMs = session.blockElapsedMs = 42 * 60000;
  finishBlock(session, null);
  saveSession(notebook, session, { notes: 'Private notes' });
  await evaluate(`new Promise(resolve=>{const q=indexedDB.open('cuaderno-piano',1);q.onsuccess=()=>{
    const tx=q.result.transaction('state','readwrite');tx.objectStore('state').put(${JSON.stringify(notebook)},'current');
    tx.oncomplete=()=>{q.result.close();resolve()};
  }})`);
  await send('Page.reload');
  await wait("document.querySelector('.cp-today')");
  await click('[data-action=progress]');
  await click('[data-action=share-week]');
  await wait(enabled);
  await evaluate(`(() => {
    window.selections=[];
    window.reviewMedia=async function(colors) {
      const dt=new DataTransfer(), canvas=document.createElement('canvas');
      canvas.width=360;canvas.height=240;
      const ctx=canvas.getContext('2d');
      for(const color of colors){
        ctx.fillStyle=color;ctx.fillRect(0,0,360,240);
        if(color==='video'){
          const chunks=[],stream=canvas.captureStream(10),rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'});
          rec.ondataavailable=e=>chunks.push(e.data);
          const done=new Promise(resolve=>rec.onstop=resolve);
          rec.start();
          for(let j=0;j<6;j++){ctx.fillRect(0,0,20+j,30);await new Promise(r=>setTimeout(r,60))}
          rec.stop();await done;stream.getTracks().forEach(track=>track.stop());
          dt.items.add(new File(chunks,'private.webm',{type:'video/webm'}));
        }else{
          dt.items.add(new File([await new Promise(resolve=>canvas.toBlob(resolve))],'private.png',{type:'image/png'}));
        }
      }
      const input=document.querySelector('#ss7-file');
      input.files=dt.files;await input.onchange();
    };
    navigator.canShare=({files})=>files.length>0;
    navigator.share=async({files})=>{
      const result=[];
      for(const f of files){
        if(f.type.startsWith('video')){result.push([f.name,f.type]);continue}
        const bitmap=await createImageBitmap(f);
        const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;
        const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);
        result.push([f.name,c.width,c.height,[...ctx.getImageData(3,3,1,1).data]]);
        bitmap.close();
      }
      window.selections.push(result);
    };
  })()`);
  await click('#ss7-browse');
  assert.equal(await evaluate("document.querySelectorAll('.ss-grid button').length"), 20);
  await click('[data-collection=retro]');
  assert.equal(await evaluate("document.querySelectorAll('.ss-grid button:not([hidden])').length"), 4);
  await click('.ss-grid [aria-label="Grunge 93"]');
  await wait(enabled);
  for (const [w, h] of [
    [320, 680],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ]) {
    await size(w, h);
    const dims = await evaluate(
      `(()=>{const d=document.querySelector('#spino-share7');return [d.scrollWidth,d.clientWidth,d.getBoundingClientRect().right]})()`,
    );
    assert.ok(dims[0] <= dims[1] + 1 && dims[2] <= w + 1, [w, h, ...dims].join('/'));
    await shot('progress-' + w + 'x' + h);
  }
  const share = async (n) => {
    await wait(enabled);
    await click('#ss7-share');
    await wait('window.selections.length===' + n);
    return evaluate('window.selections.at(-1)');
  };
  assert.deepEqual((await share(1))[0].slice(0, 3), ['01-SPino.jpg', 1080, 1080]);
  await click('[data-ratio=story]');
  assert.equal((await share(2))[0][2], 1920);
  await shot('story');
  await click('[data-ratio=post]');
  await evaluate("reviewMedia(['video','#08a3ac','#ff0000'])");
  assert.equal(await evaluate("document.querySelectorAll('.ss-list button').length"), 3);
  const a = await share(3);
  assert.deepEqual(a[0].slice(0, 3), ['01-SPino.jpg', 1080, 1350]);
  assert.deepEqual(a[1], ['02-SPino.webm', 'video/webm']);
  assert.deepEqual(a[2].slice(0, 3), ['03-SPino.jpg', 360, 240]);
  assert.ok(a[2][3][0] >= 250 && a[2][3][1] < 5);
  await shot('mixed');
  await click('.ss-list button:nth-child(3)');
  await click('#ss7-left');
  assert.deepEqual((await share(4))[2], ['03-SPino.webm', 'video/webm']);
  await click('#ss7-pin');
  assert.ok((await share(5))[1][3][0] < 15);
  await click('#ss7-remove');
  await click('#ss7-remove');
  const video = await share(6);
  assert.equal(video.length, 2);
  assert.deepEqual(video[1], ['02-SPino.webm', 'video/webm']);
  await click('#ss7-close');
  await click('[data-action=share-week]');
  await wait(enabled);
  assert.equal(await evaluate("document.querySelector('.ss-roll button').dataset.style"), 'grunge');
  await click('#ss7-next');
  const before = await evaluate('JSON.stringify(localStorage)');
  await evaluate("navigator.share=async()=>{throw new DOMException('Cancel','AbortError')}; void 0");
  await click('#ss7-share');
  await wait(enabled);
  assert.equal(await evaluate('JSON.stringify(localStorage)'), before);
  await click('#ss7-close');
  assert.deepEqual(errors, []);
});
