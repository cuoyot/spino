import { clockFor, pickStudy } from '../src/reading/flow.js';
import { pitchToMidi, variantsFor } from '../src/reading/studies.js';
import { tunesFor, tuneStudy } from '../src/reading/tunes.js';

// A global change of key, register or hand alone cannot earn another first read.
// Compare sounding attacks, joining ties. Keep the written duration of rests
// through the next onset and the total length of the score.
function shape(study) {
  const events = [], last = {};
  let offset = 0;
  for (const {beats, events:notes} of study.bars) {
    for (const {hand, at, dur, notes:pitches, tieIn} of notes) {
      if (tieIn) {
        for (const attack of last[hand]) attack.duration += dur;
      } else {
        last[hand] = pitches.map(pitch => ({
          start:offset + at, duration:dur, pitch:pitchToMidi(pitch)
        }));
        events.push(...last[hand]);
      }
    }
    offset += beats;
  }
  events.sort((a,b) => a.start-b.start || a.pitch-b.pitch || a.duration-b.duration);
  const base = events[0].pitch;
  return [offset, ...events.map(e => [e.start,e.duration,e.pitch-base].join(','))].join('|');
}

// Stress test variety using only the direction of the melody. Ignore
// accompaniment, rhythm and interval size. A change to a single pitch can
// change at most two adjacent directions, so mask each such pair in turn.
// The order-dependent greedy sample favours earlier levels.
const contours = new Set();
function keepContour(study, reserve=false) {
  const melody = study.bars.flatMap(b => b.events.filter(e => e.notes.length && !e.tieIn &&
    (study.level === 5 || !study.windows.R || e.hand === 'R')).map(e=>pitchToMidi(e.notes.at(-1))));
  const line = melody.slice(1).map((n,i)=>n===melody[i]?'=':n>melody[i]?'+':'-').join('');
  const keys = Array.from({length:Math.max(1,line.length-1)},(_,i)=>line.slice(0,i)+'**'+line.slice(i+2));
  if (!reserve && keys.some(key=>contours.has(key))) return false;
  keys.forEach(key=>contours.add(key));
  return true;
}

const levels = Array.from({length:20}, (_,i) => i+1);
const prints = new Set(), shapes = new Set();
for (const level of levels) {
  for (const {seed} of tunesFor(level)) {
    const study = tuneStudy(seed);
    prints.add(study.fingerprint);
    shapes.add(shape(study));
    keepContour(study,true);
  }
}

// Space seeds reproducibly, rotate variants and stop after ten full rounds
// without a new fingerprint or once four hours have been found at that level.
// This is an existence sample, never an exhaustive limit or a quality grade.
const rows = [];
for (const level of levels) {
  const variants = variantsFor(level);
  const byVariant = Object.fromEntries(variants.map(v => [v,0]));
  let contourCount = 0, contourSeconds = 0;
  let seeds = 0, distinct = 0, unique = 0, seconds = 0, idle = 0;
  const goal = 4*3600;
  while (seeds < 2400 && seconds < goal && idle < variants.length*10) {
    const variant = variants[seeds % variants.length];
    const seed = Math.imul(0x9e3779b1, level*10000 + ++seeds) >>> 0;
    const {study, fresh} = pickStudy(level, variant, prints, seed);
    idle++;
    if (!fresh || prints.has(study.fingerprint)) continue;
    prints.add(study.fingerprint);
    distinct++;
    idle = 0;
    const key = shape(study);
    if (shapes.has(key)) continue;
    shapes.add(key);
    unique++;
    byVariant[variant]++;
    const duration = clockFor(study,60).duration / 1000;
    seconds += duration;
    if (keepContour(study)) { contourCount++; contourSeconds+=duration; }
  }
  if (process.argv.includes('--variants')) console.log(level, byVariant);
  rows.push({level, seeds, distinct, unique, seconds, contourCount, contourSeconds});
}
console.table(rows);
const total = key => rows.reduce((n,row) => n + row[key],0);
console.log('Totals', {distinct:total('distinct'), unique:total('unique'), seconds:total('seconds'),
  contourCount:total('contourCount'), contourSeconds:total('contourSeconds')});
for (const hours of [30,60]) {
  const quota = hours*3600 / levels.length;
  const shortfall = rows.reduce((n,row) => n + Math.max(0,quota-row.seconds),0);
  console.log('Equal-time allocation', {hours, quotaSeconds:quota, shortfallSeconds:shortfall,
    belowQuota:rows.filter(r => r.seconds<quota).map(r=>r.level)});
}
