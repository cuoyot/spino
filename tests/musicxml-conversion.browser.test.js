import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser, disableWarmup } from './browser.js';
import { inspectBackup, convertBackup } from '../src/companion/backup-format.js';
import { mxlFixture } from './musicxml-fixture.js';

test('one catalogue work keeps its MusicXML and framed PDF across format switches and reloads', { timeout: 120000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const pieceId = 'mt_eb69b7b3cfc165d7';
  const base64 = Buffer.from(mxlFixture()).toString('base64');
  const capture = process.env.XML_CONVERSION_CAPTURE;
  const viewport = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const wait = async (check, label) => {
    const deadline = Date.now() + 20000;
    do {
      if (await check()) return;
      await delay(35);
    } while (Date.now() < deadline);
    const message = await evaluate(`[...document.querySelectorAll('[role=alert],.xml-status,#cp-toast')].map(el=>el.innerText).join(' ')`);
    assert.fail(`Timeout waiting for ${label}. ${message}`);
  };
  const visible = selector => evaluate(`!!document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`);
  const show = selector => wait(() => visible(selector), selector);
  const click = async selector => {
    await show(selector + ':not(:disabled)');
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const action = (name, id) => click(`[data-action="${name}"]${id ? `[data-id="${id}"]` : ''}`);
  const read = (store, key, select = '') => evaluate(`new Promise((resolve,reject)=>{
    const request = indexedDB.open('cuaderno-piano');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const query = db.transaction('${store}').objectStore('${store}').${key ? `get(${JSON.stringify(key)})` : 'getAllKeys()'};
      query.onerror = () => reject(query.error);
      query.onsuccess = () => resolve(query.result${select});
      db.close();
    };
  })`);
  const execution = () => read('state', 'repertoire-library-v2', `.executions['${pieceId}']`);
  const works = () => read('state', 'current', '.works');
  const xmlReady = () => show('.xml-score [data-xml-note]');
  const pdfReady = () => show('.pdf-paper[aria-busy=false] canvas');
  const close = async format => {
    await click(`[data-${format}=close]`);
    await wait(async () => !await visible('dialog.pdf-viewer[open]'), 'score to close');
  };
  const openCatalogue = async () => {
    await show('#app-shell h1');
    if (!await visible('[data-action=catalog]')) await action('piano');
    await action('catalog');
    await show('#library-search');
  };
  const findPiece = async () => {
    await evaluate(`{
      const form = document.querySelector('#library-search');
      form.elements.query.value = '${pieceId}';
      form.requestSubmit();
    }`);
    await show(`[data-piece-id="${pieceId}"]`);
  };
  const screenshot = async name => {
    if (!capture) return;
    await mkdir(capture, { recursive: true });
    const image = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(`${capture}/conversion-${name}.png`, Buffer.from(image.data, 'base64'));
  };
  async function layouts(state) {
    if (!capture) return;
    for (const [width, height] of [[320,568],[390,844],[568,320],[667,375],[844,390],[1024,768],[768,1024]]) {
      if (state === 'warning') await click('[data-cancel-pdf]');
      await viewport(width, height);
      await delay(500);
      if (state === 'warning') {
        await click('[data-convert-pdf]');
        const summary = await evaluate("document.querySelector('[data-conversion-dialog][open] strong').textContent");
        assert.ok(summary.includes(`${width} × ${height} px`));
      }
      await screenshot(state + '-' + width + 'x' + height);
      const issues = await evaluate(`(() => {
        const scope = document.querySelector('[data-conversion-dialog][open]') || document.querySelector('.pdf-widget');
        const result = [];
        for (const e of scope.querySelectorAll('button, input, summary')) {
          const b = e.getBoundingClientRect();
          if (!b.width || !b.height || e.closest('details:not([open])') && !e.matches('summary')) continue;
          if (b.left < -1 || b.right > innerWidth+1 || b.top < -1 || b.bottom > innerHeight + 1 ||
              !e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))) {
            result.push([e.getAttribute('aria-label')||e.textContent||e.type, Math.round(b.x), Math.round(b.y)]);
          }
        }
        return result;
      })()`);
      assert.deepEqual(issues, [], state + ' has unreachable controls at ' + width + 'x' + height);
    }
  }
  const setDefault = async format => {
    await click(`[data-default-format=${format}]`);
    await wait(async () => (await execution()).framedPDF.defaultFormat === format, `saved ${format} preference`);
    assert.equal(await visible(`[data-default-format=${format}]:checked`), true);
  };

  // Only the synthetic MXL enters the disposable notebook, including on reload.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `{
    const original = window.fetch;
    window.fetch = (url, options) => String(url).startsWith('https://raw.githubusercontent.com/')
      ? Promise.resolve(new Response(Uint8Array.from(atob('${base64}'), c=>c.charCodeAt(0)), {
          headers: { 'Content-Type': 'application/octet-stream', ETag: '"synthetic-fixture"' }
        }))
      : original(url, options);
  }` });
  await viewport(768, 1024);
  await send('Page.navigate', { url });
  await show('#app-shell h1');
  await disableWarmup(evaluate);
  await openCatalogue();
  await action('downloads');
  await show('#wifi-only');
  await evaluate(`if (document.querySelector('#wifi-only').checked) document.querySelector('#wifi-only').click()`);
  await action('catalog');
  await show('#library-search');
  await findPiece();
  await action('library-detail', pieceId);
  await action('library-download', pieceId);
  await show('[data-action=library-practice]:not(:disabled)');
  await action('library-add-work', pieceId);
  await show('[data-action=work-detail]');
  const before = await execution(), originalWorks = await works();
  const work = originalWorks.find(item => item.libraryId === pieceId);
  assert.equal(work.assetId, before.assetId);
  assert.equal((await read('assets', before.assetId)).base64, base64);
  const originalKeys = await read('assets');
  await action('library-preview', pieceId);
  await xmlReady();
  await click('[data-xml=options]');
  await click('[data-xml-digit="4"]');
  await layouts('annotate');
  await evaluate(`{
    const note = document.querySelector('.xml-score [data-xml-note]');
    const rect = (note.querySelector('.vf-notehead') || note).getBoundingClientRect();
    note.dispatchEvent(new MouseEvent('click', { bubbles:true, clientX:rect.left+rect.width/2, clientY:rect.top+rect.height/2 }));
  }`);
  await wait(async () => (await read('assets', before.assetId)).musicxmlMarks?.some(mark => mark.digit === '4'), 'saved fingering');
  const original = await read('assets', before.assetId);
  await click('[data-xml-action=view]');
  await click('[data-xml-show=heading]');
  await evaluate(`{
    const zoom = document.querySelector('[data-xml-zoom]');
    zoom.value = '120';
    zoom.dispatchEvent(new Event('change', { bubbles:true }));
  }`);
  await layouts('xml-framing');
  await click('[data-convert-pdf]');
  const prompt = 'dialog[data-conversion-dialog][open]';
  await show(prompt);
  const warning = await evaluate(`document.querySelector('${prompt}').innerText`);
  for (const detail of [/PDF/i, /120\s*%/, /MusicXML/i, /MIDI/i]) assert.match(warning, detail);
  await layouts('warning');
  await click(prompt + ' [data-cancel-pdf]');
  await wait(async () => !await visible(prompt), 'cancelled warning');
  await xmlReady();
  assert.deepEqual(await read('assets'), originalKeys);
  assert.equal((await execution()).framedPDF, undefined);
  assert.deepEqual(await read('assets', before.assetId), original);

  await click('[data-convert-pdf]');
  await click(prompt + ' [data-confirm-pdf]');
  await pdfReady();
  const { assetId: pdfId, defaultFormat } = (await execution()).framedPDF;
  assert.equal(defaultFormat, 'pdf');
  assert.notEqual(pdfId, before.assetId);
  const pdf = await read('assets', pdfId);
  assert.equal(pdf.type, 'application/pdf');
  assert.equal(pdf.pieceId, pieceId);
  assert.equal(pdf.musicxmlSource.zoom, 1.2);
  assert.equal(pdf.musicxmlSource.view.heading, false);
  assert.deepEqual(pdf.musicxmlSource.selection, before.selection);
  assert.match(pdf.base64, /^JVBERi0/);
  assert.equal(await visible('.xml-score-viewer'), false);
  assert.ok(await evaluate(`(()=>{
    const canvas = document.querySelector('.pdf-paper canvas');
    const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    for (let i=0;i<pixels.length;i+=4) if (pixels[i]>150 && pixels[i+1]<130 && pixels[i+2]<130) return true;
    return false;
  })()`), 'the visible red fingering is part of the converted page');
  if (capture) {
    for (const [width, height] of [[390,844],[844,390],[1024,768],[768,1024]]) {
      await viewport(width, height);
      await delay(300);
      await pdfReady();
      await screenshot(`pdf-${width}x${height}`);
    }
  }
  await close('pdf');

  // A temporary switch must leave the preferred format untouched.
  await action('library-preview', pieceId);
  await pdfReady();
  await click('[data-pdf=tools]');
  await click('[data-pdf=view]');
  await layouts('pdf-framing');
  assert.equal(await visible('[data-open-format=pdf]:checked'), true);
  assert.equal(await visible('[data-default-format=pdf]:checked'), true);
  assert.equal(await visible('.pdf-framing-extra'), false);
  assert.equal(await visible('[data-pdf=fullscreen] svg'), true);
  assert.equal(await visible('[data-pdf=reset-view] svg'), true);
  await click('[data-pdf=annotations]');
  await click('button[data-tool=fingering]');
  await click('[data-finger="2"]');
  const point = await evaluate(`(() => {
    const r=document.querySelector('.pdf-paper').getBoundingClientRect();
    return { x:r.left+r.width*.5, y:r.top+r.height*.22, id:1 };
  })()`);
  await send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
  await wait(async () => (await read('assets', pdfId)).annotations?.marks.length === 1, 'PDF-only annotation');
  await click('[data-pdf=view]');
  await click('[data-open-format=musicxml]');
  await xmlReady();
  assert.equal((await execution()).framedPDF.defaultFormat, 'pdf');
  await click('[data-xml=options]');
  await click('[data-xml-action=view]');
  assert.equal(await evaluate(`document.querySelector('[data-xml-zoom]').value`), '120');
  assert.equal(await evaluate(`document.querySelector('[data-xml-show=heading]').checked`), false);
  await close('xml');
  await action('work-detail', work.id);
  await action('open-pdf', work.id);
  await pdfReady();
  await click('[data-pdf=tools]');
  await click('[data-pdf=view]');
  await setDefault('musicxml');
  assert.equal(await visible('.pdf-paper'), true, 'changing the default leaves the current page open');
  await close('pdf');

  await send('Page.reload');
  await openCatalogue();
  await findPiece();
  await action('library-preview', pieceId);
  await xmlReady();
  await click('[data-xml=options]');
  await click('[data-xml-action=view]');
  await layouts('xml-paired');
  assert.equal(await visible('[data-open-format=musicxml]:checked'), true);
  assert.equal(await visible('[data-default-format=musicxml]:checked'), true);
  await setDefault('pdf');
  assert.equal(await visible('.xml-score-viewer'), true);
  await click('[data-open-format=pdf]');
  await pdfReady();
  await close('pdf');
  await action('work-detail', work.id);
  await action('open-pdf', work.id);
  await pdfReady();
  await close('pdf');
  // Studio must use the converted PDF and leave the original MusicXML intact.
  await action('open-studio', work.id);
  await click('[data-study=add]');
  await evaluate(`{
    const form = document.querySelector('#cp-dialog .studio-editor');
    form.elements.name.value = 'Opening';
    form.elements.cue.value = 'Left hand';
    form.requestSubmit();
  }`);
  await show('[data-study=locate]');
  await click('[data-study=pdf]');
  await pdfReady();
  await show('.pdf-study-sheet[open] article');
  assert.equal(await evaluate("document.querySelector('.pdf-study-sheet article strong').textContent"), 'Left hand');
  await click('.pdf-study-sheet header button[aria-label]');
  await close('pdf');
  await click('[data-study=back]');
  await show('[data-action=practice-work]');
  const after = await execution();
  assert.equal(after.framedPDF.assetId, pdfId);
  assert.equal(after.framedPDF.defaultFormat, 'pdf');
  for (const key of ['assetId', 'sha256', 'sourceAssetId', 'selection', 'configHash', 'analysis']) {
    assert.deepEqual(after[key], before[key], key);
  }
  assert.deepEqual(await works(), originalWorks);
  assert.deepEqual(await read('assets'), [...originalKeys, pdfId].sort());
  assert.deepEqual(await read('assets', before.assetId), original);
  assert.equal((await read('assets', pdfId)).base64, pdf.base64);
  const savedPDF = await read('assets', pdfId);
  assert.equal(savedPDF.annotations.marks.length, 1);
  const book = { format:'cuaderno-piano', version:1, data:await read('state','current'),
    library:await read('state','repertoire-library-v2'), assets:[original,savedPDF] };
  const restored = inspectBackup(convertBackup(JSON.stringify(book),2)).backup;
  assert.deepEqual(restored.library.executions[pieceId].framedPDF, after.framedPDF);
  assert.deepEqual(restored.assets, book.assets);
  assert.throws(() => inspectBackup(JSON.stringify({...book,assets:[original]})));
  await action('practice-work', work.id);
  await show('#prepare-form');
  await evaluate(`document.querySelector('#prepare-form').requestSubmit()`);
  await pdfReady();
  await click('.pdf-study-tools button:last-child');
  await show('.pdf-study-sheet[open] [data-loop-block]');
  assert.equal(await evaluate("document.querySelector('.pdf-study-sheet article h3').textContent"), 'Opening');
  await click('.pdf-study-sheet header button[aria-label]');
  await click('[data-pdf=tools]');
  await click('[data-pdf=view]');
  const session = await read('state','current','.active');
  await layouts('practice-pdf');
  await click('[data-open-format=musicxml]');
  await xmlReady();
  await click('[data-xml=options]');
  await click('[data-xml-action=view]');
  await layouts('practice-xml');
  await click('[data-open-format=pdf]');
  await pdfReady();
  await show('.pdf-study-tools button:last-child');
  assert.equal(await evaluate("document.querySelector('.score-timer').dataset.running"), 'false');
  const resumed = await read('state','current','.active');
  assert.equal(resumed.blocks[0].workId, work.id);
  assert.deepEqual(resumed.blocks, session.blocks);
  assert.deepEqual((await read('assets', pdfId)).annotations, savedPDF.annotations);
  assert.deepEqual(errors, []);
});
