import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_LANGUAGES, setAppLanguage } from '../src/companion/locale.js';
import { adjustPracticeTime, addDays, localDate, weekOf } from '../src/companion/model.js';
import { practiceTime, practiceTimeDetailMarkup, practiceTimeOverviewMarkup, TIME_RANGES } from '../src/companion/progress-time.js';
import { practiceShareModel, progressShareModel, socialEntryCopy } from '../src/companion/social-share-model.js';

const today = '2026-12-22';
const minutes = n => n * 60000;
const workId = 'private-work-a';
const works = [{ id: workId, title: 'Rêverie & étude' }, { id: 'b', title: 'Other piece' }];
function session(date, parts, extra = {}) {
  const results = parts.map(([type, min, workId = '']) => ({
    block: { type, workId, passage: 'private-passage' }, elapsedMs: minutes(min), measurement: { comment: 'private-grade' },
  }));
  return {
    id: 'private-session', title: 'private-title', notes: 'private-notes', workIds: [], status: 'completed', date, results,
    elapsedMs: results.reduce((sum, result) => sum + result.elapsedMs, 0), ...extra,
  };
}
const progress = (data, options) => progressShareModel(practiceTime(data, { today, ...options }), data.works, options);

test('a practice uses the final saved duration and performed activities, excluding notebook details', () => {
  const saved = session(today, [['reading', 1], ['repertoire', 2, workId], ['free', 0]], { status: 'partial', manual: true });
  const data = { sessions: [saved], works, preferences: { name: 'private-name' } };
  adjustPracticeTime(saved, 24000);
  const before = structuredClone(data);
  const model = practiceShareModel(data, saved.id, today);
  assert.equal(model.elapsedMs, 24000);
  assert.equal(model.sub, 'Sight-reading · Repertoire');
  assert.deepEqual(model.pieces, ['Rêverie & étude']);
  assert.doesNotMatch(JSON.stringify(model), /private-|Other piece/);
  assert.deepEqual(data, before);
  assert.equal(practiceShareModel(data, 'missing', today), null);
  saved.elapsedMs = 0;
  assert.equal(practiceShareModel(data, saved.id, today), null);
});

test('quick practice has its own shared label and filtered time despite being stored as reading', () => {
  const saved = session(today, [['reading', 2], ['reading', 3]]);
  saved.results[0].block.quickPractice = true;
  const data = { sessions: [saved], works };
  try {
    setAppLanguage('es');
    const quick = progress(data, { type: 'quick' });
    assert.equal(quick.scope, 'Práctica rápida');
    assert.equal(quick.elapsedMs, minutes(2));
    assert.equal(progress(data, { type: 'reading' }).elapsedMs, minutes(3));
    setAppLanguage('en');
    assert.equal(practiceShareModel(data, saved.id, today).sub, 'Quick practice · Sight-reading');
    assert.equal(progress(data, { type: 'quick' }).scope, 'Quick practice');
  } finally { setAppLanguage('en'); }
});

test('filter intersections use the same timed blocks, distinct days and session count as practice time', () => {
  const data = { works, sessions: [
    session('2026-12-20', [['reading', 10], ['repertoire', 12, workId], ['repertoire', 18, 'b']]),
    session('2026-12-20', [['repertoire', 2, workId]], { status: 'partial' }),
    session('2026-12-21', [['repertoire', 3, workId]], { manual: true }),
    session('2026-12-21', [['free', 8, workId], ['repertoire', 27, 'b']]),
    session(today, [['free', 9]], { workIds: [workId] }),
  ] };
  const options = { range: '7d', type: 'repertoire', workId };
  const before = structuredClone(data);
  const model = progress(data, options);
  assert.equal(model.elapsedMs, minutes(17));
  assert.equal(model.days, 2);
  assert.equal(model.sessions, 3);
  assert.deepEqual(model.series.map(b => b.ms), [3,0,0,0,0,0,14].map(minutes));
  assert.equal(model.scope, 'Repertoire · Selected piece');
  assert.deepEqual(model.pieces, ['Rêverie & étude']);
  assert.doesNotMatch(JSON.stringify({ ...model, pieces: [] }), /private-|Rêverie|Other piece/);
  const day = progress(data, { ...options, selectedPeriod: '2026-12-20' });
  assert.equal(day.elapsedMs, minutes(14));
  assert.equal(day.days, 1);
  assert.equal(day.sessions, 2);
  assert.deepEqual(day.series, []);
  assert.equal(progress(data, { ...options, selectedPeriod: today }), null);
  assert.deepEqual(data, before);
});

test('overview selects the current or a prior calendar week and ignores unfinished, future and empty sessions', () => {
  const data = { works, active: session(today, [['free', 50]]), sessions: [
    session('2026-12-20', [['free', 10]]), session('2026-12-21', [['free', 20]]),
    session(today, [['free', 55]], { status: 'active' }), session(today, [['free', 14]], { runningSince: 7 }),
    session(today, [['free', 0]]), session('2026-12-23', [['free', 50]]),
  ] };
  const current = progress(data, { overview: true });
  assert.equal(current.elapsedMs, minutes(20));
  assert.equal(current.sessions, 1);
  const past = progress(data, { overview: true, selectedPeriod: '2026-12-14' });
  assert.equal(past.elapsedMs, minutes(10));
  assert.equal(past.series[6].ms, minutes(10));
  assert.notEqual(current.date, past.date);
  assert.equal(progress(data, { overview: true, selectedPeriod: '2026-12-07' }), null);
  assert.equal(progress({ works, sessions: [] }, { range: '7d' }), null);
});

test('each chart range and its first clipped bucket share the exact screen total', () => {
  const data = { works, sessions: Array.from({ length: 370 }, (_, i) => session(addDays(today, -i), [['free', 1]])) };
  for (const range of TIME_RANGES) {
    const metrics = practiceTime(data, { today, range });
    const full = progress(data, { range });
    assert.equal(full.elapsedMs, metrics.totalMs);
    assert.equal(full.series.reduce((sum, bucket) => sum + bucket.ms, 0), metrics.totalMs);
    const first = progress(data, { range, selectedPeriod: metrics.start });
    assert.equal(first.elapsedMs, metrics.buckets[0].ms);
    assert.equal(first.sessions, metrics.buckets[0].ms / minutes(1));
  }
});

test('sharing actions are localized and absent for empty filtered selections and weeks', () => {
  const now = localDate();
  const data = { sessions: [session(now, [['reading', 1]])], works, preferences: {} };
  try {
    for (const lang of Object.keys(APP_LANGUAGES)) {
      setAppLanguage(lang);
      const copy = socialEntryCopy();
      assert.ok(practiceTimeOverviewMarkup(data).includes(copy.shareWeek));
      assert.ok(practiceTimeDetailMarkup(data).includes(copy.shareProgress));
      assert.doesNotMatch(practiceTimeOverviewMarkup(data, addDays(weekOf(now), -7)), /data-action="share-week"/);
      assert.doesNotMatch(practiceTimeDetailMarkup(data, { type: 'free' }), /data-action="share-progress"/);
      assert.equal(progress(data, { today: now, range: '7d' }).language, lang);
    }
  } finally { setAppLanguage('en'); }
});
