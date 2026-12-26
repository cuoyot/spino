import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectMeasureOnsets, detectOnsets } from '../src/companion/pdf-onsets.js';

function fixture(space = 10, paired = false, width = 300) {
  const height = 24 * space, ink = new Uint8Array(width * height);
  const bounds = { left: 10, right: width - 10 };
  const staves = (paired ? [4, 15] : [4]).map(line => ({
    top: line * space, bottom: (line + 4) * space, space, ...bounds,
  }));
  function box(x, y, w, h, color = 1) {
    for (let j = y; j < y + h; j++) ink.fill(color, j * width + x, j * width + x + w);
  }
  for (const { top } of staves) {
    for (let line = 0; line < 5; line++) box(bounds.left, top + space * line, width - 20, 1);
  }
  function note(x, y, up = true) {
    const side = Math.round(space * .55);
    box(x - side, y - .4 * space, 2 * side + 1, .8 * space);
    box(up ? x + side : x - side, up ? y - 3 * space : y, 1, 3 * space);
  }
  const image = { width, height, ink }, system = { staves };
  const scan = (options = {}) => detectOnsets(image, system, { ...bounds, ...options });
  return { image, system, bounds, box, note, scan };
}

function check(actual, expected) {
  assert.equal(actual.length, expected.length, JSON.stringify(actual));
  expected.forEach((value, i) => assert.ok(Math.abs(value - actual[i]) < 2, JSON.stringify(actual)));
}

test('opening symbols, key accidentals and meter changes stay outside the beat guide', () => {
  const { box, note, scan } = fixture();
  box(18, 30, 18, 70);
  box(55, 40, 14, 40);
  box(77, 42, 2, 26);
  box(78, 57, 7, 7);
  note(102, 55, false);
  box(140, 40, 1, 41);
  box(150, 40, 15, 40);
  note(207, 65);
  check(scan({ first: true, after: 69, right: 140 }), [102]);
  check(scan({ left: 140, after: 165 }), [207]);
});

test('a rest can anchor the first beat and a held note has only one onset', () => {
  const { box, note, scan } = fixture();
  for (let i = 0; i < 4; i++) box(30 + i * 2, 45 + i * 6, 5, 7);
  box(80, 55, 14, 6);
  note(160, 60);
  box(156, 58, 9, 4, 0);
  check(scan(), [35, 86.5, 160]);
});

test('coincident chords merge across staves while each part retains its own positions', () => {
  const { box, note, system, bounds, image } = fixture(10, true);
  note(40, 55, false);
  note(42, 175);
  note(42, 165);
  note(102, 175);
  note(180, 55, false);
  const { events, hands } = detectMeasureOnsets(image, system, bounds);
  check(events, [41, 102, 180]);
  check(hands[0], [40, 180]);
  check(hands[1], [42, 102]);
  box(10, 0, 280, 110, 0);
  box(142, 50, 15, 6);
  check(detectMeasureOnsets(image, system, bounds).events, [42, 102]);
});

test('a broken stem still has a visible notehead in a tightly beamed run', () => {
  const { box, note, scan } = fixture(10, false, 850);
  const expected = Array.from({ length: 32 }, (_, i) => 35 + i * 25);
  for (const x of expected) note(x, 65);
  box(41, 35, 776, 5);
  box(41, 43, 776, 5);
  box(166, 49, 1, 2, 0);
  check(scan(), expected);
});

test('a stem continuing past the search band still anchors an open ledger-line note', () => {
  const { box, note, scan } = fixture(20);
  box(28, 180, 34, 2);
  box(28, 200, 34, 2);
  note(45, 210, false);
  box(38, 206, 15, 8, 0);
  note(139, 120);
  check(scan(), [45, 139]);
});

test('double barlines and repeat dots are silent, including after an open whole-note chord', () => {
  const { box, scan } = fixture(10, true);
  box(17, 40, 5, 151);
  box(25, 53, 4, 4);
  box(25, 63, 4, 4);
  box(279, 40, 2, 151);
  box(285, 40, 6, 151);
  check(scan(), []);
  box(50, 151, 6, 18);
  box(63, 151, 6, 18);
  check(scan(), [59]);
});
