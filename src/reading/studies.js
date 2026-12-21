import { classicalBySeed } from './classical-tunes.js';
import { generateHarmony, harmonyKey, harmonyMeter, harmonyStart, harmonyVariants, harmonyWindows } from './harmony.js';

// Rhythms use written quarters. A negative duration is a rest, never a skipped beat.
const lessons = [
  // Variants, minimum and maximum measures, attacks per bar and per pulse.
  [['steps'], 2, 2, 4, 1],
  [['bassClef'], 2, 2, 4, 1],
  [['range', 'third', 'thirds', 'leftThirds'], 2, 4, 4, 1],
  [['halves', 'whole', 'rests'], 2, 4, 4, 1],
  [['barRelay', 'beatRelay'], 4, 4, 4, 1],
  [['fourth', 'fifth', 'lowC'], 4, 4, 4, 1],
  [['slow', 'quarters'], 4, 4, 5, 2],
  [['changes'], 4, 4, 5, 2],
  [['repeat', 'rootFifth'], 4, 6, 6, 2],
  [['onePair', 'pairs', 'overBass'], 4, 6, 7, 3],
  [['waltz', 'waltzBass'], 4, 6, 4, 2],
  [['twoRests', 'oneRest', 'detached', 'leftShift', 'overPedal', 'unmarked', 'return'], 4, 4, 5, 2],
  [['sharp', 'flat', 'sharpBass', 'flatBass'], 4, 6, 6, 2],
  [['natural', 'leadingTone'], 4, 6, 6, 2],
  [['tonic', 'dominant', 'subdominant'], 4, 8, 8, 2],
  [['third', 'fifth', 'heldDyad'], 4, 8, 8, 3],
  [['dotted', 'beatTie', 'barTie'], 4, 8, 7, 3],
  [['groups', 'compoundBass'], 4, 8, 8, 4],
  [['pickup', 'syncopation'], 6, 8, 8, 3],
  [['march', 'dance'], 8, 12, 8, 3],
  ...harmonyVariants.map((variant,i)=>[[variant],i<4?4:8,i<4?12:i<7?24:32,10,4]),
];
export const readingLevelCount = lessons.length;

export function variantsFor(level) {
  if (!Number.isInteger(level) || !lessons[level - 1]) throw new RangeError('Unknown reading level');
  return lessons[level - 1][0].slice();
}

export function lengthRange(level) {
  variantsFor(level);
  return lessons[level - 1].slice(1, 3);
}

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const quarters = [1, 1, 1, 1];
const treble = ['C4', 'D4', 'E4', 'F4', 'G4'];
const bass = ['C3', 'D3', 'E3', 'F3', 'G3'];
const upperBass = ['F3', 'G3', 'A3', 'B3', 'C4'];
const lowTreble = treble.slice(0, 3);
const bounds = pitches => [pitches[0], pitches.at(-1)];
const degree = pitch => 7 * Number(pitch.at(-1)) + 'CDEFGAB'.indexOf(pitch[0]);

// Mulberry32 keeps the written score stable across devices for a given seed.
function chooser(seed) {
  return items => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return items[Math.floor(((x ^ (x >>> 14)) >>> 0) * items.length / 4294967296)];
  };
}

// Work backwards from the anchors. A note is eligible only if it can still
// reach the next landmark by the prescribed steps, skips and repetitions.
function contour(pick, count, size, { anchors = {}, jumps = {}, max = 1 } = {}) {
  const keys = range(size, i => i);
  const links = (a, b, i) => jumps[i] == null ? Math.abs(a - b) <= max : Math.abs(a - b) === jumps[i];
  const choices = [];
  for (let i = count - 1; i >= 0; i--) {
    choices[i] = keys.filter(k => (anchors[i] == null || k === anchors[i]) &&
      (i === count - 1 || choices[i + 1].some(next => links(k, next, i + 1))));
    if (!choices[i].length) throw new RangeError('Unreachable reading phrase');
  }
  const notes = [];
  for (let i = 0; i < count; i++) {
    const allowed = choices[i].filter(k => !i || links(notes[i - 1], k, i));
    const moving = allowed.filter(k => k !== notes[i - 1]);
    notes.push(pick(moving.length && (notes[i - 2] === notes[i - 1] || pick([true, true, false])) ? moving : allowed));
  }
  return notes;
}

function add(bar, hand, at, dur, notes, fields = {}) {
  const event = { at, dur, hand, notes: Array.isArray(notes) ? notes : [notes], ...fields };
  bar.events.push(event);
  return event;
}

function melody(bars, hand, pitches, rhythms, pick, plan = {}) {
  const keys = contour(pick, rhythms.flat().filter(d => d > 0).length, pitches.length, plan);
  const attacks = [];
  rhythms.forEach((rhythm, i) => {
    let at = 0;
    for (const dur of rhythm) {
      const note = dur < 0 ? [] : pitches[keys[attacks.length]];
      const event = add(bars[i], hand, at, Math.abs(dur), note);
      if (dur > 0) attacks.push(event);
      at += Math.abs(dur);
    }
  });
  return attacks;
}

function focus(...events) {
  for (const event of events) event.target = true;
}

function firstNotes({ bars, windows, level, variant }, pick) {
  const count = bars.length;
  const hand = (level === 2 || variant === 'leftThirds' || variant === 'lowC') ? 'L' : 'R';
  const position = hand === 'R' ? treble : variant === 'lowC' ? bass : upperBass;
  const pitches = level <= 2 ? position.slice(0, 3) : position;
  windows[hand] = bounds(pitches);
  const rhythm = range(count, () => quarters);
  const anchors = {}, jumps = {};
  if (level <= 2) {
    // At least one repeated key and steps in both directions. The starting
    // note is free, even on the first bass-clef task.
    const apex = pick([2, 3, 4]);
    const a = level === 2 ? 0 : pick([0, 2]);
    anchors[apex - 1] = anchors[apex + 1] = a;
    anchors[apex] = 1;
    jumps[pick([1, 6, 7])] = 0;
  } else if (level === 3) {
    if (variant === 'range') {
      anchors[1] = pick([0, 4]);
      anchors[4 * count - 2] = 4 - anchors[1];
    } else {
      jumps[pick([1, 2, 3])] = 2;
      if (variant !== 'third') jumps[pick([5, 6, 7])] = 2;
    }
  } else if (level === 4) {
    const pattern = variant === 'whole' ? [4] : variant === 'rests' ? pick([[1, -1, 1, 1], [1, 1, -1, 1]]) : pick([[2, 1, 1], [1, 1, 2]]);
    for (let i = 0; i < count; i++) rhythm[i] = i % 2 ? pick([[1, 1, 2], quarters]) : pattern;
  } else {
    if (variant === 'lowC') {
      anchors[2] = anchors[11] = 0;
    } else {
      jumps[pick([1, 2, 3])] = jumps[pick([9, 10, 11])] = variant === 'fourth' ? 3 : 4;
    }
  }
  const attacks = melody(bars, hand, pitches, rhythm, pick, { anchors, jumps });
  if (level <= 2) focus(attacks[0], attacks.find((_, i) => jumps[i] === 0));
  else if (level === 4) {
    for (const bar of bars) {
      const index = bar.events.findIndex(e => !e.notes.length);
      const event = index >= 0 ? bar.events[index + 1] : variant !== 'rests' && bar.events.find(e => e.dur === (variant === 'whole' ? 4 : 2));
      if (event) focus(event);
    }
  } else for (const index of Object.keys({ ...jumps, ...anchors })) focus(attacks[index]);
}

function relay({ bars, variant, windows }, pick) {
  windows.R = bounds(treble);
  windows.L = ['E3', 'B3'];
  const first = pick(['R', 'L']);
  const other = first === 'R' ? 'L' : 'R';
  const split = variant === 'beatRelay';
  for (const hand of ['R', 'L']) {
    const part = !split ? (hand === first ? [quarters, [-4], [-4], quarters] : [[-4], quarters, quarters, [-4]])
      : (hand === first ? [quarters, [1, 1, -2], [-2, 1, 1], quarters] : [[-4], [-2, 1, 1], [1, 1, -2], [-4]]);
    const pitches = hand === 'R' ? lowTreble : ['G3', 'A3', 'B3'];
    const a = hand === 'R' ? 0 : 2;
    const end = split ? 6 : 4;
    const anchors = hand === other ? { 0: a, [15 - end * 2]: a } : { [end - 1]: a, [end]: a };
    const attacks = melody(bars, hand, pitches, part, pick, { anchors });
    focus(attacks[hand === other ? 0 : end]);
  }
}

function accompaniment({ bars, level, windows, variant }, pick) {
  const n = bars.length;
  const waltz = level === 11;
  const hasBass = level < 10 || variant === 'overBass' || variant === 'waltzBass';
  const pitches = level < 10 ? lowTreble : treble;
  windows.R = bounds(pitches);
  if (hasBass) windows.L = bounds(bass);
  const pairBars = new Set([pick([0, 1])]);
  if (variant !== 'onePair') pairBars.add(pick([2, 3]));
  const patterns = range(n, i => {
    if (level === 10 && pairBars.has(i)) {
      const pattern = quarters.slice();
      pattern.splice(pick([0, 1, 2]), 1, 0.5, 0.5);
      return pattern;
    }
    if (waltz) return pick([[1, 1, 1], [1, 2], [2, 1]]);
    return variant === 'slow' ? [2, 2] : quarters;
  });
  const root = pick(['G3', 'C3']);
  const change = pick([2, 1]);
  const back = change === 2 ? 3 : pick([2, 3]);
  const bassLine = bars.map((_, i) => {
    if (level !== 8) return 'C3';
    if (i < change || i >= back) return root;
    return root === 'C3' ? 'G3' : 'C3';
  });
  const anchors = { [patterns.flat().length - 1]: bassLine.at(-1) === 'C3' ? 0 : 1 };
  // Frame the bass change with a consonant downbeat, retaining passing
  // tones on the intervening beats.
  if (level === 8) bassLine.forEach((p, i) => { anchors[4 * i] = p === 'C3' ? pick([0, 2]) : 1; });
  const a = melody(bars, 'R', pitches, patterns, pick, { anchors });
  if (level === 10) a.forEach((e, i) => {
    if (e.dur === 0.5 && Number.isInteger(e.at)) focus(e, a[i + 1], a[i + 2]);
  });
  bars.forEach((bar, i) => {
    if (waltz && i) focus(bar.events[0]);
    if (!hasBass) return;
    if (level === 9) {
      add(bar, 'L', 0, 2, 'C3');
      focus(add(bar, 'L', 2, 2, variant === 'repeat' ? 'C3' : 'G3'));
    } else {
      const low = add(bar, 'L', 0, bar.beats, bassLine[i]);
      if (level === 7 || (level === 8 && (i === change || i === back))) focus(low);
    }
  });
}

export function pitchToMidi(pitch) {
  const match = /^([A-G])([#b]?)([0-8])$/.exec(pitch);
  if (!match) throw new RangeError('Invalid reading pitch');
  const [, letter, accidental, octave] = match;
  const chromatic = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return (Number(octave) + 1) * 12 + chromatic[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
}

// A relocation has both a departure and a landing. The first new pitch is
// beyond the previous hand window. Its two successors stay in the new one.
function positionPiece(study, pick) {
  const { level, variant, windows, bars, moves } = study;
  const finalPiece = level === 20;
  const hand = variant === 'leftShift' ? 'L' : 'R';
  const up = hand === 'R' && !(['unmarked', 'overPedal'].includes(variant) && pick([true, false]));
  const keys = hand === 'L' ? [...bass, 'A3'] : [...treble, 'A4'];
  let position = keys.slice(up ? 0 : 1, up ? 5 : 6);
  windows[hand] = bounds(position);
  const barBeats = bars[0].beats;
  const shift = finalPiece ? Math.floor(bars.length / 2) : pick(variant === 'return' ? [1] : [1, 2, 3]);
  const changes = variant === 'return' ? [shift, 3] : [shift];
  const rest = variant === 'twoRests' ? 2 : variant === 'detached' ? 0 : 1;
  let previous;
  let first = 0;
  for (const [section, stop] of [...changes, bars.length].entries()) {
    const part = bars.slice(first, stop);
    const last = stop === bars.length;
    const ascending = section % 2 === 0 ? up : !up;
    const patterns = part.map((_, i) => {
      const row = range(barBeats, () => 1);
      if (!last && i === part.length - 1) {
        row.fill(-1, row.length - rest);
      } else if (finalPiece && last && i === part.length - 1) {
        return barBeats === 4 ? [1, 1, 2] : [1, 2];
      } else if (finalPiece && i % 2 && i > 0) {
        row.splice(1, 1, 0.5, 0.5);
      }
      return row;
    });
    const length = patterns.flat().filter(x => x > 0).length;
    const anchors = {};
    if (!last) anchors[length - 1] = ascending ? 4 : 0;
    if (section) {
      anchors[0] = ascending ? 0 : 4;
      anchors[1] = ascending ? 1 : 3;
      anchors[2] = 2;
    }
    if (finalPiece) {
      // The second phrase answers the opening three-note motif one step higher.
      if (last) anchors[length - 1] = 0;
      else Object.assign(anchors, { 0: 4, 1: 3, 2: 2 });
    }
    const attacks = melody(part, hand, position, patterns, pick, { anchors, max: finalPiece ? 2 : 1 });
    if (finalPiece) attacks[0].dynamic = section ? 'f' : 'p';
    if (section) {
      const to = bounds(position);
      const finger = (ascending === (hand === 'L')) ? 5 : 1;
      const at = first * barBeats;
      const from = moves.at(-1)?.to ?? windows[hand];
      const move = {
        hand, from, to, distance: degree(to[0]) - degree(from[0]),
        prepare: at - rest - 1, travel: rest, at, finger, note: attacks[0].notes[0],
        following: attacks.slice(1, 3).map(e => e.notes[0]), unmarked: variant === 'unmarked',
      };
      moves.push(move);
      if (!rest) previous.detached = true;
      Object.assign(attacks[0], { move: true, to, finger, target: true });
    }
    previous = attacks.at(-1);
    position = keys.slice(ascending ? 1 : 0, ascending ? 6 : 5);
    first = stop;
  }
  if (finalPiece || variant === 'overPedal') {
    windows.L = bounds(bass);
    bars.forEach((bar, i) => {
      const root = finalPiece && i >= shift ? 'D3' : 'C3';
      if (variant === 'march') {
        add(bar, 'L', 0, 2, root);
        add(bar, 'L', 2, 2, i % 2 ? 'G3' : root);
      } else add(bar, 'L', 0, barBeats, root);
    });
  }
}

function tonalPiece({ bars, variant, windows, key }, pick) {
  const pitches = key === 'G' ? ['D4', 'E4', 'F#4', 'G4', 'A4']
    : key === 'F' ? ['F4', 'G4', 'A4', 'Bb4', 'C5'] : ['E4', 'F4', 'G4', 'A4', 'B4'];
  const raised = variant === 'leadingTone';
  const tonal = key === 'F' ? 3 : 2;
  const anchors = {};
  const plans = [pick([0, 1]), bars.length - 2];
  windows.R = bounds(pitches);
  const bassNote = key === 'G' ? 'G3' : 'F3';
  if (variant.endsWith('Bass')) windows.L = [bassNote, 'C4'];
  for (const i of plans) {
    const offset = i * 4 + pick([0, 1, 2]);
    anchors[offset] = tonal;
    anchors[offset + 1] = key === 'F' ? 2 : 3;
    if (raised) anchors[(i + 1) * 4] = 2; // The following bar resets to G natural.
  }
  anchors[bars.length * 4 - 1] = key === 'F' ? 0 : 3;
  melody(bars, 'R', pitches, bars.map(() => quarters), pick, { anchors, max: 2 });
  bars.forEach((bar, i) => {
    if (windows.L) add(bar, 'L', 0, 4, bassNote);
    if (!plans.includes(i)) return;
    if (raised) {
      // Only raise the G immediately before its resolution. There must be
      // no unmarked G natural later in this same measure.
      const j = bar.events.findIndex((e, k) => e.notes[0] === 'G4' && bar.events[k + 1]?.notes[0] === 'A4');
      const leading = bar.events[j];
      leading.notes = ['G#4'];
      for (const e of bar.events.slice(j + 1)) if (e.notes[0] === 'G4') e.notes = ['A4'];
      focus(leading, bar.events[j + 1]);
    } else {
      focus(bar.events.find(e => e.notes[0] === pitches[tonal]));
    }
  });
}

function harmony({ level, variant, windows, bars }, pick) {
  if (level === 15) {
    // Teach each root in its own position before combining harmonies.
    const chord = {
      tonic: ['C3', 'E3', 'G3'],
      dominant: ['G3', 'B3', 'D4'],
      subdominant: ['F3', 'A3', 'C4'],
    }[variant];
    const notes = chord.map(pitch => pitch[0] + (Number(pitch.at(-1)) + 1));
    windows.L = bounds(chord);
    windows.R = bounds(notes);
    const rhythms = bars.map(() => pick([[2, 2], [1, 1, 2], [2, 1, 1]]));
    const attacks = melody(bars, 'R', notes, rhythms, pick, { anchors: { [rhythms.flat().length - 1]: 0 } });
    focus(attacks[0]);
    for (const bar of bars) {
      const shape = pick([[0, 1, 2, 1], [0, 2, 1, 2]]);
      shape.forEach((index, i) => {
        const e = add(bar, 'L', i, 1, chord[index]);
        if (i === 2) focus(e);
      });
    }
    return;
  }
  windows.R = bounds(treble);
  const held = variant === 'heldDyad';
  if (held) windows.L = bounds(bass);
  const anchor = pick([0, 1]);
  const extent = variant === 'fifth' ? 4 : 2;
  const anchors = {};
  if (!held) for (let i = anchor; i < bars.length; i += 2) anchors[4 * i] = extent === 4 ? 0 : pick([0, 1, 2]);
  melody(bars, 'R', treble, bars.map(() => quarters), pick, { anchors });
  bars.forEach((bar, i) => {
    if (held) focus(add(bar, 'L', 0, 4, ['C3', pick(['E3', 'G3'])]));
    else if (i % 2 === anchor) {
      const event = bar.events[0];
      event.notes.push(treble[anchors[i * 4] + extent]);
      focus(event);
    }
  });
}

function longerRhythms({ bars, windows, variant }, pick) {
  windows.R = bounds(lowTreble);
  const active = pick([0, 1]);
  const rhythms = bars.map((_, i) => {
    if (i % 2 !== active) return quarters;
    if (variant === 'dotted') return [1.5, 0.5, 1, 1];
    if (variant === 'beatTie') return [0.5, 0.5, 0.5, 0.5, 1, 1];
    return quarters;
  });
  melody(bars, 'R', lowTreble, rhythms, pick);
  bars.forEach((bar, i) => {
    if (i % 2 !== active) return;
    if (variant === 'dotted') {
      bar.events[1].notes = bar.events[0].notes.slice();
      focus(bar.events[0], bar.events[1]);
    } else {
      const outgoing = variant === 'beatTie' ? bar.events[1] : bar.events.at(-1);
      const incoming = variant === 'beatTie' ? bar.events[2] : bars[i + 1]?.events[0];
      if (!incoming) return;
      outgoing.tieOut = incoming.tieIn = true;
      incoming.notes = outgoing.notes.slice();
      focus(outgoing);
    }
  });
}

function compound({ bars, windows, variant }, pick) {
  windows.R = bounds(treble);
  if (variant === 'compoundBass') windows.L = bounds(bass);
  const group = () => pick([[0.5, 0.5, 0.5], [1, 0.5], [0.5, 1], [1.5]]);
  const rhythms = bars.map((_, i) => [...(i === 0 ? [0.5, 0.5, 0.5] : group()), ...group()]);
  melody(bars, 'R', treble, rhythms, pick);
  bars.forEach((bar, i) => {
    focus(bar.events.find(e => e.at === 1.5));
    if (windows.L) {
      add(bar, 'L', 0, 1.5, 'C3');
      add(bar, 'L', 1.5, 1.5, i % 2 ? 'G3' : 'C3');
    }
  });
}

function offBeat({ bars, windows, variant }, pick) {
  windows.R = bounds(treble);
  windows.L = bounds(bass);
  const pickup = variant === 'pickup';
  const active = pick([0, 1]);
  const rhythms = bars.map((bar, i) => {
    if (pickup) return range(bar.beats, () => 1);
    return i % 2 === active ? [1, 0.5, 0.5, 0.5, 0.5, 1] : quarters;
  });
  melody(bars, 'R', treble, rhythms, pick);
  bars.forEach((bar, i) => {
    if (pickup && i === 0) {
      focus(bar.events[0], bars[1].events[0]);
      add(bar, 'L', 0, 1, []);
    } else {
      if (!pickup && i % 2 === active) {
        const out = bar.events[2], incoming = bar.events[3];
        out.tieOut = incoming.tieIn = true;
        incoming.notes = out.notes.slice();
        focus(out);
      }
      add(bar, 'L', 0, bar.beats, 'C3');
    }
  });
}

// Fingerprint the music, not the seed, size, lesson labels or hints. A different
// exercise configuration must not turn a familiar score into an unseen one.
export function studyFingerprint(study) {
  const song = [study.meter, study.key, study.bars.map(({ beats, events }) =>
    [beats, events.map(e => [e.hand, e.at, e.dur, e.notes, !!e.tieIn])])];
  let a = 2166136261, b = 5381;
  for (const character of JSON.stringify(song)) {
    const n = character.charCodeAt(0);
    a = Math.imul(a ^ n, 16777619);
    b = Math.imul(b, 33) ^ n;
  }
  return [a, b].map(k => (k >>> 0).toString(36).padStart(7, '0')).join('');
}

function check(valid, reason) {
  if (!valid) throw new RangeError('Invalid reading study: ' + reason);
}

function signature(level, variant) {
  if(level>=harmonyStart)return {meter:harmonyMeter(level),key:harmonyKey(level)};
  const meter = level === 18 ? '6/8' : level === 11 || variant === 'dance' ? '3/4' : '4/4';
  const key = level === 13 ? variant.startsWith('sharp') ? 'G' : 'F' : level === 14 ? 'Am' : 'C';
  return { meter, key };
}

function checkWindows(windows) {
  for (const [low, high] of Object.values(windows)) {
    check(degree(low) <= degree(high) && degree(high) - degree(low) <= 4, 'hand span');
  }
  if (windows.L && windows.R) check(degree(windows.L[1]) < degree(windows.R[0]), 'shared hand window');
}

function checkMove(study, event, moveIndex, start, active, last) {
  const { hand, notes } = event;
  const move = study.moves[moveIndex];
  check([12, 20].includes(study.level) && move && event.target && notes.length === 1, 'unexpected relocation');
  check(move.at === start + event.at && move.hand === hand && move.note === notes[0] &&
    move.to.join() === event.to.join() && move.from.join() === active[hand].join(), 'relocation plan');
  check(Math.abs(move.distance) === 1 && move.to.every((p, i) => degree(p) - degree(move.from[i]) === move.distance), 'travel distance');
  check(last && last.start === move.prepare && move.at - last.end === move.travel &&
    (move.travel > 0 || last.detached), 'release before relocation');
  check((move.distance > 0 ? degree(notes[0]) > degree(move.from[1]) : degree(notes[0]) < degree(move.from[0])) &&
    move.finger === event.finger, 'landing');
  active[hand] = move.to;
  checkWindows(active);
}

// Earlier notebook recipes use 32-bit seeds. Keep their two-bar scores intact.
export const extendedSeed = 2 ** 32;
const extended = (level,seed)=>level<=2 && seed>=extendedSeed && seed<2*extendedSeed;

export function validateStudy(study) {
  const { bars, level, meter, variant, moves } = study;
  check(variantsFor(level).includes(variant), 'variant');
  const arrangement = classicalBySeed.get(study.seed);
  if(arrangement)check(arrangement.level===level && arrangement.variant===variant,'arrangement level');
  const expected = arrangement || signature(level, variant);
  check(meter === (expected.meter ?? '4/4') && study.key === expected.key, 'signature');
  const [, min, max, barLimit, pulseLimit] = lessons[level - 1];
  const positionStudy = study.position != null;
  if(arrangement)check(bars.length===arrangement.measures && !positionStudy,'arrangement length');
  else if(positionStudy){
    check(level<=6 && [1,2,3].includes(study.position) && study.seed===-(8000+level*100+study.position), 'position study');
    check(bars.length===8,'position study length');
  }else if(extended(level,study.seed))check(bars.length===4,'independent length');
  else check(bars.length >= min && bars.length <= max, 'length');
  const positions = { ...study.windows };
  const harmony = level>=harmonyStart;
  if(harmony){
    // Multi-position music bounds each hand's register separately from
    // the span needed at any one attack. Never stretch across the register.
    const registers=arrangement?.windows ?? harmonyWindows(level);
    check(Object.keys(positions).length===Object.keys(registers).length &&
      Object.entries(registers).every(([hand,notes])=>positions[hand]?.join()===notes.join()), 'registers');
  }else checkWindows(positions);
  const last = {}, previous = {}, after = {};
  const beat = meter === '6/8' ? 1.5 : 1;
  let start = 0, moveIndex = 0, targets = 0, bassChanges = 0;
  let previousBass = null;
  const ordinary = meter === '4/4' ? 4 : 3;
  const allowedPitches = study.key === 'Am' ? ['G#4'] : study.key === 'G' ? ['F#4'] : study.key === 'F' ? ['Bb4'] : [];
  bars.forEach((bar, i) => {
    const length = variant === 'pickup' && i === 0 ? 1 : variant === 'pickup' && i === bars.length - 1 ? 3 : ordinary;
    check(bar.beats === length, 'bar length');
    if (level === 7 || level === 8) {
      const bassVoice = bar.events.filter(e => e.hand === 'L');
      const low = bassVoice[0];
      check(bassVoice.length === 1 && low.dur === 4 && low.notes.length === 1 && !low.tieIn, 'sustained bass');
      const pitch = low.notes[0];
      check(pitch === 'C3' || (level === 8 && pitch === 'G3'), 'bass pitch');
      if (level === 8) {
        const changed = i > 0 && pitch !== previousBass;
        check(changed === !!low.target, 'bass change target');
        if (changed) bassChanges++;
        previousBass = pitch;
      }
    }
    const time = { R: 0, L: 0 };
    const attacks = [0, 0, 0, 0];
    for (const e of bar.events) {
      const { hand, at, dur, notes } = e;
      check(positions[hand] && at === time[hand] && [0.5, 1, 1.5, 2, 3, 4].includes(dur) && at + dur <= bar.beats, 'voice timing');
      time[hand] += dur;
      if(harmony){
        if(!notes.length)check(arrangement && !e.target,'unexpected rest');
        else check(notes.length<=3 && notes.every((p,j)=>!j||pitchToMidi(p)>pitchToMidi(notes[j-1])) &&
          degree(notes.at(-1))-degree(notes[0])<=(arrangement?6:5), 'chord span');
        check(level>22 || notes.length===3,'triad');
      }else check(notes.length <= 1 || (level === 16 && notes.length === 2 && notes[0] !== notes[1]), 'texture');
      if (level <= 3 || level === 6) check(dur === 1 && notes.length === 1, 'quarter-note melody');
      if (level <= 2) check(hand === (level === 1 ? 'R' : 'L') &&
        (positionStudy ? degree(positions[hand][1])-degree(positions[hand][0])===2 : (level === 1 ? lowTreble : upperBass.slice(0, 3)).includes(notes[0])), 'initial position');
      if (e.tieIn || e.tieOut) check((arrangement && variant==='unfold') || ['beatTie', 'barTie', 'syncopation'].includes(variant), 'unexpected tie');
      check(!!e.tieIn === !!previous[hand]?.tieOut && (!e.tieIn || (notes.length && notes.join() === previous[hand].notes.join())), 'tie');
      previous[hand] = e;
      if (e.move) {
        check(!after[hand]?.length, 'unfinished move');
        checkMove(study, e, moveIndex, start, positions, last[hand]);
        after[hand] = moves[moveIndex++].following.slice();
        check(after[hand].length >= 2, 'missing follow-through');
      } else if (after[hand]?.length) check(notes[0] === after[hand].shift(), 'follow-through');
      const [low, high] = positions[hand];
      for (const p of notes) {
        if(arrangement)check(/^[A-G][2-5]$/.test(p)||arrangement.accidentals.includes(p),'arrangement spelling');
        else if(harmony)check(/^[A-G]#?[2-5]$/.test(p)&&(!p.includes('#')||level===27&&p[0]==='F'),'chord spelling');
        else check(/^[A-G][#b]?[34]$|^[CD]5$/.test(p) && (p.length === 2 || allowedPitches.includes(p)), 'spelling');
        if (study.key === 'G' && p[0] === 'F') check(harmony ? p.startsWith('F#') : p === 'F#4', 'sharp missing');
        if (study.key === 'F' && p[0] === 'B') check(p === 'Bb4', 'flat missing');
        if (variant === 'natural') check(p !== 'G#4', 'unexpected leading tone');
        check(degree(p) >= degree(low) && degree(p) <= degree(high), 'unplanned hand movement');
      }
      if (e.target) {
        check(notes.length && !e.tieIn, 'target must be an attack');
        targets++;
      }
      if (notes.length && !e.tieIn) {
        const limit = arrangement ? 9 : harmony ? 7 : level <= 2 || level === 7 && hand === 'R' || level === 8 && hand === 'R' ? 1
          : level === 6 && variant === 'fourth' ? 3 : level < 6 ? 2 : 4;
        if (last[hand]) check(Math.abs(degree(notes[0]) - degree(last[hand].note)) <= limit, 'unplanned interval');
        last[hand] = { start: start + at, end: start + at + dur, note: notes[0], detached: e.detached };
        attacks[Math.floor(at / beat)] += notes.length;
      }
    }
    for (const hand of Object.keys(positions)) check(time[hand] === bar.beats, 'unfilled voice');
    check(Math.max(...attacks) <= pulseLimit && attacks.reduce((a, b) => a + b) <= (arrangement ? 12 : barLimit), 'density');
    start += bar.beats;
  });
  if (level === 8) check(bassChanges === 2 && targets === 2, 'two bass changes');
  check(start === study.beats && Object.values(previous).every(e => !e.tieOut), 'unfinished phrase');
  check(moveIndex === moves.length && Object.values(after).every(notes => !notes.length), 'missing relocation');
  check(moveIndex === (variant === 'return' ? 2 : [12, 20].includes(level) ? 1 : 0), 'relocation count');
  check(targets > 0, 'missing target');
  return true;
}

export function generateStudy(level, seed, options = {}) {
  const variants = variantsFor(level);
  const variant = options.variant ?? variants[0];
  const defaultCount = level>=harmonyStart?8:extended(level,seed)?4:level < 3 ? 2 : level < 15 ? 4 : level < 20 ? 6 : variant === 'dance' ? 10 : 8;
  const count = options.bars ?? defaultCount;
  if (!Number.isSafeInteger(seed)) throw new RangeError('Invalid reading seed');
  if (!variants.includes(variant)) throw new RangeError('Unknown reading variant');
  if (!Number.isInteger(count) || count < lessons[level - 1][1] || count > (extended(level,seed)?4:lessons[level - 1][2])) throw new RangeError('Invalid reading length');
  const { meter, key } = signature(level, variant);
  const bars = range(count, i => {
    const beats = variant === 'pickup' && i === 0 ? 1 : variant === 'pickup' && i === count - 1 ? 3 : meter === '4/4' ? 4 : 3;
    return { beats, events: [] };
  });
  const study = { version: 1, level, seed, variant, meter, key, windows: {}, moves: [], bars, beats: bars.reduce((total, b) => total + b.beats, 0) };
  const pick = chooser(seed);
  if (level>=harmonyStart) generateHarmony(study,pick);
  else if (level === 5) relay(study, pick);
  else if (level <= 6) firstNotes(study, pick);
  else if (level <= 11) accompaniment(study, pick);
  else if (level === 12 || level === 20) positionPiece(study, pick);
  else if (level <= 14) tonalPiece(study, pick);
  else if (level <= 16) harmony(study, pick);
  else if (level === 17) longerRhythms(study, pick);
  else if (level === 18) compound(study, pick);
  else offBeat(study, pick);
  for (const bar of bars) bar.events.sort((a, b) => a.at - b.at || (a.hand === 'R' ? -1 : 1));
  validateStudy(study);
  study.fingerprint = studyFingerprint(study);
  return study;
}
