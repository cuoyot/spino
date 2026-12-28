import { harmonyVariants, harmonyIndex, introductions, harmonyBars, harmonyMeter, harmonyKey } from './harmony.js';
import { renderScore } from './notation.js';
import { pitchLabel } from './flow.js';
import { supplemental } from './lessons-terms.js';
import { signStudy } from './sign-studies.js';

// Short, original excerpts. Each bar lists the right hand, then optionally the
// left hand. A missing part is omitted, an empty pitch array is a written rest.
const hold = (note, dur, detail = {}) => ({ note, dur, ...detail });
const focus = (note, dur = 1) => hold(note, dur, { target: true });
const bar = (right, left) => ({ R: right, L: left });
const up = ['C4', 'D4', 'E4', 'D4'];
const down = ['E4', 'D4', 'C4', 'C4'];
const excerpts = {
  anchor: [bar(up), bar(['D4', 'C4', 'C4', 'D4'])],
  fa: [bar(null, ['F3', 'G3', 'A3', 'G3']), bar(null, ['G3', 'F3', 'G3', 'F3'])],
  intervals: [bar(['E4', 'G4', 'F4', 'D4']), bar(['D4', 'F4', 'E4', 'C4'])],
  rests: [bar([hold('C4', 2), hold([], 1), 'D4']), bar(['E4', 'D4', hold('C4', 2)])],
  relay: [bar(['E4', 'D4', 'C4', 'C4'], [hold([], 4)]), bar([hold([], 4)], [focus('B3'), 'A3', 'G3', 'G3'])],
  fifth: [bar(['C4', 'F4', 'E4', 'D4']), bar(['C4', 'G4', 'F4', 'E4'])],
  bass: [bar(up, [focus('C3', 4)])],
  changes: [bar(up, [hold('C3', 4)]), bar(down, [focus('G3', 4)])],
  halves: [bar(up, [focus('C3', 2), focus('G3', 2)])],
  eighths: [bar(['C4', hold('D4', .5), hold('E4', .5), 'D4', 'C4'])],
  waltz: [bar(['C4', 'D4', 'E4']), bar(['D4', hold('C4', 2)])],
  move: [bar(['E4', 'F4', 'G4', hold([], 1)]), bar([hold('A4', 1, { move: true, finger: 5 }), 'G4', 'F4', 'E4'])],
  key: [bar(['D4', 'E4', focus('F#4'), 'G4']), bar(['G4', focus('F#4'), 'E4', 'D4'])],
  minor: [bar(['A4', 'G4', focus('G#4'), 'A4']), bar(['A4', focus('G4'), 'A4', 'A4'])],
  broken: [bar([hold('E4', 2), hold('C4', 2)], [focus('C3'), 'E3', 'G3', 'E3'])],
  dyad: [bar([focus(['C4', 'E4'], 2), focus(['D4', 'F4'], 2)])],
  tie: [bar(['E4', 'D4', hold('C4', 2, { tieOut: true })]), bar([hold('C4', 2, { tieIn: true }), 'D4', 'C4'])],
  compound: [bar(['C4', 'D4', 'E4', 'G4', 'F4', 'E4'].map(note => hold(note, .5)))],
  pickup: [bar(['G4']), bar(up), bar(['E4', 'D4', 'C4'])],
  phrase: [bar(up), bar(['E4', 'D4', 'E4', 'G4']), bar(up), bar(down)],
};

export function conceptStudy(id, level, compact = false) {
  if (harmonyVariants[harmonyIndex(level)]===id){
    const [music,bass]=introductions[harmonyIndex(level)];
    const bars=harmonyBars(level,music,bass,true);
    if(compact)bars.splice(1);
    return {level,bars,meter:harmonyMeter(level),key:harmonyKey(level),beats:bars.reduce((n,b)=>n+b.beats,0)};
  }
  if (Object.hasOwn(supplemental, id)) return signStudy(supplemental[id].seed);
  if (!Object.hasOwn(excerpts, id)) return null;
  const meter = id === 'waltz' ? '3/4' : id === 'compound' ? '6/8' : '4/4';
  const passage = compact && id !== 'tie' ? excerpts[id].slice(0, 1) : excerpts[id];
  const bars = passage.map(parts => {
    const events = [];
    let beats = 0;
    for (const [hand, part] of Object.entries(parts)) {
      if (!part) continue;
      let at = 0;
      for (const value of part) {
        const { note, dur, ...extra } = typeof value === 'string' ? hold(value, 1) : value;
        events.push({ at, dur, hand, notes: [].concat(note), ...extra });
        at += dur;
      }
      beats = at;
    }
    return { events, beats };
  });
  return { level, bars, meter, key: id === 'key' ? 'G' : id === 'minor' ? 'Am' : 'C', beats: bars.reduce((n, b) => n + b.beats, 0) };
}

export function illustrate(container, item, lang, help, compact) {
  // The gallery shows the exact music opened by the practice button.
  const study = conceptStudy(item.id, item.level, item.level <= 2);
  const preferred = { halves: 'pulse', phrase: 'start' };
  const aid = help ? (preferred[item.id] || 'focus') : 'none';
  const size = compact || container.clientWidth < 355 ? 10 : container.clientWidth < 620 || item.level > 8 ? 12 : 14;
  renderScore(container, study, { aid, size, lang, noteName: pitch => pitchLabel(pitch, lang) });
  const svg = container.querySelector('svg');
  svg.setAttribute('aria-label', [item.title, help && item.tip, svg.getAttribute('aria-label')].filter(Boolean).join('. '));
  if (help && study.route) {
    const route = document.createElement('span');
    route.className = 'rp-route';
    route.textContent = study.route.join(' → ');
    container.appendChild(route);
  }
}
