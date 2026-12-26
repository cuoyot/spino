import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { musicXMLFixture } from './musicxml-fixture.js';

test('MusicXML PDF follows the selected staves, zoom and visible fingerings on every page', { timeout: 90000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const files = await readdir('dist/assets');
  const chunk = name => '/assets/' + files.find(file => file.startsWith(name + '-') && file.endsWith('.js'));
  const mark = (key, digit, color) => ({ key, type: 'finger', digit, color });
  const input = {
    xml: musicXMLFixture(), selection: ['P'], marks: [
      mark('P:0:0:0:0:0', '5', '#d64545'),
      mark('P:4:0:0:0:0', '2', '#2878c8'),
      mark('P:4:0:0:0:1', '3', '#22845a'),
      mark('P:7:0:0:0:1', '3', '#d64545'),
      mark('V:0:0:0:0:0', '1', '#ff00ff'),
    ],
  };
  await send('Page.navigate', { url });
  await evaluate(`(async () => {
    const { musicXMLToPDF } = await import('${chunk('musicxml-pdf')}');
    const { loadPDF } = await import('${chunk('pdf-document')}');
    window.convertFixture = async (width, height, zoom, view) => {
      const source = ${JSON.stringify(input)};
      const before = JSON.stringify(source);
      const bytes = await musicXMLToPDF({ ...source, width, height, zoom, view });
      if (JSON.stringify(source) !== before) throw Error('Conversion changed the source score.');
      if (!(bytes instanceof Uint8Array) || bytes.length > 20000000) throw Error('Invalid PDF result.');
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const task = loadPDF(btoa(binary)), result = [];
      try {
        const doc = await task.promise;
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i), viewport = page.getViewport({ scale: 96 / 72 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const canvasContext = canvas.getContext('2d');
          await page.render({ canvasContext, viewport }).promise;
          const pixels = canvasContext.getImageData(0, 0, canvas.width, canvas.height).data;
          const stats = { width: canvas.width, height: canvas.height, red: 0, blue: 0, green: 0, magenta: 0, ink: 0 };
          for (let j = 0; j < pixels.length; j += 4) {
            const r = pixels[j], g = pixels[j + 1], b = pixels[j + 2], y = Math.floor(j / (4 * canvas.width));
            if (r > 150 && r - g > 60 && r - b > 60) stats.red++;
            if (b - r > 65 && b - g > 30) { stats.blue++; stats.blueY ??= y; }
            if (g - r > 45 && g - b > 15) { stats.green++; stats.greenY ??= y; }
            if (r - g > 80 && b - g > 80) stats.magenta++;
            if (r < 170 && g < 170 && b < 170) stats.ink++;
          }
          result.push(stats);
          canvas.width = canvas.height = 0;
        }
      } finally { await task.destroy(); }
      return result;
    };
  })()`);

  const pages = await evaluate('convertFixture(390, 844, 1, {})');
  assert.ok(pages.length > 1);
  assert.ok(pages[0].red > 20 && pages.at(-1).red > 20, 'First and last measure fingerings survive.');
  assert.ok(pages.every(p => p.width === 390 && p.height === 844 && p.ink > 0 && !p.magenta));
  const chord = pages.find(p => p.blue && p.green);
  assert.ok(chord?.blueY - chord?.greenY > 10, 'Two noteheads on one stem have separate digit positions.');
  const hidden = await evaluate('convertFixture(390, 844, 1, { marks: false })');
  assert.equal(hidden.length, pages.length);
  assert.ok(hidden.every(p => p.ink && !p.red && !p.blue && !p.green && !p.magenta));
  const compact = await evaluate('convertFixture(390, 844, 0.2, { heading: false })');
  assert.equal(compact.length, 1);
  assert.ok(compact[0].ink && compact[0].red);
  const enlarged = await evaluate('convertFixture(844, 390, 3, { names: true })');
  assert.ok(enlarged.length > pages.length);
  assert.ok(enlarged.every(p => p.ink > 0 && p.width >= 844 && p.height >= 390));
  assert.ok(enlarged.some(p => p.height > 390), 'A tall system expands its paper instead of being clipped.');
  assert.deepEqual(errors, []);
});
