import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

// Play what is on the page, independently of the course recipe. The two
// written bars are E F G E | G F E E, with a repeat at the end of bar 2.
async function playRepeat(wrongNote) {
  const midi = window.__sr.midi;
  const frame = () => new Promise(requestAnimationFrame);
  const beat = 60000 / parseInt(document.querySelector('[data-speed]').textContent, 10);
  const start = performance.now();
  const count = [];
  function tap(key, time = performance.now()) {
    midi.simulateNote(key, true, time);
    setTimeout(() => midi.simulateNote(key, false, time + 160), 160);
  }
  if (wrongNote) document.querySelector('[data-rp=play]').click();
  else tap(60);

  // Observe the visible count-in. Neither the start key nor the additional
  // key during the count should appear in the result.
  while (count.length < 5) {
    await frame();
    if (performance.now() - start > 4500) throw Error('Missing count-in: ' + count);
    const number = Number(document.querySelector('.rp-beat').textContent);
    if (!number || count.at(-1) === number) continue;
    count.push(number);
    if (count.length === 2) tap(71);
  }
  const downbeat = performance.now();
  const line = [64, 65, 67, 64, 67, 65, 64, 64];
  const notes = [...line, ...line];
  if (wrongNote) notes[9] = 69;
  for (const [i, key] of notes.entries()) {
    const when = downbeat + i * beat;
    setTimeout(() => tap(key, when), Math.max(0, when - performance.now()));
  }

  const positions = [];
  for (const i of [0, 7, 8, 15]) {
    while (performance.now() < downbeat + (i + .2) * beat) await frame();
    const guide = document.querySelector('[data-paper] .reading-guide:not([hidden])');
    positions.push(guide.getBoundingClientRect().left);
  }
  return { count, lead: downbeat - start, positions };
}

test('the repeat lesson plays both passes and reviews a missed note in the written bar', { timeout: 40000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true, language: 'es' });
  const wait = selector => evaluate(`(async () => {
    const start = performance.now();
    const selector = ${JSON.stringify(selector)};
    while (!document.querySelector(selector)) {
      if (performance.now() - start > 8000) throw Error('Missing ' + selector);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  })()`);
  const click = async selector => {
    await wait(selector);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const text = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).innerText`);

  await send('Emulation.setDeviceMetricsOverride', { width: 820, height: 1180, mobile: true, deviceScaleFactor: 1 });
  await send('Page.navigate', { url });
  for (const type of ['keyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', { type, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
  }
  await click('.cp-nav [data-action=practice]');
  await evaluate("__sr.midi.simulateDevices(['Test MIDI'])");
  await click('[data-action=reading-path]');
  await wait('.rp-midi');
  await click('[data-rp=map]');
  await click('[data-rp="chapter:1"]');
  await click('[data-rp="level:5"]');
  await click('[data-rp=map]');
  const page = await evaluate(`(() => {
    const picker = document.querySelector('[data-page]');
    const option = [...picker.options].find(item => item.textContent.includes('Repetición'));
    if (!option) throw Error('Missing Repetición in the level 5 page menu');
    picker.value = option.value;
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    return Number(option.value) + 1;
  })()`);
  await wait('.rp[data-screen=play] [data-paper] svg');
  assert.equal(await text('.rp-page-head h2'), 'Repetición');
  assert.ok((await text('.rp-folio')).startsWith('Página ' + page + ' /'));
  assert.match(await text('.rp-intro'), /1\s*→\s*2\s*→\s*1\s*→\s*2/);
  assert.equal(await text('[data-rp=listen]'), 'Escuchar');
  assert.equal(await text('[data-rp=play] b'), 'Empezar lectura');
  await click('[data-rp=prepare]');
  await evaluate(`(() => {
    const tempo = document.querySelector('[data-tempo]');
    tempo.value = '152';
    tempo.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await click('[data-rp=done]');
  assert.equal(await text('[data-speed]'), '152 bpm');

  for (const wrongNote of [false, true]) {
    const { count, lead, positions } = await evaluate(`(${playRepeat})(${wrongNote})`);
    assert.deepEqual(count, [1, 2, 3, 4, 1]);
    assert.ok(lead >= 1450 && lead < 3000, 'Count-in length in ms: ' + lead);
    const [first, end, back, last] = positions;
    assert.ok(end - first > 200 && last - back > 200, JSON.stringify(positions));
    assert.ok(Math.abs(back - first) < 40 && Math.abs(last - end) < 40, JSON.stringify(positions));
    await wait('.rp-metrics');
    const summary = await text('.rp-page-result');
    assert.equal(await text('.rp-metrics span:first-child b'), wrongNote ? '15/16' : '16/16');
    assert.equal(await text('.rp-metrics span:nth-child(2) b'), '16/16');
    assert.doesNotMatch(summary, /extra/i);
    if (!wrongNote) {
      assert.equal(await text('[data-rp=faster]'), 'Repetir a 156 bpm');
      await click('[data-rp=faster]');
      assert.equal(await text('[data-speed]'), '156 bpm');
      assert.equal(await text('.rp-page-head h2'), 'Repetición');
    } else {
      assert.equal(await evaluate("!!document.querySelector('[data-rp=faster]')"), false);
      assert.match(summary, /Compás 1 · pulso 2/);
      assert.match(summary, /Fa4/);
      await click('[data-rp=drill]');
      await wait('.rp[data-screen=play] [data-paper] svg');
      assert.equal(await text('.rp-page-head h2'), 'Practicar este compás');
      assert.match(await text('.rp-exercise-info'), /^1 compás · 156 bpm$/);
    }
  }
  assert.deepEqual(errors, []);
});
