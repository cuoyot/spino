import test from 'node:test';
import assert from 'node:assert/strict';
import {timingSafeEqual} from 'node:crypto';
import {createJournalApi} from '../scripts/site/journal-api.mjs';
import worker from '../scripts/site/download-worker.mjs';
import {journalDatabase} from './journal-database.js';

const origin='https://spinoapp.com', article='/api/journal/comments/feedback', admin='/api/journal/moderation';
const input={message:'  Repeat two bars?  ',language:'en',token:'test'};
function fixture(t,realVerifier=false){
  const env={JOURNAL_DB:journalDatabase(),TURNSTILE_SITE_KEY:'public',TURNSTILE_SECRET_KEY:'private',JOURNAL_ADMIN_TOKEN:'a'.repeat(48)};
  t.after(()=>env.JOURNAL_DB.close());
  const api=createJournalApi(['feedback','metronome'],{
    equal:timingSafeEqual,verifyToken:realVerifier?undefined:async token=>token==='test',
  });
  const call=(path,body,extra={})=>api(new Request(origin+path,{
    method:body?'POST':'GET',body:body && JSON.stringify(body),
    headers:{origin,'Content-Type':'application/json',...extra},
  }),env);
  const review=(body,query='')=>call(admin+query,body,{Authorization:'Bearer '+env.JOURNAL_ADMIN_TOKEN});
  const page=async (path=article)=>(await call(path)).json();
  const queue=async (query='')=>(await (await review(null,query)).json()).items;
  return {env,call,review,page,queue};
}

test('moderation protects pending feedback and supports replies, withdrawal and permanent deletion',async t=>{
  const {call,review,page,queue}=fixture(t);
  const response=await call(article,input);
  assert.equal(response.status,202);
  assert.deepEqual(await response.json(),{status:'pending'});
  assert.deepEqual(await page(),{siteKey:'public',items:[],before:null});
  const [submitted]=await queue();
  assert.equal(submitted.alias,'');
  assert.equal(submitted.message,'Repeat two bars?');
  assert.deepEqual(Object.keys(submitted).sort(),['alias','entry','id','language','message','reply','revision','submitted_at']);
  const publish={action:'publish',id:submitted.id,revision:0,reply:'Thanks!'};
  assert.equal((await review(publish)).status,200);
  assert.equal((await review(publish)).status,409);
  assert.equal((await queue()).length,0);
  const [visible]=(await page()).items;
  assert.equal(visible.reply,'Thanks!');
  assert.equal(visible.revision,undefined);
  assert.equal((await page('/api/journal/comments/metronome')).items.length,0);
  assert.equal((await review({...publish,revision:1,reply:''})).status,200);
  assert.equal((await page()).items[0].reply,null);
  assert.equal((await review({...publish,revision:2,action:'hide'})).status,200);
  assert.equal((await page(article+'?status=hidden')).items.length,0);
  assert.equal((await queue('?status=hidden')).length,1);
  assert.equal((await review({...publish,revision:3,action:'delete'})).status,200);
  assert.equal((await queue('?status=hidden')).length,0);
  assert.equal((await review({...publish,revision:3})).status,409);
});

test('same-origin writes, challenge, content bounds and moderator authorization are enforced',async t=>{
  const {call,review,queue}=fixture(t);
  assert.equal((await call(admin)).status,401);
  assert.equal((await call(admin,null,{Authorization:'Bearer '+'z'.repeat(48)})).status,401);
  assert.equal((await call(admin,{action:'delete'})).status,401);
  assert.equal((await call(article,input,{origin:'https://example.org'})).status,403);
  assert.equal((await call(article,input,{'Content-Type':'text/plain'})).status,400);
  assert.equal((await call(article,{...input,token:'failed'})).status,403);
  assert.equal((await call(article+'/unknown')).status,404);
  assert.equal((await call(article+'?before=0')).status,400);
  assert.equal((await review(null,'?status=everything')).status,400);
  for(const changed of [{message:'  '},{message:'a'.repeat(1501)},{message:'a'.repeat(17000)},
    {alias:'a'.repeat(41)},{alias:'x\ny'},{alias:{}},{language:'xx'},{token:''},{message:'ab\u0000c'}]){
    assert.equal((await call(article,{...input,...changed})).status,400);
  }
  assert.deepEqual(await queue(),[]);
  const text='<img src=x onerror=alert(1)> & "music"';
  assert.equal((await call(article,{...input,message:text,alias:' Roc ',status:'published',reply:'Forged'})).status,202);
  const [pending]=await queue();
  assert.equal(pending.alias,'Roc');
  assert.equal(pending.message,text);
  assert.equal(pending.reply,null);
  assert.equal((await review({id:pending.id,revision:0,action:'publish',reply:'x'.repeat(1501)})).status,400);
});

test('verification requires the configured hostname and action, without sending the comment to Turnstile',async t=>{
  const {call,queue}=fixture(t,true);
  let result;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.deepEqual(Object.fromEntries(options.body),{response:'test',secret:'private'});
    return Response.json(result);
  });
  const valid={success:true,hostname:'spinoapp.com',action:'journal_comment'};
  for(const change of [{success:false},{hostname:'other.test'},{action:'wrong'}]){
    result={...valid,...change};
    assert.equal((await call(article,input)).status,403);
  }
  result=valid;
  assert.equal((await call(article,input)).status,202);
  assert.equal((await queue()).length,1);
});

test('pages are stable across insertions and shared between languages',async t=>{
  const {call,review,page}=fixture(t);
  for(let id=1;id<=22;id++){
    await call(article,{...input,language:id%2?'ca':'es'});
    await review({id,revision:0,action:'publish',reply:''});
  }
  const first=await page();
  assert.equal(first.items.length,20);
  assert.equal(first.before,3);
  assert.equal(first.items[1].language,'ca');
  assert.equal(first.items[0].language,'es');
  await call(article,input);
  await review({id:23,revision:0,action:'publish',reply:''});
  const next=await page(article+'?before='+first.before);
  assert.deepEqual(next.items.map(c=>c.id),[2,1]);
  assert.equal(next.before,null);
});

test('Worker routes fail closed until configured, without affecting static content',async t=>{
  const {env,call,page}=fixture(t);
  const req=path=>new Request(origin+path);
  assert.equal((await worker.fetch(req(article),{})).status,503);
  assert.equal((await worker.fetch(req('/api/journal/comments/bogus'),env)).status,404);
  assert.equal((await worker.fetch(req(article),env)).headers.get('cache-control'),'private, no-store');
  assert.equal((await worker.fetch(req('/journal/'),{ASSETS:{fetch:()=>new Response('static')}})).status,200);
  delete env.JOURNAL_ADMIN_TOKEN;
  assert.equal((await call(article,input)).status,503);
  assert.equal((await page()).siteKey,null);
});
