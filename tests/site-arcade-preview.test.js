import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { arcadePreview } from '../scripts/site/arcade-preview.mjs';

import { arcadePlayStore } from '../scripts/site/store-links.mjs';
import { escapeHtml } from '../scripts/site/seo.mjs';
const source = resolve('scripts/site');

test('Arcade pairs each locale with real screenshots and a supported Android page', () => {
  for (const [lang, game] of Object.entries({ en:'en', es:'es', ca:'ca', de:'en', hu:'en' })) {
    const root = lang === 'es' ? './' : '../';
    const html = arcadePreview({lang,root});
    assert.ok(html.includes('id="arcade"'));
    assert.equal(html.match(/<li>/g)?.length, 3);
    const images = [...html.matchAll(/<img [^>]*src="([^"]+)"[^>]*alt="([^"]+)"/g)];
    assert.equal(images.length, 3);
    for (const [,url,alt] of images) {
      assert.ok(url.startsWith(root) && url.includes('-'+game+'.'));
      assert.ok(alt.length > 10);
      const bytes = readFileSync(resolve(source,url.slice(root.length)));
      assert.equal(bytes[0], url.endsWith('.png') ? 0x89 : 0xff);
    }
    const route = 'arcade/' + (game === 'es' ? '' : game + '/');
    assert.ok(html.includes('href="'+root+route+'"'));
    const landing = readFileSync(resolve('site',route,'index.html'),'utf8');
    assert.ok([html,landing].every(page => page.includes('href="'+escapeHtml(arcadePlayStore)+'"')));
    assert.ok(landing.includes('downloads/arcade-1.0.apk'));
    assert.doesNotMatch(landing,/Coming to Google Play|Próximamente en Google Play|Pròximament a Google Play/);
  }
});
