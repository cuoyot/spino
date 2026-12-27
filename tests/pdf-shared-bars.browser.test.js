import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { openBrowser } from './browser.js';
import { emptyData } from '../src/companion/model.js';
import { emptyMap } from '../src/companion/studio/map.js';

// Two printed system numbers confirm a pickup. The long beam on the third
// system must not hide that staff or change the numbering on the next page.
async function fixture() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.TimesRomanBold);
  for (const first of [0, 6]) {
    const page = doc.addPage([600, 780]);
    const line = (x, y, x2, y2, thickness) =>
      page.drawLine({ start: { x, y }, end: { x: x2, y: y2 }, thickness });
    for (const [i, y] of [620, 420, 220].entries()) {
      const bar = first + i * 2;
      if (bar) page.drawText(String(bar), { x: 25, y: y + 14, size: 12, font });
      for (const top of [y, y - 86]) {
        for (let j = 0; j < 5; j++) line(40, top - j * 8, 560, top - j * 8, .75);
        for (const x of [98, 315]) page.drawEllipse({ x, y: top - 24, xScale: 5, yScale: 4 });
      }
      if (bar === 4) line(60, y - 90, 540, y - 90, 1.3);
      for (const x of [40, bar ? 278 : 164, 560]) line(x, y, x, y - 118, 1.2);
    }
  }
  const bytes = Buffer.from(await doc.save());
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const data = emptyData();
  const work = { id: 'pulse', title: 'Pulse study', composer: '', addedAt: '2026-12-27T00:00:00Z',
    assetId: 'score', stage: 'En estudio', onStand: true, notes: '', passage: '', bpm: 80, target: null };
  data.works.push(work);
  const asset = { id: work.assetId, type: 'application/pdf', format: 'pdf', name: 'Pulse.pdf',
    base64: bytes.toString('base64'), annotations: { version: 1, marks: [] },
    scoreView: { version: 1, pulseEdits: [
      { page: 1, bar: 0, meter: '1/4' },
      { page: 2, bar: 0, meter: '3/4', positions: [.15, .26, .37] }
    ] } };
  const opening = { id: 'opening', name: 'Opening', kind: 'section', movement: 1, start: 0, end: 5,
    parent: '', cue: '', note: '', link: '', relation: '' };
  const continuation = { ...opening, id: 'second', name: 'Second page', start: 6, end: 11,
    pdfStart: { page: 2, x: .21, y: .28, sha256 } };
  const manual = { ...opening, id: 'manual', name: 'Return', start: 12, end: 15,
    link: 'opening', relation: 'repeat', pdfStart: { page: 1, x: .84, y: .42, sha256 } };
  const key = ['study-v1', 'review', work.id, work.addedAt];
  const snapshot = { revision: 1, map: { ...emptyMap(), blocks: [opening, continuation, manual] } };
  return { data, asset, key, snapshot };
}

for (const first of ['Studio', 'metronome']) {
  test(`PDF bar detection is shared when ${first} opens first`, { timeout: 60000 }, async t => {
    const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
    const { data, asset, key, snapshot } = await fixture();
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
    const notebook = body => evaluate(`new Promise((resolve, reject) => {
      const request = indexedDB.open('cuaderno-piano');
      request.onsuccess = () => {
        const tx = request.result.transaction(['state', 'assets'], 'readwrite');
        const state = tx.objectStore('state'), assets = tx.objectStore('assets');
        ${body}
        tx.oncomplete = () => { request.result.close(); resolve(result.result); };
        tx.onabort = () => reject(tx.error);
      };
    })`);
    if (first === 'Studio') {
      // WebView 113 can read streams but does not expose their async iterator.
      await send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'delete ReadableStream.prototype[Symbol.asyncIterator];',
      });
    }
    await send('Page.navigate', { url });
    await wait(query('.cp-today'));
    await notebook(`
      state.put(${JSON.stringify(data)}, 'current');
      state.put('review', 'study-generation');
      state.put(${JSON.stringify(snapshot)}, ${JSON.stringify(key)});
      const result = assets.put(${JSON.stringify(asset)});
    `);
    await send('Page.reload');
    await wait(query('.cp-today'));
    await evaluate(`{
      window.scanCount = 0;
      window.Worker = class extends Worker {
        constructor(url, options) { super(url, options); this.scan = String(url).includes('pdf-pulse-worker'); }
        postMessage(...args) { if (this.scan) window.scanCount++; return super.postMessage(...args); }
      };
    }`);
    await click('.cp-nav [data-action=piano]');
    await click('[data-action=work-detail][data-id=pulse]');
    const studioBars = [], beats = [];
    async function studio() {
      await click('[data-action=open-studio]');
      await click('[data-study=locate]');
      for (const id of ['opening', 'second']) {
        if (id === 'second') await click('button.st-track[data-id=second]');
        await wait(query(`.st-score[data-block=${id}] canvas:not([hidden])`));
        studioBars.push(await evaluate(`[...document.querySelectorAll('.st-numbers span')].map(n => +n.textContent)`));
      }
      const before = await notebook(`const result = state.get(${JSON.stringify(key)});`);
      await click('[data-study=locate]');
      await wait(query('[data-study=redo]') + ' && !' + query('[data-study=locate]') + '.disabled');
      const refreshed = await notebook(`const result = state.get(${JSON.stringify(key)});`);
      assert.deepEqual(refreshed.map, before.map);
      assert.equal(refreshed.revision, before.revision + 1);
      await click('[data-study=undo]');
      await wait(query('[data-study=redo]') + ' && !' + query('[data-study=redo]') + '.disabled');
      await click('[data-study=back]');
    }
    async function metronome() {
      await click('[data-action=open-pdf]');
      await wait(query('.pdf-paper[aria-busy=false]'));
      await click('[data-pulse=toggle]');
      for (const page of [1, 2]) {
        if (page === 2) await click('[data-pdf=next]');
        await wait(query('.pdf-page-count') + `?.textContent === '${page} / 2' && ` + query('.pdf-pulses rect.is-current'));
        beats.push(await evaluate(`[...document.querySelectorAll('.pdf-pulses rect')].map(r => ({
          bar: +r.dataset.bar, x: r.x.baseVal.value / 10000, y: r.y.baseVal.value / 10000
        }))`));
      }
      await click('[data-pdf=close]');
      await wait('!' + query('.pdf-viewer'));
    }
    async function checkStudyLabels() {
      await click('[data-action=open-studio]');
      await click('button.st-track[data-id=opening]');
      const colors = await evaluate(`Object.fromEntries([...document.querySelectorAll('button.st-track')].map(button =>
        [button.dataset.id, { tone: button.dataset.tone, color: getComputedStyle(button).borderTopColor }]))`);
      assert.notEqual(colors.opening.color, colors.second.color);
      await click('[data-study=pdf][data-id=opening]');
      await click('.pdf-study-sheet[open] article > div > button:first-child');
      await wait(query('.pdf-study-prompt:not([hidden])'));
      assert.match(await evaluate(query('.pdf-study-prompt strong') + '.textContent'), /Opening \(0\)/);
      for (const [id, name, ranges] of [
        ['opening', 'Opening', ['0–1', '2–3', '4–5']],
        ['second', 'Second page', ['6–7', '8–9', '10–11']],
      ]) {
        await wait(query(`.pdf-study-links:not([hidden]) > div > button[data-blocks=${id}]`));
        const { tone, color } = colors[id];
        const labels = await evaluate(`[...document.querySelectorAll('.pdf-study-links > div')].map(rail => {
          const button = rail.querySelector('button');
          return {
            text: button.textContent, tone: rail.dataset.tone,
            rail: getComputedStyle(rail, '::before').backgroundColor,
            marker: getComputedStyle(button, '::after').backgroundColor,
            selected: button.classList.contains('pdf-study-current')
          };
        })`);
        assert.deepEqual(labels, ranges.map(range => ({
          text: name + ' · ' + range, tone, rail: color, marker: color, selected: id === 'opening'
        })));
        if (id === 'opening') {
          const manual = '.pdf-study-pin[data-blocks=manual]';
          assert.equal(await evaluate(query(manual + ' span') + '.innerText'), 'Return');
          assert.equal(await evaluate(query(manual) + '.dataset.tone'), colors.opening.tone);
          await click('.pdf-study-prompt button');
          await click('[data-pdf=next]');
        }
      }
      const pin = await evaluate(`(() => {
        const button = document.querySelector('.pdf-study-pin');
        return { text: button.textContent, label: button.getAttribute('aria-label'),
          tone: button.dataset.tone, color: getComputedStyle(button, '::after').backgroundColor };
      })()`);
      assert.equal(pin.text, '6');
      assert.match(pin.label, /Second page.*6–11/);
      assert.equal(pin.tone, colors.second.tone);
      assert.equal(pin.color, colors.second.color);
      await click('[data-pdf=close]');
      await wait('!' + query('.pdf-viewer'));
    }
    const steps = first === 'Studio' ? [studio, metronome] : [metronome, studio];
    await steps[0]();
    const scans = await evaluate('scanCount');
    assert.ok(scans >= 2, 'The first tool should analyze both PDF pages');
    await steps[1]();
    assert.equal(await evaluate('scanCount'), scans, 'The second tool should reuse both scans');
    assert.deepEqual(studioBars, [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11]]);
    assert.deepEqual(beats.map(page => [...new Set(page.map(b => b.bar))]), studioBars);
    assert.equal(beats[0].filter(b => b.bar === 0).length, 1);
    const corrected = beats[1].filter(b => b.bar === 6);
    assert.equal(corrected.length, 3);
    for (const [i, x] of asset.scoreView.pulseEdits[1].positions.entries()) {
      // The guide starts just before the saved onset.
      assert.ok(Math.abs(corrected[i].x - x) < .01);
    }
    if (first === 'Studio') await checkStudyLabels();
    const saved = await notebook(`const result = state.get(${JSON.stringify(key)});`);
    assert.deepEqual(saved.map.blocks, snapshot.map.blocks);
    assert.equal(saved.map.score.sha256, snapshot.map.blocks[1].pdfStart.sha256);
    for (const row of saved.map.score.systems) {
      for (const [index, left] of row.cuts.slice(0, -1).entries()) {
        const group = beats[row.page - 1].filter(b => b.bar === row.start + index);
        assert.ok(group.length && group.every(b => b.x >= left && b.x < row.cuts[index + 1]
          && b.y >= row.top && b.y < row.bottom), 'Every beat falls inside its Studio bar');
      }
    }
    assert.deepEqual(await notebook("const result = assets.get('score');"), asset);
    assert.deepEqual(errors, []);
  });
}
