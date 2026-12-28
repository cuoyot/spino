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

test('PDF markers open just the chosen section or phrase and share one dialog with the map and editor', { timeout: 60000 }, async t => {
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
  const mapOpacity = () => evaluate(`[...document.querySelectorAll('.st-list [data-study=pick]')]
    .map(button => [button.dataset.id, +getComputedStyle(button).opacity])`);
  await click('button.st-node[data-id=c]');
  assert.deepEqual((await mapOpacity()).filter(([,opacity]) => opacity < 1).map(([id]) => id), ['d']);
  await click('button.st-child[data-id=answer]');
  assert.deepEqual((await mapOpacity()).filter(([,opacity]) => opacity === 1).map(([id]) => id), ['answer']);
  if (dir) {
    for (const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      await wait('.st-score canvas:not([hidden])');
      await evaluate(`${query('button.st-child[data-id=answer]')}.scrollIntoView({block:'center'})`);
      await delay(250);
      await capture('map-' + width + 'x' + height);
    }
  }
  await click('button.st-node[data-id=c]');
  await click('[data-study=pdf][data-id=c]');
  const sheet = '.pdf-study-sheet[open]';
  const editor = sheet + '.pdf-study-editor';
  const cardRest = query(sheet + ' article [data-rest-seconds]');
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
  assert.deepEqual(mapView.titles, snapshot.map.blocks.map(block => block.name));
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
  const rail = '.pdf-study-links:not([hidden]) > div';
  const marker = rail + ' > button:is([data-phrase], :only-of-type)';
  const cases = [
    [['question','1'], ['answer','2'], ['development','3–4'], ['development','5–6'], [null,'7'], ['bridge','8']],
    [['bridge','9'], [null,'10'], ['cadence','11–12'], [null,'13–14','d'], [null,'15–16','d']],
  ];
  const name = id => snapshot.map.blocks.find(b => b.id === id).name;
  const numbers = { question: 1, answer: 2, development: 3, bridge: 4, cadence: 5 };
  const fullRange = { c: '1–12', question: '1', answer: '2', development: '3–6', bridge: '8–9', cadence: '11–12', d: '13–16' };
  const label = id => (numbers[id] ? 'Frase ' + numbers[id] + ' · ' : '') + name(id) + ' · Compases ' + fullRange[id];
  const fade = '.pdf-study-links svg.pdf-study-fade';
  const center = selector => evaluate(`(() => {
    const r = ${query(selector)}.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 };
  })()`);
  async function touch(point, dragTo) {
    await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[point] });
    if (dragTo) await send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[dragTo] });
    await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  }
  async function tapBlock(id, selector = marker + '[data-blocks~=' + id + ']') {
    await touch(await center(selector));
    await checkSheet();
    const card = await details();
    assert.deepEqual(card.titles, [name(id)]);
    assert.equal(card.label, label(id));
    assert.equal(await evaluate("reviewSheet.querySelector('header strong').textContent"),
      numbers[id] ? 'Frase ' + numbers[id] : 'Sección');
    assert.equal(await evaluate("reviewSheet.querySelector('article small').textContent"),
      'Movimiento 1 · Compases ' + fullRange[id]);
    assert.deepEqual(await evaluate(`[...reviewSheet.querySelectorAll('[data-loop-block]')].map(button =>
      [button.dataset.loopBlock, button.getAttribute('aria-pressed'), button.textContent])`), [[id,'false','Repetir bloque']]);
  }
  async function checkFocus(id, count) {
    await wait(marker);
    const overlays = await evaluate(`[...document.querySelectorAll('${fade}')].map(svg => ({
      visible: svg.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      hidden: svg.getAttribute('aria-hidden'), pointerEvents: getComputedStyle(svg).pointerEvents,
      opacity: Number(getComputedStyle(svg).opacity)
    }))`);
    assert.deepEqual(overlays, [{ visible: true, hidden: 'true', pointerEvents: 'none', opacity: .55 }], id);
    // Either the button or its parent rail can carry the dimming.
    const buttons = numbers[id] ? marker : rail + ' > button[data-section]';
    const rails = await evaluate(`[...document.querySelectorAll('${buttons}')].map(button => ({
      selected: (button.dataset.phrase || button.dataset.section) === '${id}',
      current: button.classList.contains('pdf-study-current'),
      opacity: getComputedStyle(button).opacity * getComputedStyle(button.parentElement).opacity
    }))`);
    const active = rails.filter(r => r.selected).map(r => r.opacity);
    const other = rails.filter(r => !r.selected).map(r => r.opacity);
    assert.equal(active.length, count, id);
    assert.ok(rails.every(r => r.selected === r.current), id + ' ' + JSON.stringify(rails));
    assert.ok(other.every(opacity => opacity > 0 && opacity < Math.min(...active)),
      id + ' ' + JSON.stringify(rails));
  }
  async function selectBlock(id, count) {
    await tapBlock(id);
    await click(sheet + ' header button:last-child');
    await checkFocus(id, count);
  }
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
        const rail = button.parentElement.getBoundingClientRect();
        const section = button.parentElement.querySelector('button[data-section]');
        const code = button.querySelector('.pdf-study-phrase-id');
        const fits = element => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.left >= rail.left - 1 && box.right <= rail.right + 1 &&
            element.scrollWidth <= element.clientWidth + 1;
        };
        return {
          id: button.dataset.phrase || null, blocks: button.dataset.blocks.split(' ').sort(),
          parent: section?.dataset.section, section: section?.querySelector('.pdf-study-name')?.textContent,
          sectionLabel: section?.getAttribute('aria-label'), visibleRange: button.querySelector('.pdf-study-bars').textContent,
          phrase: button.querySelector('.pdf-study-phrase-name')?.textContent || null,
          code: code?.textContent || null, label: button.getAttribute('aria-label'),
          fits: fits(button) && section && fits(section) && (!code || code.getBoundingClientRect().width > 0),
        };
      })`);
      assert.equal(labels.length, expected.length, size);
      for (const [i, [id, bars, parent = 'c']] of expected.entries()) {
        const item = labels[i];
        assert.equal(item.id, id);
        assert.equal(item.parent, parent);
        assert.equal(item.section, name(parent));
        assert.equal(item.phrase, id && name(id));
        assert.equal(item.code, id && 'F' + numbers[id]);
        assert.equal(item.visibleRange, bars);
        assert.equal(item.sectionLabel, label(parent));
        assert.equal(item.label, label(id || parent));
        assert.deepEqual(item.blocks, (id ? [parent, id] : [parent]).sort());
        assert.ok(item.fits, size + ' ' + item.label);
      }
      await capture('page-' + (page + 1) + '-' + size);
      if (page) {
        await checkFocus('bridge', 1);
        continue;
      }
      if (width === 768) {
        await click('[data-pulse=toggle]:enabled');
        await wait('.pdf-pulses rect.is-current');
        await click('[data-pulse=toggle]');
        await capture('with-beats-' + size);
      }
      await tapBlock('answer');
      await capture('phrase-' + size);
      await evaluate('reviewSheet.scrollTop = 40');
      const before = await details();
      await editAnswer('Editar bloque');
      await capture('editor-' + size);
      await evaluate(query(editor + ' [name=name]') + ".value = 'Draft'");
      if (width === 390) {
        await touch({ x: 4, y: 4, id: 1 });
        await checkSheet(true);
        assert.equal(await evaluate(query(editor + ' [name=name]') + '.value'), 'Draft');
      }
      await click(editor + ' footer button[type=button]');
      await checkSheet();
      assert.deepEqual(await details(), before);
      if (width === 844 || width === 1024) {
        if (width === 1024) {
          // A note submitted while the rest is saving must retain the new duration.
          await evaluate(`{ const rest = ${cardRest}; rest.value = '12'; rest.dispatchEvent(new Event('change')); }`);
        }
        await editAnswer('Notas de estudio');
        assert.equal(await evaluate('document.activeElement.name'), 'note');
        await evaluate(query(editor + ' [name=note]') + ".value = 'Tocar más suave'");
        if (width === 844) {
          await escape();
          await checkSheet();
          assert.deepEqual(await details(), before);
          assert.ok(!await evaluate("reviewSheet.textContent.includes('Tocar más suave')"));
        } else {
          await click(editor + ' button[type=submit]');
          await checkSheet();
          assert.equal(await evaluate(query(sheet + ' article h3') + '.textContent'), 'Respuesta');
          assert.equal(await evaluate(query(sheet + ' article p') + '.textContent'), 'Tocar más suave');
          assert.equal(await evaluate(cardRest + '.valueAsNumber'), 12);
        }
      }
      if (width === 390) {
        const bounds = await evaluate('reviewSheet.getBoundingClientRect().toJSON()');
        const behind = await center(marker + '[data-phrase=question]');
        assert.ok(behind.y < bounds.top);
        await touch({ x: bounds.left + 8, y: bounds.top + bounds.height / 2, id: 1 });
        await checkSheet();
        await touch(behind, { ...behind, x: behind.x + 45 });
        await checkSheet();
        // The tap over another phrase must only dismiss the card.
        await touch(behind);
        await wait('.pdf-study-sheet:not([open])');
      } else await click(sheet + ' header button:last-child');
      await checkFocus('answer', 1);
      await capture('focus-' + size);
      // Touch the other half of the same label to return to the whole section.
      await tapBlock('c', rail + '.pdf-study-phrase:has([data-phrase=answer]) > button[data-section=c]');
      assert.equal(await evaluate(cardRest + '.valueAsNumber'), 10);
      await capture('section-' + size);
      await click(sheet + ' header button:last-child');
      await checkFocus('c', expected.length);
    }
    if (!page) {
      await selectBlock('development', 2);
      await capture('focus-development-1024x768');
      await click('.pdf-study-tools button[aria-pressed=true]');
      assert.equal(await evaluate(`!!${query(fade)}?.checkVisibility()`), false);
      await click('.pdf-study-tools button[aria-pressed=false]');
      await checkFocus('development', 2);
      await selectBlock('bridge', 1);
      await capture('focus-bridge-1024x768');
    }
  }
  await selectBlock('d', 2);
  await capture('focus-section-1024x768');
  await click('[data-pdf=prev]');
  await wait(marker + '[data-phrase=answer]');
  await wait('.pdf-paper[aria-busy=false]');
  assert.equal(await evaluate(`document.querySelectorAll('${fade}').length`), 0);
  await capture('off-page-1024x768');
  await tapBlock('answer');
  await click(sheet + ' [data-loop-block=answer]');
  await wait('.pulse-panel [data-rest-seconds]');
  assert.equal(await evaluate(query('.pulse-panel [data-rest-seconds]') + '.valueAsNumber'), 12);
  await wait('.pdf-pulses rect.is-current[data-bar="2"]');
  assert.deepEqual(await evaluate(`[...new Set([...document.querySelectorAll('.pdf-pulses rect')].map(r => r.dataset.bar))]`), ['2']);
  assert.deepEqual(errors, []);
});
