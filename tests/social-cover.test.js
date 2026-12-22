import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coverNames, loadArt, paintCover, releaseArt } from '../src/companion/social-cover.js';
import { setAppLanguage } from '../src/companion/locale.js';

const styles = Object.keys(coverNames('en'));

test('the 20 cover IDs remain stable across locales and only use local plates', async t => {
  assert.equal(styles.length, 20);
  assert.equal(styles[0], 'nina');
  for (const language of ['es', 'ca', 'de', 'hu']) {
    assert.deepEqual(Object.keys(coverNames(language)), styles);
  }
  const decoded = [];
  globalThis.Image = class {
    async decode() {
      const file = new URL(this.src);
      assert.equal(file.protocol, 'file:');
      assert.equal(readFileSync(file).toString('ascii', 8, 12), 'WEBP');
      decoded.push(this.src);
    }
  };
  t.after(() => { releaseArt(); delete globalThis.Image; });
  assert.equal(await loadArt('unknown'), false);
  for (const style of styles) assert.deepEqual(await Promise.all([loadArt(style), loadArt(style)]), [true, true]);
  assert.equal(decoded.length, 13);
  releaseArt();
  const stale = loadArt('grunge');
  releaseArt();
  assert.equal(await stale, false);
  assert.equal(await loadArt('grunge'), true);
  assert.equal(decoded.length, 15);
});

test('practice and progress exports share the preview layout and respect privacy controls', async t => {
  // The PDF dependency installs a native canvas on supported Node hosts.
  const canvas = await import('@napi-rs/canvas').catch(() => null);
  if (!canvas) return t.skip('No optional native canvas for this host');
  globalThis.Path2D = canvas.Path2D;
  globalThis.Image = class extends canvas.Image {
    set src(value) { super.src = readFileSync(new URL(value)); }
  };
  setAppLanguage('es');
  t.after(() => { releaseArt(); delete globalThis.Path2D; delete globalThis.Image; setAppLanguage('en'); });
  const piece = 'Obra $&', common = { language: 'es', pieces: [piece], date: 'DATE', notes: 'SECRET' };
  const practice = { ...common, source: 'practice', title: 'Mi práctica de piano', elapsedMs: 18000, sub: 'Técnica' };
  const progress = { ...common, source: 'progress', title: 'Mi semana al piano', elapsedMs: 12000000,
    daysLabel: '5 días', sessionsLabel: '6 sesiones', scope: 'Pieza seleccionada', pieceLabel: 'Pieza seleccionada',
    series: [35, 40, 0, 25, 55, 0, 45].map((value, i) => ({label: 'D' + i, ms: value * 60000})) };
  const photo = canvas.createCanvas(400, 800);
  for (const [ratio, height] of Object.entries({square: 1080, post: 1350, story: 1920})) {
    const target = canvas.createCanvas(1080, 1080);
    const ctx = target.getContext('2d');
    const text = [];
    const fillText = ctx.fillText.bind(ctx);
    ctx.fillText = (str, ...args) => { text.push(str); fillText(str, ...args); };
    for (const style of styles) {
      assert.ok(await loadArt(style), style);
      for (const model of [practice, progress]) {
        const hidden = { model, ratio, piece: 'SECRET' };
        text.length = 0;
        paintCover(target, style, hidden);
        assert.equal(target.height, height);
        assert.ok(text.includes(model===practice ? '18' : '20'), style);
        assert.doesNotMatch(text.join(' '), /SECRET|Obra|SPino|DATE|D0/);
        if (model === progress) assert.ok(text.includes(model.scope));
        text.length = 0;
        const visible = {model, ratio, piece, day: true, dates: true, brand: true, chart: true};
        const crop = paintCover(target, style, visible, photo, {x: 2, y: -3, zoom: 1.5}, true);
        assert.ok(crop.x > 0 && crop.y > 0, style);
        assert.ok(text.includes(piece) && text.includes('SPino') && text.includes('DATE'), style);
        assert.equal(text.includes('D0'), model===progress, style);
        assert.doesNotMatch(text.join(' '), /SECRET|Pieza seleccionada/);
      }
    }
  }
});
