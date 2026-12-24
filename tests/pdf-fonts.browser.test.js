import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { scorePDF } from './pdf-fixture.js';

test('A double tap on Text chooses a typeface for new and selected PDF annotations', { timeout: 90000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const folder = process.env.PDF_FONT_EVIDENCE;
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
      const el = document.querySelector('${selector}'), r = el.getBoundingClientRect();
      const x = r.left + r.width * ${x}, y = r.top + r.height * ${y};
      return el.contains(document.elementFromPoint(x, y)) ? { x, y, id: 1 } : null;
    })()`);
    assert.ok(point, `Unreachable touch target ${selector}`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await resize(768, 1024);
  await send('Page.navigate', { url });
  await wait(`document.querySelector('.cp-today')`);
  // Direct imports bypass Vite's normal lazy-loading CSS wrapper.
  const files = (await readdir('dist/assets')).filter(name => name.startsWith('pdf-viewer-'));
  let chunk;
  for (const name of files.filter(name => name.endsWith('.js'))) {
    if (/\bas openScore\b/.test(await readFile(`dist/assets/${name}`, 'utf8'))) chunk = name;
  }
  assert.ok(chunk, 'Missing PDF viewer in the browser build');
  const styles = files.filter(name => name.endsWith('.css'));
  await evaluate(`Promise.all(${JSON.stringify(styles)}.map(file => new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = '/assets/' + file;
    link.onload = resolve; link.onerror = reject; document.head.append(link);
  })))`);
  const open = async () => {
    await evaluate(`(async () => {
      const { openScore } = await import('/assets/${chunk}');
      await openScore({
        asset: { name: 'SPino', base64: '${scorePDF()}', annotations: window.savedFonts },
        save: async marks => { window.savedFonts = marks; }
      });
    })()`);
    await wait(`document.querySelector('.pdf-paper')?.getAttribute('aria-busy') === 'false'`);
    await tap('[data-pdf=tools]');
    await wait(`!document.querySelector('.pdf-panel').hidden`);
  };
  const close = async () => {
    await tap('[data-pdf=close]');
    await wait(`!document.querySelector('.pdf-viewer')`);
  };
  const text = 'button[data-tool=text]';
  const options = '.pdf-font-picker button[data-font]';
  const visible = `!!document.querySelector('.pdf-font-picker')?.checkVisibility({ visibilityProperty: true })`;
  const showPicker = async () => {
    await tap(text);
    await wait(`document.querySelector('${text}').getAttribute('aria-pressed') === 'true'`);
    assert.equal(await evaluate(visible), false, 'A single tap should only activate Text');
    await tap(text);
    await wait(visible);
    const choices = await evaluate(`[...document.querySelectorAll('${options}')].map(b => [b.dataset.font, b.getAttribute('aria-pressed')])`);
    assert.equal(choices.length, 6);
    assert.equal(new Set(choices.map(([name]) => name)).size, 6);
    assert.equal(choices.filter(([, pressed]) => pressed === 'true').length, 1);
    assert.ok(choices.every(([, pressed]) => ['true', 'false'].includes(pressed)));
  };
  const choose = async font => {
    await tap(`${options}[data-font=${font}]`);
    await wait(`!(${visible})`);
  };
  const field = 'textarea.pdf-inline-text';
  const fontFamily = selector => evaluate(`getComputedStyle(document.querySelector('${selector}')).fontFamily`);
  const markSelector = '.pdf-marks [data-mark-id] text';
  const saved = () => evaluate('savedFonts.marks');
  const typeText = async value => {
    await send('Input.insertText', { text: value });
    await tap('.pdf-paper', .45, .35);
    await wait(`!document.querySelector('${field}') && window.savedFonts?.marks[0]?.text === ${JSON.stringify(value)}`);
  };

  await open();
  await showPicker();
  await choose('garamond');
  await wait(`document.querySelector('.pdf-paper').dataset.tool === 'text'`);
  await tap('.pdf-paper', .32, .16);
  await wait(`document.activeElement.matches('${field}')`);
  const garamond = await fontFamily(field);
  await typeText('Más despacio');
  const [original] = await saved();
  assert.equal(original.font, 'garamond');
  assert.equal(await fontFamily(markSelector), garamond);
  await tap('.pdf-paper', .33, .17);
  await wait(`document.activeElement.matches('${field}') && document.activeElement.value === 'Más despacio'`);
  assert.equal(await fontFamily(field), garamond);
  await evaluate('document.activeElement.select()');
  await typeText('Més suau');
  const edited = { ...original, text: 'Més suau' };
  assert.deepEqual(await saved(), [edited]);

  await tap('button[data-tool=select]');
  await tap('.pdf-paper', .33, .17);
  await showPicker();
  assert.equal(await evaluate(`document.querySelector('${options}[aria-pressed=true]').dataset.font`), 'garamond');
  await choose('caveat');
  await wait(`savedFonts.marks[0].font === 'caveat'`);
  const styled = { ...edited, font: 'caveat' };
  assert.deepEqual(await saved(), [styled]);
  const caveat = await fontFamily(markSelector);
  assert.notEqual(caveat, garamond);
  for (const [action, expected] of [['undo', edited], ['redo', styled]]) {
    await tap(`[data-pdf=${action}]`);
    await wait(`savedFonts.marks[0].font === '${expected.font}'`);
    assert.deepEqual(await saved(), [expected]);
    assert.equal(await fontFamily(markSelector), action === 'undo' ? garamond : caveat);
  }
  await close();
  await open();
  assert.equal(await fontFamily(markSelector), caveat);
  assert.equal(await evaluate(`document.querySelector('.pdf-marks [data-mark-id]').dataset.markId`), original.id);
  await tap('button[data-tool=select]');
  await tap('.pdf-paper', .33, .17);
  await tap('.pdf-font-sample');
  await wait(visible);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await wait(`!(${visible})`);
  assert.deepEqual(await saved(), [styled]);
  await tap('.pdf-font-sample');
  await wait(visible);
  await choose('pirata');
  await wait(`savedFonts.marks[0].font === 'pirata'`);
  assert.deepEqual(await saved(), [{ ...styled, font: 'pirata' }]);
  await tap('[data-pdf=undo]');
  await wait(`savedFonts.marks[0].font === 'caveat'`);

  for (const [width, height] of [[768, 1024], [1024, 768], [390, 844], [844, 390], [320, 568]]) {
    await resize(width, height);
    await wait(`Math.abs(document.querySelector('.pdf-paper').clientWidth - Math.min(innerWidth, innerHeight * 595 / 842)) < 1 &&
      document.querySelector('.pdf-paper').getAttribute('aria-busy') === 'false'`);
    await tap('button[data-tool=pen]');
    await showPicker();
    await evaluate('document.fonts.ready.then(() => true)');
    const reachable = await evaluate(`[...document.querySelectorAll('${options}')].every(button => {
      const r = button.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 &&
        button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    })`);
    assert.ok(reachable, `Clipped font choices at ${width} × ${height}`);
    if (folder) {
      await wait(`[...document.querySelectorAll('.pdf-turn-zone')].every(zone => getComputedStyle(zone).opacity === '0')`);
      for (const theme of ['light', 'dark']) {
        await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        await writeFile(`${folder}/fonts-${theme}-${width}x${height}.png`, Buffer.from(data, 'base64'));
      }
    }
    await choose('garamond');
  }
  assert.deepEqual(await saved(), [styled], 'Changing the default typeface must leave unselected text alone');
  await close();
  assert.deepEqual(errors, []);
});
