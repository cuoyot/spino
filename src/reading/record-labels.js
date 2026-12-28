import {getAppLanguage} from '../companion/locale.js';
import {lessons} from './lessons-copy.js';
import {handStudyTitle} from './hand-studies.js';
import {signTitle} from './sign-studies.js';
import {tuneTitle} from './tunes.js';
import {readingCopy} from './copy.js';

export function readingPathTitle(block) {
  const level = block.readingPath?.level;
  const lang = getAppLanguage();
  const title = (lessons[lang] || lessons.en)[level - 1]?.[0];
  return title ? [readingCopy(lang).level + ' ' + level, title].join(' · ') : '';
}

export function readingResultLabel(attempt) {
  const lang = getAppLanguage();
  const text = readingCopy(lang);
  const title = signTitle(attempt.seed, lang) || handStudyTitle(attempt.seed, lang) || tuneTitle(attempt.seed, lang);
  const source = attempt.source === 'midi' ? 'MIDI' : attempt.source === 'touch' ? text.touch : text.manualResult;
  const status = !attempt.eligible ? text.practice : attempt.passed ? text.success : text.review;
  const notes = attempt.source !== 'manual' && attempt.scores?.total
    ? text.notes + ' ' + attempt.scores.correct + '/' + attempt.scores.total : '';
  return [readingPathTitle({readingPath:attempt}), title, source, attempt.bpm + ' BPM', notes, status].filter(Boolean).join(' · ');
}
