import { clockFor } from './flow.js';
import { tunesFor, tuneStudy } from './tunes.js';

// Scenarios for planning, never completion requirements. Repetitions include
// the first play. Count-in, listening, review time and fresh checks are separate.
const ranges = [[1,3], [3,5], [5,8], [8,10], [10,15], [10,15], [10,15]];
export function readingCapacity(bpm=60) {
  if (!Number.isFinite(bpm) || bpm<30 || bpm>160) throw new RangeError('Choose a tempo between 30 and 160 bpm.');
  const seen = new Set();
  const chapters = ranges.map(([min,max], index) => {
    const start = index*4+1;
    const items = Array.from({length:4}, (_,i) => tunesFor(start+i)).flat();
    let once = 0, countIn = 0;
    for (const item of items) {
      const study = tuneStudy(item.seed);
      if (seen.has(study.fingerprint)) throw new Error('Duplicate score: ' + item.title);
      seen.add(study.fingerprint);
      const clock = clockFor(study,bpm);
      once += clock.duration;
      countIn += clock.count*clock.pulseMs;
    }
    const original = items.filter(t => t.kind==='original').length;
    return {start, end:start+3, min, max, pieces:items.length, original, adapted:items.length-original,
      once, low:once*min, high:once*max, lowCountIn:countIn*min, highCountIn:countIn*max};
  });
  const sum = key => chapters.reduce((n,chapter)=>n+chapter[key],0);
  const totals = Object.fromEntries(['pieces','original','adapted','once','low','high','lowCountIn','highCountIn'].map(key=>[key,sum(key)]));
  return { bpm, chapters, totals };
}
