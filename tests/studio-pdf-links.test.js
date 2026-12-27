import test from 'node:test';
import assert from 'node:assert/strict';
import { scanPrintedPage } from '../src/companion/pdf-pulse-scan.js';
import { numberedSystems, startsWithPickup } from '../src/companion/pdf-bar-reader.js';
const findSystems = (image, page, start) => numberedSystems(scanPrintedPage(image).rows, page, start);
import {blockStart,changeBlock,emptyMap,parseCopy,readMap,scoreRows} from '../src/companion/studio/map.js';
import {studyScore} from '../src/companion/studio/score.js';

const sha256='a'.repeat(64);
const block={id:'return',kind:'section',name:'A′',movement:1,start:39,end:61,
  parent:'',cue:'Cue',note:'Note',link:'',relation:''};
const pdfStart={page:2,x:.21,y:.45,sha256};
const map=readMap({...emptyMap(),blocks:[block]});

test('a dark beam between staff lines does not hide the final system',()=>{
  const width=600,height=230,data=new Uint8ClampedArray(width*height*4).fill(255);
  const line=y=>data.fill(0,(y*width+40)*4,(y*width+561)*4);
  for (const y of [20,36,52,68,84,140,148,156,172,188,204]) line(y);
  for (const x of [40,160,320,460,560]) for (let y=20;y<=204;y++) data.fill(0,(y*width+x)*4,(y*width+x+1)*4);
  const rows=findSystems({width,height,data},2,71);
  assert.equal(rows.length,1);
  assert.equal(rows[0].start,71);
  assert.equal(rows[0].cuts.length,5);
  data.fill(255,172*width*4,173*width*4);
  assert.deepEqual(findSystems({width,height,data},2,71),[]);
});

test('a pickup needs two corroborating printed numbers at the left of the systems',()=>{
  const rows=[1,7,14,20].map((start,i)=>({start,top:i/4,bottom:i/4+.2,cuts:[.05,.95]}));
  const six={x:.07,y:.28,number:6},thirteen={x:.07,y:.55,number:13};
  assert.equal(startsWithPickup(rows,[six,thirteen]),true);
  assert.equal(startsWithPickup(rows,[six]),false);
  assert.equal(startsWithPickup(rows,[six,{...thirteen,x:.3}]),false);
  assert.equal(startsWithPickup(rows,[six,thirteen,{x:.06,y:.78,number:20}]),false);
});

test('manual marks are portable, PDF-specific and cleared only if the start moves',()=>{
  const marked=changeBlock(map,{...block,pdfStart});
  const restored=parseCopy(JSON.stringify(marked));
  assert.deepEqual(blockStart(restored,restored.blocks[0],sha256),pdfStart);
  assert.equal(blockStart(restored,restored.blocks[0],'b'.repeat(64)),null);
  assert.deepEqual(changeBlock(restored,{...restored.blocks[0],note:'New'}).blocks[0].pdfStart,pdfStart);
  assert.equal(changeBlock(restored,{...restored.blocks[0],start:40}).blocks[0].pdfStart,undefined);
  assert.equal(changeBlock(restored,{...restored.blocks[0],movement:2}).blocks[0].pdfStart,undefined);
  assert.deepEqual(scoreRows(restored.score,block),[]);
  assert.deepEqual(map.blocks,[block]);
  for (const invalid of [{page:0},{page:1.5},{sha256:'bad'},{x:-1},{y:Infinity}])
    assert.throws(()=>changeBlock(map,{...block,pdfStart:{...pdfStart,...invalid}}),/invalid/);
});

test('navigation only jumps to the actual start, with manual marks taking precedence',()=>{
  const row={movement:1,page:2,start:38,cuts:[.1,.3,.7,.9],top:.1,bottom:.3};
  const mapped=readMap({...map,score:{sha256,systems:[row]}});
  assert.deepEqual(blockStart(mapped,block,sha256),{page:2,x:.5,y:.2});
  assert.equal(blockStart(mapped,{...block,start:37},sha256),null);
  assert.equal(blockStart(mapped,block,'b'.repeat(64)),null);
  assert.deepEqual(blockStart(mapped,{...block,pdfStart},sha256),pdfStart);
});

test('both endings keep their own cuts, share a number and survive a portable copy',()=>{
  const first={movement:1,page:1,start:7,cuts:[.1,.3,.9],top:.1,bottom:.3};
  const second={...first,page:2,start:8,cuts:[.1,.2,.4,.6,.8,.9],alternates:[0,3]};
  const score={sha256,systems:[first,second]};
  const range={...block,start:8,end:10};
  const saved=parseCopy(JSON.stringify({...emptyMap(),score,blocks:[range]}));
  assert.deepEqual(saved.score,score);
  const rows=scoreRows(saved.score,range);
  assert.deepEqual(rows.map(row=>row.numbers),[[8],[8,9,10,10]]);
  assert.deepEqual(rows.map(row=>row.cuts),[[.3,.9],[.1,.2,.4,.6,.8]]);
  assert.equal(blockStart(saved,range,sha256).page,1);
  assert.equal(blockStart(saved,{...range,start:10},sha256).x,.5);
  assert.deepEqual(scoreRows(saved.score,{...range,start:11,end:11})[0].cuts,[.8,.9]);

  const {markup}=studyScore({},{unmapped:'Missing bars'});
  const html=markup(saved,range);
  assert.deepEqual([...html.matchAll(/>(\d+)<\/span>/g)].map(m=>Number(m[1])),[8,8,9,10,10]);
  assert.doesNotMatch(html,/Missing bars/);
  const gap={...first,page:3,start:13};
  const incomplete=readMap({...saved,score:{sha256,systems:[first,second,gap]}});
  assert.match(markup(incomplete,{...range,end:13}),/Missing bars/);
});

test('an alternate must follow its first ending exactly once within its movement',()=>{
  const first={movement:1,page:1,start:7,cuts:[.1,.3,.6,.9],top:.1,bottom:.3};
  const second={...first,page:2,start:9,alternates:[0]};
  const mapped=(...systems)=>readMap({...emptyMap(),score:{sha256,systems}});
  for (const alternates of [null,1,[0],[-1],[.5],[1,1],[2,1],[1,2],[3]]) {
    assert.throws(()=>mapped({...first,alternates}),/invalid/);
  }
  for (const change of [{start:8},{start:10},{movement:2},{alternates:[]},{alternates:[0,1]}]) {
    assert.throws(()=>mapped(first,{...second,...change}),/invalid/);
  }
  assert.throws(()=>mapped({...first,alternates:[2]},{...second,start:8}),/invalid/);
});
