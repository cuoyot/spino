import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectBeamGroups } from '../src/companion/pdf-beams.js';

function measure() {
  const width = 660, height = 440, ink = new Uint8Array(width * height);
  const staves = [{ top: 100, bottom: 164, space: 16 }, { top: 280, bottom: 344, space: 16 }];
  const bounds = { left: 10, right: 650, after: 60, first: true };
  const hands = [[], []];
  // Synthetic stems joined by ink bands. Each entry gives the number of
  // beams to the next stem. The lower staff has downward stems.
  function draw(hand, x, beams, slope = 0) {
    const sign = hand ? -1 : 1, start = x + sign * 9;
    for (let i = 0; i <= beams.length; i++) {
      hands[hand].push(x + 40 * i);
      for (let dx = 0; dx < 40; dx++) {
        const col = start + i * 40 + dx;
        const y = (hand ? 365 : 80) + Math.round((col - start) * slope);
        if (!dx) for (let j = 0; j < 65; j++) ink[(y + sign * j) * width + col] = 1;
        for (let n = 0; n < beams[i]; n++) {
          for (let j = 0; j < 8; j++) ink[(y + sign * (n * 12 + j)) * width + col] = 1;
        }
      }
    }
  }
  return { draw, groups: () => detectBeamGroups({ width, height, ink }, { staves }, bounds, hands) };
}

test('follows slanted beams in both hands and ignores unconnected stems', () => {
  const bar = measure();
  bar.draw(0, 100, [1, 1, 1], .1);
  bar.draw(1, 260, [2, 2, 2], -.1);
  bar.draw(0, 440, [0, 0]);
  assert.deepEqual(bar.groups(), [{ x: 100, count: 4, beams: 1 }, { x: 260, count: 4, beams: 2 }]);
});

test('keeps eight fast notes together across a break in the inner beams', () => {
  const bar = measure();
  for (const hand of [0, 1]) bar.draw(hand, 240, [3, 3, 3, 1, 3, 3, 3]);
  assert.deepEqual(bar.groups(), [{ x: 240, count: 8, beams: 3 }]);
});

test('rejects mixed values in a beam and marks before the end of the signature', () => {
  const bar = measure();
  bar.draw(0, 15, [1]);
  bar.draw(0, 200, [1, 2, 2]);
  assert.deepEqual(bar.groups(), []);
});

test('one eighth and a pair of sixteenths make a single mixed quarter', () => {
  const bar = measure();
  bar.draw(0, 100, [1, 2]);
  bar.draw(1, 350, [2, 1]);
  assert.deepEqual(bar.groups().filter(g => g.mixedQuarter).map(g => g.x), [100,350]);
});
