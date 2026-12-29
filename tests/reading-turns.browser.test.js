import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

// Measure the printed bar numbers and the two staves within the clipping
// rectangle. A page counter alone cannot tell us whether the score is visible.
async function observeTurn() {
  const $ = selector => document.querySelector(selector);
  const frame = window.requestAnimationFrame.bind(window);
  const next = () => new Promise(frame);
  const beat = 60000 / 160;
  await document.fonts.ready;
  await next();
  await next();
  const paper = $('[data-paper]');
  const readyTop = paper.getBoundingClientRect().top;
  const guide = paper.querySelector('.reading-guide');
  const labels = [...paper.querySelectorAll('svg text[fill="#000"]')].filter(el => /^[1-8]$/.test(el.textContent));
  const bar = n => labels.find(el => Number(el.textContent) === n).getBoundingClientRect();
  function view() {
    const clip = paper.getBoundingClientRect();
    const marker = guide.getBoundingClientRect();
    const staves = [...paper.querySelectorAll('.vf-stave')].map(s => s.getBoundingClientRect());
    const system = bar(3).top - bar(1).top || bar(5).top - bar(1).top;
    const visible = labels.map(el => Number(el.textContent)).filter(n => {
      const top = bar(n).top;
      const row = Math.round((top - bar(1).top) / system);
      const bottom = staves[2*row+1].bottom;
      return top >= clip.top && bottom <= clip.bottom && bottom <= innerHeight;
    });
    const beatVisible = marker.width > marker.height && marker.top >= clip.top && marker.bottom <= clip.bottom &&
      marker.left >= clip.left && marker.right <= clip.right && marker.bottom <= innerHeight;
    const current = [...paper.querySelectorAll('.beat-cell')].findIndex(cell => {
      const r = cell.getBoundingClientRect();
      return Math.abs(r.left-marker.left)<1 && Math.abs(r.right-marker.right)<1 &&
        r.top>=marker.top && r.bottom<=marker.bottom;
    });
    return { visible, beatVisible, current, top:clip.top };
  }

  const start = performance.now();
  $('[data-rp=play]').click();
  while (!guide.getAnimations().length && performance.now() - start < 3000) await next();
  const motion = guide.getAnimations()[0];
  if (!motion) throw Error('The guided reading did not start');
  async function at(pulse) {
    while (document.timeline.currentTime < motion.startTime + pulse * beat) await next();
    return view();
  }
  const initial = await at(1);
  // Keep the browser's animation timeline running while the player's frame
  // callbacks miss the turn and the first two beats of the new system.
  await at(11.5);
  const original = window.requestAnimationFrame;
  const resume = motion.startTime + 18.5 * beat;
  window.requestAnimationFrame = fn => frame(function hold(now) {
    if (now < resume) frame(hold);
    else fn(now);
  });
  try {
    const before = await at(15.25);
    const downbeat = await at(16.1);
    const secondBeat = await at(17.25);
    await at(18.6);
    return { readyTop, initial, before, downbeat, secondBeat };
  } finally {
    window.requestAnimationFrame = original;
  }
}

for (const [width, height, single] of [[820,1024,false],[844,390,true]]) {
test('delayed frames preserve the first beat of bar 5 · ' + width + '×' + height, { timeout: 30000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true, language: 'es' });
  const click = selector => evaluate(`(async () => {
    const selector = ${JSON.stringify(selector)};
    const start = performance.now();
    while (!document.querySelector(selector)) {
      if (performance.now() - start > 6000) throw Error('Missing ' + selector);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    document.querySelector(selector).click();
  })()`);
  await send('Emulation.setDeviceMetricsOverride', { width, height, mobile: true, deviceScaleFactor: 1 });
  await send('Page.navigate', { url });
  for (const type of ['keyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', { type, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
  }
  await click('.cp-nav [data-action=practice]');
  await click('[data-action=reading-path]');
  await click('.rp[data-input=manual] [data-rp=map]');
  await click('[data-rp="chapter:1"]');
  await click('[data-rp="level:5"]');
  await click('[data-rp=map]');
  const title = 'Posiciones del teclado 5 · 1/3';
  await evaluate(`(() => {
    const picker = document.querySelector('[data-page]');
    picker.value = [...picker.options].find(item => item.textContent.includes('${title}')).value;
    picker.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await click('[data-rp=prepare]');
  await evaluate(`(() => {
    const tempo = document.querySelector('[data-tempo]');
    tempo.value = '160';
    tempo.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await click('[data-rp=done]');
  const { readyTop, initial, before, downbeat, secondBeat } = await evaluate(`(${observeTurn})()`);
  assert.equal(initial.top, readyTop);
  assert.deepEqual(initial.visible, [1, 2, 3, 4]);
  assert.ok(before.beatVisible && before.visible.includes(4) && (single || before.visible.includes(5)), JSON.stringify(before));
  assert.deepEqual([before.current,downbeat.current,secondBeat.current],[15,16,17]);
  for (const sample of [downbeat, secondBeat]) {
    assert.ok(sample.beatVisible && sample.visible.includes(5), JSON.stringify(sample));
  }
  assert.ok(secondBeat.visible.includes(7), JSON.stringify(secondBeat));

  await click('[data-rp=play].is-playing');
  assert.equal(await evaluate("document.querySelector('[data-paper]').getBoundingClientRect().top"),readyTop);
  const page = () => evaluate(`(() => {
    const sheet = document.querySelector('[data-paper] .reading-staves');
    return {
      number: document.querySelector('.rp-pager output').textContent,
      top: sheet.getBoundingClientRect().top,
      title: document.querySelector('.rp-page-head h2').textContent,
      moving: sheet.getAnimations({ subtree: true }).length,
      locked: document.querySelector('.rp-pager').inert
    };
  })()`);
  const paused = await page();
  assert.equal(paused.moving, 0);
  assert.equal(paused.locked, false);
  const first = paused.number === '1 / 2';
  await click(first ? '[data-rp=nextPage]' : '[data-rp=previousPage]');
  const turned = await page();
  assert.equal(turned.number, first ? '2 / 2' : '1 / 2');
  assert.equal(turned.title, title);
  assert.equal(turned.moving, 0);
  assert.ok(Math.abs(turned.top - paused.top) > (single ? 140 : 400));
  assert.deepEqual(errors, []);
});
}
