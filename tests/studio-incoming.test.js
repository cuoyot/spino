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

import {difference,differenceMarkup} from '../src/companion/studio/differences.js';
import {acceptResponse} from '../src/companion/studio/exchange.js';
const a={id:'a',kind:'section',movement:1,start:1,end:8,name:'A',parent:'',link:'',relation:'',cue:'Bass',note:'Keep <this>'};
const b={...a,id:'b',start:9,end:16,name:'B',link:'a',relation:'repeat'};
const phrase={...a,id:'phrase',kind:'phrase',parent:'a',name:'Question',end:4};
const passage={...a,id:'passage',kind:'passage',name:'Leap',start:3,end:5};
const blocks=[a,b,phrase,passage];
const targets=new Map([['b1',a],['b2',b]]);
const compare=p=>difference(blocks,targets,{target:'b1',...p});

test('compare current content and additions, escape text, preserve notes on apply',()=>{
  const p={target:'b1',type:'note',text:'<new>',reason:'Contrast'};
  const change=compare(p);
  assert.deepEqual(change,{state:'added',current:a.note,addition:p.text});
  const html=differenceMarkup(change,p,{current:'Current',added:'To add'},s=>s.replaceAll('<','&lt;'));
  assert.ok(html.includes('Keep &lt;this>') && html.includes('&lt;new>'));
  const next=acceptResponse({...emptyMap(),blocks},{scope:'all',targets,proposals:[p]},[0]);
  assert.equal(next.blocks[0].note,'Keep <this>\n<new>');
  assert.equal(a.note,'Keep <this>');
  assert.equal(compare({type:'cue',text:'Bass'}).state,'unchanged');
});
test('flag conflicts and duplicates without replacing existing phrases, passages or links',()=>{
  assert.equal(compare({type:'phrase',start:1,end:4,name:'Question'}).state,'unchanged');
  assert.equal(compare({type:'phrase',start:3,end:6,name:'Other'}).state,'incompatible');
  assert.equal(compare({type:'passage',start:3,end:5,name:'Leap'}).state,'unchanged');
  assert.equal(compare({type:'passage',start:3,end:5,name:'Hands'}).state,'added');
  assert.equal(compare({type:'link',target:'b2',to:'b1',relation:'repeat'}).state,'unchanged');
  assert.equal(compare({type:'link',target:'b2',to:'b1',relation:'variation'}).state,'incompatible');
});
