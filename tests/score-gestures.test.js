import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canPan, swipeTurn, marginTurn } from '../src/companion/score-gestures.js';

test('quick horizontal swipes turn once in the reading direction', () => {
  const swipe = { dx: -100, dy: 8, duration: 160, tool: 'read' };
  assert.equal(swipeTurn(swipe), 1);
  assert.equal(swipeTurn({ ...swipe, dx: 100 }), -1);
  for (const change of [{ dx: -20 }, { dy: 80 }, { duration: 400 }, { duration: 300, dx: -60 }, { pointers: 2 }, { tool: 'pen' }, { tool: 'finger' }, { panning: true }, { distance: 200 }]) {
    assert.equal(swipeTurn({ ...swipe, ...change }), 0, JSON.stringify(change));
  }
});

test('finger drift does not pan and a horizontal flick has time to finish', () => {
  assert.equal(canPan({ dx: 12, dy: 10, duration: 600 }), false);
  assert.equal(canPan({ dx: 100, dy: 8, duration: 160 }), false);
  assert.equal(canPan({ dx: 100, dy: 8, duration: 400 }), true);
  assert.equal(canPan({ dx: 8, dy: 80, duration: 160 }), true);
});

test('expanded margins leave the centre available for pointing', () => {
  for (const width of [320, 390, 768, 1024]) {
    const tap = { width, duration: 150, distance: 10, tool: 'read', zoom: 1 };
    assert.equal(marginTurn({ ...tap, x: width * .2 }), -1);
    assert.equal(marginTurn({ ...tap, x: width * .8 }), 1);
    assert.equal(marginTurn({ ...tap, x: width * .5 }), 0);
  }
});
