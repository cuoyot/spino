import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

// Keep the public routes and attribution expectations independent of the page generator.
const routes = [
  ['tracker', 'piano-practice-tracker', '.stp-tracker'],
  ['reading', 'piano-sight-reading', '.srp-player'],
  ['score', 'annotate-sheet-music', '.sap-exercise'],
  ['hanon', 'hanon-exercises', '.shp-player'],
];

async function tryExercise(kind, selector) {
  const panel = document.querySelector(selector);
  const get = css => panel.querySelector(css);
  const all = css => [...panel.querySelectorAll(css)];
  const check = (condition, message) => {
    if (!condition) throw Error(location.pathname + ' at ' + innerWidth + 'px — ' + message);
  };
  function click(button) {
    check(!button.disabled && button.getClientRects().length, 'Unavailable control ' + button.className);
    button.click();
  }
  function change(input, value) {
    check(!input.disabled, 'Input stayed disabled');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles:true }));
  }
  async function checkLayout() {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    check(document.documentElement.scrollWidth <= innerWidth + 1, 'Page overflow');
    const box = panel.getBoundingClientRect();
    check(box.height > 0 && box.width > 0 && box.left >= -1 && box.right <= innerWidth + 1, 'Exercise outside viewport');
    check(panel.scrollWidth <= panel.clientWidth + 1, 'Exercise overflow');
  }

  check(panel, 'Missing exercise');
  await checkLayout();
  if (kind === 'tracker') {
    const days = all('.stp-day input');
    const total = () => Number(get('.stp-total').textContent);
    const example = total();
    check(days.length === 7 && example > 0, 'Missing example week');
    click(get('.stp-reset'));
    check(total() === 0, 'Week did not clear');
    change(get('.stp-goal'), 60);
    change(days[0], 20);
    change(days[6], 40);
    check(total() === 60 && get('.stp-progress').position === 1 && panel.classList.contains('stp-met'), 'Weekly goal');
    change(days[0], -1);
    check(days[0].getAttribute('aria-invalid') === 'true' && get('.stp-print').disabled, 'Invalid minutes accepted');
    click(get('.stp-example'));
    check(total() === example && !get('.stp-print').disabled, 'Example week did not return');
  } else if (kind === 'reading') {
    const keys = all('.srp-white');
    const notes = panel.dataset.notes;
    check(keys.length === 5 && /^[0-4]{8}$/.test(notes), 'Missing reading phrase');
    click(get('.srp-hints'));
    check(getComputedStyle(get('.srp-note text')).visibility === 'visible', 'Hints stayed hidden');
    click(get('.srp-hints'));
    click(keys[(Number(notes[0]) + 1) % keys.length]);
    check(get('.srp-progress').textContent === '0 / 8', 'A mistake advanced the phrase');
    panel.focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key:String(Number(notes[0])+1), bubbles:true }));
    for (const note of notes.slice(1)) click(keys[Number(note)]);
    check(all('.srp-note[data-step=past]').length === 8 && get('.srp-feedback').textContent.includes('7'), 'First-try score');
    click(get('.srp-retry'));
    check(panel.dataset.notes === notes && get('.srp-progress').textContent === '0 / 8', 'Retry changed the phrase');
    click(get('.srp-new'));
    check(panel.dataset.notes !== notes && all('.srp-note[data-step=now]').length === 1, 'New phrase');
  } else if (kind === 'score') {
    const note = get('.sap-note');
    const value = () => note.querySelector('span').textContent;
    click(get('.sap-finger[data-finger="3"]'));
    click(note);
    check(value() === '3', 'Finger was not applied');
    click(note);
    check(value() === '', 'Finger was not removed');
    click(get('.sap-mark'));
    check(panel.classList.contains('sap-unmarked'), 'Highlight did not hide');
    click(get('.sap-reset'));
    check(value() === note.dataset.initial && !panel.classList.contains('sap-unmarked'), 'Score did not reset');
  } else if (kind === 'hanon') {
    click(get('.shp-sound'));
    change(get('.shp-tempo input'), 54);
    check(get('.shp-tempo span').textContent === '54 BPM', 'Tempo change');
    const steps = all('.shp-step');
    click(steps[4]);
    check(steps[4].getAttribute('aria-current') === 'step' &&
      all('.shp-key')[5].classList.contains('shp-active') &&
      all('.shp-note')[4].classList.contains('shp-active'), 'Fifth note should select A');
    click(get('.shp-restart'));
    check(get('.shp-running') && steps[0].getAttribute('aria-current') === 'step', 'Restart on C');
    click(get('.shp-play'));
    check(!get('.shp-running'), 'Pause');
  }
  await checkLayout();
  return {
    lang: document.documentElement.lang,
    canonical: document.querySelector('link[rel=canonical]').href,
    stores: [...document.querySelectorAll('main a[href]')]
      .filter(a => ['play.google.com', 'apps.apple.com'].includes(a.hostname) && a.getClientRects().length)
      .map(a => a.href),
  };
}

test('Localized piano exercises work on phones and desktops with the correct store campaigns', { timeout:90000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion:true, rootDirectory:'site' });
  for (const [width, height] of [[320, 680], [1280, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor:1, mobile:width < 500 });
    for (const lang of ['es', 'en', 'ca', 'de', 'hu']) {
      for (const [kind, slug, selector] of routes) {
        const path = (lang === 'es' ? '' : lang + '/') + slug + '/';
        await send('Page.navigate', { url:url + path });
        const result = await evaluate(`(${tryExercise.toString()})('${kind}', '${selector}')`);
        assert.equal(result.lang, lang, path);
        assert.equal(result.canonical, 'https://spinoapp.com/' + path);
        const stores = result.stores.map(href => new URL(href));
        const play = stores.find(link => link.hostname === 'play.google.com');
        const apple = stores.find(link => link.hostname === 'apps.apple.com');
        assert.equal(play?.pathname, '/store/apps/details', path);
        assert.equal(play.searchParams.get('id'), 'com.miguecoll.spino', path);
        const referrer = new URLSearchParams(play.searchParams.get('referrer'));
        assert.equal(referrer.get('utm_source'), 'spinoapp.com', path);
        assert.equal(referrer.get('utm_medium'), 'referral', path);
        assert.equal(referrer.get('utm_campaign'), 'spino_' + kind, path);
        assert.equal(apple?.pathname, '/app/apple-store/id6828008840', path);
        assert.equal(apple.searchParams.get('ct'), 'spino_' + kind, path);
      }
    }
  }
  assert.deepEqual(errors, []);
});
