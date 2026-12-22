import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';
import { emptyData, beginSession, finishBlock, saveSession, block, localDate, weekOf, addDays, validateData } from '../src/companion/model.js';

function example() {
  const notebook = emptyData(), today = localDate();
  notebook.preferences.language = 'es';
  notebook.preferences.name = 'Private pianist';
  notebook.works = ['a', 'b'].map(id => ({
    id, title: 'Private piece ' + id, composer: 'Private composer', stage: 'En estudio',
    notes: 'Private work notes', passage: 'Private passage', target: null, bpm: 60,
  }));
  function save(date, durations) {
    const now = new Date(date + 'T09:00:00').getTime();
    const active = beginSession({
      title: 'Private session', context: 'piano',
      blocks: [block('repertoire', { workId: 'a' }), block('repertoire', { workId: 'b' }), block('free')],
    }, now);
    for (const n of durations) {
      active.elapsedMs += n * 60000;
      active.blockElapsedMs = n * 60000;
      finishBlock(active, null, now);
    }
    saveSession(notebook, active, { notes: 'Private notes' }, now);
  }
  save(addDays(weekOf(today), -7), [11, 6, 2]);
  save(today, [13, 17, 7]);
  validateData(notebook);
  return notebook;
}

test('sharing opens the saved practice or highlighted time, retains filters and leaves the notebook untouched', async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true, language: 'es' });
  const click = selector => evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)});
    if (node instanceof SVGElement) node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    else node.click();
  })()`);
  const action = name => click(`[data-action="${name}"]`);
  const wait = async expression => {
    for (let i = 0; i < 160; i++) {
      if (await evaluate(`Boolean(${expression})`)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.fail('Timed out waiting for ' + expression + ' ' + JSON.stringify(errors));
  };
  const seed = async notebook => {
    await evaluate(`new Promise(resolve => {
      const q = indexedDB.open('cuaderno-piano', 1);
      q.onsuccess = () => {
        const tx = q.result.transaction('state', 'readwrite');
        tx.objectStore('state').put(${JSON.stringify(notebook)}, 'current');
        tx.oncomplete = () => { q.result.close(); resolve(); };
      };
    })`);
    await send('Page.reload');
    await wait("document.querySelector('.cp-today')");
    // Observe the text actually drawn on the cover, excluding editor controls.
    await evaluate(`(() => {
      window.coverText = [];
      const draw = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        if (this.canvas.id === 'ss7-cover') window.coverText.push(String(text));
        return draw.call(this, text, ...rest);
      };
    })()`);
  };
  const read = () => evaluate(`new Promise(resolve => {
    const q = indexedDB.open('cuaderno-piano', 1);
    q.onsuccess = () => {
      const current = q.result.transaction('state').objectStore('state').get('current');
      current.onsuccess = () => { q.result.close(); resolve(current.result); };
    };
  })`);
  const open = async (name, minutes) => {
    await evaluate('window.coverText = []; void 0');
    await action(name);
    await wait("document.querySelector('#spino-share7[open] #ss7-cover') && window.coverText.includes('min')");
    const labels = await evaluate('window.coverText');
    assert.ok(labels.includes(String(minutes)), JSON.stringify(labels));
    assert.doesNotMatch(labels.join(' '), /private/i);
    return labels;
  };
  const back = async () => {
    assert.equal(await evaluate("window.dispatchEvent(new Event('spino:back', { cancelable: true }))"), false);
    await wait("!document.querySelector('#spino-share7[open]')");
  };
  const select = (id, value) => evaluate(`(() => {
    const el = document.getElementById('${id}');
    el.value = '${value}';
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  await send('Page.navigate', { url });
  await wait("document.querySelector('.cp-today')");
  const notebook = example();
  await seed(notebook);
  const original = await read();
  await action('progress');
  await open('share-week', 37);
  await back();
  const prior = addDays(weekOf(localDate()), -7);
  await click(`[data-action=progress-time-week][data-id="${prior}"]`);
  await open('share-week', 19);
  await click('#ss7-close');
  await wait("!document.querySelector('#spino-share7[open]')");
  assert.equal(await evaluate("document.querySelector('.cp-time-week[aria-pressed=true]').dataset.id"), prior);
  await action('progress-time');
  await select('progress-time-type', 'repertoire');
  await select('progress-time-work', 'a');
  const filtered = await open('share-progress', 24);
  assert.match(filtered.join(' '), /Repertorio · Pieza seleccionada/i);
  assert.equal(await evaluate("document.querySelector('#ss7-piece').value"), '');
  await select('ss7-piece', 'Private piece a');
  await wait("window.coverText.join(' ').includes('Repertorio · Private piece a')");
  await back();
  await click('[data-action=progress-time-range][data-id="7d"]');
  await click(`[data-action=progress-time-point][data-id="${localDate()}"]`);
  await open('share-progress', 13);
  await back();
  assert.equal(await evaluate("document.querySelector('#progress-time-work').value"), 'a');
  assert.equal(await evaluate("document.querySelector('.cp-time-week[aria-pressed=true]').dataset.id"), localDate());
  await select('progress-time-type', 'free');
  assert.equal(await evaluate("!!document.querySelector('[data-action=share-progress]')"), false);
  await back();
  await click(`[data-action=session-detail][data-id="${notebook.sessions[0].id}"]`);
  await open('share-practice', 37);
  await back();
  assert.equal(await evaluate("!!document.querySelector('[data-view=session-detail]')"), true);
  assert.deepEqual(await read(), original);

  notebook.active = beginSession({ title: 'Private ongoing practice', context: 'piano', blocks: [block('free')] });
  notebook.active.elapsedMs = notebook.active.blockElapsedMs = 180000;
  await seed(notebook);
  await action('resume-session');
  await action('session-end');
  await wait("document.querySelector('#finish-form [name=practicedMinutes]')");
  await evaluate("document.querySelector('[name=practicedMinutes]').value = '8'; document.querySelector('#finish-form').requestSubmit()");
  await wait("document.querySelector('.cp-saved-prompt')");
  await open('share-practice', 8);
  await back();
  await action('dismiss-share');
  assert.equal(await evaluate("!!document.querySelector('.cp-saved-prompt')"), false);
  assert.equal((await read()).sessions[0].elapsedMs, 480000);
  assert.deepEqual(errors, []);
});
