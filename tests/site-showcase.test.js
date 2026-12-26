import { localize } from '../src/companion/locale.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { COPY, page } from '../scripts/site/build-site.mjs';

for (const copy of Object.values(COPY)) {
  test('Product navigation, illustrated tour, theme and reading examples · ' + copy.lang, () => {
    // The final site build adds the local consent controller to all sitemap pages.
    const html = page(copy).replace('</head>', '<script defer src="/web-privacy.js"></script>\n</head>');
    const dir = copy.lang === 'es' ? 'site' : 'site/' + copy.lang;
    assert.equal(html, readFileSync(dir+'/index.html','utf8'));
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const elements = (name, node=doc) => Array.from(node.getElementsByTagName(name));
    const find = id => doc.getElementById(id);
    const links = elements('a').map(a=>a.getAttribute('href'));
    const ids = elements('*').filter(el=>el.hasAttribute('id')).map(el=>el.getAttribute('id'));
    assert.equal(new Set(ids).size, ids.length);
    for (const link of links.filter(h=>h.startsWith('#'))) assert.ok(find(link.slice(1)),link);
    for (const name of ['home','spino-7','downloads','catalogue','beta','features','hanon','arcade','faq']) {
      assert.ok(links.includes('#'+name), name);
    }
    assert.ok(links.includes('journal/'));
    const app = JSON.parse(elements('script').find(el => el.getAttribute('type') === 'application/ld+json').textContent)
      ['@graph'].find(item => item['@type'] === 'SoftwareApplication');
    for (const [name, url] of [['YouTube','https://www.youtube.com/@spinoapp'], ['Instagram','https://www.instagram.com/spinoapp/']]) {
      assert.ok(app.sameAs.includes(url));
      for (const area of [elements('header')[0], elements('footer')[0]]) {
        const matches = elements('a',area).filter(a => a.getAttribute('href') === url);
        assert.equal(matches.length, 1, name);
        const [link] = matches;
        assert.equal(link.textContent, name);
        assert.ok(link.getAttribute('aria-label').includes(name));
        assert.equal(link.getAttribute('target'), '_blank');
        assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
      }
    }
    const tour = find('features');
    assert.equal(find('gallery').parentNode, tour, 'Old links lead to the tour');
    assert.ok(!links.includes('#gallery'));
    assert.equal(elements('details',tour).length,5);
    assert.equal(elements('article',tour).length,copy.features.length);
    assert.equal(elements('dialog',tour).length,1);
    const images = elements('figure',tour).flatMap(f => elements('img',f)).filter(img=>img.hasAttribute('src'));
    assert.equal(images.length,10);
    for(const alt of copy.shotAlt) assert.ok(images.some(img=>img.getAttribute('alt')===alt));
    assert.ok(images.every(img=>img.parentNode.getAttribute('href') === img.getAttribute('src').split('?')[0]));
    const score = elements('svg',find('home')).find(el=>el.getAttribute('class')==='score-hero');
    assert.match(score.getAttribute('aria-label'), /PDF/i);
    assert.equal(score.getAttribute('role'),'img');
    assert.equal(elements('image',score)[0].getAttribute('href'),copy.root+'img/menuet-bwv-anh-114.webp');
    assert.deepEqual(readFileSync('site/img/menuet-bwv-anh-114.webp'),readFileSync('scripts/site/hero-previews/menuet.webp'));
    assert.deepEqual(readFileSync('site/img/menuet-bwv-anh-114.png'),readFileSync('public/catalogue-previews/pdf/mutopia-75.png'));
    const labels = elements('text',score).map(node=>node.textContent);
    assert.equal(labels.filter(text=>text==='12:48').length,2);
    assert.ok(labels.includes(localize('Paused','En pausa',copy.lang).toLocaleUpperCase(copy.lang)));
    assert.ok(labels.includes(localize('Annotate','Anotar',copy.lang)));
    assert.ok(labels.includes(localize('Framing','Encuadre',copy.lang)));
    assert.equal(elements('button',score).length,0);
    const warmup = find('hanon');
    const patterns = elements('table',warmup);
    assert.equal(elements('video',warmup)[0].getAttribute('preload'),'none');
    assert.equal(elements('li',warmup).length,3);
    assert.equal(patterns.length,2);
    for(const [i,pattern] of patterns.entries()) {
      assert.equal(find('hn-start-'+i).hasAttribute('checked'),i===0);
      assert.equal(elements('td',pattern).map(el=>el.textContent).join(''),'1234543254321234');
      const first = elements('th',pattern)[1].textContent;
      assert.equal(first,(['es','ca'].includes(copy.lang) ? ['Do','Re'] : ['C','D'])[i]);
    }
    const beta = find('beta');
    assert.equal(elements('a',beta).find(el=>el.hasAttribute('download')).getAttribute('href'), elements('a',find('downloads')).find(a=>a.getAttribute('href').match(/-\d+-android\.apk$/)).getAttribute('href'));
    assert.equal(elements('input',beta).filter(el=>el.getAttribute('type')==='radio').length,3);
    assert.ok(find('rd-hints').hasAttribute('checked'));
    for (const label of elements('label',beta)) assert.ok(find(label.getAttribute('for')));
    for (const glyph of elements('use',beta)) assert.ok(find(glyph.getAttribute('href').slice(1)));
    assert.ok(html.includes('spino.site.theme'));
    assert.ok(html.indexOf('spino.site.theme') < html.indexOf('<body>'));
    assert.equal(elements('button').filter(el=>el.getAttribute('class')==='theme-toggle').length,1);
  });
}
