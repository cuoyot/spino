import { journalBases } from '../scripts/site/journal.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { COPY, page } from '../scripts/site/build-site.mjs';
import { faqSection, structuredData, STABLE_RELEASE, APP_STORE_RELEASE } from '../scripts/site/seo.mjs';

const origin = 'https://spinoapp.com';
test('sitemap lists every public page with reciprocal canonical language alternates', () => {
  const xml = readFileSync('site/sitemap.xml', 'utf8');
  const document = new DOMParser({ onError: level => { throw Error(`Invalid sitemap: ${level}`); } }).parseFromString(xml, 'application/xml');
  assert.equal(document.documentElement.namespaceURI, 'http://www.sitemaps.org/schemas/sitemap/0.9');
  const entries = [...document.getElementsByTagName('url')];
  const paths = ['/', '/en/', '/ca/', '/de/', '/hu/', '/arcade/', '/arcade/en/', '/arcade/ca/',
    ...['/piano-practice-tracker/', '/piano-sight-reading/', '/annotate-sheet-music/', '/hanon-exercises/', ...journalBases].flatMap(base => ['', '/en', '/ca', '/de', '/hu'].map(prefix => prefix + base)), '/privacy/', '/arcade/privacy/'];
  assert.deepEqual(entries.map(entry => new URL(entry.getElementsByTagName('loc')[0].textContent).pathname), paths);
  for (const entry of entries) {
    const url = entry.getElementsByTagName('loc')[0].textContent;
    const path = new URL(url).pathname;
    const html = readFileSync(`site${path}index.html`, 'utf8');
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`));
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.doesNotMatch(html, /content="noindex/);
    const alternates = [...entry.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'link')];
    assert.equal(alternates.length, path.includes('privacy') ? 0 : path.startsWith('/arcade/') ? 4 : 6);
    const base = path.startsWith('/arcade/') ? '/arcade/' : '/';
    for (const alternate of alternates) {
      const lang = alternate.getAttribute('hreflang');
      assert.ok((base==='/arcade/'?['es','en','ca','x-default']:['es','en','ca','de','hu','x-default']).includes(lang));
      const href = alternate.getAttribute('href');
      const prefix = ['es','x-default'].includes(lang) ? '' : lang + '/';
      const translatedPath = path.replace(/^\/(?:en|ca|de|hu)\//,'/');
      assert.equal(href, origin + (base !== '/arcade/' ? '/' + prefix + translatedPath.slice(1) : base + prefix));
      assert.ok(html.includes(`<link rel="alternate" hreflang="${lang}" href="${href}">`));
    }
    for (const [, image] of html.matchAll(/(?:property="og:image"|name="twitter:image") content="([^"]+)"/g)) {
      assert.equal(new URL(image).origin, origin);
      assert.ok(existsSync('site' + new URL(image).pathname));
    }
  }
  assert.doesNotMatch(xml, /<lastmod>|downloads|404/);
});

test('landing pages publish consistent application and visible FAQ structured data', () => {
  for (const copy of Object.values(COPY)) {
    const html = page(copy);
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(data['@context'], 'https://schema.org');
    const graph = data['@graph'];
    const app = graph.find(item => item['@type'] === 'SoftwareApplication');
    assert.equal(app.operatingSystem, 'Android, iOS, iPadOS');
    assert.equal(app.isAccessibleForFree, true);
    assert.equal(app.offers.price, '0');
    assert.equal(app.description, copy.lead);
    assert.equal(app.softwareVersion, undefined, 'The two stores have independent releases');
    assert.deepEqual(app.installUrl, ['https://play.google.com/store/apps/details?id=com.miguecoll.spino', 'https://apps.apple.com/app/id6828008840']);
    const [android,apple] = app.workExample;
    assert.equal(android.installUrl, app.installUrl[0]);
    assert.equal(android.softwareVersion, STABLE_RELEASE.version);
    assert.equal(apple.installUrl, app.installUrl[1]);
    assert.equal(apple.softwareVersion, APP_STORE_RELEASE.version);
    assert.deepEqual(apple.operatingSystem, [`iOS ${APP_STORE_RELEASE.minimumOS}+`, `iPadOS ${APP_STORE_RELEASE.minimumOS}+`]);
    assert.equal(apple.name, ['es','ca'].includes(copy.lang) ? 'SPino: Smart Piano Notebook' : 'SPino: Piano Notebook');
    assert.ok(copy.faq.at(-1)[1].includes(apple.name));
    const appleText = html.match(/<p data-platform="apple">([\s\S]*?)<\/p>/)[1];
    assert.ok(appleText.includes(apple.softwareVersion) && apple.operatingSystem.every(os=>appleText.includes(os)));
    assert.doesNotMatch(appleText,/APK|Android/);
    assert.match(copy.description, /Android.*iPhone.*iPad/);
    assert.ok(html.includes('Android ' + STABLE_RELEASE.version));
    assert.ok(copy.faq.some(([q,a]) => q.includes('iPhone') && a.includes('App Store') && a.includes('Google Play')));
    assert.ok(html.includes(new URL(app.downloadUrl).pathname.slice(1)));
    assert.equal(app.aggregateRating, undefined);
    assert.equal(app.review, undefined);
    const faq = graph.find(item => item['@type'] === 'FAQPage');
    assert.deepEqual(faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), copy.faq);
    const ids = new Set(graph.map(item => item['@id']));
    for (const item of graph) for (const key of ['about','mainEntity','isPartOf','hasPart']) {
      if (item[key]?.['@id']) assert.ok(ids.has(item[key]['@id']), `Unresolved ${key}`);
    }
  }
});

test('crawler policy allows public content and advertises the canonical sitemap', () => {
  const robots = readFileSync('site/robots.txt', 'utf8');
  assert.match(robots, /User-agent: \*\nAllow: \/\n/);
  assert.match(robots, /Sitemap: https:\/\/spinoapp.com\/sitemap.xml/);
  assert.doesNotMatch(robots, /Disallow:|Noindex:/i);
  assert.match(readFileSync('site/_headers','utf8'), /\/downloads\/\*\n  X-Robots-Tag: noindex/);
  assert.match(readFileSync('site/404.html','utf8'), /name="robots" content="noindex"/);
});

test('FAQ copy cannot break the HTML or JSON-LD script boundary', () => {
  const copy = { ...COPY.en, faq: [['What is <SPino> & "piano"?', '</script><script>alert(1)</script>']] };
  const html = faqSection(copy), schema = structuredData(copy);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;SPino&gt; &amp; &quot;piano&quot;/);
  assert.equal((schema.match(/<\/script>/g) || []).length, 1);
  assert.equal(JSON.parse(schema.match(/>(.*)<\/script>/s)[1])['@graph'].at(-1).mainEntity[0].acceptedAnswer.text, copy.faq[0][1]);
});

test('Every indexable document identifies its content and links visible practice answers to the right resource', () => {
  const xml = readFileSync('site/sitemap.xml','utf8');
  const titles = new Set(), descriptions = new Set(), publicFiles = new Set();
  for (const [,url] of xml.matchAll(/<loc>(.*?)<\/loc>/g)) {
    const path = new URL(url).pathname;
    const html = readFileSync('site' + path + 'index.html', 'utf8');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    publicFiles.add(path.slice(1) + 'index.html');
    const scripts = [...doc.getElementsByTagName('script')].filter(el=>el.getAttribute('type') === 'application/ld+json');
    assert.equal(scripts.length, 1, path);
    const data = JSON.parse(scripts[0].textContent);
    assert.equal(data['@context'], 'https://schema.org', path);
    const title = doc.getElementsByTagName('title')[0].textContent;
    const description = [...doc.getElementsByTagName('meta')].find(meta => meta.getAttribute('name') === 'description')?.getAttribute('content');
    assert.ok(title && !titles.has(title), path + ' needs a unique title');
    assert.ok(description && !descriptions.has(description), path + ' needs a unique description');
    titles.add(title);
    descriptions.add(description);
    assert.ok(JSON.stringify(data).includes(url), path);
    assert.doesNotMatch(JSON.stringify(data), /utm_source|referrer=|pt=129697450|ct=spino_/, path);
    if (path.startsWith('/arcade/') && !path.includes('privacy')) {
      assert.equal(data.mainEntity.operatingSystem, 'Android');
      assert.match(data.mainEntity.installUrl, /com\.miguecoll\.spino\.sightreadergame$/);
    }
    if (!/\/(?:piano-|annotate-|hanon-)/.test(path)) continue;
    const resource = data.mainEntity;
    assert.equal(resource['@type'], 'LearningResource');
    assert.equal(resource.name, doc.getElementsByTagName('h1')[0].textContent);
    assert.equal(resource.inLanguage, doc.documentElement.getAttribute('lang'));
    const body = doc.getElementsByTagName('body')[0].textContent;
    for (const text of [resource.description, resource.hasPart.name, resource.hasPart.acceptedAnswer.text]) assert.ok(body.includes(text), path);
    assert.equal(data.mentions['@id'], origin + '/#app');
  }
  for (const name of readdirSync('site', {recursive:true})) {
    if (!name.endsWith('.html') || publicFiles.has(name.replaceAll('\\', '/'))) continue;
    assert.match(readFileSync('site/' + name, 'utf8'), /name="robots" content="noindex/, name);
  }
});
