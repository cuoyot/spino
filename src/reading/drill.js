import { studyFingerprint } from './studies.js';

// A review is an excerpt of music the pupil already read. Keep enough context
// to sound a tie, prepare a relocation or anticipate the next bass/hand.
export function drillStudy(study, bar) {
  const { bars, level, meter } = study;
  if (!Number.isInteger(bar) || bar < 0 || bar >= bars.length) {
    throw new RangeError('Review bar outside the reading study');
  }
  const full = meter === '4/4' ? 4 : 3;
  const pickup = bars[0].beats < full;
  const entry = bars[bar].events.some(e => e.target && e.at === 0);
  let first = bar, last = bar;
  if (bar && (bars[bar].beats < full || (pickup && bar === 1) ||
      (entry && [3, 5, 6, 8, 11].includes(level)))) first--;
  if (bar === 0 && pickup && bars.length > 1) last++;
  // Include the landing when the flagged bar contains the preparation.
  if (bars[bar + 1]?.events.some(e => e.move)) last++;
  while (first && bars[first].events.some(e => e.at === 0 && (e.tieIn || e.move))) first--;
  while (last + 1 < bars.length && bars[last].events.some(e => e.tieOut && e.at + e.dur === bars[last].beats)) last++;

  const start = bars.slice(0, first).reduce((sum, b) => sum + b.beats, 0);
  const excerpt = structuredClone(bars.slice(first, last + 1));
  const beats = excerpt.reduce((sum, b) => sum + b.beats, 0);
  const windows = structuredClone(study.windows);
  const moves = [];
  for (const move of study.moves || []) {
    if (move.at < start) windows[move.hand] = move.to.slice();
    else if (move.at < start + beats) {
      moves.push({ ...structuredClone(move), at:move.at - start, prepare:move.prepare - start });
    }
  }
  // An entry retained solely for context no longer has a preceding bass or
  // hand to change from. Do not mark it as a target in the shorter exercise.
  if (first < bar && [5, 8].includes(level)) {
    for (const event of excerpt[0].events) if (event.at === 0) delete event.target;
  }
  const drill = {
    ...study, bars:excerpt, beats, windows, moves, targetBar:bar - first,
    barOffset:(study.barOffset ?? 0) + first,
    firstBarNumber:(study.firstBarNumber ?? (pickup ? 0 : 1)) + first,
  };
  if (study.route) {
    drill.firstBarNumber = study.route[first];
    delete drill.route;
    delete drill.sign;
  }
  drill.fingerprint = studyFingerprint(drill);
  return drill;
}
