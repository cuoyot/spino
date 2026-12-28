// Run with node --test from the app root. Each shot starts in a fresh browser profile.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser } from '../../../../../tests/browser.js';

const output = process.env.SPINO_BEAT_EVIDENCE || import.meta.dirname;
await mkdir(output, { recursive: true });
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const index = await readFile(join(process.env.SPINO_BROWSER_ROOT || 'dist', 'index.html'));
const build = { version: JSON.parse(await readFile('package.json', 'utf8')).version, indexSha256: sha256(index) };
const devices = [[390,844], [844,390], [768,1024], [1024,768]];

async function prepare(mode) {
  const find = selector => document.querySelector(selector);
  const wait = async selector => {
    for (let i = 0; i < 500; i++) {
      if (find(selector)) return find(selector);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw Error('Missing ' + selector);
  };
  const select = (selector, value) => {
    const field = find(selector);
    field.value = value;
    if (field.value !== value) throw Error('Missing option ' + value);
    field.dispatchEvent(new Event('change', { bubbles: true }));
  };
  (await wait('.cp-nav [data-action=practice]')).click();
  let start;
  if (mode === 'reading') {
    (await wait('[data-action=reading-path]')).click();
    await wait('.rp [data-paper] svg');
    if (find('#rp-nav').hidden) find('[data-rp=map]').click();
    const picker = await wait('#rp-nav [data-page]');
    const item = [...picker.options].find(option => option.textContent.includes('El gato en la escalera'));
    select('#rp-nav [data-page]', item.value);
    start = await wait('[data-rp=play]');
  } else {
    (await wait('[data-action=prepare][data-id=technique]')).click();
    const context = ['self-paced','mobile'].includes(mode) ? 'mobile' : 'piano';
    (await wait('[data-action=prepare-mode][data-id=' + context + ']')).click();
    await wait('[name=target-0]');
    const warmup = find('[name=include-warmup]');
    if (warmup && warmup.checked !== (mode === 'warmup')) warmup.click();
    if (mode === 'warmup') select('[name=warmup-kind]', 'hanon');
    select('[name=target-0]', 'A-natural');
    select('[name=hand-0]', mode === 'both-hands' ? 'both' : 'right');
    if (mode === 'self-paced') select('[name=timing-0]', 'wait');
    else select('[name=bpm-0]', '60');
    find('#prepare-form').requestSubmit();
    start = await wait('[data-action=open-reader]');
  }
  await document.fonts.ready;
  start.scrollIntoView({ block: 'center', behavior: 'instant' });
  await new Promise(requestAnimationFrame);
  const box = start.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

async function measure(mode) {
  const reading = mode === 'reading';
  const find = selector => document.querySelector(selector);
  const frame = () => new Promise(requestAnimationFrame);
  const deadline = performance.now() + 12000;
  const until = async check => {
    while (!check()) {
      if (performance.now() > deadline) throw Error('Timeout waiting for ' + check);
      await frame();
    }
  };
  let beat, bpm;
  if (reading) {
    bpm = parseInt(find('.rp [data-speed]').textContent, 10);
    // Distinguish the printed music from the four visible count-in beats.
    for (const n of ['4', '1', '2']) await until(() => find('.rp-beat').textContent === n);
    const second = performance.now();
    await until(() => performance.now() - second >= .4 * 60000 / bpm);
    beat = 1 + (performance.now() - second) * bpm / 60000;
  } else if (mode === 'self-paced') {
    await until(() => __sr.waiting && !__sr.waiting.paused);
    const key = find('#piano [data-midi="' + __sr.line.notes[0].midi + '"]');
    for (const type of ['pointerdown', 'pointerup']) {
      key.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 }));
    }
    await until(() => __sr.line.idx === 1);
    await new Promise(resolve => setTimeout(resolve, 250));
    beat = __sr.line.onsets[__sr.line.idx];
    bpm = null;
  } else {
    await until(() => __sr.timed && __sr.timed.suspendedAt == null);
    bpm = __sr.settings.bpm;
    const position = () => ((__sr.timed.now?.() ?? performance.now()) - __sr.timed.t0) * bpm / 60000;
    await until(() => position() >= 1.4);
    beat = position();
  }
  const pane = find(reading ? '.rp [data-paper]' : '#staff-wrap');
  const rect = element => element.getBoundingClientRect().toJSON();
  const visible = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const marker = [...pane.querySelectorAll('.beat-highlight')].find(visible);
  if (!marker) throw Error('No visible beat highlight');
  const highlight = rect(marker), score = rect(pane);
  const cells = [...pane.querySelectorAll('.beat-track .beat-cell')].filter(visible).map(rect);
  const cellIndex = cells.findIndex(r =>
    Math.abs(r.x + r.width / 2 - highlight.x - highlight.width / 2) < 2 &&
    Math.abs(r.y + r.height / 2 - highlight.y - highlight.height / 2) < 2);
  const inside = r => r.left >= Math.max(0, score.left) - 1 && r.right <= Math.min(innerWidth, score.right) + 1 &&
    r.top >= Math.max(0, score.top) - 1 && r.bottom <= Math.min(innerHeight, score.bottom) + 1;
  return {
    title: find(reading ? '.rp-page-head h2' : '#key-name').textContent,
    layout: reading || __sr.layout.page ? 'page' : 'scroll',
    beat, bpm, score, highlight, cellIndex, cell: cells[cellIndex], cells: cells.length,
    inView: inside(highlight) && cellIndex >= 0 && inside(cells[cellIndex]),
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
  };
}

describe('Responsive browser review of beat guides', { concurrency: 2 }, () => {
  const cases = devices.flatMap(size => [['technique', size], ['reading', size]]);
  cases.push(['both-hands', [1024,768]], ['self-paced', [390,844]], ['self-paced', [844,390]],
    ['mobile', [844,390]], ['warmup', [768,1024]], ['warmup', [844,390]]);
  for (const [mode, [width, height]] of cases) {
    const name = mode + '-' + width + 'x' + height;
    test(name, { timeout: 35000 }, async t => {
      const { send, evaluate, url, errors } = await openBrowser(t, {
        companion: true, language: 'es', manualPracticeMode: true,
      });
      await send('Emulation.setDeviceMetricsOverride', { width, height, mobile: true, deviceScaleFactor: 1 });
      await send('Page.navigate', { url });
      const run = fn => evaluate('(' + fn.toString() + ')(' + JSON.stringify(mode) + ')');
      const point = await run(prepare);
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', { type, button: 'left', clickCount: 1, ...point });
      }
      const metrics = await run(measure);
      const png = Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
      assert.deepEqual(errors, []);
      assert.match(metrics.title, mode === 'reading' ? /El gato en la escalera/ : mode === 'warmup' ? /Hanon/ : /La menor natural/);
      if (mode === 'warmup') assert.ok(metrics.bpm > 0);
      else assert.equal(metrics.bpm, mode === 'self-paced' ? null : 60);
      assert.ok(metrics.beat >= 1 && metrics.beat < 2 && metrics.highlight.width > 5 &&
        metrics.inView && !metrics.overflow, JSON.stringify(metrics));
      const record = { mode, width, height, language: 'es', build, metrics, sha256: sha256(png) };
      await writeFile(join(output, name + '.png'), png, { flag: 'wx' });
      await writeFile(join(output, name + '.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
    });
  }
});
