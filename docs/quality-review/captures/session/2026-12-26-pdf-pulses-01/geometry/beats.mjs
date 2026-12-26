// Manually marked first events at the main beats on page 1, system 1.
// The ordinal counts printed intervals from the left, including pickups.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { scanPulsePage } from '../../../../../../src/companion/pdf-pulse-scan.js';
import { mapPulsePage } from '../../../../../../src/companion/pdf-pulse-map.js';

const checks = [
  ['BWV-117a', 1, [345, 490, 621]],
  ['BWV-510', 2, [446, 518]],
  ['BWV-512', 2, [406, 485, 572, 640]],
  ['bwv1010', 1, [372, 520]],
  ['cellosuite3', 1, [326, 454, 601]],
  ['chopin-op-10-09-wfi', 1, [372, 569]],
  ['TroisNouvellesEtudes_Chopin_n1', 1, [381, 478]],
  ['10-02-i', 1, [320, 498, 649, 821]],
  ['chp-10-05', 1, [409, 601]],
  ['KV309_1', 3, [838, 927, 1029, 1118]],
];

const manifest = JSON.parse(readFileSync(new URL('scores.json', import.meta.url)));
const tolerance = 7;
let total = 0, matched = 0, complete = 0;
for (const [name, ordinal, expected] of checks) {
  const score = manifest.find(item => item.file === name + '.pdf');
  const pdf = join(process.argv[2], score.file);
  if (createHash('sha256').update(readFileSync(pdf)).digest('hex') !== score.sha256) throw Error(score.file);
  const pgm = execFileSync('pdftoppm', ['-gray', '-scale-to-x', '1660', '-scale-to-y', '-1',
    '-f', '1', '-l', '1', '-singlefile', pdf], { maxBuffer: 8 * 1024 * 1024 });
  const [header, rows] = pgm.toString('ascii', 0, 40).match(/^P5\s+1660\s+(\d+)\s+255\s/);
  const ink = pgm.subarray(header.length).map(pixel => Number(pixel < 180));
  const scan = scanPulsePage({ width: 1660, height: Number(rows), ink });
  const selected = mapPulsePage(scan).beats.filter(point => point.number === ordinal);
  const predicted = selected.map(point => point.x * 1660);
  const valid = selected.length === expected.length &&
    selected.every(point => point.signature === score.opening && !point.estimated);
  const hits = expected.filter((x, i) => valid && Math.abs(predicted[i] - x) <= tolerance).length;
  console.log(name, ordinal, expected.join(','), predicted.map(x => x.toFixed(1)).join(','), hits + '/' + expected.length);
  total += expected.length;
  matched += hits;
  if (hits === expected.length) complete++;
}
console.log(matched + '/' + total, 'beats and', complete + '/' + checks.length, 'complete bars within tolerance');
