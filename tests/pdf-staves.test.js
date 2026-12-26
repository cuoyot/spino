import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectSystems, estimateSkew } from '../src/companion/pdf-staves.js';

function page(width = 600, height = 400) {
  const ink = new Uint8Array(width * height);
  function mark(x, y, w, h, color = 1) {
    for (let row = y; row < y + h; row++) ink.fill(color, row * width + x, row * width + x + w);
  }
  function staff(y, left = 20, right = 580) {
    for (let i = 0; i < 5; i++) mark(left, y + 10 * i, right - left + 1, 1);
  }
  return { width, height, ink, mark, staff };
}

test('single staves retain uneven widths and reject long stems, beams and spurious ledger lines', () => {
  const score = page();
  score.staff(50, 80);
  score.staff(180, 20, 430);
  score.mark(105, 40, 390, 2);
  score.mark(145, 50, 2, 41);
  score.mark(145, 86, 10, 8);
  score.mark(205, 43, 2, 51);
  // Hollow head inside the first space. Only three rows touch the stem.
  score.mark(233, 50, 1, 41);
  score.mark(233, 52, 10, 3);
  score.mark(242, 54, 2, 3);
  score.mark(239, 56, 5, 3);
  // A slur just outside the staff should leave the next barline intact.
  score.mark(273, 50, 1, 41);
  score.mark(275, 45, 7, 3);
  score.mark(279, 44, 2, 5);
  score.mark(379, 50, 2, 41);
  score.mark(379, 69, 2, 2, 0);
  score.mark(440, 50, 1, 41);
  score.mark(430, 50, 11, 6);
  score.mark(180, 180, 1, 41);
  score.mark(186, 180, 1, 41);
  score.mark(422, 180, 1, 41);
  score.mark(427, 180, 4, 41);
  const systems = detectSystems(score);
  assert.deepEqual(systems.map(s => s.bars), [[80, 273, 379.5, 580], [20, 180, 430]]);
  assert.deepEqual(systems[0].staves, [{ top: 50, bottom: 90, left: 80, right: 580, space: 10 }]);
});

test('piano staves use one shared bar grid and ignore aligned stems in both hands', () => {
  const score = page();
  for (const y of [50, 145, 290]) {
    score.staff(y);
    for (const x of [180, 240, 418]) score.mark(x, y, 1, 41);
  }
  for (const x of [20, 180, 418, 580]) score.mark(x, 50, 1, 136);
  const systems = detectSystems(score);
  assert.deepEqual(systems.map(s => s.staves.length), [2, 1]);
  assert.deepEqual(systems.map(s => s.bars), [[20, 180, 418, 580], [20, 180, 240, 418, 580]]);
});

test('staves linked only at the left share their matching barlines', () => {
  const score = page();
  score.mark(20, 50, 1, 236);
  for (const y of [50, 245]) {
    score.staff(y);
    score.mark(270, y, 1, 41);
  }
  score.mark(140, 50, 1, 41);
  assert.deepEqual(detectSystems(score).map(s => s.bars), [[20, 270, 580]]);
});

test('skew is a signed pixel slope and horizontal or empty pages stay level', () => {
  const score = page();
  assert.equal(estimateSkew(score), 0);
  score.mark(10, 25, 571, 2);
  assert.deepEqual(detectSystems(score), []);
  score.staff(110);
  score.staff(220);
  assert.equal(estimateSkew(score), 0);
  for (const rise of [-13, 9]) {
    const scan = page();
    for (let i = 0; i < score.ink.length; i++) {
      const dy = Math.round(((i % score.width) / score.width - .5) * rise);
      scan.ink[i + dy * score.width] = score.ink[i];
    }
    assert.ok(Math.abs(estimateSkew(scan) * score.width - rise) < 1);
  }
});
