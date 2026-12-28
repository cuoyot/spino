import test from 'node:test';
import assert from 'node:assert/strict';
import {focusAreas, phraseNumbers, practiceRanges} from '../src/companion/studio/practice-links.js';
import {blockTones} from '../src/companion/studio/tones.js';

const system = {page:1,movement:1,start:1,top:.2,bottom:.4,cuts:[.1,.3,.5,.7,.9]};
const section = {movement:1,start:1,end:6};
const passage = {movement:1,start:2,end:3};
const map = {
  score:{systems:[system,{...system,page:2,start:5}]},
  blocks:[section,passage,{...passage,movement:2}]
};

test('focus follows a whole section or only the selected bars across systems, pages and crops', () => {
  const second = {...system, start:5, top:.45, bottom:.65};
  const score = {systems:[system,second,{...system,page:2,start:9}]};
  const parent = {...section, kind:'section', end:10};
  const phrase = {...section, kind:'phrase', start:4};
  assert.deepEqual(focusAreas(score, parent, 1), [
    {left:.1,right:.9,top:.2,bottom:.4}, {left:.1,right:.9,top:.45,bottom:.65},
  ]);
  assert.deepEqual(focusAreas(score, phrase, 1), [
    {left:.7,right:.9,top:.2,bottom:.4}, {left:.1,right:.5,top:.45,bottom:.65},
  ]);
  assert.deepEqual(focusAreas(score, parent, 2), [{left:.1,right:.5,top:.2,bottom:.4}]);
  assert.deepEqual(focusAreas(score, phrase, 2), []);
  assert.deepEqual(focusAreas(score, phrase, 1, {x:0,y:.15,w:.6,h:.25}), []);
  assert.deepEqual(focusAreas(score, passage, 1, {x:.45,y:0,w:.5,h:.6}),
    [{left:.3,right:.7,top:.2,bottom:.4}]);
  assert.deepEqual(focusAreas(score, {...phrase,movement:2}, 1), []);
});

test('a pinned start follows the printed bar and skips a first ending only for a pin on the second', () => {
  const score = {sha256:'score', systems:[{...system, alternates:[2]}]};
  const block = {movement:1,start:2,end:2};
  const pin = {sha256:'score',page:1,x:.6,y:.3};
  assert.deepEqual(focusAreas(score, block, 1), [{left:.3,right:.7,top:.2,bottom:.4}]);
  assert.deepEqual(focusAreas(score, {...block, pdfStart:pin}, 1), [{left:.5,right:.7,top:.2,bottom:.4}]);
  assert.deepEqual(focusAreas(score, {...block, pdfStart:{...pin,y:.7}}, 1), []);
  assert.deepEqual(focusAreas(score, {...block, pdfStart:{...pin,sha256:'other'}}, 1),
    [{left:.3,right:.7,top:.2,bottom:.4}]);
  const split = {sha256:'score',systems:[system,{...system,page:2,start:4,alternates:[0]}]};
  const anchored = {...block, pdfStart:{...pin, page:2, x:.2}};
  assert.deepEqual(focusAreas(split, anchored, 1), []);
  assert.deepEqual(focusAreas(split, anchored, 2), [{left:.1,right:.3,top:.2,bottom:.4}]);
});

test('phrase numbers are local to the section and stable across passages, crops and page breaks', () => {
  const parent = {...section, kind:'section', id:'parent'};
  const first = {...parent, kind:'phrase', id:'first', parent:parent.id, end:2};
  const second = {...first, id:'second', start:3, end:6};
  const blocks = [parent,first,{...passage,kind:'passage'},second,
    {...parent,id:'repeat',start:7,end:12}, {...first,id:'third',parent:'repeat',start:7,end:8}];
  const numbers = phraseNumbers(blocks);
  assert.deepEqual([...numbers], [['first',1],['second',2],['third',1]]);
  const visible = (page,crop) => practiceRanges({...map,blocks},page,crop)
    .map(range => numbers.get(range.blocks.find(b => b.kind === 'phrase').id));
  assert.deepEqual(visible(1),[1,1,2,2]);
  assert.deepEqual(visible(2,{x:.1,y:.15,w:.4,h:.3}),[2]);
});

test('Studio and PDF tones follow sections across pages, groups and linked returns', () => {
  const section = (id, fields = {}) => ({kind:'section', movement:1, id, ...fields});
  const blocks = [
    section('opening'), section('middle', {group:'Development'}),
    {kind:'passage', id:'extra', movement:1},
    section('return', {link:'opening'}),
    {kind:'phrase', id:'phrase', movement:1, parent:'return'},
    section('variation', {link:'return'}), section('coda'), section('last'),
    section('next', {movement:2, link:'middle'})
  ];
  assert.deepEqual([...blockTones(blocks).entries()].sort(), [
    ['coda',4], ['extra',5], ['last',0], ['middle',1], ['next',0],
    ['opening',0], ['phrase',0], ['return',0], ['variation',2]
  ]);
});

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

test('a practice block covers both endings on one line or across a page turn',()=>{
  const opening={movement:1,start:0,end:8}, next={movement:1,start:9,end:10};
  const linked={blocks:[opening,next],score:{systems:[
    {...system,start:5},
    {...system,page:2,start:8,alternates:[0,3]}
  ]}};
  assert.deepEqual(practiceRanges(linked,1),[
    {left:.1,right:.9,top:.2,start:5,end:8,blocks:[opening]}
  ]);
  assert.deepEqual(practiceRanges(linked,2),[
    {left:.1,right:.3,top:.2,start:8,end:8,blocks:[opening]},
    {left:.3,right:.9,top:.2,start:9,end:10,blocks:[next]}
  ]);
  assert.deepEqual(practiceRanges(linked,2,{x:.75,y:0,w:.25,h:1}),[
    {left:.75,right:.9,top:.2,start:10,end:10,blocks:[next]}
  ]);
});
