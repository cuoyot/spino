import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { APP_LANGUAGES } from '../src/companion/locale.js';
import { emptyData } from '../src/companion/model.js';
import { profileMarkup } from '../src/companion/profile-view.js';
import { escapeHTML } from '../src/companion/views.js';
import { developerJournalMarkup, journalCopy } from '../src/companion/developer-journal.js';

const folder = new URL('../docs/developer-journal/', import.meta.url);
const entries = readdirSync(folder).filter(file => file.endsWith('.json')).sort()
  .map(file => JSON.parse(readFileSync(new URL(file, folder), 'utf8')));

test('the journal has stable IDs, valid dates and readable translations', () => {
  assert.ok(entries.length);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  for (const entry of entries) {
    assert.match(entry.id, /^[a-z0-9-]+$/);
    if (entry.month !== undefined) assert.match(entry.month, /^\d{4}-(0[1-9]|1[0-2])$/);
    if (entry.date !== undefined) {
      assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(new Date(entry.date).toISOString().slice(0, 10), entry.date);
    }
    assert.ok(entry.en || entry.es);
    for (const lang of Object.keys(APP_LANGUAGES)) {
      if (!entry[lang]) continue;
      assert.ok(entry[lang].title.trim());
      assert.ok(entry[lang].paragraphs.length);
      for (const p of entry[lang].paragraphs) assert.ok(p.trim());
    }
  }
  for (const lang of Object.keys(APP_LANGUAGES)) {
    const index = developerJournalMarkup(entries, '', lang);
    const root='https://spinoapp.com/'+(lang==='es'?'':lang+'/')+'journal/';
    const recent='href="'+root+'" target="_blank" rel="noopener noreferrer"';
    assert.ok(index.includes(recent) && index.includes(journalCopy(lang).recent));
    assert.equal(index.match(/https:/g).length,1);
    assert.doesNotMatch(index, /<iframe|<script|\bsrc=/);
    assert.ok(index.includes(journalCopy(lang).title));
    if (entries.length > 1) assert.ok(index.includes(journalCopy(lang).latest));
    for (const entry of entries) {
      assert.ok(index.includes(`data-id="${entry.id}"`));
      const article = developerJournalMarkup(entries, entry.id, lang);
      const url=root+entry.id+'/#comments';
      assert.ok(article.includes('href="'+url+'" target="_blank" rel="noopener noreferrer"'));
      assert.equal(article.includes(recent),entry===entries.at(-1));
      assert.equal(article.match(/https:/g).length,entry===entries.at(-1)?2:1);
      assert.doesNotMatch(article, /<iframe|<script|\bsrc=/);
      assert.match(article, /<article /);
      const date = entry.date ?? entry.month;
      assert.ok(article.includes(date ? `datetime="${date}"` : journalCopy(lang).memory));
      const text = entry[lang] || entry.en || entry.es;
      assert.ok(article.includes(escapeHTML(text.title)));
      assert.equal(article.match(/<p>/g).length, text.paragraphs.length);
    }
  }
});

test('the feedback entry shows its full Spanish date in the index and article', () => {
  const feedback = entries.find(entry => entry.id === 'feedback');
  assert.equal(feedback.date, '2026-12-19');
  for (const id of ['', feedback.id]) {
    const markup = developerJournalMarkup(entries, id, 'es');
    assert.match(markup, /<time datetime="2026-12-19">19 de diciembre de 2026<\/time>/);
  }
});

test('journal reads newest first by publication order even with tied or missing dates', () => {
  const stories = Object.freeze(['first', 'memory', 'latest'].map(id => ({
    id, month: id === 'memory' ? undefined : '2026-12',
    en: { title: id, paragraphs: [id] },
  })));
  const index = developerJournalMarkup(stories, '');
  const rows = [...index.matchAll(/<li>[\s\S]*?data-id="([^"]+)"/g)];
  assert.deepEqual(rows.map(row => row[1]), ['latest', 'memory', 'first']);
  for (const [id, older] of [['latest', 'memory'], ['memory', 'first'], ['first', null]]) {
    const article = developerJournalMarkup(stories, id);
    if (older) assert.ok(article.includes(`data-id="${older}"`));
    else assert.doesNotMatch(article, /data-action="profile-journal"/);
  }
});

test('Profile links to the journal and About separately without modifying the notebook', () => {
  const data = emptyData();
  const before = structuredClone(data);
  for (const lang of Object.keys(APP_LANGUAGES)) {
    const profile = profileMarkup(data, { lang });
    assert.equal(profile.match(/data-action="profile-journal"/g).length, 1);
    assert.ok(profile.includes(journalCopy(lang).title));
    assert.match(profile, /data-action="welcome"/);
    assert.match(profile, /data-action="walkthrough"/);
    assert.match(profile, /data-action="about"/);
  }
  assert.deepEqual(data, before);
});

test('missing translations retain the source language, and story text is escaped', () => {
  const example = [{ id: 'one', month: '2026-09', es: { title: '<Ritmo>', paragraphs: ['A & B', '<b>do</b>'] } }];
  const index = developerJournalMarkup(example, 'unknown', 'de');
  assert.match(index, /<strong lang="es">&lt;Ritmo&gt;/);
  assert.match(index, /A &amp; B/);
  const article = developerJournalMarkup(example, 'one', 'ca');
  assert.match(article, /<article lang="es"/);
  assert.match(article, /&lt;b&gt;do&lt;\/b&gt;/);
  assert.doesNotMatch(article, /data-action="profile-journal"/);
});
