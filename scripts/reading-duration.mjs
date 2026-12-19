// Run with node scripts/reading-duration.mjs [bpm]. All durations are in minutes.
import { readingCapacity } from '../src/reading/duration.js';

const { bpm, chapters, totals } = readingCapacity(Number(process.argv[2] ?? 60));
const minutes = ms => +(ms/60000).toFixed(2);
console.log('Guided playing time at', bpm, 'bpm, in minutes');
console.table([...chapters, totals].map(c=>({
  levels: c.start ? c.start+'–'+c.end : 'Total',
  plays: c.min ? c.min+'–'+c.max : '',
  scores:c.pieces, arrangements:c.adapted, originals:c.original,
  once:minutes(c.once), low:minutes(c.low), high:minutes(c.high),
  withCountInLow:minutes(c.low+c.lowCountIn), withCountInHigh:minutes(c.high+c.highCountIn),
})));
