import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';

test('Store buttons carry the website campaign without tagging metadata or other downloads', () => {
  const notebook = 'com.miguecoll.spino';
  const arcade = notebook + '.sightreadergame';
  const routes = { 'piano-practice-tracker':'tracker', 'piano-sight-reading':'reading', 'annotate-sheet-music':'score', 'hanon-exercises':'hanon' };
  const pages = ['', 'ca/', 'en/', 'de/', 'hu/'].flatMap(prefix => [prefix, ...Object.keys(routes).map(slug => prefix + slug + '/')]);
  pages.push('arcade/', 'arcade/ca/', 'arcade/en/');
  for (const dir of pages) {
    const html = readFileSync('site/' + dir + 'index.html', 'utf8');
    assert.doesNotMatch(html.match(/<(?:meta|link)\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script>/gi).join(''), /referrer=|utm_source|ct=spino_|pt=129697450/);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const stores = [];
    const key = routes[dir.split('/').at(-2)];
    for (const link of Array.from(doc.getElementsByTagName('a'))) {
      const url = new URL(link.getAttribute('href'), 'https://spinoapp.com/' + dir);
      let parent = link.parentNode;
      while (parent && !parent.getAttribute?.('id')) parent = parent.parentNode;
      const section = parent?.getAttribute('id');
      const campaign = 'spino_' + (key || ({beta:'demo', catalogue:'catalogue'})[section] || 'web');
      if (url.origin === 'https://play.google.com') {
        assert.equal(url.pathname, '/store/apps/details');
        assert.equal(url.searchParams.getAll('referrer').length, 1);
        assert.deepEqual([...new URLSearchParams(url.searchParams.get('referrer'))], [
          ['utm_source', 'spinoapp.com'], ['utm_medium', 'referral'], ['utm_campaign', campaign],
        ]);
        assert.deepEqual([...url.searchParams.keys()], ['id', 'referrer']);
        stores.push(url.searchParams.get('id') + ':' + campaign);
      } else if (url.origin === 'https://apps.apple.com') {
        assert.equal(url.pathname, '/app/apple-store/id6828008840');
        assert.deepEqual([...url.searchParams], [['pt','129697450'], ['ct',campaign], ['mt','8']]);
        stores.push('ios:' + url.searchParams.get('ct'));
      } else {
        assert.doesNotMatch(url.href, /referrer=|utm_source|ct=spino_|pt=129697450/);
      }
    }
    const pair = source => [notebook + ':spino_' + source, 'ios:spino_' + source];
    const expected = key ? pair(key) : [arcade + ':spino_web'];
    if (!key && !dir.startsWith('arcade/')) expected.push(...pair('web'), ...pair('demo'), ...pair('catalogue'));
    assert.deepEqual(stores.sort(), expected.sort(), dir);
  }
});
