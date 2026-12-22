import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

test('Arcade fits each locale, guides the first notes and shares the SPino theme', async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true, rootDirectory: 'site' });
  const routes = { es: '/arcade/', ca: '/arcade/ca/', en: '/arcade/en/' };
  for (const [lang, path] of Object.entries(routes)) {
    await send('Page.navigate', { url: new URL(path, url).href });
    assert.equal(await evaluate('document.documentElement.lang'), lang);
    const alternatives = Object.values(routes).filter(route => route !== path).sort();
    for (const [width, height] of [[320, 700], [844, 390], [1280, 900]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 1000 });
      const layout = await evaluate(`(() => {
        const picker = document.querySelector('.masthead .language-picker');
        const keys = [...document.querySelectorAll('.arcade-piano button[data-midi]')];
        const visible = el => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
        const fits = () => document.documentElement.scrollWidth <= innerWidth + 1;
        const navigation = innerWidth <= 840 ? '.explore .hamburger' : '.shortcuts a';
        const ready = visible(document.querySelector(navigation)) && fits() && visible(document.querySelector('main h1')) && keys.every(visible);
        picker.querySelector('summary').click();
        const links = [...picker.querySelectorAll('a')].filter(visible).map(a => a.pathname).sort();
        const result = { fits: ready && fits(), keys: keys.length, links };
        picker.open = false;
        return result;
      })()`);
      assert.deepEqual(layout, { fits: true, keys: 13, links: alternatives }, `${lang} ${width}×${height}`);
    }

    const screenshots = await evaluate(`(async () => {
      const dialog = document.querySelector('#how-to dialog');
      const opened = [];
      for (const link of document.querySelectorAll('#how-to a')) {
        link.click();
        const img = dialog.querySelector('img');
        await img.decode();
        opened.push(dialog.open && img.src === link.href && img.alt.length > 10);
        dialog.querySelector('.zoom-next').click();
        await img.decode();
        if (img.src === link.href) throw Error('Gallery did not advance');
        dialog.querySelector('.zoom-close').click();
      }
      return opened;
    })()`);
    assert.deepEqual(screenshots, [true, true, true], lang);

    const targets = await evaluate(`(() => {
      const piano = document.querySelector('.arcade-piano');
      const target = () => Number(piano.querySelector('button.is-next').dataset.midi);
      const notes = [target()];
      for (const midi of [60, 62, 64]) {
        piano.querySelector('button[data-midi="' + midi + '"]').click();
        notes.push(target());
      }
      return notes;
    })()`);
    assert.deepEqual(targets, [60, 64, 64, 67], lang);
    const results = await evaluate(`(() => {
      const replay = document.querySelector('.replay');
      const play = midi => document.querySelector('[data-midi="' + midi + '"]').click();
      const lives = () => document.querySelectorAll('.lives svg:not(.lost)').length;
      const afterMiss = lives();
      [67,64,60].forEach(play);
      const win = !replay.hidden && document.querySelectorAll('.staff .played').length === 5;
      replay.click();
      [62,62,62].forEach(play);
      const lost = !replay.hidden && !lives();
      replay.click();
      return { afterMiss, win, lost, reset: replay.hidden && lives() === 3 && document.querySelector('.is-next').dataset.midi === '60' };
    })()`);
    assert.deepEqual(results, { afterMiss: 2, win: true, lost: true, reset: true }, lang);
  }

  const theme = 'document.documentElement.dataset.theme';
  const expected = (await evaluate(theme)) === 'dark' ? 'light' : 'dark';
  await evaluate("document.querySelector('.masthead .theme-toggle').click()");
  assert.equal(await evaluate(theme), expected);
  await send('Page.navigate', { url: url + '#features' });
  assert.equal(await evaluate(theme), expected);
  assert.deepEqual(await evaluate(`(async () => {
    const first = document.querySelector('.frames img');
    first.click();
    const viewer = document.querySelector('.zoom');
    const large = viewer.querySelector('img');
    await large.decode();
    return { opened: viewer.open, source: large.src === first.src, alt: large.alt === first.alt };
  })()`), { opened:true, source:true, alt:true });
  assert.deepEqual(errors, []);
});

test('Arcade Flow prioritizes the piano and loads later instruments only after Play', {timeout:30000}, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion:true, rootDirectory:'site' });
  await send('Page.navigate', {url:url + 'arcade/flow/'});
  const sampled = await evaluate(`(async () => {
    performance.setResourceTimingBufferSize(600);
    const banks = () => performance.getEntriesByType('resource')
      .filter(e => e.name.endsWith('.mp3')).map(e => e.name.split('/').at(-2));
    async function waitFor(n) {
      for (let i=0; i<300 && banks().length<n; i++) await new Promise(resolve=>setTimeout(resolve,30));
      return banks();
    }
    const before = await waitFor(37);
    document.getElementById('start').click();
    const playing = !document.getElementById('game').hidden;
    const after = await waitFor(259);
    return { before, playing, after, indexed: !document.querySelector('meta[name=robots]').content.includes('noindex') };
  })()`);
  assert.equal(sampled.indexed, false);
  assert.deepEqual(sampled.before, Array(37).fill('piano'));
  assert.ok(sampled.playing);
  assert.equal(sampled.after.length, 259);
  assert.equal(new Set(sampled.after).size, 7);
  assert.deepEqual(errors, []);
});
