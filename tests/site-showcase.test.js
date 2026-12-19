import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { COPY, page } from '../scripts/site/build-site.mjs';

for (const copy of Object.values(COPY)) {
  test('Product navigation, gallery, theme and reading examples · ' + copy.lang, () => {
    const html = page(copy);
    const dir = copy.lang === 'es' ? 'site' : 'site/' + copy.lang;
    assert.equal(html, readFileSync(dir+'/index.html','utf8'));
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const elements = (name, node=doc) => Array.from(node.getElementsByTagName(name));
    const find = id => doc.getElementById(id);
    const links = elements('a').map(a=>a.getAttribute('href'));
    const ids = elements('*').filter(el=>el.hasAttribute('id')).map(el=>el.getAttribute('id'));
    assert.equal(new Set(ids).size, ids.length);
    for (const link of links.filter(h=>h.startsWith('#'))) assert.ok(find(link.slice(1)),link);
    for (const name of ['home','downloads','catalogue','beta','features','gallery','hanon','arcade','faq']) {
      assert.ok(links.includes('#'+name), name);
    }
    assert.ok(links.includes('journal/'));
    assert.equal(elements('figure',find('gallery')).length, copy.shotAlt.length+2);
    const beta = find('beta');
    assert.equal(elements('a',beta)[0].getAttribute('href'), elements('a',find('downloads')).find(a=>a.getAttribute('href').endsWith('beta-android.apk')).getAttribute('href'));
    assert.equal(elements('input',beta).filter(el=>el.getAttribute('type')==='radio').length,3);
    assert.ok(find('rd-hints').hasAttribute('checked'));
    for (const label of elements('label',beta)) assert.ok(find(label.getAttribute('for')));
    for (const glyph of elements('use',beta)) assert.ok(find(glyph.getAttribute('href').slice(1)));
    assert.ok(html.includes('spino.site.theme'));
    assert.ok(html.indexOf('spino.site.theme') < html.indexOf('<body>'));
    assert.equal(elements('button').filter(el=>el.getAttribute('class')==='theme-toggle').length,1);
  });
}
