import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { APP_LANGUAGES } from '../src/companion/locale.js';
import { journalCopy } from '../src/companion/developer-journal.js';

const origin = 'https://spinoapp.com';
const languages = Object.keys(APP_LANGUAGES);
const folder = new URL('../docs/developer-journal/', import.meta.url);
// File numbers give the publication order even with tied or missing dates.
const entries = readdirSync(folder).filter(name => name.endsWith('.json')).sort().reverse()
  .map(name => JSON.parse(readFileSync(new URL(name, folder), 'utf8')));
const home = lang => lang === 'es' ? origin + '/' : origin + '/' + lang + '/';
const journal = (lang, id) => home(lang) + 'journal/' + (id ? id + '/' : '');
const story = (entry, lang) => entry[lang] || entry.en || entry.es;
const elements = (node, tag) => Array.from(node.getElementsByTagName(tag));
const text = node => node.textContent.replace(/\s+/gu, ' ').trim();
const read = path => readFileSync(new URL('../site' + path, import.meta.url), 'utf8');
const sitemap = new DOMParser().parseFromString(read('/sitemap.xml'), 'application/xml');
const locations = elements(sitemap, 'loc').map(text);

test('only public journal IDs can receive comments and the preview stays outside the deployed assets', () => {
  assert.deepEqual(JSON.parse(read('/journal-ids.json')),entries.map(entry=>entry.id));
  for(const name of ['/comments.js','/comments.css','/journal-admin/index.html','/journal-admin/moderation.js']){
    assert.equal(read(name),readFileSync(new URL('../scripts/site'+name,import.meta.url),'utf8'));
    assert.doesNotMatch(read(name),/review-only|local-review|JOURNAL_ADMIN_TOKEN|localStorage|sessionStorage/);
  }
});

function page(url) {
  const html = read(new URL(url).pathname + 'index.html');
  return new DOMParser().parseFromString(html, 'text/html');
}

function links(node, url) {
  return elements(node, 'a').filter(a => a.hasAttribute('href'))
    .map(a => new URL(a.getAttribute('href'), url).href);
}

const authorUrl = journal('es') + '#miguel-coll';
const author = { '@type':'Person', '@id':authorUrl, url:authorUrl, name:'Miguel Coll' };

function checkPosting(post, item, lang) {
  const url = journal(lang, item.id);
  assert.equal(post['@type'], 'BlogPosting', url);
  assert.equal(post['@id'], url + '#post', url);
  assert.equal(post.mainEntityOfPage['@id'], url + '#webpage', url);
  assert.equal(post.url, url);
  assert.equal(post.inLanguage, item[lang] ? lang : item.en ? 'en' : 'es', url);
  assert.deepEqual(post.author, author, url);
  assert.equal(post.headline, story(item, lang).title, url);
  assert.equal(post.description, story(item, lang).paragraphs[0], url);
  assert.equal(post.image, origin + '/img/journal/' + item.id + '.svg', url);
  assert.equal(post.datePublished, item.date, 'Never infer a full publication date from a month or a recollection');
  assert.equal(post.dateModified, undefined, url);
}

function checkMetadata(doc, lang, entry) {
  const url = journal(lang, entry?.id);
  const title = entry ? story(entry, lang).title : journalCopy(lang).heading;
  const description = entry ? story(entry, lang).paragraphs[0] : journalCopy(lang).intro;
  assert.equal(doc.documentElement.getAttribute('lang'), lang, url);
  assert.deepEqual(elements(doc, 'h1').map(text), [title], url);
  assert.ok(text(elements(doc, 'title')[0]).includes(title), url);
  assert.equal(locations.filter(loc => loc === url).length, 1, url);
  const tags = elements(doc, 'link');
  const canonical = tags.filter(a => a.getAttribute('rel') === 'canonical');
  assert.deepEqual(canonical.map(a => a.getAttribute('href')), [url], url);
  const alternates = tags.filter(a => a.getAttribute('rel') === 'alternate' && a.hasAttribute('hreflang'));
  const expected = [...languages, 'x-default'];
  assert.equal(alternates.length, expected.length, url);
  for (const language of expected) {
    const alternate = alternates.find(a => a.getAttribute('hreflang') === language);
    assert.equal(alternate?.getAttribute('href'), journal(language === 'x-default' ? 'es' : language, entry?.id), url);
  }
  const header = elements(doc, 'header')[0];
  const menu = links(header, url);
  for (const section of ['', '#features', '#catalogue', '#beta', '#downloads', '#faq', 'journal/']) {
    assert.ok(menu.includes(home(lang) + section), 'Missing navigation to ' + section + ' from ' + url);
  }
  assert.ok(elements(header, 'a').some(a => a.getAttribute('aria-current') === 'location' &&
    new URL(a.getAttribute('href'), url).href === journal(lang)), url);
  assert.equal(elements(header, 'button').filter(button => button.getAttribute('class') === 'theme-toggle').length, 1, url);
  assert.ok(elements(doc, 'script').some(script => script.getAttribute('src') === '/showcase.js'), url);
  for (const css of ['/showcase.css', '/theme.css', '/journal.css']) {
    assert.ok(tags.some(tag => tag.getAttribute('href') === css), url);
  }
  const picker = elements(header, 'a').filter(a => a.hasAttribute('hreflang'));
  assert.equal(picker.length, languages.length - 1);
  for (const language of languages.filter(code => code !== lang)) {
    const link = picker.find(a => a.getAttribute('hreflang') === language);
    assert.ok(link, 'Missing ' + language + ' switch on ' + url);
    assert.equal(new URL(link.getAttribute('href'), url).href, journal(language, entry?.id));
  }
  const meta = key => elements(doc, 'meta').find(m => (m.getAttribute('name') || m.getAttribute('property')) === key)?.getAttribute('content');
  assert.equal(meta('description'), description, url);
  assert.equal(meta('author'), author.name, url);
  assert.equal(meta('article:published_time'), entry?.date, url);
  assert.equal(meta('og:url'), url);
  assert.equal(meta('og:type'), entry ? 'article' : 'website', url);
  const data = elements(doc, 'script').filter(s => s.getAttribute('type') === 'application/ld+json')
    .map(s => JSON.parse(s.textContent)).flatMap(data => data['@graph'] || data);
  const schema = data.find(item => item['@type'] === (entry ? 'BlogPosting' : 'Blog'));
  assert.equal(schema?.url, url, url);
  assert.deepEqual(schema.author, author, url);
  assert.equal(schema.description, description, url);
  const webpage = data.find(item => item['@type'] === (entry ? 'WebPage' : 'CollectionPage'));
  assert.equal(webpage.url, url);
  assert.equal(webpage['@id'], url + '#webpage');
  assert.equal(webpage.inLanguage, lang);
  assert.equal(webpage.isPartOf['@id'], origin + '/#website');
  assert.equal(webpage.about['@id'], origin + '/#app');
  assert.equal(webpage.mainEntity['@id'], schema['@id']);
  assert.equal(schema.mainEntityOfPage['@id'], webpage['@id']);
  if (entry) {
    checkPosting(schema, entry, lang);
    assert.equal(schema.isPartOf.url, journal(lang), url);
    assert.equal(schema.isPartOf['@id'], journal(lang) + '#blog', url);
    assert.equal(schema.articleBody, story(entry, lang).paragraphs.join('\n\n'), url);
    const byline = elements(doc, 'a').find(a => a.getAttribute('rel') === 'author');
    assert.equal(text(byline), author.name, url);
    assert.equal(new URL(byline.getAttribute('href'), url).href, journal(lang) + '#miguel-coll', url);
    const svg = new DOMParser().parseFromString(read(new URL(schema.image).pathname), 'image/svg+xml');
    assert.equal(svg.documentElement.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(svg.documentElement.getAttribute('viewBox'), '0 0 400 320');
    const visible = elements(elements(doc, 'article')[0], 'svg')[0];
    const paths = node => elements(node, 'path').map(path => path.getAttribute('d'));
    assert.deepEqual(paths(svg), paths(visible), 'Structured image must match the illustrated cover');
  } else {
    assert.equal(schema['@id'], url + '#blog', url);
    assert.equal(schema.name, title, url);
    assert.equal(schema.inLanguage, lang, url);
    assert.equal(text(doc.getElementById('miguel-coll')), author.name, url);
    assert.equal(schema.blogPost.length, entries.length);
    schema.blogPost.forEach((post, index) => checkPosting(post, entries[index], lang));
  }
}

function checkDate(node, entry, lang) {
  const value = entry.date || entry.month;
  const times = elements(node, 'time');
  if (!value) {
    assert.equal(times.length, 0, entry.id);
    assert.ok(text(node).includes(journalCopy(lang).memory), entry.id);
    return;
  }
  const format = entry.date ? { dateStyle: 'long' } : { month: 'long', year: 'numeric' };
  const expected = new Intl.DateTimeFormat(lang, { ...format, timeZone: 'UTC' }).format(new Date(value));
  assert.deepEqual(times.map(t => [t.getAttribute('datetime'), text(t)]), [[value, expected]], entry.id);
}

for (const lang of languages) {
  test('Journal index publishes every offline story in publication order · ' + lang, () => {
    assert.ok(entries.length);
    assert.ok(links(page(home(lang)), home(lang)).includes(journal(lang)), 'Missing journal link from ' + home(lang));
    const index = page(journal(lang));
    assert.equal(elements(index,'script').filter(s=>s.getAttribute('src')==='/comments.js').length,0);
    checkMetadata(index, lang);
    const body = elements(index, 'main')[0];
    assert.ok(text(body).includes(journalCopy(lang).intro));
    const rows = elements(body, 'li');
    assert.equal(rows.length, entries.length);
    for (const [i, entry] of entries.entries()) {
      const row = rows[i];
      const content = story(entry, lang);
      assert.deepEqual(links(row, journal(lang)), [journal(lang, entry.id)]);
      assert.deepEqual(elements(row, 'h2').map(text), [content.title], entry.id);
      assert.deepEqual(elements(row, 'p').map(text), [content.paragraphs[0]], entry.id);
      checkDate(row, entry, lang);
    }
  });

  test('Journal articles retain the original paragraphs and dates with two-way navigation · ' + lang, () => {
    for (const [i, entry] of entries.entries()) {
      const url = journal(lang, entry.id);
      const doc = page(url);
      checkMetadata(doc, lang, entry);
      const body = elements(doc, 'main')[0];
      const article = elements(body, 'article')[0];
      const thread = elements(body,'section').filter(el=>el.getAttribute('id')==='comments');
      assert.equal(thread.length,1,url);
      assert.equal(thread[0].getAttribute('data-entry'),entry.id,url);
      assert.equal(elements(thread[0],'textarea')[0].getAttribute('maxlength'),'1500',url);
      assert.equal(elements(thread[0],'input')[0].getAttribute('maxlength'),'40',url);
      assert.ok(elements(thread[0],'form')[0].hasAttribute('hidden'),url);
      assert.equal(elements(doc,'script').filter(s=>s.getAttribute('src')==='/comments.js').length,1,url);
      assert.equal(article.getAttribute('lang'), entry[lang] ? lang : entry.en ? 'en' : 'es', url);
      checkDate(article, entry, lang);
      assert.ok(text(article).includes('Miguel Coll'), url);
      assert.deepEqual(elements(article, 'p').map(text), story(entry, lang).paragraphs, url);
      assert.ok(links(elements(doc, 'header')[0], url).includes(journal(lang)), 'Missing return link from ' + url);
      const footer = elements(body, 'footer')[0];
      const neighbors = [entries[i + 1], entries[i - 1]].filter(Boolean);
      assert.deepEqual(links(footer, url), [
        ...neighbors.map(entry => journal(lang, entry.id)), journal(lang), home(lang)
      ], url);
      for (const neighbor of neighbors) assert.ok(text(footer).includes(story(neighbor, lang).title), url);
      assert.ok(text(footer).includes(journalCopy(lang).index), url);
      assert.equal(links(body, url).filter(link => link === journal(lang)).length, 2, url);
    }
  });
}
