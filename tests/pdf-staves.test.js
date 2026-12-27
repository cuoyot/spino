import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectSystemGrids, detectSystems, estimateSkew } from '../src/companion/pdf-staves.js';
import { scanPulsePage } from '../src/companion/pdf-pulse-scan.js';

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

test('paired old print recovers smudged lines and projecting doubles without counting aligned stems or an empty tail', () => {
  const score = page();
  score.mark(20, 50, 1, 136);
  for (const y of [50, 145]) {
    score.staff(y);
    score.mark(105, y, 2, 41);
    for (let i = 0; i < 4; i++) score.mark(99, y + i * 10 + 2, 14, 1);
    for (const x of [215, 456]) {
      score.mark(x, y - 4, 2, 49);
      score.mark(x + 7, y - 4, 5, 49);
    }
    score.mark(340, y - 4, 2, 49);
    score.mark(365, y, 1, 41);
  }
  score.staff(280);
  score.mark(320, 280, 1, 41);
  const { systems, previous } = detectSystemGrids(score);
  assert.deepEqual(systems[0].bars, [20, 105.5, 215.5, 365, 580]);
  assert.deepEqual(previous[0].bars, [20, 365, 580]);
  const keys = () => scanPulsePage(score).measures.map(m => m.editIndex);
  assert.deepEqual(keys(), [0, 4, 5, 1, 2, 3]);
  // When the earlier detector missed this system entirely, its two
  // original bars already use keys after those of the following system.
  for (const y of [50, 145]) score.mark(65, y + 5, 451, 1);
  assert.deepEqual(keys(), [2, 4, 5, 3, 0, 1]);
});

test('heavy brace ink on either or both piano staves does not shift the opening bar', () => {
  for (const smudges of [[50], [145], [50, 145]]) {
    const score = page();
    for (const y of [50, 145]) {
      score.staff(y, 50);
      for (const x of [180, 418]) score.mark(x, y, 1, 41);
    }
    // The outer arch touches three lines but never reaches the staff.
    for (const y of smudges) score.mark(32, y + 10, 10, 21);
    score.mark(50, 50, 1, 136);
    const systems = detectSystems(score);
    assert.deepEqual(systems.map(s => s.bars), [[50, 180, 418, 580]]);
    assert.deepEqual(systems[0].staves.map(s => s.left), [50, 50]);
  }
});

test('a narrow loss of ink after the piano connector is tolerated without joining unconnected lines', () => {
  const score = page();
  for (const y of [50, 145, 240]) {
    score.staff(y, 53);
    score.mark(200, y, 1, 41);
  }
  score.mark(50, 50, 1, 136);
  assert.deepEqual(detectSystems(score).map(s => s.staves.length), [2, 1]);
});

test('a doubled staff line and a slightly sloping opening stroke preserve both hands', () => {
  const score = page();
  for (const y of [50, 145]) {
    score.staff(y);
    score.mark(310, y, 1, 41);
  }
  score.mark(20, 167, 450, 1);
  score.mark(20, 50, 1, 60);
  score.mark(21, 110, 1, 20);
  score.mark(22, 130, 1, 56);
  assert.deepEqual(detectSystems(score).map(s => s.bars), [[20, 310, 580]]);
});

test('one extra peak in any space preserves the paired grid and the following solo staff', () => {
  for (const y of [50, 145]) for (const offset of [5, 15, 25, 35]) {
    const score = page();
    for (const top of [50, 145, 280]) score.staff(top);
    score.mark(65, y + offset, 451, 1);
    for (const x of [20, 242, 376, 580]) score.mark(x, 50, 1, 136);
    score.mark(310, 280, 1, 41);
    const systems = detectSystems(score);
    assert.deepEqual(systems.map(s => s.staves.length), [2, 1]);
    assert.deepEqual(systems.map(s => s.bars), [[20, 242, 376, 580], [20, 310, 580]]);
  }
});

test('a connected four-line fragment triggers a retry without rejecting an independent solo staff', () => {
  for (const damaged of [50, 145]) {
    const score = page();
    score.staff(50);
    score.staff(145);
    score.mark(20, damaged + 20, 561, 1, 0);
    score.mark(20, 50, 1, 41);
    score.mark(20, 145, 1, 41);
    assert.equal(detectSystems(score).length, 1);
    score.mark(20, 90, 1, 56);
    assert.deepEqual(detectSystems(score), []);
  }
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
