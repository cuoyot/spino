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

test('only approved social campaign fields reach the GA4 configuration after consent', async()=>{
  const {runInNewContext}=await import('node:vm');
  const code=read('site/web-privacy.js').replace(/const id = '[^']*';/, "const id = 'G-TEST123456';");
  const config=(search,allowed)=>{
    const node={style:{},setAttribute(){},addEventListener(){},append(){},querySelector(){return node;},attachShadow(){return node;}};
    const window={addEventListener(){}};
    runInNewContext(code,{
      window,URL,URLSearchParams,location:{origin:'https://spinoapp.com',pathname:'/',search},
      document:{...node,cookie:'',documentElement:{lang:'es'},head:node,body:node,createElement:()=>node},
      localStorage:{getItem:()=>JSON.stringify({allowed,expires:Date.now()+60000})},
    });
    return window.dataLayer?.find(item=>item[0]==='config')?.[2];
  };
  for(const [source,places] of Object.entries({
    instagram:['bio','reel_6_consejos','reel_que_es_spino'],
    youtube:['channel','video_7_consejos','short_6_consejos','short_que_es_spino'],
  })){
    const query='?utm_source='+source+'&utm_medium=social&utm_campaign=spino_social&fbclid=private&utm_content=';
    assert.equal(config(query+places[0],false),undefined);
    assert.equal(config(query+places[0],null),undefined);
    for(const place of places){
      const params=config(query+place,true);
      assert.equal(params.page_location,'https://spinoapp.com/');
      assert.equal(params.campaign_source,source);
      assert.equal(params.campaign_medium,'social');
      assert.equal(params.campaign_name,'spino_social');
      assert.equal(params.campaign_content,place);
      assert.ok(!JSON.stringify(params).includes('private'));
    }
    assert.equal(config(query+'private',true).campaign_content,undefined);
  }
  assert.equal(config('?utm_source=unknown&utm_campaign=spino_social&utm_medium=social',true).campaign_source,undefined);
});
