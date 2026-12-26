import test from 'node:test';
import assert from 'node:assert/strict';
import { detectMeters } from '../src/companion/pdf-meter.js';

// Small synthetic stamps, without a PDF parser or platform music font.
const glyphs = {
  1: '...###. ..####. .#####. .#####. ##.###. #..###. ...###. ...###. ...###. ...###. ...###. ..#####',
  2: '..######.. .##...###. ###....### ###....### .##...###. .....###.. ....###... ...##..... ..###....# .######### #########. ##...###..',
  3: '..######.. .##...###. ###....### ###....### ......###. ....####.. ......###. .......### ###....### ###....### .##...###. ..######..',
  4: '...####... ...###.... ...##..#.. ..###.##.. ..##.###.. .##..###.. .#...###.. ##...###.. ########## .....###.. .....###.. ....#####.',
  6: '...#####.. ..##...##. .###..#### ###...###. ###....... ###..####. ####...### ###....### ###....### .##....### .###..###. ...#####..',
  8: '..######.. .##....##. ###.....#. ####....#. .#####.##. ..######.. .##.#####. ##....#### #......### #......### .##....##. ..######..',
  C: '...#####.. ..##....#. .##....### ###....### ###....##. ###....... ###....... ###......# ###......# .##.....## ..##...##. ...#####..',
  '#': '......#... ...#..#... ...#..#### ..######## ####..#... ...#..#... ...#..#... ...#..#### ..######## ####..#... ...#..#... ...#......',
  '♪': '.........# .........# .........# .........# .........# .........# ....###### ..######## .######### #########. .#######.. ..####....',
};

function example(bars, paired = false, font = glyphs) {
  const width = bars.at(-1) + 10, height = 220, space = 12;
  const ink = new Uint8Array(width * height);
  const staves = (paired ? [10, 138] : [10]).map(top => ({
    top, bottom: top + 4 * space, space, left: bars[0], right: bars.at(-1),
  }));
  function stamp(word, center, top) {
    const rows = [...word].map(digit => font[digit].split(' '));
    for (let y = 0; y < 24; y++) {
      const row = rows.map(mask => mask[y >> 1]).join('.');
      const offset = (top + y) * width + center - row.length;
      for (let i = 0; i < row.length; i++) if (row[i] === '#') ink.fill(1, offset + 2 * i, offset + 2 * i + 2);
    }
  }
  for (const { top, bottom, left, right } of staves) {
    for (let y = top; y <= bottom; y += space) ink.fill(1, y * width + left, y * width + right);
    for (const x of bars) for (let y = top; y <= bottom; y++) ink[y * width + x] = 1;
  }
  return {
    fringe(x, length) {
      for (const { top, bottom } of staves) {
        for (let y = top + space - 2; y < bottom; y += space) {
          ink.fill(1, y * width + x, y * width + x + length);
        }
      }
    },
    add(center, signature) {
      for (const { top } of staves) {
        if (signature.startsWith('C')) {
          stamp('C', center, top + space);
          if (signature === 'Cut') for (let y = top + 6; y < top + 42; y++) ink[y * width + center] = 1;
        } else signature.split('/').forEach((word, i) => stamp(word, center, top + i * 24));
      }
    },
    read: () => detectMeters({ width, height, ink }, { staves, bars }),
  };
}

test('reads changing time after a nearby bar and at the right edge once across both staves', () => {
  const score = example([10, 180, 400, 430], true);
  score.add(90, '3/4');
  score.add(194, '2/4');
  score.add(415, '4/4');
  assert.deepEqual(score.read(), [
    { x: 90, right: 100, numerator: 3, denominator: 4 },
    { x: 194, right: 204, numerator: 2, denominator: 4 },
    { x: 415, right: 425, numerator: 4, denominator: 4 },
  ]);
});

test('common time and cut time differ by the central vertical stroke', () => {
  const score = example([10, 180, 360]);
  score.add(80, 'C');
  score.add(210, 'Cut');
  assert.deepEqual(score.read().map(({ numerator, denominator }) => [numerator, denominator]), [[4, 4], [2, 2]]);
});

test('residual staff fragments after deskewing do not join cut time to an accidental', () => {
  const score = example([10, 200, 400]);
  score.add(60, '#/#');
  score.add(100, 'Cut');
  score.fringe(40, 115);
  assert.deepEqual(score.read(), [{ x: 100, right: 110, numerator: 2, denominator: 2 }]);
});

test('compound and irregular signatures can use a wide, centered numerator', () => {
  const score = example([10, 200, 400, 600]);
  score.add(70, '6/8');
  score.add(240, '12/8');
  score.add(450, '11/8');
  assert.deepEqual(score.read().map(({ numerator, denominator }) => [numerator, denominator]), [[6, 8], [12, 8], [11, 8]]);
});

test('narrow engraved eights with two upright loops are recognized across meter changes', () => {
  const score = example([10, 200, 400], true, {
    ...glyphs,
    3: '..####.. .######. ###..### .##..### .##..### ...####. .....### .##..### ###..### ###..### .######. ..####..',
    8: '..####.. .######. ###..### ###..### .##..##. .######. .######. ###..### ###..### ###..### .######. ..####..',
  });
  score.add(80, '3/8');
  score.add(240, '6/8');
  assert.deepEqual(score.read().map(({ numerator, denominator }) => [numerator, denominator]), [[3, 8], [6, 8]]);
});

test('bars, accidentals, noteheads and isolated digits do not signal a meter change', () => {
  const score = example([10, 200, 400]);
  score.add(70, '3');
  score.add(130, '#/#');
  score.add(240, '4');
  score.add(280, '♪/♪');
  assert.deepEqual(score.read(), []);
});
