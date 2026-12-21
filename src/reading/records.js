import {validEventDate} from '../companion/event-recurrence.js';
import {variantsFor,readingLevelCount} from './studies.js';

// Store only a recipe for a study and the result of its performance. The input
// event stream and any connected device information stay out of the notebook.
const phases = ['guided', 'reduced', 'independent'];
const sources = ['manual', 'midi', 'touch'];
const aids = ['none', 'names', 'intervals', 'pulse', 'focus', 'start'];
const integer = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= max;
const tempo = v => integer(v, 160) && v >= 30;
const fields = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(key => keys.includes(key));
const validPath = p => integer(p.level, readingLevelCount) && p.level > 0 && sources.includes(p.source) && variantsFor(p.level).includes(p.variant);
const fingerprint = v => typeof v === 'string' && v.length > 0 && v.length <= 2048;
const countFields = ['correct', 'total', 'onTime', 'groups', 'extras', 'targetsHit', 'targets'];
const flags = ['passed', 'continuous', 'needsReview', 'sufficient', 'completed', 'holdsCorrect'];

function validScores(v) {
  return fields(v, [...countFields, ...flags, 'focusBar', 'reviewBar', 'focusStudy', 'reviewStudy', 'lateBars']) &&
    countFields.every(key => integer(v[key], 100000)) &&
    v.correct <= v.total && v.onTime <= v.groups && v.targetsHit <= v.targets &&
    flags.every(key => v[key] === undefined || typeof v[key] === 'boolean') &&
    [v.focusBar, v.reviewBar, v.focusStudy, v.reviewStudy].every(bar => bar == null || integer(bar, 1024)) &&
    (v.lateBars === undefined || (Array.isArray(v.lateBars) && v.lateBars.length <= 1024 && v.lateBars.every(bar => integer(bar, 1024))));
}

function validResume(r) {
  return fields(r, ['seed', 'phase', 'aid', 'seen', 'started', 'assisted', 'beat']) &&
    Number.isSafeInteger(r.seed) && phases.includes(r.phase) && aids.includes(r.aid) &&
    [r.seen, r.started, r.assisted].every(v => typeof v === 'boolean') &&
    Number.isFinite(r.beat) && r.beat >= 0 && r.beat <= 4096;
}

function validAttempt(a) {
  return fields(a, ['id', 'level', 'variant', 'source', 'bpm', 'day', 'passed', 'eligible', 'fingerprint',
    'seed', 'phase', 'scores', 'answers', 'fingerprints', 'recordedAt', 'discarded']) &&
    (a.discarded === undefined || (a.discarded === true && !a.eligible && !a.passed)) &&
    !(a.seed < 0 && a.eligible) &&
    typeof a.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(a.id) && validPath(a) && tempo(a.bpm) && validEventDate(a.day) &&
    typeof a.passed === 'boolean' && typeof a.eligible === 'boolean' && fingerprint(a.fingerprint) &&
    (a.phase === undefined || (phases.includes(a.phase) && (!a.eligible || a.phase === 'independent'))) &&
    (a.seed === undefined || Number.isSafeInteger(a.seed)) &&
    (a.recordedAt === undefined || integer(a.recordedAt, 8640000000000000)) &&
    (a.scores == null || validScores(a.scores)) &&
    (a.answers == null || (Array.isArray(a.answers) && a.answers.length === 3 && a.answers.every(v => ['yes', 'sometimes', 'notYet'].includes(v)))) &&
    (a.fingerprints === undefined || (Array.isArray(a.fingerprints) && a.fingerprints.length <= 32 && a.fingerprints.every(fingerprint)));
}

export function validReadingBlock(block) {
  if (block?.readingPath === undefined) return block?.readingResume === undefined && block?.readingAttempts === undefined;
  const {readingPath: pin, readingAttempts: attempts, readingResume: resume} = block;
  return block.type === 'reading' && !block.quickPractice && (!block.warmupKind || block.warmupKind === 'reading') && tempo(block.bpm) &&
    fields(pin, ['level', 'variant', 'source']) && validPath(pin) &&
    (resume === undefined || validResume(resume)) &&
    (attempts === undefined || (Array.isArray(attempts) && attempts.length <= 10000 &&
      attempts.every(validAttempt) && new Set(attempts.map(a => a.id)).size === attempts.length));
}

export function recordAttempt(block, attempt) {
  if (!block.readingPath || block.type !== 'reading' || !validAttempt(attempt)) throw Error('Invalid reading attempt.');
  if (block.readingAttempts?.some(a => a.id === attempt.id)) return false;
  const records = block.readingAttempts ??= [];
  if (records.length >= 10000) throw Error('Finish this practice before starting another reading.');
  records.push({ recordedAt: Date.now(), ...structuredClone(attempt) });
  return true;
}

// Saved results are authoritative. Reusable settings in session.blocks never
// confer credit, including when a result has been deleted in the history editor.
export function readingAttempts(data) {
  const unique = new Map();
  function add(block) {
    for (const a of block?.readingAttempts || []) if (!unique.has(a.id)) unique.set(a.id, a);
  }
  const sessions = [...(data.sessions || [])].reverse();
  if (data.active) sessions.push(data.active);
  sessions.sort((a, b) => String(a.startedAt || a.date).localeCompare(String(b.startedAt || b.date)));
  for (const session of sessions) for (const result of session.results || []) add(result.block);
  for (const block of data.active?.blocks || []) add(block);
  // A postponed block may finalize after one played later. Keep the actual
  // order of attempts for the rolling window, even when they share a day.
  return [...unique.values()].sort((a, b) => a.day.localeCompare(b.day) || (a.recordedAt ?? 0) - (b.recordedAt ?? 0));
}

// Keep the level pin when repeating a session or editing an exercise. Never
// replay the previous attempt data, cursor or eligibility into a new reading.
export function clearReadingRuntime(block) {
  delete block.readingResume;
  delete block.readingAttempts;
  return block;
}
