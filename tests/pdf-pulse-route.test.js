import test from 'node:test';
import assert from 'node:assert/strict';
import { numberScorePage } from '../src/companion/pdf-bar-reader.js';
import { mapPulsePage, moveBeat } from '../src/companion/pdf-pulse-map.js';
import { pulseRoute, loopBar, loopStudyBlock } from '../src/companion/pdf-pulse-route.js';
import { systemBarNumbers } from '../src/companion/studio/map.js';
import { firstEnding } from '../src/companion/pdf-volta.js';

// Only bar geometry and rhythm are needed. No stored score or notebook.
function printed(...lines) {
  const measures = [], rows = [];
  for (const [i, line] of lines.entries()) {
    const cuts = [0];
    rows.push({ offset: measures.length, top: i * .2, bottom: i * .2 + .18, cuts });
    for (const bar of line) {
      const left = cuts.at(-1) * 1000, first = left + 10;
      const right = first + (bar.width ?? 90);
      measures.push({ left, first, right, y: i * 200 + 80, space: 6,
        events: [first,first + 15], hands: [], groups: [], ...bar });
      cuts.push(right / 1000);
    }
  }
  return { width: 1000, height: 1000, skew: 0, measures, rows };
}
const bars = n => Array.from({length:n}, () => ({}));
const pickup = { meter:'3/8', width:30 };
const close = { repeatEnd:true, ending:1 };
const range = (first, last) => Array.from({ length:last-first+1 }, (_,i) => first+i);

test('two implicit returns include a weak pickup, skip each first ending and keep printed numbers across pages', () => {
  const raw = printed([pickup,...bars(4)], [...bars(3),close], bars(4));
  const first = numberScorePage(raw, 1);
  const next = numberScorePage(printed(bars(4),bars(4),[{}, {},close,{}],[{}]), 2, first.nextStart, first);
  assert.deepEqual(first.systems.map(systemBarNumbers), [range(0,4),range(5,8),range(8,11)]);
  assert.deepEqual(next.systems.map(systemBarNumbers), [range(12,15),range(16,19),[20,21,22,22],[23]]);
  assert.equal(raw.measures[0].number, undefined);
  const a = mapPulsePage(first), b = mapPulsePage(next,a);
  const route = pulseRoute([{page:1},{page:2}],a.beats[0]);
  route.extend([a]);
  const original = route.queue.slice();
  route.extend([a,b]);
  assert.deepEqual(route.queue.slice(0,original.length),original);
  const played = route.queue.map(e=>e.point);
  assert.equal(played.length,136);
  assert.deepEqual(played.slice(21,26).map(p=>[p.number,p.beat]),[[7,2],[8,0],[8,1],[0,2],[1,0]]);
  assert.deepEqual(played.filter(p=>!p.beat).map(p=>p.number),
    [...range(1,8),...range(1,8),...range(9,22),...range(9,23)]);
  assert.deepEqual(played.filter(p=>p.ending).map(p=>[p.number,p.ending]),
    [[8,1],[8,1],[8,2],[8,2],[8,2],[22,1],[22,1],[22,1],[22,2],[22,2],[22,2]]);
  for (const [i,p] of played.entries()) assert.equal(p.beat,(i+2)%3);
  assert.deepEqual(route.queue.filter((e,i,q)=>!i||q[i-1].frame.page!==e.frame.page)
    .map(e=>[e.frame.page,e.point.number]), [[1,0],[2,12],[1,9],[2,12]]);
});

test('returning from a selected beat in a later frame still reaches the opening sign', () => {
  const first = numberScorePage(printed([{meter:'2/4'}, {repeatStart:true},{}]),1);
  const second = numberScorePage(printed([{repeatEnd:true},{repeatStart:true},{repeatEnd:true},{}]),2,first.nextStart,first);
  const a = mapPulsePage(first), b = mapPulsePage(second,a);
  const route = pulseRoute([{page:1},{page:2}],b.beats[1]);
  route.extend([a,b]);
  assert.deepEqual(route.queue.map(e=>e.point.number),[4,2,2,3,3,4,4,5,5,6,6,5,5,6,6,7,7]);
  const resume = pulseRoute([{page:1},{page:2}],a.beats[5],true);
  resume.extend([a,b]);
  assert.deepEqual(resume.queue.map(e=>e.point.number),[3,4,4,5,5,6,6,5,5,6,6,7,7]);
});

test('a change of page between endings preserves the logical number, local corrections and loop identity', () => {
  const a = numberScorePage(printed([pickup,{}, {},close]),1);
  const b = numberScorePage(printed([{}, {},close,{},{}]),2,a.nextStart,a);
  assert.deepEqual(b.systems[0].alternates,[0,3]);
  const first = mapPulsePage(a);
  const saved = moveBeat(a,first.beats,first.beats[0],1);
  assert.equal(saved.length,1);
  const moved = mapPulsePage(a,null,'',[{bar:0,meter:'',positions:saved}]);
  assert.equal(moved.beats[0].x,saved[0]);
  assert.equal(moved.beats[0].beat,2);
  const second = mapPulsePage(b,first,'',[{bar:3,meter:'2/8'}]);
  const alternate = second.beats.find(p=>p.index===3 && p.beat===1);
  const loop = loopBar({page:2},second.beats,alternate);
  assert.deepEqual(loop.map(e=>[e.point.number,e.point.ending,e.point.beat]),[[5,2,1],[5,2,0]]);
  assert.equal(second.beats.filter(p=>p.number===5 && p.ending===1).length,3);
  assert.equal(second.beats.at(-1).number,6);
  assert.equal(mapPulsePage(a,null,'4/4').beats.length,16);
  assert.equal(mapPulsePage(a,null,'',[{bar:0,meter:'1/8'}]).beats[0].beat,2);
});

test('a Studio loop keeps both endings across a page turn, never jumping outside the block', () => {
  const a = numberScorePage(printed([pickup, {}, {}, close]), 1);
  const b = numberScorePage(printed([{}, {}, {}]), 2, a.nextStart, a);
  const first = mapPulsePage(a), second = mapPulsePage(b, first, '', [{ bar: 1, meter: '2/8' }]);
  second.systems = b.systems;
  const frames = [{ page: 1 }, { page: 2 }], pages = [first, second];
  const block = { movement: 1, start: 2, end: 4 };
  const score = { systems: [...a.systems, ...b.systems] };
  for (const map of [score, undefined]) {
    const loop = loopStudyBlock(frames, pages, block, map, first.beats[0]);
    assert.deepEqual(loop.map(e => [e.frame.page, e.point.number, e.point.beat]), [
      [1,2,0], [1,2,1], [1,2,2], [1,3,0], [1,3,1],
      [2,3,0], [2,3,1], [2,3,2], [2,4,0], [2,4,1],
    ]);
    const selected = second.beats[1];
    const rotated = loopStudyBlock(frames, pages, block, map, selected);
    assert.equal(rotated[0].point, selected);
    assert.equal(rotated[0].frame, frames[1]);
    assert.deepEqual(rotated, [...loop.slice(6), ...loop.slice(0,6)]);
    const intro = loopStudyBlock(frames, pages, { ...block, start: 0, end: 0 }, map);
    assert.deepEqual(intro, [{ frame: frames[0], point: first.beats[0] }]);
    assert.equal(intro[0].point.beat, 2);
    assert.deepEqual(loopStudyBlock(frames, [first], block, map), []);
    assert.deepEqual(loopStudyBlock(frames, pages, { ...block, end: 6 }, map), []);
    // The missing second ending has the same number as the first.
    assert.deepEqual(loopStudyBlock(frames, [first], { ...block, end: 3 }, map), []);
    const pinned = { ...block, start: 3, pdfStart: { page: 2, x: .05, y: .1 } };
    assert.deepEqual(loopStudyBlock(frames, pages, pinned, map), loop.slice(5));
  }
});

test('a Studio loop follows the mapped movement and refuses partial or ambiguous bar coverage', () => {
  const scan = numberScorePage(printed(bars(3), bars(3)), 1);
  const frames = [{ page: 1 }], page = mapPulsePage(scan);
  const block = { movement: 2, start: 1, end: 2 };
  const second = { ...scan.systems[1], movement: 2, start: 1 };
  const score = { systems: [scan.systems[0], second] };
  const loop = loopStudyBlock(frames, [page], block, score);
  assert.deepEqual(loop.map(e => e.point), page.beats.slice(12, 20));
  assert.deepEqual(loopStudyBlock(frames, [page], block), []);
  assert.deepEqual(loopStudyBlock(frames, [page], block, { systems: scan.systems }), []);
  const split = { systems: [{ ...second, cuts: [0, .05, .2, .3] }] };
  assert.deepEqual(loopStudyBlock(frames, [page], block, split), []);
  const missing = { beats: page.beats.filter(p => p.index !== 1) };
  assert.deepEqual(loopStudyBlock(frames, [missing], { movement: 1, start: 1, end: 3 }), []);
  const duplicate = { systems: [second, { ...second, start: 4 }] };
  assert.deepEqual(loopStudyBlock(frames, [page], { ...block, end: 4 }, duplicate), []);
});

test('a manual start anchors the whole first bar while preserving the number of bars to practise', () => {
  const scan = numberScorePage(printed(bars(4)), 1);
  const frames = [{ page: 1 }], page = { ...mapPulsePage(scan), systems: scan.systems };
  const pdfStart = { page: 1, x: .15, y: .1 };
  const block = { movement: 1, start: 12, end: 13, pdfStart };
  assert.deepEqual(loopStudyBlock(frames, [page], { ...block, movement: 2 }).map(e => e.point), page.beats.slice(4, 12));
  for (const map of [{ systems: scan.systems }, undefined]) {
    const loop = loopStudyBlock(frames, [page], block, map);
    assert.deepEqual(loop.map(e => e.point), page.beats.slice(4, 12));
    for (const pin of [{ page: 2 }, { x: .95 }, { y: .8 }, { x: .35 }]) {
      assert.deepEqual(loopStudyBlock(frames, [page], { ...block, pdfStart: { ...pdfStart, ...pin } }, map), []);
    }
  }
});

test('a narrow full bar or a repeat starting later does not establish a pickup', () => {
  for (const opening of [[pickup,{}, {},{}],[pickup,{repeatStart:true},{},close],
    [{...pickup,width:88},{},{},close]]) {
    const page = numberScorePage(printed(opening),1);
    assert.equal(page.start,1);
    assert.ok(page.measures.every(b=>!b.partial));
  }
  const labeled = printed([pickup,{},{}],[{},close],[{},{}]);
  labeled.labels = [{x:0,y:.21,number:4}];
  assert.equal(numberScorePage(labeled,1).start,1);
});

test('a single beamed pickup can join a repeat on a later page without shortening its second ending', () => {
  const a = numberScorePage(printed([{...pickup,width:42,groups:[{x:10,count:2,beams:2}]},{},{}]),1);
  const b = numberScorePage(printed([{},close,{}]),2,a.nextStart,a);
  assert.equal(a.measures[0].partial,1);
  assert.equal(b.measures[1].partial,2);
  assert.equal(b.measures[2].partial,undefined);
});

test('a historical arch needs a detached numeral and an ordinary beam is not a volta', () => {
  const width=250, ink=new Uint8Array(width*120);
  const line=(y,l,r)=>ink.fill(1,y*width+l,y*width+r);
  const detect=()=>firstEnding({width,ink},{top:90,space:10},20,220);
  for (let y=0;y<8;y++) line(50+y,55-4*y,185+4*y);
  assert.equal(detect(),false);
  for (let y=62;y<79;y++) line(y,118,121);
  assert.equal(detect(),true);
  ink.fill(0);
  for (let y=50;y<55;y++) line(y,25,215);
  for (let y=55;y<93;y++) { line(y,25,27); line(y,213,215); }
  assert.equal(detect(),false);
});
