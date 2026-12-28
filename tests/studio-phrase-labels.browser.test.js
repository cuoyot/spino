import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { emptyData } from '../src/companion/model.js';
import { emptyMap, readMap } from '../src/companion/studio/map.js';
import { studyKey } from '../src/companion/studio/notebook.js';
import { openBrowser } from './browser.js';
import { rhythmPDF } from './pdf-rhythm-fixture.js';

function fixture(source) {
  const data = emptyData();
  data.preferences.language = 'es';
  const work = { id: 'phrase-study', title: 'Pulse study', composer: '', stage: 'En estudio',
    notes: '', passage: '', bpm: 72, target: null, assetId: 'phrase-pdf', onStand: true };
  data.works.push(work);
  const section = { id: 'c', name: 'Sección C', kind: 'section', start: 1, end: 12, movement: 1,
    parent: '', cue: '', note: '', link: '', relation: '' };
  const phrase = (id, name, start, end) => ({ ...section, id, name, start, end, kind: 'phrase', parent: section.id });
  const blocks = [section, phrase('question', 'Pregunta', 1, 1), phrase('answer', 'Respuesta', 2, 2),
    phrase('development', 'Desarrollo', 3, 6), phrase('bridge', 'Enlace', 8, 9),
    phrase('cadence', 'Cadencia', 11, 12), { ...section, id: 'd', name: 'Sección D', start: 13, end: 16 }];
  // Follow the paired staves on the first page and single staves on the second.
  const systems = [1, 2].flatMap(page => [612, 460, 308, 156].map((y, i) => ({
    page, movement: 1, start: 1 + 8 * (page - 1) + 2 * i,
    top: (780 - y - 22) / 780, bottom: (780 - y + (page === 1 ? 128 : 64)) / 780,
    cuts: [40 / 600, 278 / 600, 560 / 600],
  })));
  const score = { sha256: createHash('sha256').update(source).digest('hex'), systems };
  const snapshot = { revision: 1, map: readMap({ ...emptyMap(), blocks, score }) };
  return { data, generation: 'phrase-review', snapshot };
}

test('PDF phrases keep their numbers across systems and share one Studio dialog with the editor', { timeout: 60000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const source = await rhythmPDF(true);
  const seed = fixture(source);
  const { data, generation, snapshot } = seed;
  const work = data.works[0], key = studyKey(generation, work);
  const asset = { id: work.assetId, type: 'application/pdf', name: 'Pulse study.pdf', base64: source.toString('base64') };
  const dir = process.env.STUDIO_LABEL_CAPTURE;
  if (dir) {
    await mkdir(dir, { recursive: true });
    await writeFile(dir + '/study.pdf', source);
    await writeFile(dir + '/notebook.json', JSON.stringify(seed, null, 2));
  }
  async function capture(label) {
    if (!dir) return;
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(dir + '/' + label + '.png', Buffer.from(shot.data, 'base64'));
  }
  const query = selector => `document.querySelector(${JSON.stringify(selector)})`;
  async function wait(selector) {
    for (let n = 0; n < 250; n++) {
      if (await evaluate(`!!${query(selector)}`)) return;
      await delay(40);
    }
    assert.fail(selector + ' ' + await evaluate('document.body.innerText.slice(-450)') + JSON.stringify(errors));
  }
  async function click(selector) {
    await wait(selector);
    await evaluate(query(selector) + '.click()');
  }
  await send('Page.navigate', { url });
  await wait('.cp-today');
  await evaluate(`new Promise((resolve, reject) => {
    const req = indexedDB.open('cuaderno-piano');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction(['state', 'assets'], 'readwrite');
      const state = tx.objectStore('state');
      state.put(${JSON.stringify(data)}, 'current');
      state.put(${JSON.stringify(generation)}, 'study-generation');
      state.put(${JSON.stringify(snapshot)}, ${JSON.stringify(key)});
      tx.objectStore('assets').put(${JSON.stringify(asset)});
      tx.oncomplete = () => { req.result.close(); resolve(true); };
      tx.onabort = () => reject(tx.error);
    };
  })`);
  await send('Page.reload');
  await wait('.cp-today');
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=work-detail][data-id=phrase-study]');
  await click('[data-action=open-studio]');
  await click('[data-study=pdf][data-id=c]');
  const sheet = '.pdf-study-sheet[open]';
  const editor = sheet + '.pdf-study-editor';
  await wait(sheet + ' article');
  await send('Emulation.setDeviceMetricsOverride', { width: 454, height: 837, deviceScaleFactor: 1, mobile: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await delay(350);
  await evaluate(`window.reviewSheet = ${query(sheet)}; true`);
  async function checkSheet(editing = false) {
    await wait(editing ? editor + ' form' : sheet + ':not(.pdf-study-editor) article');
    assert.equal(await evaluate('document.querySelectorAll(".pdf-study-sheet").length'), 1);
    assert.ok(await evaluate(`${query(sheet)} === window.reviewSheet`));
    assert.ok(await evaluate(`!reviewSheet.querySelector("${editing ? 'article' : 'form'}")`));
  }
  const details = () => evaluate(`({
    titles: [...reviewSheet.querySelectorAll('article h3')].map(h => h.textContent),
    top: reviewSheet.scrollTop, dock: reviewSheet.dataset.dock, label: reviewSheet.getAttribute('aria-label')
  })`);
  async function escape() {
    for (const type of ['keyDown','keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
    }
  }
  async function editAnswer(action) {
    await evaluate(`[...reviewSheet.querySelectorAll('article:first-of-type button')]
      .find(button => button.textContent === '${action}').click()`);
    await checkSheet(true);
    assert.equal(await evaluate(query(editor + ' [name=name]') + '.value'), 'Respuesta');
  }
  await checkSheet();
  await click(sheet + ' header button:first-of-type');
  await wait(sheet + ' .pdf-study-add');
  await evaluate('reviewSheet.scrollTop = 32');
  const mapView = await details();
  assert.ok(mapView.top > 0);
  await click(sheet + ' .pdf-study-add');
  await checkSheet(true);
  assert.equal(await evaluate(query(editor + ' [name=name]') + '.value'), '');
  await evaluate(`{
    const kind = reviewSheet.querySelector('[name=kind]');
    kind.value = 'phrase';
    kind.dispatchEvent(new Event('change'));
  }`);
  assert.deepEqual(await evaluate(`['parent','start','end'].map(key => reviewSheet.querySelector('form').elements[key].value)`),
    ['c','7','7']);
  await capture('new-phrase-454x837');
  await escape();
  await checkSheet();
  assert.deepEqual(await details(), mapView);
  await click(sheet + ' header button:last-child');
  await send('Emulation.setEmulatedMedia', { features: [] });
  const marker = '.pdf-study-links:not([hidden]) > div > button';
  const cases = [
    [['question','1'], ['answer','2'], ['development','3–4'], ['development','5–6'], [null,'7'], ['bridge','8']],
    [['bridge','9'], [null,'10'], ['cadence','11–12'], [null,'13–14','d'], [null,'15–16','d']],
  ];
  const name = id => snapshot.map.blocks.find(b => b.id === id).name;
  const numbers = { question: 1, answer: 2, development: 3, bridge: 4, cadence: 5 };
  for (const [page, expected] of cases.entries()) {
    if (page) await click('[data-pdf=next]');
    await wait(marker + (page ? '[data-phrase=cadence]' : '[data-phrase=answer]'));
    for (const [width, height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      await delay(350);
      await wait('.pdf-paper[aria-busy=false]');
      await wait(marker);
      const size = width + 'x' + height;
      const labels = await evaluate(`[...document.querySelectorAll('${marker}')].map(button => {
        const rail = button.parentElement.getBoundingClientRect(), box = button.getBoundingClientRect();
        const code = button.querySelector('.pdf-study-phrase-id');
        return {
          id: button.dataset.phrase || null, blocks: button.dataset.blocks.split(' ').sort(),
          section: button.querySelector('.pdf-study-name')?.textContent,
          phrase: button.querySelector('.pdf-study-phrase-name')?.textContent || null,
          code: code?.textContent || null, label: button.getAttribute('aria-label'),
          fits: box.width > 0 && box.left >= rail.left - 1 && box.right <= rail.right + 1 &&
            button.scrollWidth <= button.clientWidth + 1 && (!code || code.getBoundingClientRect().width > 0),
        };
      })`);
      assert.equal(labels.length, expected.length, size);
      for (const [i, [id, bars, parent = 'c']] of expected.entries()) {
        const item = labels[i];
        assert.equal(item.id, id);
        assert.equal(item.section, name(parent));
        assert.equal(item.phrase, id && name(id));
        assert.equal(item.code, id && 'F' + numbers[id]);
        if (id) assert.ok(item.label.includes('Frase ' + numbers[id]), item.label);
        assert.deepEqual(item.blocks, (id ? [parent, id] : [parent]).sort());
        for (const part of [item.section, item.phrase, 'Compases', bars].filter(Boolean)) {
          assert.ok(item.label.includes(part), item.label + ' must include ' + part);
        }
        assert.ok(item.fits, size + ' ' + item.label);
      }
      await capture('page-' + (page + 1) + '-' + size);
      if (page) continue;
      if (width === 768) {
        await click('[data-pulse=toggle]:enabled');
        await wait('.pdf-pulses rect.is-current');
        await click('[data-pulse=toggle]');
        await capture('with-beats-' + size);
      }
      const point = await evaluate(`(() => {
        const r = ${query(marker + '[data-phrase=answer]')}.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 };
      })()`);
      await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[point] });
      await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
      await checkSheet();
      const articles = await evaluate(`[...document.querySelectorAll('${sheet} article')].map(a =>
        [a.querySelector('h3').textContent, a.querySelector('[data-loop-block]').dataset.loopBlock])`);
      assert.deepEqual(articles, [['Respuesta','answer'], ['Sección C','c']]);
      await capture('phrase-' + size);
      await evaluate('reviewSheet.scrollTop = 40');
      const before = await details();
      await editAnswer('Editar bloque');
      await capture('editor-' + size);
      await evaluate(query(editor + ' [name=name]') + ".value = 'Draft'");
      await click(editor + ' footer button[type=button]');
      await checkSheet();
      assert.deepEqual(await details(), before);
      if (width === 844 || width === 1024) {
        await editAnswer('Notas de estudio');
        assert.equal(await evaluate('document.activeElement.name'), 'note');
        await evaluate(query(editor + ' [name=note]') + ".value = 'Tocar más suave'");
        if (width === 844) {
          assert.ok(before.top > 0);
          await escape();
          await checkSheet();
          assert.deepEqual(await details(), before);
          assert.ok(!await evaluate("reviewSheet.textContent.includes('Tocar más suave')"));
        } else {
          await click(editor + ' button[type=submit]');
          await checkSheet();
          assert.equal(await evaluate(query(sheet + ' article h3') + '.textContent'), 'Respuesta');
          assert.equal(await evaluate(query(sheet + ' article p') + '.textContent'), 'Tocar más suave');
        }
      }
      await click(sheet + ' header button:last-child');
    }
  }
  assert.deepEqual(errors, []);
});
