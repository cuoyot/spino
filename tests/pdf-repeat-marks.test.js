import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectSystems } from '../src/companion/pdf-staves.js';
import { detectRepeatMarks } from '../src/companion/pdf-repeat-marks.js';

function score(space, paired = false) {
  const width = 56 * space, height = 20 * space;
  const ink = new Uint8Array(width * height);
  function box(x, y, w, h) {
    const left = Math.round(x * space), right = Math.round((x + w) * space);
    for (let row = Math.round(y * space); row < Math.round((y + h) * space); row++) {
      ink.fill(1, row * width + left, row * width + right);
    }
  }
  function dots(x, top = 2) {
    for (const gap of [1.5, 2.5]) box(x - .2, top + gap - .2, .4, .4);
  }
  for (const top of paired ? [2, 12] : [2]) {
    for (let j = 0; j < 5; j++) box(2, top + j, 52, 1 / space);
  }
  function line(x, thickness) { box(x, 2, thickness, (paired ? 14 : 4) + 1 / space); }
  const image = { width, height, ink };
  function marks() {
    const systems = detectSystems(image);
    assert.equal(systems.length, 1);
    return detectRepeatMarks(image, systems[0]);
  }
  return { box, line, dots, marks };
}

const start = { start: true, end: false }, end = { start: false, end: true };
const both = { start: true, end: true }, plain = { start: false, end: false };

test('opening, back-to-back and closing repeats use the side of each printed dot pair', () => {
  for (const space of [6, 10, 16]) {
    const { line, dots, marks } = score(space, true);
    line(2, .5);
    line(2.8, .15);
    line(16, .15);
    line(27, .15);
    line(27.4, .5);
    line(28.2, .15);
    line(53, .15);
    line(53.5, .5);
    for (const top of [2, 12]) {
      dots(3.5, top);
      dots(26.5, top);
      dots(28.9, top);
      dots(52.5, top);
    }
    assert.deepEqual(marks(), [start, plain, both, end]);
  }
});

test('an interior repeat survives damaged ink on one staff and unevenly printed dots', () => {
  const { box, line, marks } = score(16, true);
  line(2, .15);
  line(24, .24);
  line(24.5, .55);
  box(23.2, 13.05, .45, .45);
  box(23.3, 14.45, .45, .45);
  // The thin stroke spreads into the space next to the first dot.
  box(23.94, 13.2, .1, .6);
  assert.deepEqual(marks(), [plain, end, plain]);
});

test('a solo staff can open a repeat partway through and close before a plain final bar', () => {
  const { line, dots, marks } = score(12);
  line(15, .5);
  line(15.8, .15);
  dots(16.5);
  line(42, .15);
  line(42.4, .5);
  dots(41.55);
  line(53, .15);
  line(53.5, .5);
  assert.deepEqual(marks(), [plain, start, end, plain]);
});

test('thin bars after dotted chords, undotted doubles and a single dot at the final bar stay linear', () => {
  const { line, dots, box, marks } = score(10);
  line(2, .1);
  line(14, .1);
  dots(13.4);
  line(24, .1);
  line(24.5, .1);
  line(53, .1);
  line(53.5, .5);
  box(52.3, 3.3, .4, .4);
  assert.deepEqual(marks(), [plain, plain, plain, plain]);
});
