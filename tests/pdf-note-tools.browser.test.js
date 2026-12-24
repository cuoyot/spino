import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { scorePDF } from './pdf-fixture.js';

const durations = ['whole', 'half', 'quarter', 'eighth', 'sixteenth', 'thirtySecond', 'sixtyFourth'];
const layouts = [[768, 1024], [1024, 768], [390, 844], [844, 390], [568, 320], [320, 640]];

test('PDF tools stay in place while previewing, adding and editing music notes', { timeout: 60000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const folder = process.env.PDF_TOOLS_EVIDENCE;
  if (folder) await mkdir(folder, { recursive: true });
  let chunk;
  for (const file of (await readdir('dist/assets')).filter(name => /^pdf-viewer-.*\.js$/.test(name))) {
    if (/\bas openScore\b/.test(await readFile(`dist/assets/${file}`, 'utf8'))) chunk = file;
  }
  assert.ok(chunk, 'Missing PDF viewer in the browser build');
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const wait = condition => evaluate(`new Promise((resolve, reject) => {
    let remaining = 500;
    const timer = setInterval(() => {
      if (${condition}) { clearInterval(timer); resolve(); }
      else if (!--remaining) { clearInterval(timer); reject(Error(${JSON.stringify(condition)})); }
    }, 20);
  })`);
  const tap = async (selector, x = .5, y = .5) => {
    const point = await evaluate(`(() => {
      const el = document.querySelector('${selector}'), r = el.getBoundingClientRect();
      const x = r.left + r.width * ${x}, y = r.top + r.height * ${y};
      return el.contains(document.elementFromPoint(x, y)) ? { x, y, id: 1 } : null;
    })()`);
    assert.ok(point, `Unreachable touch target ${selector}`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const choose = async selector => {
    await tap(selector);
    await wait(`document.querySelector('${selector}').getAttribute('aria-pressed') === 'true'`);
  };
  const size = (value, event) => evaluate(`{
    const slider = document.querySelector('[data-mark-setting=noteSize]');
    slider.value = ${value};
    slider.dispatchEvent(new Event('${event}', { bubbles: true }));
  }`);
  const preview = () => evaluate(`document.querySelector('.pdf-note-preview svg').getBoundingClientRect().height`);
  const positions = () => evaluate(`[...document.querySelectorAll('button[data-tool]')].map(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return [button.dataset.tool, x, y, width, height];
  })`);
  const open = async () => {
    await evaluate(`(async () => {
      const { openScore } = await import('/assets/${chunk}');
      await openScore({
        asset: { name: 'SPino', base64: '${scorePDF()}', annotations: window.savedNotes },
        save: async marks => { window.savedNotes = marks; }
      });
    })()`);
    await wait(`document.querySelector('.pdf-paper')?.getAttribute('aria-busy') === 'false'`);
    await tap('[data-pdf=tools]');
    await wait(`!document.querySelector('.pdf-panel').hidden`);
  };
  await resize(...layouts[0]);
  await send('Page.navigate', { url });
  await wait(`document.querySelector('.cp-today')`);
  // Direct imports bypass Vite's normal lazy-loading CSS wrapper.
  const styles = (await readdir('dist/assets')).filter(file => file.startsWith('pdf-viewer-') && file.endsWith('.css'));
  await evaluate(`Promise.all(${JSON.stringify(styles)}.map(file => new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = '/assets/' + file;
    link.onload = resolve; link.onerror = reject; document.head.append(link);
  })))`);
  await open();
  const initial = await positions();
  await choose('button[data-tool=note]');
  await choose('[data-color="#2878c8"]');
  await size(2, 'input');
  const small = await preview();
  await size(5, 'input');
  assert.ok(small > 0 && await preview() > small, 'Preview grows before the change is committed');
  await size(5, 'change');
  const noteX = i => .55 + i * .05;
  const noteY = 193 / 842; // Middle line of the first staff in scorePDF().
  const shapes = new Set();
  for (const [index, duration] of durations.entries()) {
    await choose(`[data-duration=${duration}]`);
    shapes.add(await evaluate(`document.querySelector('.pdf-note-preview svg path').getAttribute('d')`));
    await tap('.pdf-paper', noteX(index), noteY);
    await wait(`window.savedNotes?.marks.length === ${index + 1}`);
  }
  assert.equal(shapes.size, durations.length);
  assert.deepEqual(await positions(), initial);
  const marks = await evaluate('savedNotes.marks');
  assert.deepEqual(marks.map(m => m.duration), durations);
  assert.ok(marks.every(m => m.type === 'note' && m.fontSize === .05 && m.color === '#2878c8'));
  await choose('button[data-tool=select]');
  await tap('.pdf-paper', noteX(2), noteY);
  await choose('[data-duration=half]');
  await size(7, 'change');
  const edited = { ...marks[2], duration: 'half', fontSize: .07 };
  assert.deepEqual(await evaluate('savedNotes.marks[2]'), edited);
  await tap('[data-pdf=undo]');
  await wait('savedNotes.marks[2].fontSize === .05');
  await tap('[data-pdf=redo]');
  await wait('savedNotes.marks[2].fontSize === .07');
  await choose('button[data-tool=erase]');
  await tap('.pdf-paper', noteX(2), noteY);
  await wait('savedNotes.marks.length === 6');
  await tap('[data-pdf=undo]');
  await wait('savedNotes.marks.length === 7');
  await tap('[data-pdf=close]');
  await wait(`!document.querySelector('.pdf-viewer')`);
  await open();
  assert.deepEqual(await evaluate('savedNotes.marks[2]'), edited);
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('.pdf-marks [data-mark-id]')].map(el => el.dataset.markId)`), marks.map(m => m.id));

  for (const [width, height] of layouts) {
    await resize(width, height);
    await wait(`Math.abs(document.querySelector('.pdf-paper').clientWidth - Math.min(innerWidth, innerHeight * 595 / 842)) < 1 &&
      document.querySelector('.pdf-paper').getAttribute('aria-busy') === 'false'`);
    if (height <= 390) {
      assert.ok(await evaluate(`document.querySelector('.pdf-widget').offsetHeight <= 180`), 'Keep paper visible in landscape');
    }
    const before = await positions();
    for (const tool of ['pen', 'fingering', 'note']) {
      await choose(`button[data-tool=${tool}]`);
      assert.deepEqual(await positions(), before, `${width}×${height} tool movement on ${tool}`);
      assert.equal(await evaluate(`[...document.querySelectorAll('button[data-tool], [data-color], [data-pdf=undo], [data-pdf=redo], [data-pdf=drag], [data-pdf=close], [data-pdf=split-done]')].every(button => {
        const r = button.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && button.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2));
      })`), true, `${width}×${height} clipped tool or color on ${tool}`);
      if (tool === 'pen') {
        assert.ok(await evaluate(`document.querySelector('.pdf-tool-options').offsetHeight <= 52`),
          'Pen color and width share a single row without a title');
      }
      if (tool === 'fingering') continue;
      if (tool === 'note') await choose('[data-duration=eighth]');
      await wait(`[...document.querySelectorAll('.pdf-turn-zone')].every(zone => getComputedStyle(zone).opacity === '0')`);
      for (const theme of ['light', 'dark']) {
        await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
        const surface = await evaluate(`(() => {
          const widget = document.querySelector('.pdf-editor');
          const style = getComputedStyle(widget);
          const [red, green, blue, alpha] = style.backgroundColor.match(/[\\d.]+/g).map(Number);
          const label = widget.querySelector('.pdf-mark-settings label:not([hidden]) span');
          return Math.max(red, green, blue) < 80 && alpha > 0 && alpha < 1 &&
            getComputedStyle(label).color === style.color &&
            style.opacity === '1' && [...widget.querySelectorAll('button[data-tool]')].every(b => getComputedStyle(b).opacity === '1');
        })()`);
        assert.ok(surface, `${theme} toolbar should have a dark translucent background and opaque tools`);
        if (!folder) continue;
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        const state = tool === 'pen' ? 'pen' : 'notes';
        await writeFile(`${folder}/${state}-${theme}-${width}x${height}.png`, Buffer.from(data, 'base64'));
      }
    }
  }
  await tap('[data-pdf=close]');
  await wait(`!document.querySelector('.pdf-viewer')`);
  assert.deepEqual(errors, []);
});
