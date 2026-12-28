import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyMap,readMap,scoreRows} from '../src/companion/studio/map.js';
import {makeRequest,prompt,reviewResponse,acceptResponse} from '../src/companion/studio/exchange.js';
import { scanPrintedPage } from '../src/companion/pdf-pulse-scan.js';
import { numberedSystems } from '../src/companion/pdf-bar-reader.js';
const findSystems = (image, page, start) => numberedSystems(scanPrintedPage(image).rows, page, start);

const context={studyKey:'private-work-id',sourceHash:'private-digest',revision:0,map:emptyMap()};
const section={type:'section',movement:1,start:1,end:4,name:'A',reason:'Change in register',cue:'Bass',like:0,relation:''};
const second={...section,name:'A′',start:5,end:9,like:1,relation:'variation'};
async function response(proposals,ctx=context,scope='structure') {
  const {format,token}=await makeRequest(ctx,scope);
  return JSON.stringify({format,token,scope,limitations:[],proposals});
}
test('a PDF without blocks can start a structure with optional links and no notebook identifiers',async()=>{
  const text=prompt(await makeRequest(context,'structure'),'es');
  assert.match(text,/desde cero/);
  assert.doesNotMatch(text,/private-work-id|private-digest/);
  const review=await reviewResponse(await response([section,second]),context);
  assert.throws(()=>acceptResponse(context.map,review,[]),/choose/);
  const all=acceptResponse(context.map,review,[0,1]).blocks;
  assert.equal(all[1].link,all[0].id);
  assert.equal(acceptResponse(context.map,review,[1]).blocks[0].link,'');
  assert.equal(context.map.blocks.length,0);
});
test('reject other PDFs, obsolete work maps, dangling links and malformed requests before saving',async()=>{
  const raw=await response([section,second]);
  for (const change of [{studyKey:'another'},{sourceHash:'replacement'},{revision:1}]) {
    await assert.rejects(reviewResponse(raw,{...context,...change}),/stale/);
  }
  for(const p of [{start:4},{like:2},{type:'delete'},{end:3},{movement:0},{html:'link'},{lastTempo:120},{restSeconds:5}]) {
    await assert.rejects(reviewResponse(await response([section,{...second,...p}]),context));
  }
});
test('analysis of one block excludes cues, notes and adjacent blocks and cannot cross its boundary',async()=>{
  const map=acceptResponse(context.map,await reviewResponse(await response([section,second]),context),[0,1]);
  map.blocks[0].lastTempo=96;
  map.blocks[0].restSeconds=15;
  const ctx={...context,map,revision:1};
  assert.doesNotMatch(prompt(await makeRequest(ctx,'b1'),'en'),/A′|Bass|Change in register|lastTempo|restSeconds/);
  const phase={type:'phrase',target:'b1',start:1,end:2,name:'Start',reason:'Entry'};
  for (const change of [{target:'b2'},{end:5}]) {
    await assert.rejects(reviewResponse(await response([{...phase,...change}],ctx,'b1'),ctx),/badReply/);
  }
  const cue={type:'cue',target:'b1',text:'Turn',reason:'Transition'};
  await assert.rejects(reviewResponse(await response([{...cue,lastTempo:120}],ctx,'b1'),ctx),/badReply/);
  await assert.rejects(reviewResponse(await response([{...cue,restSeconds:0}],ctx,'b1'),ctx),/badReply/);
  const review=await reviewResponse(await response([phase,cue],ctx,'b1'),ctx);
  const next=acceptResponse(map,review,[0,1]);
  assert.equal(next.blocks[1].parent,map.blocks[0].id);
  assert.equal(next.blocks[0].cue,'Bass\nTurn');
  assert.equal(next.blocks[0].lastTempo,96);
  assert.equal(next.blocks[1].lastTempo,undefined);
  assert.equal(next.blocks[0].restSeconds,15);
  assert.equal(next.blocks[1].restSeconds,undefined);
});
test('paired staves and barlines give ordered regions across page breaks',()=>{
  const width=400,height=180,data=new Uint8ClampedArray(width*height*4).fill(255);
  const dot=(x,y)=>data.fill(0,(y*width+x)*4,(y*width+x)*4+3);
  assert.deepEqual(findSystems({width,height,data},1,1),[]);
  for (const y of [35,42,49,56,63,105,112,119,126,133]) for(let x=45;x<=350;x++) dot(x,y);
  for (const x of [45,200,350]) for(let y=35;y<=133;y++) dot(x,y);
  const systems=[...findSystems({width,height,data},1,1),...findSystems({width,height,data},2,3)];
  const score={sha256:'a'.repeat(64),systems};
  const rows=scoreRows(readMap({...emptyMap(),score}).score,{movement:1,start:2,end:3});
  assert.deepEqual(rows.map(r=>[r.page,r.start,r.end]),[[1,2,2],[2,3,3]]);
  assert.throws(()=>readMap({...emptyMap(),score:{...score,systems:[{...systems[0],cuts:[.2,.1]}]}}),/invalid/);
});

test('musical parts survive selection and portable map validation',async()=>{
  const proposals=[section,second].map(p=>({...p,group:'Exposition'}));
  const review=await reviewResponse(await response(proposals),context);
  const saved=acceptResponse(context.map,review,[0,1]);
  assert.deepEqual(readMap(JSON.parse(JSON.stringify(saved))).blocks.map(b=>b.group),['Exposition','Exposition']);
  await assert.rejects(async()=>reviewResponse(await response([{...section,group:123}]),context));
});
