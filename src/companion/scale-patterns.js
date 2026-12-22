// Each pattern occupies whole 4/4 bars. Repeat the turning point so that
// the descending fingering mirrors the ascent, including across chunks.
const gaps = { thirds:2, fourths:3, fifths:4, sixths:5 };
export const SCALE_PATTERNS = ['scale', ...Object.keys(gaps), 'arpeggios', 'cycle'];
export const SCALE_AIDS = ['none','fingers','names','intervals','pulse','startNote','focus'];

function ascent(pattern) {
  if (pattern === 'scale') return Array.from({length:8},(_,degree)=>({degree}));
  if (pattern === 'arpeggios') return [0,2,4,7].map((degree,i)=>({degree, treble:[1,2,3,5][i], bass:[5,3,2,1][i]}));
  const gap = gaps[pattern];
  // Broken diatonic intervals, played in successive five-finger positions.
  const positions = Math.max(1,5-gap);
  return Array.from({length:8-gap},(_,base)=>[0,gap].map(offset=>{
    const treble = Math.min(5,1 + base % positions + offset);
    return {degree:base+offset, treble, bass:6-treble, position:Math.floor(base/positions)};
  })).flat();
}

const patterns = new Map();
for (const pattern of SCALE_PATTERNS.slice(0,-1)) {
  const up = ascent(pattern);
  patterns.set(pattern,[...up,...up.slice().reverse()].map(step=>({...step,pattern})));
}
// Count complete up-and-down runs, independently of page and chunk boundaries.
export const SCALE_REPEATS = 4;
const cycle = [];
for (const phrase of patterns.values()) {
  for (let run=1;run<=SCALE_REPEATS;run++) {
    for (const step of phrase) cycle.push({...step,run});
  }
}
patterns.set('cycle',cycle);

export function scaleStep(pattern = 'cycle',beat) {
  const sequence = patterns.get(pattern) ?? patterns.get('scale');
  return sequence[((beat % sequence.length) + sequence.length) % sequence.length];
}
