import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';

test('Profile opens the offline journal and returns to the index without editing the notebook', { timeout: 90000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true, language: 'es' });
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const wait = condition => evaluate(`new Promise((resolve, reject) => {
    let count = 0;
    const interval = setInterval(() => {
      if (${condition}) { clearInterval(interval); resolve(); }
      else if (++count > 500) { clearInterval(interval); reject(Error(${JSON.stringify(condition)})); }
    }, 20);
  })`);
  const notebook = () => evaluate(`new Promise((resolve, reject) => {
    const open = indexedDB.open('cuaderno-piano');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction('state').objectStore('state').get('current');
      request.onsuccess = () => { resolve(request.result); db.close(); };
    };
  })`);
  const dimensions = [[390,844],[844,390],[768,1024],[1024,768],[320,568]];
  const evidence = process.env.SPINO_JOURNAL_EVIDENCE;
  if (evidence) await mkdir(evidence, { recursive: true });
  const capture = async (label, width, height) => {
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    assert.equal(await evaluate(`document.querySelector('.cp-page').scrollWidth <= document.querySelector('.cp-page').clientWidth + 1`), true, label);
    if (!evidence) return;
    const screenshot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(`${evidence}/${label}-${width}x${height}.png`, Buffer.from(screenshot.data, 'base64'), { flag: 'wx' });
  };
  await send('Page.navigate', { url });
  await wait("document.querySelector('.cp-profile-nav')");
  await click('.cp-profile-nav');
  await wait("document.querySelector('[data-action=profile-journal]')");
  await send('Network.enable');
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });

  for (const mode of ['light', 'dark']) {
    await click('[data-action=profile-appearance]');
    await click(`[data-action=set-theme][data-id=${mode}]`);
    await wait(`document.querySelector('[data-id="${mode}"][aria-pressed=true]:enabled')`);
    await click('#cp-dialog [data-action=close-dialog]');
    const before = await notebook();
    assert.equal(before.preferences.theme, mode);
    for (const [width, height] of dimensions) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      await evaluate("document.querySelector('[data-action=profile-journal]').scrollIntoView({block:'center'})");
      await capture(mode + '-profile', width, height);
      await click('[data-action=profile-journal]');
      assert.equal(await evaluate("document.querySelector('.cp-header-title h1').textContent"), 'Diario del desarrollador');
      assert.equal(await evaluate("document.querySelector('.cp-profile-nav').getAttribute('aria-current')"), 'page');
      await capture(mode + '-index', width, height);
      const titles = await evaluate("[...document.querySelectorAll('.cp-journal li strong')].map(el => el.textContent)");
      assert.ok(titles.length);
      const numbers = await evaluate("[...document.querySelectorAll('.cp-journal li .cp-journal-date span')].map(el => el.textContent)");
      assert.deepEqual(numbers, titles.map((_, i) => String(titles.length - i).padStart(2, '0')));
      if (titles.length > 1) {
        await click('.cp-journal-latest');
        assert.equal(await evaluate("document.querySelector('#journal-title').textContent"), titles[0]);
        await click('.cp-journal-back');
      }
      await click('.cp-journal li button');
      for (const [i, title] of titles.entries()) {
        assert.equal(await evaluate("document.querySelector('#journal-title').textContent"), title);
        assert.equal(await evaluate("document.querySelector('.cp-page').scrollTop"), 0);
        if (!i) await capture(mode + '-entry', width, height);
        await evaluate("document.querySelector('.cp-journal-end button').scrollIntoView()");
        await click('.cp-journal-end button');
      }
      await wait("document.querySelector('.cp-journal ol')");
      const scroll = await evaluate("document.querySelector('.cp-journal li:last-child button').scrollIntoView();document.querySelector('.cp-page').scrollTop");
      await click('.cp-journal li:last-child button');
      assert.equal(await evaluate("document.querySelector('#journal-title').textContent"), titles.at(-1));
      await evaluate("window.dispatchEvent(new Event('spino:back', {cancelable: true}))");
      assert.equal(await evaluate("document.querySelector('.cp-page').scrollTop"), scroll);
      await click('.cp-journal-back');
    }
    assert.deepEqual(await notebook(), before);
  }
  await click('[data-action=about]');
  assert.match(await evaluate("document.querySelector('.cp-about').innerText"), /Notas de versión/);
  assert.deepEqual(errors, []);
});
