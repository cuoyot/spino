import { harmonyVariants } from './harmony.js';
import { conceptStudy } from './lessons-illustrations.js';
import { signForSeed, signStudy, signPages } from './sign-studies.js';
import { supplemental } from './lessons-terms.js';
import { handStudy, handStudiesFor } from './hand-studies.js';
import { concepts } from './lessons.js';
import { pitchToMidi, studyFingerprint } from './studies.js';
import { tunesFor, tuneStudy } from './tunes.js';

// Permanent notebook recipes for the first playable example of each level.
// These short demonstrations are guided practice, never independent checks.
const variants = [
  'steps', 'bassClef', 'thirds', 'rests', 'barRelay', 'fifth', 'quarters', 'changes',
  'rootFifth', 'onePair', 'waltz', 'oneRest', 'sharp', 'leadingTone', 'tonic', 'third',
  'barTie', 'groups', 'pickup', 'march', ...harmonyVariants,
];
const exampleSeed = level => -9000 - level;
export function courseStudy(seed) {
  const sign = signForSeed(seed);
  const level = sign ? supplemental[sign].level : -9000 - seed;
  if (!variants[level - 1]) return handStudy(seed) ?? tuneStudy(seed);
  const id = sign || concepts().find(item => item.level === level).id;
  const study = sign ? signStudy(seed) : conceptStudy(id, level, level <= 2);
  const events = study.bars.flatMap(b => b.events);
  const windows = {};
  for (const hand of ['R', 'L']) {
    const notes = events.filter(e => e.hand === hand).flatMap(e => e.notes).sort((a,b) => pitchToMidi(a)-pitchToMidi(b));
    if (notes.length) windows[hand] = [notes[0], notes.at(-1)];
  }
  const moves = [];
  if (id === 'move') {
    windows.R = ['C4','G4'];
    const to = ['D4','A4'];
    events.find(e => e.move).to = to;
    moves.push({ hand:'R', from:windows.R, to, at:4, prepare:2, travel:1, finger:5, note:'A4', following:['G4','F4'], distance:1 });
  }
  return { ...study, seed, example:true, variant:variants[level-1], windows, moves, fingerprint:studyFingerprint(study) };
}

// Page order is shared by the index, the music picker and the score margins.
export function readingCourse(lang) {
  const lessons = concepts(lang);
  return variants.map((variant, index) => {
    const level = index + 1;
    const [intro, ...signs] = lessons.filter(item => item.level === level);
    const pieces = tunesFor(level, lang).map(item => ({ ...item, bars:tuneStudy(item.seed).bars.length }));
    pieces.sort((a,b) => a.bars - b.bars);
    const pages = [
      { seed:exampleSeed(level), title:intro.objective, variant, intro },
      ...handStudiesFor(level, lang),
      ...pieces.slice(0,1),
      ...signs.flatMap(sign => signPages(sign, variant, lang)),
      ...pieces.slice(1),
    ];
    return pages.map((page, i) => ({...page, level, index:i, count:pages.length}));
  });
}

export function adjacentPage(course, page, delta) {
  const { level, index } = page;
  return course[level-1][index+delta] ?? (delta > 0 ? course[level]?.[0] : course[level-2]?.at(-1));
}

// A level check is optional. Its result has a way back into the book,
// including when the check was launched from a finished page or a sign.
export function afterReading(course, { page, level, bookmark, confirmed, drill }) {
  if (drill && page) return { target:page, back:true };
  if (page) return { target:adjacentPage(course,page,1) };
  if (confirmed && course[level]) return { target:course[level][0] };
  if (bookmark?.page.level===level) return { target:bookmark.page, back:true, anchor:bookmark.anchor };
  return { target:course[level-1][0], back:true };
}
