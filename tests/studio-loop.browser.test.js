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

test('Studio rests between repeats across a page turn and remembers only the tempo actually practised', { timeout: 100000 }, async t => {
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
  const rest = query('[data-pulse=rest]:not([hidden])');
  const secondsField = 'input[type=number][data-rest-seconds]';
  const panelRest = query('.pulse-panel ' + secondsField);
  const articleRest = id => query(`.pdf-study-sheet[open] article:has([data-loop-block="${id}"]) ${secondsField}`);
  const playing = query('.pdf-pulses.is-playing'), beat = query('.pdf-pulses rect.is-current');
  const fade = query('.pdf-study-links:not([hidden]) .pdf-study-fade');
  const firstBeat = bar => `${beat}?.dataset.bar === '${bar}' && ${beat}.dataset.beat === '1'`;
  async function ready(bpm) {
    await wait(`${query('.pdf-paper[aria-busy=false]')} && ${beat}?.dataset.bar === '8' && !${play}.disabled`);
    await wait(fade);
    assert.equal(await evaluate(tempo + '.dataset.unit'), 'eighth');
    assert.equal(await evaluate(tempo + '.valueAsNumber'), bpm);
    assert.ok(await evaluate(`!${playing} && ${play}.textContent.trim() === ''`));
  }
  async function tap(button) {
    const {x, y} = await evaluate(`(() => {
      const r = ${button}.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x,y,id:1}] });
    await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  }
  async function countIn(bar) {
    for (const count of [4,3,2,1]) {
      await wait(`${play}.textContent === '${count}' && !${playing} && !${rest} && ${firstBeat(bar)}`);
    }
    await wait(`${playing} && ${firstBeat(bar)}`);
  }
  async function checkRest(bar, seconds = 10) {
    await wait(`${rest}?.checkVisibility() && /(?:^|\\D)${seconds}(?:\\D|$)/.test(${rest}.innerText)`);
    assert.ok(await evaluate(`!${rest}.disabled && !${play}.disabled && !${playing} && ${firstBeat(bar)}`),
      'Paused on the first beat of bar ' + bar + ' with ' + seconds + ' seconds left');
  }
  async function setRest(field, seconds) {
    await evaluate(`{
      const input = ${field};
      input.value = '${seconds}';
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }`);
    await wait(`${field}?.valueAsNumber === ${seconds} && !${field}.disabled`);
  }
  async function openMap(active) {
    await click('.pdf-study-tools button:last-child');
    const buttons = '.pdf-study-sheet[open] [data-loop-block]';
    await wait(query(buttons));
    const states = await evaluate(`[...document.querySelectorAll('${buttons}')].map(button => ({
      id: button.dataset.loopBlock, pressed: button.getAttribute('aria-pressed'), text: button.textContent
    }))`);
    assert.deepEqual(states.filter(b => b.pressed === 'true').map(b => b.id), active ? [active] : []);
    for (const b of states) {
      assert.equal(b.pressed, String(b.id === active));
      assert.ok(b.text.includes(b.id === active ? 'Salir del bucle' : 'Repetir bloque'));
    }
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
  assert.equal(await evaluate(panelRest + '.valueAsNumber'), 10);
  await openMap('opening');
  assert.equal(await evaluate(articleRest('opening') + '.valueAsNumber'), 10);
  await click('.pdf-study-sheet[open] header button:last-child');
  await tap(play);
  await wait(`${play}.textContent === '4'`);
  await tap(play);
  await wait(`${play}.querySelector('svg') && !${playing}`);
  await delay(2000);
  assert.ok(!await evaluate(`!!${playing}`));
  assert.deepEqual(await savedStudy(), snapshot);

  await tap(play);
  await countIn(8);
  // The next page should already be drawn when the first beat changes.
  await evaluate(`{
    const paper = ${query('.pdf-paper')};
    window.readyAtTurn = null;
    const observer = new MutationObserver(() => {
      if (${firstBeat(9)}) {
        window.readyAtTurn = paper.getAttribute('aria-busy') === 'false';
        observer.disconnect();
      }
    });
    observer.observe(paper, {childList:true, attributes:true, subtree:true});
  }`);
  await click('[data-pulse=toggle]');
  await evaluate(`{
    const field = ${tempo};
    field.value = '120';
    field.dispatchEvent(new Event('input'));
  }`);
  for (const [bar, pulse] of [[8,2],[8,3],[9,1],[9,2],[9,3]]) {
    await wait(`${playing} && ${beat}?.dataset.bar === '${bar}' && ${beat}.dataset.beat === '${pulse}'`);
    assert.equal(await evaluate(tempo + '.valueAsNumber'), 120);
  }
  assert.equal(await evaluate('window.readyAtTurn'), true);
  await checkRest(8);
  const restStart = performance.now();
  await Promise.all([capture('rest'), (async () => {
    for (let seconds = 9; seconds > 0; seconds--) await checkRest(8, seconds);
  })()]);
  await wait('!' + rest);
  const elapsed = performance.now() - restStart;
  assert.ok(elapsed >= 9000 && elapsed < 11500, 'Rest duration in ms: ' + elapsed);
  await countIn(8);
  assert.equal(await evaluate(tempo + '.valueAsNumber'), 120);
  await tap(play);
  await wait('!' + playing);
  await click('[data-pulse=toggle]');
  await click('[data-pulse=exit-block]');
  assert.equal(await evaluate(tempo + '.valueAsNumber'), 140);
  await openMap();
  await click('.pdf-study-sheet[open] header button:last-child');
  await click('[data-pdf=close]');
  await wait('!' + query('.pdf-viewer'));
  await wait(`${query('.st-tempo')}?.textContent.includes('120')`);
  let after = await savedStudy();
  assert.deepEqual(after.map, { ...snapshot.map, blocks: [{ ...opening, lastTempo: 120 }, other, missing] });
  assert.deepEqual(await notebook("const result = assets.get('tempo-pdf');"), asset);
  await wait(query('.st-score canvas:not([hidden])'));
  await capture('studio');
  const studioRest = query('.st-info ' + secondsField);
  assert.equal(await evaluate(studioRest + '.valueAsNumber'), 10);
  await setRest(studioRest, 15);
  await evaluate(`{
    const buttons = ${studioRest}.parentElement.querySelectorAll('button');
    buttons[0].click();
    buttons[1].click();
  }`);
  await click('button.st-node[data-id=ending]');
  await wait(`${studioRest}.valueAsNumber === 10`);
  await click('button.st-node[data-id=opening]');
  await wait(`${studioRest}.valueAsNumber === 15`);
  after = await savedStudy();
  assert.equal(after.map.blocks.find(b => b.id === 'opening').restSeconds, 15);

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
  await openMap();
  await wait(`${query('.pdf-study-sheet[open] .pdf-study-tempo')}?.textContent.includes('120')`);
  await capture('sheet');
  await resize(1024,768);
  await wait(`${query('.pdf-paper')}.style.clipPath !== ''`);
  await click('[data-loop-block=opening]');
  await ready(120);
  assert.equal(await evaluate(panelRest + '.valueAsNumber'), 15);
  assert.equal(await evaluate(query('.pdf-viewer') + '.dataset.running'), 'false');
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.pdf-pulses rect')].map(r=>r.dataset.bar)"), ['8','8','8']);
  assert.equal(await evaluate(query('.pdf-paper') + '.style.clipPath'), '');
  await capture('metronome');
  await click('[data-pulse=exit-block]');
  await wait(`${query('.pdf-paper')}.style.clipPath !== ''`);
  assert.equal(await evaluate('!!' + fade), false, 'The saved crop does not contain the selected section');
  await openMap();
  await click('.pdf-study-sheet[open] [data-loop-block=ending]');
  await wait(`${beat}?.dataset.bar === '10' && !${play}.disabled`);
  assert.equal(await evaluate(tempo + '.valueAsNumber'), 90);
  await click('[data-pulse=faster]');
  assert.equal(await evaluate(tempo + '.valueAsNumber'), 91);
  await openMap('ending');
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
    assert.equal(await evaluate(panelRest + '.valueAsNumber'), 10);
    await tap(panelRest + '.parentElement.querySelector("button")');
    await wait(panelRest + '.valueAsNumber === 5');
    await evaluate(`{ const bpm = ${tempo}; bpm.value = '150'; bpm.dispatchEvent(new Event('input')); }`);
    await tap(play);
    await countIn(9);
    for (const pulse of [2,3]) {
      await wait(`${playing} && ${beat}?.dataset.beat === '${pulse}'`);
      assert.equal(await evaluate(beat + '.dataset.bar'), '9');
    }
    await checkRest(9, 5);
    const skipped = performance.now();
    await tap(rest);
    await countIn(9);
    assert.ok(performance.now() - skipped < 3000, 'Tapping rest skips straight to four beats at 150 BPM');
    assert.equal(await evaluate(tempo + '.valueAsNumber'), 150);
    await checkRest(9, 5);
    await tap(play);
    const stopped = `!${rest} && !${playing} && ${play}.querySelector('svg') && ${firstBeat(9)}`;
    await wait(stopped);
    // Both the skipped and cancelled deadlines must pass without a stale count-in.
    await delay(5500);
    assert.ok(await evaluate(`Boolean(${stopped})`));
    const saved = await savedStudy();
    const phrase = saved.map.blocks.find(b => b.kind === 'phrase');
    assert.equal(phrase.parent, 'opening');
    assert.equal(phrase.lastTempo, 150);
    assert.equal(phrase.restSeconds, 5);
    assert.deepEqual(saved.map.blocks.filter(b => b.id !== phrase.id), after.map.blocks);
    assert.deepEqual(await notebook("const result = assets.get('tempo-pdf');"), asset);
    await openMap(phrase.id);
    assert.equal(await evaluate(articleRest(phrase.id) + '.valueAsNumber'), 5);
    assert.equal(await evaluate(articleRest('opening') + '.valueAsNumber'), 15);
    const button = '.pdf-study-sheet[open] [data-loop-block="' + phrase.id + '"]';
    await wait(query(button));
    assert.match(await evaluate(query(button) + ".closest('article').innerText"), /150 BPM/);
    await click(button);
    await wait(tempo + '.valueAsNumber === 140');
    await wait(query(button + '[aria-pressed=false]'));
    assert.match(await evaluate(query(button) + '.textContent'), /Repetir bloque/);
    await click(button);
    await wait(`${firstBeat(9)} && !${play}.disabled`);
    assert.equal(await evaluate(tempo + '.valueAsNumber'), 150);
    assert.equal(await evaluate(panelRest + '.valueAsNumber'), 5);

    // A zero entered on the map removes only the timed rest, keeping the count-in.
    await openMap(phrase.id);
    await click(button);
    await wait(query(button + '[aria-pressed=false]'));
    await setRest(articleRest(phrase.id), 0);
    await click(button + ':enabled');
    await wait(`${firstBeat(9)} && !${play}.disabled && ${panelRest}.valueAsNumber === 0`);
    await tap(play);
    await countIn(9);
    await wait(`${playing} && ${beat}?.dataset.beat === '3'`);
    await wait('!' + playing);
    assert.ok(!await evaluate('!!' + rest));
    await countIn(9);
    await tap(play);
    await wait('!' + playing);
    const final = await savedStudy();
    assert.equal(final.map.blocks.find(b => b.id === phrase.id).restSeconds, 0);
    assert.deepEqual(final.map.blocks.filter(b => b.id !== phrase.id), after.map.blocks);
  });
  assert.deepEqual(errors, []);
});
