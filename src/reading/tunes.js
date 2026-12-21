import { classicalTunes } from './classical-tunes.js';
import { harmonicTunes, harmonyBars, harmonyKey, harmonyMeter, harmonyWindows } from './harmony.js';
import { studyFingerprint, validateStudy, pitchToMidi } from './studies.js';
import { translations } from './lessons-terms.js';
import { tunes as coreTunes } from './tunes-library.js';
import { researchTunes } from './tunes-research.js';

import { positionStudies } from './position-studies.js';

const tunes = [...coreTunes, ...researchTunes, ...positionStudies, ...harmonicTunes, ...classicalTunes];

// Seeds below zero are permanent notebook references. Never select by array
// position or translation. Publish a new seed if the written music changes.
const bySeed = new Map(tunes.map(tune => [tune.seed, tune]));
export function tunesFor(level, lang = 'en') {
  return tunes.filter(t => t.level === level).map(({seed, title, variant, kind, position}) =>
    ({seed, title:translations(title, lang), variant, kind, ...(position?{position}:{})}));
}

export function tuneTitle(seed, lang = 'en') {
  return translations(bySeed.get(seed)?.title, lang) || '';
}

function addVoice(study, hand, voice) {
  const part = voice.split('|');
  if (part.length !== study.bars.length) throw new RangeError('Unequal voice lengths');
  let tied = false;
  part.forEach((text, i) => {
    let at = 0;
    for (const token of text.trim().split(/\s+/)) {
      const match = /^(-|(?:[A-G][#b]?[,']?){1,3})(?::(0\.5|1|1\.5|[234]))?(\*?)(~?)$/.exec(token);
      if (!match) throw new RangeError('Invalid tune event ' + token);
      const [, pitches, duration, target, tieOut] = match;
      const notes = [...pitches.matchAll(/([A-G][#b]?)([,']?)/g)].map(([,note,octave]) =>
        note + ((hand === 'R' ? 4 : 3) + (octave==="'"?1:octave===','?-1:0)));
      const event = {hand, at, dur:Number(duration || 1), notes};
      if (target) event.target = true;
      if (tied) event.tieIn = true;
      if (tieOut) event.tieOut = true;
      tied = !!tieOut;
      study.bars[i].events.push(event);
      at += event.dur;
    }
  });
}

// Planned shifts only. The landing starts a bar. Its finger, destination,
// preparation, travel time and following two notes travel with the study.
function markShift(study, {bar, hand, to, finger}) {
  const attacks = part => part.flatMap(b => b.events).filter(e => e.hand === hand && e.notes.length);
  const old = study.bars.slice(0, bar - 1);
  const before = attacks(old).at(-1);
  const [landing, second, third] = attacks(study.bars.slice(bar - 1));
  const from = study.moves.filter(m => m.hand === hand).at(-1)?.to ?? study.windows[hand];
  const at = old.reduce((n, b) => n + b.beats, 0);
  const prepare = at - old.at(-1).beats + before.at;
  const travel = at - prepare - before.dur;
  const distance = hand === 'R' ? (finger === 5 ? 1 : -1) : (finger === 1 ? 1 : -1);
  if (!travel) before.detached = true;
  Object.assign(landing, {move:true, target:true, to:to.slice(), finger});
  study.moves.push({hand, from, to:to.slice(), distance, prepare, travel, at, finger, note:landing.notes[0],
    following:[second.notes[0],third.notes[0]], unmarked:study.variant === 'unmarked'});
}

export function tuneStudy(seed) {
  const tune = bySeed.get(seed);
  if (!tune) throw new RangeError('Unknown reading tune');
  if(tune.music){
    const {level,variant,music,bass}=tune;
    const bars=harmonyBars(level,music,bass);
    const study={version:1,level,seed,variant,meter:harmonyMeter(level),key:harmonyKey(level),
      windows:harmonyWindows(level),moves:[],bars,beats:bars.reduce((sum,b)=>sum+b.beats,0)};
    for(const bar of bars)bar.events.sort((a,b)=>a.at-b.at);
    validateStudy(study);
    study.fingerprint=studyFingerprint(study);
    return study;
  }
  const {level, variant, key = 'C', meter = '4/4', windows, R, L} = tune;
  const count = (R || L).split('|').length;
  const bars = Array.from({length:count}, (_, i) => ({
    events:[], beats:variant === 'pickup' && !i ? 1 :
      (variant === 'pickup' && i === count - 1) || meter !== '4/4' ? 3 : 4,
  }));
  const study = {version:1, level, seed, variant, meter, key, windows:structuredClone(windows), moves:[], bars,
    beats:bars.reduce((sum,b) => sum + b.beats, 0)};
  if (R) addVoice(study, 'R', R);
  if (L) addVoice(study, 'L', L);
  for (const b of bars) b.events.sort((a,b) => a.at - b.at || (a.hand === 'R' ? -1 : 1));
  for (const shift of tune.shifts || []) markShift(study, shift);
  for (const [bar, dynamic] of tune.dynamics || []) bars[bar - 1].events.find(e => e.notes.length).dynamic = dynamic;
  if(tune.position){
    study.position=tune.position;
    let last;
    for(const event of bars.flatMap(bar=>bar.events)){
      if(!event.notes.length)continue;
      const interval=last?Math.abs(pitchToMidi(event.notes[0])-pitchToMidi(last.notes[0])):0;
      event.target=!last || (level<=2 ? !interval : level===4 ? event.dur>1||event.at>last.at+last.dur :
        level===5 ? event.hand!==last.hand : interval>=(level===6?5:3));
      last=event;
    }
  }
  validateStudy(study);
  study.fingerprint = studyFingerprint(study);
  return study;
}
