import test from 'node:test';
import assert from 'node:assert/strict';
import { scanPulsePage } from '../src/companion/pdf-pulse-scan.js';
import { mapPulsePage } from '../src/companion/pdf-pulse-map.js';

function twoSystems(beams) {
  const width = 600, height = 520, ink = new Uint8Array(width * height);
  const line = y => ink.fill(1, y * width + 40, y * width + 561);
  for (const top of [40, 285]) {
    for (const y of [0, 120]) for (let i = 0; i < 5; i++) line(top + y + i * 16);
    for (const x of [40, 160, 320, 460, 560]) {
      for (let y = top; y <= top + 184; y++) ink[y * width + x] = 1;
    }
  }
  for (const y of beams) line(y);
  return scanPulsePage({ width, height, ink });
}

test('recovering either hand keeps legacy edits on the following system across a pickup', () => {
  // The old reader saw the remaining hand as one interval, then four bars.
  for (const beam of [48, 168]) {
    const scan = twoSystems([beam]);
    assert.deepEqual(scan.measures.map(m => m.editIndex), [0, 5, 6, 7, 1, 2, 3, 4]);
    const positions = [.09, .15, .21];
    const edits = [{ bar: 1, meter: '3/4', positions }, { bar: 5, meter: '2/4' }];
    const { beats } = mapPulsePage({ ...scan, start: 0 }, null, '', edits);
    const saved = beats.filter(b => b.signature === '3/4');
    assert.deepEqual(saved.map(b => b.x), positions);
    assert.ok(saved.every(b => b.number === 4 && b.y > .5));
    assert.deepEqual(beats.filter(b => b.signature === '2/4').map(b => b.number), [1, 1]);
  }
});

test('a newly recovered entire system cannot claim keys from a later system', () => {
  const scan = twoSystems([48, 168]);
  assert.deepEqual(scan.measures.map(m => m.editIndex), [4, 5, 6, 7, 0, 1, 2, 3]);
  const clean = twoSystems([]);
  assert.deepEqual(clean.measures.map((m, i) => m.editIndex ?? i), [0, 1, 2, 3, 4, 5, 6, 7]);
});
