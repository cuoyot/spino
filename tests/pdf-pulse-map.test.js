import test from 'node:test';
import assert from 'node:assert/strict';
import { mapPulsePage, frameBeats, beatCount, beatUnit, moveBeat } from '../src/companion/pdf-pulse-map.js';
import { pulseMeters, validateScoreView } from '../src/companion/score-view.js';
import { scanPulsePage } from '../src/companion/pdf-pulse-scan.js';

const measure = { left: 20, first: 80, right: 480, space: 10, y: 120, events: [], hands: [], groups: [] };
const page = (...items) => ({ width: 1000, height: 1250, skew: 0, measures: items.map(item => ({ ...measure, ...item })) });

test('tempo marks use the same pulse unit as the guide in every supported meter', () => {
  const meters = {
    quarter: ['1/4','2/4','3/4','4/4','5/4','6/4'],
    eighth: ['1/8','2/8','3/8','4/8','5/8','7/8'],
    'dotted-quarter': ['6/8','9/8','12/8'],
    half: ['2/2','3/2'],
  };
  assert.deepEqual(Object.values(meters).flat().sort(), [...pulseMeters].sort());
  for (const [unit, signatures] of Object.entries(meters)) {
    for (const signature of signatures) {
      assert.equal(beatUnit(signature), unit);
      assert.equal(beatCount(signature), parseInt(signature, 10) / (unit === 'dotted-quarter' ? 3 : 1));
    }
  }
});

test('bar widths, silent spans and first events determine positions independently', () => {
  const { beats } = mapPulsePage(page({ meter: '4/4' }, { left: 480, first: 500, right: 700 }, { left: 700, first: 750, right: 950, meter: '2/4' }));
  assert.deepEqual(beats.map(p => p.x * 1000), [80,180,280,380,500,550,600,650,750,850]);
  assert.deepEqual(beats.map(p => p.beat), [0,1,2,3,0,1,2,3,0,1]);
  assert.deepEqual(frameBeats(beats, { x: .6, w: .4, y: .07, h: .1 }), beats.slice(6));
  assert.deepEqual(frameBeats(beats, { x: 0, w: 1, y: .25, h: .5 }), []);
});

test('one quarter for eight 32nd notes, including mixed densities and duplicate beam starts', () => {
  const groups = [{ x: 135, count: 2, beams: 1 }, { x: 200, count: 8, beams: 3 },
    { x: 201, count: 2, beams: 1 }, { x: 340, count: 8, beams: 3 }];
  const { beats } = mapPulsePage(page({ meter: '4/4', groups }));
  assert.deepEqual(beats.map(p => p.x * 1000), [80,135,200,340]);
});

test('a continuous two-beat beam keeps its own internal pulses despite extra offbeats', () => {
  const groups = [{ x: 80, count: 4, beams: 1 }, { x: 180, count: 3, beams: 1, mixedQuarter: true },
    { x: 305, count: 4, beams: 1 }];
  const events = [80,130,180,230,270,305,350,395,440];
  const { beats } = mapPulsePage(page({ meter: '4/4', groups, events, hands: [events] }));
  assert.deepEqual(beats.map(p => p.x * 1000), [80,180,305,395]);
});

test('meter carries across pages, honors a manual override and groups compound beats', () => {
  const first = mapPulsePage(page({}, { meter: '6/8' }));
  assert.equal(first.beats[0].estimated, true);
  const next = page({}, { meter: '3/4' });
  assert.deepEqual(mapPulsePage(next, first).beats.map(p => p.number), [3,3,4,4,4]);
  assert.equal(mapPulsePage(next, first, '5/4').beats.length, 10);
  assert.deepEqual(['2/2','3/8','6/8','9/8','12/8'].map(beatCount), [2,3,2,3,4]);
});

test('a blank scan has no markers or synthetic measures', () => {
  const scan = scanPulsePage({ width: 450, height: 500, ink: new Uint8Array(450*500) });
  assert.equal(mapPulsePage(scan).beats.length, 0);
});

test('a saved pickup and moved beats affect just one bar and cannot cross a barline or neighbour', () => {
  const scan = page({ meter: '4/4' }, { left: 480, first: 500, right: 700 });
  const edits = [{page: 1, bar: 0, meter: '1/4'}];
  const pickup = mapPulsePage(scan, null, '', edits);
  assert.deepEqual(pickup.beats.map(b => b.beat), [0,0,1,2,3]);
  assert.equal(pickup.meter, '4/4');
  edits.push({page: 1, bar: 1, meter: '', positions: moveBeat(scan, pickup.beats, pickup.beats[2], -1)});
  let beats;
  for (let i=0; i<30; ++i) {
    const saved = validateScoreView({version: 1, pulseEdits: edits});
    beats = mapPulsePage(scan, null, '', saved.pulseEdits).beats;
    const positions = moveBeat(scan, beats, beats[2], -1);
    if (!positions) break;
    edits[1].positions = positions;
  }
  assert.ok(beats[2].x < .55 && beats[2].left > beats[1].left + beats[1].w);
  assert.equal(moveBeat(scan, beats, beats[2], -1), null);
  assert.deepEqual(mapPulsePage(scan, null, '', [{...edits[1], positions:[0,.1,.2,.3]}]).beats,
    mapPulsePage(scan).beats);
  for (const invalid of [{page:0}, {meter:'<bad>'}, {positions:[.4,.4]}, {positions:[.3,1.3]}]) {
    assert.throws(() => validateScoreView({version:1, pulseEdits:[{...edits[0],...invalid}]}));
  }
});

test('wide bars have connected strips with a small consistent gutter even across a 32nd-note run', () => {
  const { beats } = mapPulsePage(page({ meter:'2/4', right: 960, first: 60, space: 14 }));
  const [a,b] = beats;
  assert.ok(a.w > .43 && b.w > .43);
  assert.ok(b.left > a.left + a.w && b.left - a.left - a.w < .006);
  assert.ok(b.left + b.w < .96 && b.left + b.w > .95);
  for (const point of beats) assert.ok(point.left < point.x && point.x < point.left + point.w);
});

test('recovering a written bar preserves the saved correction on the following bar', () => {
  const scan = page({ editIndex: 1 }, { editIndex: 0 });
  scan.start = 0;
  const edits = [{ page: 1, bar: 0, meter: '3/4', positions: [.1,.2,.3] }];
  const { beats } = mapPulsePage(scan, null, '', edits);
  assert.deepEqual(beats.map(p => p.number), [0,0,0,0,1,1,1]);
  assert.deepEqual(beats.slice(4).map(p => p.x), edits[0].positions);
  assert.equal(beats[4].editIndex, 0);
  assert.equal(beats[4].index, 1);
  assert.ok(moveBeat(scan, beats, beats[4], 1)[0] > .1);
});
