import test from 'node:test';
import assert from 'node:assert/strict';
import { createBeatGuide } from '../src/beat-guide.js';

function setup(t, animate) {
  const prior = globalThis.document;
  t.after(() => {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  });
  const createElement = () => ({
    animate, style:{}, children:[], setAttribute() {}, appendChild(node) { this.children.push(node); },
  });
  globalThis.document = {createElement};
  const sheet = createElement();
  const points = [0, 1, 0, 1].map((beat, at) => ({
    at, end:at+1, x:25+50*beat, y:60, width:48, height:8, downbeat:beat===0,
  }));
  const guide = createBeatGuide(sheet, points);
  const [track,marker] = sheet.children;
  return {guide,track,marker};
}

test('repeated passages share their cells and fallback highlighting waits for each beat', t => {
  const {guide,track,marker} = setup(t, () => { throw Error('Animations unavailable'); });
  assert.equal(track.children.length,2);
  guide.show(-1,500);
  assert.ok(marker.hidden && !track.hidden);
  guide.show(0,500);
  const first = marker.style.transform;
  assert.ok(!marker.hidden && first);
  guide.show(.999,500);
  assert.equal(marker.style.transform,first);
  guide.show(1,500);
  assert.notEqual(marker.style.transform,first);
  guide.show(2.3,500);
  assert.equal(marker.style.transform,first);
  guide.clear();
  assert.ok(track.hidden && marker.hidden);
});

test('drawing a new system does not shift the beat by the time spent drawing', t => {
  const runs = [];
  t.mock.method(performance, 'now', () => 1800);
  const {guide} = setup(t, () => {
    const motion = { cancel() {} };
    runs.push(motion);
    return motion;
  });
  guide.show(1.25, 400, 0, 1500);
  assert.equal(runs[0].startTime, 1000);
  guide.show(2, 400, 0, 1800);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].startTime, 1000);
});

test('a count-in after seeking starts on the selected cell and pausing retires its motion', t => {
  const runs = [];
  const {guide,marker} = setup(t, (frames,options) => {
    const run = {frames, options, cancel() { this.cancelled=true; }};
    runs.push(run);
    return run;
  });
  t.mock.method(performance,'now',()=>1000);
  guide.show(-2.5,500,1.5);
  const [run] = runs;
  assert.equal(run.startTime,3000);
  assert.equal(marker.style.opacity,'0');
  assert.equal(run.options.fill,'forwards');
  assert.equal(run.options.duration,1250);
  assert.deepEqual(run.frames.map(f=>f.offset),[0,.2,.6,1]);
  assert.ok(run.frames.slice(0,-1).every(f=>f.easing==='step-end'));
  guide.show(1.7);
  assert.ok(run.cancelled && !marker.hidden);
  assert.equal(marker.style.opacity,'1');
  guide.show(1.7,480,1.5);
  assert.equal(runs.length,2);
  assert.equal(runs[1].startTime,904);
  guide.clear();
  assert.ok(runs[1].cancelled && marker.hidden);
});
