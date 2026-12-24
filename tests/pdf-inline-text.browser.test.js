import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { scorePDF } from './pdf-fixture.js';

test('Text edits in place on the PDF and switches between annotations by touch', { timeout: 90000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const folder = process.env.PDF_TEXT_EVIDENCE;
  if (folder) await mkdir(folder, { recursive: true });
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, mobile: true, deviceScaleFactor: 1 });
  const wait = condition => evaluate(`new Promise((resolve, reject) => {
    let remaining = 400;
    const timer = setInterval(() => {
      if (${condition}) { clearInterval(timer); resolve(); }
      else if (!--remaining) { clearInterval(timer); reject(Error(${JSON.stringify(condition)})); }
    }, 20);
  })`);
  const tap = async (selector, x = .5, y = .5) => {
    const point = await evaluate(`(() => {
      const rect = document.querySelector('${selector}').getBoundingClientRect();
      return { x: rect.left + rect.width * ${x}, y: rect.top + rect.height * ${y}, id: 1 };
    })()`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return point;
  };
  const field = '.pdf-viewport textarea.pdf-inline-text';
  const toolbarVisible = `document.querySelector('.pdf-widget').checkVisibility({ visibilityProperty: true })`;
  const focused = text => wait(`document.activeElement.matches('${field}') && document.activeElement.value === ${JSON.stringify(text)} && !${toolbarVisible}`);
  const restored = () => wait(`!document.querySelector('${field}') && ${toolbarVisible} && document.querySelector('button[data-tool=text][aria-pressed=true]')`);
  const finish = async () => {
    await tap('.pdf-paper', .25, .42);
    await restored();
  };
  const cancel = async () => {
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    }
    await restored();
  };
  const prior = { id: 'existing', type: 'text', page: 1, text: 'Legato', color: '#2878c8', width: .0035, fontSize: .04, points: [{ x: .16, y: .16 }] };
  const asset = { name: 'SPino', base64: scorePDF(), annotations: { version: 1, marks: [prior] } };
  await resize(768, 1024);
  await send('Page.navigate', { url });
  await wait(`document.querySelector('.cp-today')`);
  // Load the PDF viewer styles normally injected by the lazy import in the app.
  const files = (await readdir('dist/assets')).filter(name => name.startsWith('pdf-viewer-'));
  let chunk;
  for (const name of files.filter(name => name.endsWith('.js'))) {
    if (/\bas openScore\b/.test(await readFile(`dist/assets/${name}`, 'utf8'))) chunk = name;
  }
  assert.ok(chunk, 'Missing PDF viewer in the browser build');
  const styles = files.filter(name => name.endsWith('.css'));
  await evaluate(`(async () => {
    await Promise.all(${JSON.stringify(styles)}.map(file => new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet'; link.href = '/assets/' + file;
      link.onload = resolve; link.onerror = reject; document.head.append(link);
    })));
    const { openScore } = await import('/assets/${chunk}');
    await openScore({ asset: ${JSON.stringify(asset)}, save: async snapshot => { window.savedText = snapshot.marks; } });
  })()`);
  await tap('[data-pdf=tools]');
  await wait(`!document.querySelector('.pdf-panel').hidden`);
  await tap('button[data-tool=text]');
  await wait(`document.querySelector('.pdf-paper').dataset.tool === 'text'`);

  const point = await tap('.pdf-paper', .55, .28);
  await focused('');
  assert.equal(await evaluate(`!!document.querySelector('.pdf-text-dialog')`), false);
  const box = await evaluate(`document.activeElement.getBoundingClientRect().toJSON()`);
  assert.ok(Math.abs(box.left - point.x) < 16 && Math.abs(box.top - point.y) < box.height, 'Editor follows the touch position');
  const lines = 'Repetir\nmás lento';
  await send('Input.insertText', { text: lines });
  await focused(lines);
  await finish();
  await wait('window.savedText?.length === 2');
  const added = await evaluate(`savedText.find(mark => mark.id !== 'existing')`);
  assert.equal(added.text, lines);
  assert.equal(await evaluate(`document.querySelectorAll('.pdf-marks tspan').length`), 3);

  // Switch directly to another text while the first edit is still in progress.
  await tap(`[data-mark-id="${added.id}"] tspan`);
  await focused(lines);
  await evaluate('document.activeElement.select()');
  await send('Input.insertText', { text: 'Despacio' });
  await tap('[data-mark-id=existing] tspan');
  await focused(prior.text);
  await wait(`savedText.some(mark => mark.text === 'Despacio')`);
  assert.deepEqual(await evaluate(`savedText.find(mark => mark.id !== 'existing')`), { ...added, text: 'Despacio' });
  await evaluate('document.activeElement.select()');
  await send('Input.insertText', { text: 'Legatissimo' });
  await finish();
  const original = () => evaluate(`savedText.find(mark => mark.id === 'existing')`);
  const edited = { ...prior, text: 'Legatissimo' };
  assert.deepEqual(await original(), edited);
  for (const [action, expected] of [['undo', prior], ['redo', edited]]) {
    await tap(`[data-pdf=${action}]`);
    await wait(`savedText.some(mark => mark.text === '${expected.text}')`);
    assert.deepEqual(await original(), expected);
  }

  for (const [width, height] of [[768, 1024], [1024, 768], [390, 844], [844, 390]]) {
    await resize(width, height);
    await wait(`Math.abs(document.querySelector('.pdf-paper').clientWidth - Math.min(innerWidth, innerHeight * 595 / 842)) < 1 &&
      document.querySelector('.pdf-paper').getAttribute('aria-busy') === 'false'`);
    await tap('[data-mark-id=existing] tspan');
    await focused(edited.text);
    await evaluate('document.activeElement.select()');
    await send('Input.insertText', { text: 'Con pedal' });
    await focused('Con pedal');
    if (folder) {
      await wait(`[...document.querySelectorAll('.pdf-turn-zone')].every(zone => getComputedStyle(zone).opacity === '0')`);
      for (const theme of ['light', 'dark']) {
        await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        await writeFile(`${folder}/text-${theme}-${width}x${height}.png`, Buffer.from(data, 'base64'));
      }
    }
    if (width === 390) {
      // Simulate an on-screen keyboard reducing the available page height.
      await resize(width, 480);
      await wait(`document.querySelector('.pdf-viewport').clientHeight === 480 && document.querySelector('.pdf-paper').clientWidth === 390 && document.querySelector('.pdf-paper').getAttribute('aria-busy') === 'false'`);
      await focused('Con pedal');
      const rect = await evaluate(`document.activeElement.getBoundingClientRect().toJSON()`);
      assert.ok(rect.top >= 0 && rect.bottom <= 480, 'Typing remains visible above the keyboard');
    }
    await cancel();
    assert.deepEqual(await original(), edited);
  }
  // The keyboard would cover this tap. Scroll the paper without changing its scale.
  await resize(390, 844);
  await wait(`document.querySelector('.pdf-paper').clientWidth === 390 && document.querySelector('.pdf-paper').getAttribute('aria-busy') === 'false'`);
  const low = await tap('.pdf-paper', .45, .73);
  assert.ok(low.y > 480);
  await focused('');
  await send('Input.insertText', { text: 'Suelto' });
  await resize(390, 480);
  await wait(`document.activeElement.matches('${field}') && document.activeElement.getBoundingClientRect().bottom <= 480`);
  await evaluate('window.typingField = document.activeElement');
  await tap('[data-mark-id=existing] tspan');
  await focused(edited.text);
  assert.equal(await evaluate('window.typingField === document.activeElement'), true, 'Keep the keyboard open when switching text');
  await evaluate('document.activeElement.select()');
  await send('Input.insertText', { text: 'Legato otra vez' });
  await resize(390, 844);
  await restored();
  await wait(`savedText.some(m => m.id === 'existing' && m.text === 'Legato otra vez')`);
  assert.ok(await evaluate(`savedText.some(m => m.text === 'Suelto' && Math.abs(m.points[0].y - .73) < .002)`));

  await tap('[data-mark-id=existing] tspan');
  await focused('Legato otra vez');
  await evaluate('document.activeElement.select()');
  await send('Input.insertText', { text: 'Muy' });
  for (const modifiers of [8, 0]) {
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers, text: type === 'keyDown' ? '\r' : '' });
    }
    if (modifiers) {
      await focused('Muy\n');
      await send('Input.insertText', { text: 'suave' });
    }
  }
  await restored();
  assert.equal((await original()).text, 'Muy\nsuave');
  await tap('[data-pdf=close]');
  await wait(`!document.querySelector('.pdf-viewer')`);
  assert.deepEqual(errors, []);
});
