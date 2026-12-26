import test from 'node:test';
import assert from 'node:assert/strict';
import { createPulseHighlight } from '../src/companion/pdf-pulse-highlight.js';

function fixture() {
  const animations = [];
  const marker = {
    style: {}, setAttribute() {}, remove() { this.removed = true; },
    animate(frames, options) {
      const animation = { frames, options, cancel() { this.cancelled = true; } };
      animations.push(animation);
      return animation;
    },
  };
  const paper = {
    style: { width: '1000px', height: '2000px' },
    ownerDocument: { createElement: () => marker },
    append(element) { assert.equal(element, marker); },
  };
  const queue = [.05, .1, .05].map((w, i) => ({
    frame: { page: 1 }, point: { left: .1 * (i + 1), y: .25, w, h: .01 },
  }));
  const highlight = createPulseHighlight(paper);
  const sync = (index, options) => highlight.sync({ queue, index, periodMs: 400, elapsedMs: 50, ...options });
  return { animations, marker, paper, queue, highlight, sync };
}

test('one stepping transform holds each unequal beat and stays locked after a long loop', t => {
  let now = 1050;
  t.mock.method(performance, 'now', () => now);
  const { animations, marker, sync } = fixture();
  assert.ok(sync(0, { loop: true }));
  const [motion] = animations;
  assert.equal(marker.hidden, false);
  assert.equal(marker.style.height, '31px');
  assert.equal(motion.startTime, 1000);
  assert.equal(motion.options.iterations, Infinity);
  assert.equal(motion.options.duration, 1200);
  assert.deepEqual(motion.frames.map(f => f.offset), [0, 1/3, 2/3, 1]);
  assert.ok(motion.frames.slice(0, -1).every(f => f.easing === 'step-end'));
  assert.equal(motion.frames[1].transform, 'translate3d(200px,484.5px,0) scale(2,1)');
  assert.equal(motion.frames[3].transform, motion.frames[2].transform);
  now += 9001 * 400 + 30;
  assert.ok(sync(9001, { loop: true }));
  assert.equal(animations.length, 1);
  assert.equal(motion.startTime, 1003);
});

test('a later page leaves current motion intact and resize, section or tempo rebuild it', () => {
  const { queue, paper, animations, sync, highlight, marker } = fixture();
  sync(0);
  for (const id of ['a','b']) queue.push({ frame: { page: 2, section: { id } }, point: queue[0].point });
  sync(1);
  assert.equal(animations.length, 1);
  sync(3);
  assert.equal(animations[1].options.duration, 400);
  sync(4);
  paper.style.width = '500px';
  sync(4);
  assert.equal(marker.style.width, '25px');
  sync(4, { periodMs: 500 });
  assert.equal(animations.length, 5);
  highlight.stop();
  assert.ok(animations.every(a => a.cancelled));
  assert.equal(marker.hidden, true);
  highlight.destroy();
  assert.ok(marker.removed);
});

test('missing animations, a rejected animation and the end of the queue restore SVG highlighting', () => {
  const { marker, sync } = fixture();
  assert.equal(sync(3), false);
  marker.animate = () => { throw Error('unavailable'); };
  assert.equal(sync(0), false);
  assert.equal(marker.hidden, true);
  marker.animate = undefined;
  assert.equal(sync(0), false);
});
