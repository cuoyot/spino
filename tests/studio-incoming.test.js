import test from 'node:test';
import assert from 'node:assert/strict';
import {matchAnalysis} from '../src/companion/studio/incoming.js';
import {makeRequest} from '../src/companion/studio/exchange.js';
import {emptyMap} from '../src/companion/studio/map.js';
import {digest} from '../src/companion/library.js';

const works=[{id:'one',title:'Same'},{id:'two',title:'Same'}];
const studyKey=id=>['study-v1','generation',id,''];
const store={
  localStudy:async work=>({studyKey:studyKey(work.id)}),
  asset:async()=>({type:'application/pdf',base64:btoa('score')})
};
const options={works,store,assetFor:w=>w.id,currentId:'one'};
const request=await makeRequest({map:emptyMap(),studyKey:studyKey('two'),revision:0,sourceHash:await digest('score')},'structure');
const {format,scope,token}=request;
const reply=JSON.stringify({format,scope,token,proposals:[],limitations:[]});

test('match the originating work even for older prompts and duplicate titles',async()=>{
  assert.equal(await matchAnalysis(reply,options),'two');
  assert.equal(await matchAnalysis('```json\n'+reply+'\n```',options),'two');
});
test('reject chat links, oversized replies and malformed proposals before opening a review',async()=>{
  for (const raw of ['https://chatgpt.com/share/example','x'.repeat(250001),reply.replace('"proposals":[]','"proposals":[{}]')])
    await assert.rejects(matchAnalysis(raw,options),/badReply/);
});
test('exclude trashed works and reject changed scores and revisions',async()=>{
  await assert.rejects(matchAnalysis(reply,{...options,works:[works[0],{...works[1],trashedAt:1}]}),/stale/);
  await assert.rejects(matchAnalysis(reply,{...options,store:{...store,asset:async()=>({type:'application/pdf',base64:btoa('other')})}}),/stale/);
  await assert.rejects(matchAnalysis(reply,{...options,store:{...store,localStudy:async w=>({studyKey:studyKey(w.id),snapshot:{revision:1,map:emptyMap()}})}}),/stale/);
});
