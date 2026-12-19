import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';

test('Store buttons carry the website campaign without tagging metadata or other downloads', () => {
  const notebook = 'com.miguecoll.spino';
  const arcade = notebook + '.sightreadergame';
  const pages = ['', 'ca/', 'en/', 'de/', 'hu/', 'arcade/', 'arcade/ca/', 'arcade/en/'];
  for (const dir of pages) {
    const html = readFileSync('site/' + dir + 'index.html', 'utf8');
    assert.doesNotMatch(html.match(/<(?:meta|link)\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script>/gi).join(''), /referrer=|utm_source|ct=spino_web|pt=129697450/);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const stores = [];
    for (const link of Array.from(doc.getElementsByTagName('a'))) {
      const url = new URL(link.getAttribute('href'), 'https://spinoapp.com/' + dir);
      if (url.origin === 'https://play.google.com') {
        assert.equal(url.pathname, '/store/apps/details');
        assert.equal(url.searchParams.getAll('referrer').length, 1);
        assert.deepEqual([...new URLSearchParams(url.searchParams.get('referrer'))], [
          ['utm_source', 'spinoapp.com'], ['utm_medium', 'referral'], ['utm_campaign', 'spino_web'],
        ]);
        assert.deepEqual([...url.searchParams.keys()], ['id', 'referrer']);
        stores.push(url.searchParams.get('id'));
      } else if (url.origin === 'https://apps.apple.com') {
        assert.equal(url.pathname, '/app/apple-store/id6828008840');
        assert.deepEqual([...url.searchParams], [['pt','129697450'], ['ct','spino_web'], ['mt','8']]);
        stores.push('ios');
      } else {
        assert.doesNotMatch(url.href, /referrer=|utm_source|ct=spino_web|pt=129697450/);
      }
    }
    const expected = dir.startsWith('arcade/') ? [arcade] : [notebook, 'ios', arcade];
    assert.deepEqual(stores.sort(), expected.sort(), dir);
  }
});
