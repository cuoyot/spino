import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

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

const code=read('site/web-privacy.js');
function analytics(search,allowed,pathname='/',navigation='navigate'){
  const node={style:{},setAttribute(){},addEventListener(){},append(){},querySelector(){return node;},attachShadow(){return node;}};
  const location={origin:'https://spinoapp.com',pathname,search,replace(){}};
  const performance={getEntriesByType:type=>type==='navigation'?[{type:navigation}]:[]};
  const window={location,performance,addEventListener(){},setTimeout(){},clearTimeout(){}};
  runInNewContext(code,{
    window,location,performance,URL,URLSearchParams,setTimeout:window.setTimeout,clearTimeout:window.clearTimeout,
    document:{...node,cookie:'',referrer:'https://www.linkedin.com/feed/private',documentElement:{lang:'en'},head:node,body:node,createElement:()=>node},
    localStorage:{getItem:()=>JSON.stringify({allowed,expires:Date.now()+60000})},
  });
  const calls=Array.from(window.dataLayer||[]);
  if(calls.length){
    const init=calls.findIndex(item=>item[0]==='js');
    const defaults=calls.findIndex(item=>item[0]==='set');
    assert.ok(defaults>=0 && defaults<init);
    assert.deepEqual(calls[defaults][1],calls.find(item=>item[0]==='config')[2]);
  }
  return {config:calls.find(item=>item[0]==='config')?.[2],events:calls.filter(item=>item[0]==='event')};
}

test('only approved social campaign fields reach the GA4 configuration after consent',()=>{
  assert.match(code, /const id = 'G-44BVEM8BB7';/);
  const config=(search,allowed)=>analytics(search,allowed).config;
  for(const [source,places] of Object.entries({
    instagram:['bio','reel_6_consejos','reel_que_es_spino'],
    youtube:['channel','video_7_consejos','short_6_consejos','short_que_es_spino'],
  })){
    const query='?utm_source='+source+'&utm_medium=social&utm_campaign=spino_social&fbclid=private&utm_content=';
    assert.equal(config(query+places[0],false),undefined);
    assert.equal(config(query+places[0],null),undefined);
    for(const place of places){
      const {config:params,events}=analytics(query+place,true);
      assert.equal(events.length,0);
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

test('LinkedIn visits require consent and an exact match between the post link and destination',()=>{
  const base='?utm_source=linkedin&utm_medium=social&utm_campaign=spino_social&utm_content=';
  for(const [path,destination,other] of [['/en/','web','github'],['/go/github/','github','web']]){
    const placement='personal_20261228_'+destination;
    const query=base+placement+'&extra=private';
    for(const allowed of [false,null]){
      assert.deepEqual(analytics(query,allowed,path),{config:undefined,events:[]});
    }
    const {config,events}=analytics(query,true,path);
    assert.equal(config.page_location,'https://spinoapp.com'+path);
    assert.equal(config.send_page_view,destination==='web');
    assert.equal(config.page_referrer,'https://www.linkedin.com');
    assert.equal(config.campaign_source,'linkedin');
    assert.equal(config.campaign_medium,'social');
    assert.equal(config.campaign_name,'spino_social');
    assert.equal(config.campaign_content,placement);
    assert.equal(events.length,1);
    assert.equal(events[0][1],'linkedin_'+destination);
    assert.equal(events[0][2].send_to,'G-44BVEM8BB7');
    assert.doesNotMatch(JSON.stringify({config,events}),/private/);
    for(const navigation of ['reload','back_forward']){
      assert.equal(analytics(query,true,path,navigation).events.length,0);
    }
    for(const invalid of ['',base+'private',base+'personal_20261228_'+other,
      query.replace('spino_social','private'),query.replace('medium=social','medium=private')]){
      const result=analytics(invalid,true,path);
      assert.equal(result.config?.campaign_source,undefined);
      assert.equal(result.config?.campaign_content,undefined);
      assert.equal(result.events.length,0);
    }
  }
});

test('the repository handoff uses a fixed destination and stays outside search results',()=>{
  const html=read('site/go/github/index.html');
  assert.equal(html,read('scripts/site/github.html'));
  assert.match(html,/name="robots" content="noindex/);
  assert.match(html,/href="https:\/\/github.com\/cuoyot\/spino"/);
  assert.match(html,/<noscript>.*url=https:\/\/github.com\/cuoyot\/spino/);
  assert.doesNotMatch(read('site/sitemap.xml'),/\/go\/github/);
});
