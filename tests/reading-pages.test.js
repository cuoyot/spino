import test from 'node:test';
import assert from 'node:assert/strict';
import {scorePages, paginateScore} from '../src/reading/pages.js';
import {scoreLayout} from '../src/reading/notation-layout.js';
import {tunesFor,tuneStudy} from '../src/reading/tunes.js';

test('paged scores cover every bar exactly once at tablet and phone sizes',()=>{
  for(let n=1;n<=28;n++)for(const tune of tunesFor(n)){
    const study=tuneStudy(tune.seed);
    for(const [width,height] of [[750,930],[950,840],[1270,680],[360,500],[790,212]]){
      for(const size of [10,12,14]){
        const layout=scoreLayout(study,{size,width,paged:true});
        const row=layout.rowHeight*layout.scale;
        const pages=scorePages(layout.rows,row,height);
        let first=0,offset=0;
        for(const page of pages){
          assert.equal(page.first,first);
          assert.equal(layout.rows[layout.bars[first].row].first,first);
          assert.ok(Math.abs(page.offset-offset)<.01);
          assert.ok(page.height<=Math.max(row,height));
          first=page.last+1;
          offset+=page.height;
        }
        assert.equal(first,study.bars.length);
      }
    }
  }
});

test('manual page turns and playback share a bar anchor across tablet rotation',()=>{
  const parts={};
  const controls={querySelector:key=>parts[key]??={}};
  const container={style:{},firstElementChild:{style:{}}};
  const rows=Array.from({length:5},(_,i)=>({first:i*2,count:2}));
  const score={rows,rowHeight:165.2};
  let pages=paginateScore(container,score,340,controls);
  assert.equal(pages.anchor,0);
  assert.equal(parts.output.textContent,'1 / 3');
  pages.turn(-1);
  pages.turn(1);
  assert.equal(pages.anchor,4);
  pages=paginateScore(container,score,500,controls,pages.anchor);
  assert.equal(pages.anchor,0);
  pages.showBar(7);
  assert.equal(parts.output.textContent,'2 / 2');
  pages.turn(1);
  assert.equal(pages.anchor,6);
  assert.equal(parts['[data-rp=nextPage]'].disabled,true);
  pages.showBar(0);
  assert.equal(parts['[data-rp=previousPage]'].disabled,true);
  paginateScore(container,score,900,controls);
  assert.equal(controls.hidden,true);
});

test('wide tablets fit more measures at the same staff scale without changing the existing non-paged layout',()=>{
  const study=tuneStudy(-8101);
  const ordinary=scoreLayout(study,{width:1250,size:14});
  const tablet=scoreLayout(study,{width:1250,size:14,paged:true});
  assert.equal(ordinary.scale,tablet.scale);
  assert.equal(ordinary.rows.length,4);
  assert.equal(tablet.rows.length,2);
  assert.ok(tablet.bars.every(b=>b.width>=180));
});

test('score turns reach adjacent lessons only at a boundary and preview scaling preserves full systems',()=>{
  const parts={},controls={querySelector:key=>parts[key]??={}};
  const container={style:{},firstElementChild:{style:{}}};
  const score={rows:[{first:0,count:2},{first:2,count:2}],rowHeight:305};
  const pages=paginateScore(container,score,220,controls,0,{before:true,after:true,preview:true});
  assert.equal(container.style.height,'220px');
  assert.equal(parts['[data-rp=previousPage]'].disabled,false);
  assert.equal(pages.turn(-1),false);
  assert.equal(pages.turn(1),true);
  assert.equal(pages.anchor,2);
  assert.equal(pages.turn(1),false);
  assert.equal(parts['[data-rp=nextPage]'].disabled,false);
  paginateScore(container,score,220,controls,0,{before:true});
  assert.equal(container.style.height,'305px');
});

test('the three classical arrangements fit a portrait phone at the default staff size',()=>{
  for(const seed of [-2304,-2404,-2704]){
    const study=tuneStudy(seed);
    const plan=scoreLayout(study,{size:10,width:366,header:55,paged:true,phone:true});
    assert.equal(plan.scale,.8);
    assert.ok(plan.logicalWidth*plan.scale<=366);
    for(const bar of plan.bars){
      for(const run of bar.runs)assert.ok(run.w>=22);
    }
  }
});

test('timed page turns retain the active system, including returns and a single visible row', async()=>{
  const {playbackTurns}=await import('../src/reading/pages.js');
  const visits=[0,0,1,1,2,2,3,3,0,0,1,1,3].map((row,i)=>({row,start:i*4}));
  const single=playbackTurns(visits,4,1);
  assert.deepEqual(single.map(turn=>[turn.beat,turn.first]),[[0,0],[8,1],[16,2],[24,3],[32,0],[40,1],[48,3]]);
  const double=playbackTurns(visits,4,2);
  assert.deepEqual(double.map(turn=>[turn.beat,turn.first]),[[0,0],[8,1],[16,2],[32,0],[40,1],[48,2]]);
  for(const capacity of [1,2,3,4]){
    const turns=playbackTurns(visits,4,capacity);
    for(const {row,start} of visits){
      const turn=turns.findLast(t=>t.beat<=start);
      assert.ok(turn.first<=row && turn.first+capacity>row);
      if(capacity>1&&row<3)assert.ok(turn.first+capacity>row+1);
    }
  }
});
