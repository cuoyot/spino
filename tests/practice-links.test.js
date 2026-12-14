import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceRanges} from '../src/companion/studio/practice-links.js';

const system = {page:1,movement:1,start:1,top:.2,bottom:.4,cuts:[.1,.3,.5,.7,.9]};
const section = {movement:1,start:1,end:6};
const passage = {movement:1,start:2,end:3};
const map = {
  score:{systems:[system,{...system,page:2,start:5}]},
  blocks:[section,passage,{...passage,movement:2}]
};

test('a passage and its section share one marker per continuous range',()=>{
  assert.deepEqual(practiceRanges(map,1),[
    {left:.1,right:.3,top:.2,start:1,end:1,blocks:[section]},
    {left:.3,right:.7,top:.2,start:2,end:3,blocks:[section,passage]},
    {left:.7,right:.9,top:.2,start:4,end:4,blocks:[section]}
  ]);
});

test('links follow the page and never bridge missing bars',()=>{
  assert.deepEqual(practiceRanges(map,2),[{left:.1,right:.5,top:.2,start:5,end:6,blocks:[section]}]);
  assert.deepEqual(practiceRanges(map,3),[]);
  assert.deepEqual(practiceRanges({blocks:[section]},1),[]);
  const last = {...section,start:4,end:4};
  assert.deepEqual(practiceRanges({...map,blocks:[last]},1).map(r=>r.start),[4]);
});

test('landscape crops only expose visible bars and keep markers inside the crop',()=>{
  assert.deepEqual(practiceRanges(map,1,{x:.4,y:.25,w:.2,h:.1}),[
    {left:.4,right:.4+.2,top:.25,start:2,end:3,blocks:[section,passage]}
  ]);
  assert.deepEqual(practiceRanges(map,1,{x:0,y:.5,w:1,h:.4}),[]);
});
