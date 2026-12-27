import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { PDFDocument } from 'pdf-lib';
import { openBrowser } from './browser.js';
import { emptyData } from '../src/companion/model.js';
import { emptyMap } from '../src/companion/studio/map.js';

// Four printed cells, with a closed first ending and an open second ending.
async function repeatPDF() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 780]);
  const line = (x, y, x2, y2, thickness = 1) =>
    page.drawLine({ start: { x, y }, end: { x: x2, y: y2 }, thickness });
  for (const top of [540, 454]) {
    for (let i = 0; i < 5; i++) line(40, top - i * 8, 560, top - i * 8, .75);
    for (const x of [85, 140, 200, 255, 330, 385, 460, 515]) {
      page.drawEllipse({ x, y: top - 24, xScale: 5, yScale: 4 });
      line(x + 5, top - 24, x + 5, top + 4);
    }
    for (const y of [top - 12, top - 20]) page.drawCircle({ x: 290, y, size: 1.65 });
  }
  for (const x of [40, 170, 295, 430, 560]) line(x, 540, x, 422, 1.2);
  line(300, 540, 300, 422, 4);
  for (const [left, right, number] of [[171, 294, '1.'], [304, 429, '2.']]) {
    line(left, 554, left, 570);
    line(left, 570, right, 570);
    if (number === '1.') line(right, 570, right, 554);
    page.drawText(number, { x: left + 6, y: 555, size: 13 });
  }
  return Buffer.from(await doc.save()).toString('base64');
}

test('Studio numbers both endings together and the PDF metronome visits one ending per pass', { timeout: 45000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const query = selector => `document.querySelector(${JSON.stringify(selector)})`;
  async function wait(condition) {
    for (let i = 0; i < 250; i++) {
      if (await evaluate(`Boolean(${condition})`)) return;
      await delay(40);
    }
    assert.fail(condition + ' ' + await evaluate('document.body.innerText.slice(-400)') + JSON.stringify(errors));
  }
  async function click(selector) {
    await wait(query(selector));
    await evaluate(query(selector) + '.click()');
  }
  async function tap(selector) {
    const point = await evaluate(`(() => {
      const r = ${query(selector)}.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 };
    })()`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  const data = emptyData();
  const work = { id: 'repeats', title: 'Two endings', composer: '', addedAt: '2026-12-27T00:00:00Z',
    assetId: 'score', stage: 'En estudio', onStand: true, notes: '', passage: '', bpm: 80, target: null };
  data.works.push(work);
  const asset = { id: work.assetId, type: 'application/pdf', format: 'pdf', name: 'Endings.pdf',
    base64: await repeatPDF(), annotations: { version: 1, marks: [] } };
  const block = { id: 'both', name: 'Both endings', kind: 'section', movement: 1, start: 1, end: 3,
    parent: '', cue: '', note: '', link: '', relation: '' };
  const snapshot = { revision: 1, map: { ...emptyMap(), blocks: [block] } };
  const key = ['study-v1', 'review', work.id, work.addedAt];
  await send('Emulation.setDeviceMetricsOverride', { width: 768, height: 1024, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url });
  await wait(query('.cp-today'));
  await evaluate(`new Promise((resolve, reject) => {
    const request = indexedDB.open('cuaderno-piano');
    request.onsuccess = () => {
      const tx = request.result.transaction(['state', 'assets'], 'readwrite');
      const state = tx.objectStore('state');
      state.put(${JSON.stringify(data)}, 'current');
      state.put('review', 'study-generation');
      state.put(${JSON.stringify(snapshot)}, ${JSON.stringify(key)});
      tx.objectStore('assets').put(${JSON.stringify(asset)});
      tx.oncomplete = () => { request.result.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  })`);
  await send('Page.reload');
  await wait(query('.cp-today'));
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=work-detail][data-id=repeats]');
  await click('[data-action=open-studio]');
  await click('[data-study=locate]');
  await wait(query('.st-score canvas:not([hidden])'));
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('.st-numbers span')].map(n => +n.textContent)`), [1, 2, 2, 3]);
  // The number strip spans the cropped staff, even when it occupies only
  // part of the PDF page. Each ending has its own printed area.
  const edges = await evaluate(`(() => {
    const r = document.querySelector('.st-paper canvas').getBoundingClientRect();
    return [...document.querySelectorAll('.st-numbers span')].map(s => (s.getBoundingClientRect().right - r.left) / r.width);
  })()`);
  for (const [i, x] of [170,295,430,560].entries()) assert.ok(Math.abs(edges[i] - (x - 40) / 520) < .02);
  await click('[data-study=back]');
  await click('[data-action=open-pdf]');
  await wait(query('.pdf-paper[aria-busy=false]'));
  await click('[data-pulse=toggle]');
  await wait(query('.pdf-pulses rect.is-current'));
  await evaluate(`{
    for (const [selector, value] of [['.pulse-tempo input', '240'], ['[data-pulse=meter]', '2/4']]) {
      const field = document.querySelector(selector);
      field.value = value;
      field.dispatchEvent(new Event('change'));
    }
    const guide = document.querySelector('.pdf-pulses');
    window.played = [];
    new MutationObserver(() => {
      if (!guide.classList.contains('is-playing')) return;
      const { bar, ending, beat } = guide.querySelector('rect.is-current').dataset;
      const point = [Number(bar), Number(ending || 0), Number(beat)];
      if (point.some((n, i) => played.at(-1)?.[i] !== n)) played.push(point);
    }).observe(guide, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }`);
  await click('[data-pulse=toggle]');
  await tap('[data-pulse=play]');
  await wait('played.length && !' + query('.pdf-pulses.is-playing'));
  const visits = await evaluate('played');
  assert.deepEqual(visits.filter(([, , beat]) => beat === 1).map(([bar, ending]) => [bar, ending]),
    [[1, 0], [2, 1], [1, 0], [2, 2], [3, 0]]);

  // The explicit loop follows one printed ending, even with a shared number.
  await click('[data-pulse=toggle]');
  await click('[data-pulse=loop]');
  await click('[data-pulse=toggle]');
  await tap('.pdf-pulses rect[data-ending="2"][data-beat="1"]');
  await wait(query('.pdf-pulses rect.is-current[data-ending="2"]'));
  await evaluate('played.length = 0');
  await tap('[data-pulse=play]');
  await wait('played.length >= 5');
  await tap('[data-pulse=play]');
  assert.deepEqual(await evaluate('played.slice(0, 5)'), [[2, 2, 1], [2, 2, 2], [2, 2, 1], [2, 2, 2], [2, 2, 1]]);
  assert.deepEqual(errors, []);
});
