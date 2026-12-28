import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { beginSession, block, emptyData } from '../src/companion/model.js';
import { emptyMap } from '../src/companion/studio/map.js';
import { studyKey } from '../src/companion/studio/notebook.js';
import { openBrowser } from './browser.js';
import { rhythmPDF } from './pdf-rhythm-fixture.js';

test('Studio loops bars across a page turn and remembers only the tempo actually practised', { timeout: 60000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const dir = process.env.STUDIO_LOOP_CAPTURE;
  const source = await rhythmPDF(true);
  const asset = { id: 'tempo-pdf', type: 'application/pdf', name: 'Pulse study.pdf',
    base64: source.toString('base64'), scoreView: { version: 1, pulseTempo: 140,
      sections: [{ id: 'top', page: 1, x: 0, y: 0, w: 1, h: .5 }] } };
  const data = emptyData();
  data.preferences.language = 'es';
  const work = { id: 'tempo-study', title: 'Pulse study', composer: '', stage: 'En estudio',
    notes: '', passage: '', bpm: 72, target: null, assetId: asset.id, onStand: true };
  data.works.push(work);
  const generation = 'tempo-review', key = JSON.stringify(studyKey(generation, work));
  const opening = { id: 'opening', name: 'Page turn', kind: 'section', start: 8, end: 9,
    movement: 1, parent: '', cue: '', note: '', link: '', relation: '' };
  const other = { ...opening, id: 'ending', name: 'Ending', start: 10, end: 10, lastTempo: 90 };
  const missing = { ...opening, id: 'coda', name: 'Coda', start: 11, end: 15 };
  // The last system on page one and the first on page two share the same barlines.
  const cuts = [40 / 600, 278 / 600, 560 / 600];
  const score = { sha256: createHash('sha256').update(source).digest('hex'), systems: [
    { movement: 1, page: 1, start: 7, top: .77, bottom: .98, cuts },
    { movement: 1, page: 2, start: 9, top: .18, bottom: .32, cuts },
  ] };
  const snapshot = { revision: 1, map: { ...emptyMap(), score, blocks: [opening, other, missing] } };
  if (dir) {
    await mkdir(dir, { recursive: true });
    await writeFile(dir + '/study.pdf', source);
    await writeFile(dir + '/notebook.json', JSON.stringify({ data, generation, snapshot, scoreView: asset.scoreView }, null, 2));
  }
  const query = selector => `document.querySelector(${JSON.stringify(selector)})`;
  async function wait(condition) {
    for (let i = 0; i < 250; i++) {
      if (await evaluate(`Boolean(${condition})`)) return;
      await delay(40);
    }
    assert.fail(condition + ' ' + await evaluate('document.body.innerText.slice(-450)') + JSON.stringify(errors));
  }
  async function click(selector) {
    await wait(query(selector));
    await evaluate(query(selector) + '.click()');
  }
  const notebook = body => evaluate(`new Promise((resolve, reject) => {
    const req = indexedDB.open('cuaderno-piano');
    req.onsuccess = () => {
      const tx = req.result.transaction(['state', 'assets'], 'readwrite');
      const state = tx.objectStore('state'), assets = tx.objectStore('assets');
      ${body}
      tx.oncomplete = () => { req.result.close(); resolve(result.result); };
      tx.onabort = () => reject(tx.error);
    };
  })`);
  const savedStudy = () => notebook(`const result = state.get(${key});`);
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  async function capture(label) {
    if (!dir) return;
    for (const [width, height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
      await resize(width, height);
      await delay(350);
      if (label === 'studio') await evaluate(`${query('.st-score-actions')}.scrollIntoView({block:'center'})`);
      else await wait(query('.pdf-paper[aria-busy=false]'));
      await delay(100);
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(`${dir}/${label}-${width}x${height}.png`, Buffer.from(shot.data, 'base64'));
    }
  }

  const play = query('[data-pulse=play]'), tempo = query('.pulse-tempo input');
  const playing = query('.pdf-pulses.is-playing'), beat = query('.pdf-pulses rect.is-current');
  const fade = query('.pdf-study-links:not([hidden]) .pdf-study-fade');
  async function ready(bpm) {
    await wait(`${query('.pdf-paper[aria-busy=false]')} && ${beat}?.dataset.bar === '8' && !${play}.disabled`);
    await wait(fade);
    assert.equal(await evaluate(tempo + '.dataset.unit'), 'eighth');
    assert.equal(await evaluate(tempo + '.valueAsNumber'), bpm);
    assert.ok(await evaluate(`!${playing} && ${play}.textContent.trim() === ''`));
  }
  async function tapPlay() {
    const {x, y} = await evaluate(`(() => {
      const r = ${play}.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x,y,id:1}] });
    await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  }

  await resize(768,1024);
  await send('Page.navigate', { url });
  await wait(query('.cp-today'));
  await notebook(`
    state.put(${JSON.stringify(data)}, 'current');
    state.put('${generation}', 'study-generation');
    state.put(${JSON.stringify(snapshot)}, ${key});
    const result = assets.put(${JSON.stringify(asset)});
  `);
  await send('Page.reload');
  await wait(query('.cp-today'));
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=work-detail][data-id=tempo-study]');
  await click('[data-action=open-studio]');
  await click('[data-study=loop][data-id=opening]');
  await ready(140);
  await tapPlay();
  await wait(`${play}.textContent === '4'`);
  await tapPlay();
  await wait(`${play}.querySelector('svg') && !${playing}`);
  await delay(2000);
  assert.ok(!await evaluate(`!!${playing}`));
  assert.deepEqual(await savedStudy(), snapshot);

  await tapPlay();
  for (const count of [4,3,2,1]) await wait(`${play}.textContent === '${count}' && !${playing}`);
  await wait(`${playing} && ${beat}?.dataset.bar === '8' && ${beat}.dataset.beat === '1'`);
  await click('[data-pulse=toggle]');
  await evaluate(`{
    const field = ${tempo};
    field.value = '120';
    field.dispatchEvent(new Event('input'));
  }`);
  for (const [bar, pulse] of [[8,2],[8,3],[9,1],[9,2],[9,3],[8,1]]) {
    await wait(`${playing} && ${beat}?.dataset.bar === '${bar}' && ${beat}.dataset.beat === '${pulse}'`);
    assert.equal(await evaluate(tempo + '.valueAsNumber'), 120);
  }
  await tapPlay();
  await wait('!' + playing);
  await click('[data-pulse=exit-block]');
  assert.equal(await evaluate(tempo + '.valueAsNumber'), 140);
  await click('[data-pdf=close]');
  await wait('!' + query('.pdf-viewer'));
  await wait(`${query('.st-tempo')}?.textContent.includes('120')`);
  const after = await savedStudy();
  assert.deepEqual(after.map, { ...snapshot.map, blocks: [{ ...opening, lastTempo: 120 }, other, missing] });
  assert.deepEqual(await notebook("const result = assets.get('tempo-pdf');"), asset);
  await wait(query('.st-score canvas:not([hidden])'));
  await capture('studio');

  // A new practice session opens the same PDF through a different entry point.
  data.active = beginSession({ title: work.title, context: 'piano',
    blocks: [block('repertoire', { id: 'study-block', workId: work.id, bpm: 72, minutes: 15 })] });
  data.active.flexibleBlocks = true;
  await notebook(`const result = state.put(${JSON.stringify(data)}, 'current');`);
  await send('Page.reload');
  await click('[data-action=resume-session]');
  await click('[data-action=session-select-block][data-id=study-block]');
  await wait(query('.pdf-paper[aria-busy=false]'));
  await evaluate(`${query('.pdf-viewer[data-running=true] [data-pdf=timer]')}?.click()`);
  await click('.pdf-study-tools button:last-child');
  await wait(`${query('.pdf-study-sheet[open] .pdf-study-tempo')}?.textContent.includes('120')`);
  await capture('sheet');
  await resize(1024,768);
  await wait(`${query('.pdf-paper')}.style.clipPath !== ''`);
  await click('[data-loop-block=opening]');
  await ready(120);
  assert.equal(await evaluate(query('.pdf-viewer') + '.dataset.running'), 'false');
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.pdf-pulses rect')].map(r=>r.dataset.bar)"), ['8','8','8']);
  assert.equal(await evaluate(query('.pdf-paper') + '.style.clipPath'), '');
  await capture('metronome');
  await click('[data-pulse=exit-block]');
  await wait(`${query('.pdf-paper')}.style.clipPath !== ''`);
  assert.equal(await evaluate('!!' + fade), false, 'The saved crop does not contain the selected section');
  await click('.pdf-study-tools button:last-child');
  await click('.pdf-study-sheet[open] [data-loop-block=ending]');
  await wait(`${beat}?.dataset.bar === '10' && !${play}.disabled`);
  assert.equal(await evaluate(tempo + '.valueAsNumber'), 90);
  await click('[data-pulse=faster]');
  assert.equal(await evaluate(tempo + '.valueAsNumber'), 91);
  await click('.pdf-study-tools button:last-child');
  await click('.pdf-study-sheet[open] [data-loop-block=coda]');
  await wait(`${query('.pulse-panel p')}.textContent.includes('Revisa') && ${play}.disabled`);
  assert.deepEqual(await savedStudy(), after);

  await t.test('a new phrase follows its section bounds and loops only its own bars at its own tempo', async () => {
    await click('.pdf-study-tools button:last-child');
    await click('.pdf-study-sheet[open] .pdf-study-add');
    const form = query('.pdf-study-editor[open] form.studio-editor');
    await wait(form);
    const change = (name, value) => evaluate(`{
      const field = ${form}.elements.namedItem('${name}');
      field.value = '${value}';
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }`);
    const range = () => evaluate(`(() => {
      const { parent, movement, start, end } = ${form}.elements;
      return { section: parent.value, movement: movement.valueAsNumber,
        bars: [start.valueAsNumber, end.valueAsNumber], limits: [start.min, start.max, end.min, end.max] };
    })()`);
    await change('kind', 'phrase');
    assert.deepEqual(await range(), { section: 'coda', movement: 1, bars: [11, 15], limits: ['11','15','11','15'] });
    await change('parent', 'opening');
    assert.deepEqual(await range(), { section: 'opening', movement: 1, bars: [8, 9], limits: ['8','9','8','9'] });
    await change('start', 9);
    await change('link', 'ending');
    assert.deepEqual((await range()).bars, [9, 9]);
    await change('parent', 'ending');
    assert.deepEqual(await range(), { section: 'ending', movement: 1, bars: [10, 10], limits: ['10','10','10','10'] });
    await change('kind', 'passage');
    assert.deepEqual((await range()).limits, ['0','9999','0','9999']);
    assert.deepEqual(await savedStudy(), after);
    await change('kind', 'phrase');
    await change('parent', 'opening');
    assert.deepEqual((await range()).bars, [9, 9]);
    await change('name', 'Second half');
    await evaluate(`${form}.requestSubmit()`);
    await wait(`${query('.pdf-study-sheet[open] article h3')}?.textContent === 'Second half'`);
    await click('.pdf-study-sheet[open] [data-loop-block]');
    await wait(`${beat}?.dataset.bar === '9' && !${play}.disabled && ${query('.pdf-paper[aria-busy=false]')}`);
    await wait(fade);
    assert.ok(await evaluate('!!' + query('.pdf-study-current[data-phrase]')));
    assert.ok(!await evaluate('!!' + query('.pdf-study-current[data-section]')));
    await evaluate(`{ const bpm = ${tempo}; bpm.value = '150'; bpm.dispatchEvent(new Event('input')); }`);
    await tapPlay();
    for (const pulse of [1,2,3,1]) {
      await wait(`${playing} && ${beat}?.dataset.beat === '${pulse}'`);
      assert.equal(await evaluate(beat + '.dataset.bar'), '9');
    }
    await tapPlay();
    await wait('!' + playing);
    await click('.pdf-study-tools button:last-child');
    const saved = await savedStudy();
    const phrase = saved.map.blocks.find(b => b.kind === 'phrase');
    assert.equal(phrase.parent, 'opening');
    assert.equal(phrase.lastTempo, 150);
    assert.deepEqual(saved.map.blocks.filter(b => b.id !== phrase.id), after.map.blocks);
    assert.deepEqual(await notebook("const result = assets.get('tempo-pdf');"), asset);
    const button = '.pdf-study-sheet[open] [data-loop-block="' + phrase.id + '"]';
    await wait(query(button));
    assert.match(await evaluate(query(button) + ".closest('article').innerText"), /150 BPM/);
    await click(button);
    assert.equal(await evaluate(tempo + '.valueAsNumber'), 150);
  });
  assert.deepEqual(errors, []);
});
