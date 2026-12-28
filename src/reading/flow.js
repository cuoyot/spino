import { generateStudy, extendedSeed, variantsFor, pitchToMidi as pitchNumber } from './studies.js';
import { phraseScore } from './phrasing.js';

export function pitchLabel(note, lang) {
  const name = ['es', 'ca'].includes(lang) ? { C:'Do', D:'Re', E:'Mi', F:'Fa', G:'Sol', A:'La', B:'Si' }[note[0]] : note[0];
  if (['de','hu'].includes(lang) && note.startsWith('B')) return (note.includes('b') ? 'B' : 'H') + note.at(-1);
  return name + note.slice(1).replace('#','♯').replace('b','♭');
}
export function clockFor(study, bpm) {
  const unit = study.meter === '6/8' ? 1.5 : 1;
  const perBar = study.meter === '3/4' ? 3 : study.meter === '6/8' ? 2 : 4;
  const start = study.bars[0].beats / unit;
  const pickup = start < perBar ? perBar - start : 0;
  const pulseMs = 60000 / bpm;
  return { unit, perBar, pickup, count:perBar, extraPulse:study.extraPulse, pulseMs, quarterMs:pulseMs/unit, duration:study.beats*pulseMs/unit };
}
// A higher tempo is always optional. Without MIDI the player judges the take.
export function fasterTempo(bpm, scores) {
  if (bpm >= 160 || (scores && (scores.correct !== scores.total || scores.onTime !== scores.groups ||
    scores.extras || !scores.continuous || !scores.holdsCorrect || scores.needsReview))) return null;
  return Math.min(160, bpm + 4);
}

export function guideFor(level) {
  if (level <= 2) return 'names';
  if ([3,6].includes(level)) return 'intervals';
  if ([4,9,10,11,17,18,19].includes(level)) return 'pulse';
  return 'focus';
}
export const stageOrder = ['guided','reduced','independent'];
export function canTouch(study) {
  return Object.keys(study.windows).length === 1 && !study.bars.some(b => b.events.some(e => e.move || e.notes.length > 1));
}
export function sample(level,variant) {
  return generateStudy(level, 1045 + level, {variant:variant || variantsFor(level)[0]});
}
// The prepared hand windows and destination must remain valid even if the
// random melody moves at a different bar in an independent reading.
function setup(study) {
  const moves=study.moves.map(({hand,to,travel,finger})=>[hand,to,travel,finger]);
  return JSON.stringify([study.key,study.meter,study.windows,moves]);
}
export function pickStudy(level,variant,seen,seed,independent=false) {
  const offsetSeed=delta=>((seed+delta)>>>0)+(independent&&level<=2?extendedSeed:0);
  const model=sample(level,variant), plan=setup(model);
  // Compare spaced seeds so adjacent starting seeds have different shortlists.
  // Keep the sequential collision search, including wraparound and exhaustion.
  let fallback=model;
  for (let i=0; i<96; i++) {
    const study = generateStudy(level,offsetSeed(i),{variant});
    if (setup(study)!==plan) continue;
    if (seen.has(study.fingerprint)) { fallback=study; continue; }
    if (i > 0) return {study, fresh:true};
    let best=study, score=phraseScore(study);
    for (let offset=16; offset<96; offset+=16) {
      const alternative=generateStudy(level,offsetSeed(offset),{variant});
      if (seen.has(alternative.fingerprint) || setup(alternative)!==plan) continue;
      const rank=phraseScore(alternative);
      if (rank>score) { best=alternative; score=rank; }
    }
    return {study:best,fresh:true};
  }
  return {study:fallback,fresh:false};
}
export function compactScores(scores) {
  return Object.fromEntries(['correct','total','onTime','groups','extras','targetsHit','targets','passed','continuous','needsReview','sufficient','completed','holdsCorrect','focusBar','reviewBar','lateBars'].filter(k=>scores[k]!==undefined).map(k=>[k,scores[k]]));
}
export function keyboardKeys(study,lang) {
  const pitches=study.bars.flatMap(b=>b.events.flatMap(e=>e.notes));
  const all=[...Object.values(study.windows).flat(),...pitches];
  const white=m=>![1,3,6,8,10].includes(m%12);
  let min=Math.min(...all.map(pitchNumber)),max=Math.max(...all.map(pitchNumber));
  if(!white(min))min--;
  if(!white(max))max++;
  const keys=[];
  for(let m=min;m<=max;m++){
    const p=all.find(p=>pitchNumber(p)===m)||['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][m%12]+(Math.floor(m/12)-1);
    keys.push({midi:m,black:!white(m),label:pitchLabel(p,lang),left:keys.filter(k=>!k.black).length,used:pitches.includes(p)});
  }
  return keys;
}
