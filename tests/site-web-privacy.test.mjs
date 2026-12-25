import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const read = path => readFileSync(path,'utf8');
test('all public sitemap pages load the local consent controller exactly once',()=>{
  const urls=[...read('site/sitemap.xml').matchAll(/<loc>https:\/\/spinoapp\.com(\/[^<]*)<\/loc>/g)];
  assert.ok(urls.length>0);
  for(const [,path] of urls){
    const html=read(join('site',path,'index.html'));
    assert.equal(html.split('<script defer src="/web-privacy.js"></script>').length,2,path);
    assert.doesNotMatch(html,/<script[^>]+(?:google-analytics|googletagmanager)\.com/,path);
  }
  assert.equal(read('site/web-privacy.js'),read('scripts/site/web-privacy.js'));
  assert.doesNotMatch(read('site/journal-admin/index.html'),/web-privacy|googletagmanager/);
  assert.doesNotMatch(read('site/arcade/flow/index.html'),/web-privacy|googletagmanager/);
});

test('both policy anchors are available and the consent link is discoverable',()=>{
  const html=read('site/privacy/index.html');
  for(const id of ['web-cookies','web-cookies-en']) assert.equal(html.split('id="'+id+'"').length,2);
  assert.match(html,/href="#web-cookies"/);
});
