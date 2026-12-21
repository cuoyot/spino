import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import { freshEligibleReadings } from '../src/reading/assessment.js';
import { readingProgressMarkup, readingTrends } from '../src/reading/progress.js';

const today = '2026-12-19';
const before = '2026-12-18';
function take(id, fields={}) {
  return {id, level:1, variant:'steps', source:'manual', bpm:60, day:today,
    phase:'independent', eligible:true, passed:true, fingerprint:id, ...fields};
}
const practice = {phase:'guided', eligible:false, passed:false};
const session = (...readingAttempts) => ({date:today, results:[{block:{type:'reading', readingAttempts}}]});

test('practice and first readings retain level, tempo and input, with newest settings first', () => {
  const attempts = [
    take('guide', practice), take('one', {day:before}), take('two', {day:before}),
    take('three', {source:'midi'}), take('four', {source:'touch'}), take('five', {bpm:64}),
    take('six', {passed:false}), take('seven', {level:2, variant:'bassClef'}), take('eight'),
  ];
  const [manual,midi,touch] = readingTrends(attempts);
  assert.equal(manual.confirmed, 1);
  assert.deepEqual(manual.rows, [
    {day:today, level:1, bpm:60, practice:1, passed:1, checks:2},
    {day:today, level:2, bpm:60, practice:0, passed:1, checks:1},
    {day:today, level:1, bpm:64, practice:0, passed:1, checks:1},
    {day:before, level:1, bpm:60, practice:0, passed:2, checks:2},
  ]);
  assert.equal(midi.confirmed, 0);
  assert.equal(touch.confirmed, 0);
  assert.equal(midi.rows[0].checks, 1);
  assert.equal(touch.rows[0].checks, 1);
});

test('discarded and repeated fragments stay out of first-reading totals across devices', () => {
  const attempts = [
    take('skip', {...practice, discarded:true}),
    take('guide', practice),
    take('batch', {source:'midi', fingerprints:['other','skip']}),
    take('repeat', {source:'midi', fingerprint:'guide'}),
    take('first', {source:'midi'}),
  ];
  assert.deepEqual([...freshEligibleReadings(attempts)].map(a => a.id), ['first']);
  const [manual, midi] = readingTrends(attempts);
  assert.equal(manual.rows[0].practice, 1);
  assert.equal(midi.rows[0].practice, 2);
  assert.equal(midi.rows[0].checks, 1);
  assert.equal(midi.confirmed, 0);
});

test('recent rows are bounded and confirmed levels outlast the visible history', () => {
  const first = [take('one', {day:before}),take('two'),take('three')];
  const later = Array.from({length:8}, (_,j) => take('again'+j, {...practice, bpm:70+j}));
  const [manual] = readingTrends([...first,...later]);
  assert.equal(manual.confirmed, 1);
  assert.deepEqual(manual.rows.map(r => r.bpm), [77,76,75,74,73,72]);
});

test('Activity uses saved results only and excludes abandoned, active, deleted and future readings', () => {
  const data = {
    active:{blocks:[{readingAttempts:[take('active')]}], blockIndex:0},
    sessions:[{blocks:[{readingAttempts:[take('reusable')]}]}, session(take('skip', {...practice, discarded:true})),
      session(take('future',{day:'2026-12-23'})), {...session(take('planned')),date:'2026-12-21'}],
  };
  assert.equal(readingProgressMarkup(data,'en',today), '');
  const saved = session(take('done'));
  data.sessions.push(saved, structuredClone(saved));
  const html = readingProgressMarkup(data,'en',today);
  assert.match(html, /1\/3/);
  assert.match(html, /<td>1\/1<\/td>/);
  assert.doesNotMatch(html, /data-action="reading-path"/);
  data.sessions.splice(-2);
  assert.equal(readingProgressMarkup(data,'en',today), '');
});

test('all locales keep the current mode and show the assessment breakdown separately', () => {
  const data = {sessions:[session(take('acoustic'),take('keys', {source:'touch'}),take('midi', {source:'midi',bpm:72}))]};
  for (const [lang, heading] of Object.entries({en:'Sight-reading', 'es-ES':'Lectura a primera vista', ca:'Lectura a vista', de:'Vom Blatt spielen', hu:'Lapról olvasás'})) {
    const html = readingProgressMarkup(data,lang,today);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    assert.equal(doc.getElementsByTagName('h2')[0].textContent, heading);
    assert.equal(doc.getElementsByTagName('button')[0].getAttribute('data-action'),'reading-path');
    assert.match(html, /MIDI · 72 bpm/);
    const modes = Array.from(doc.getElementsByTagName('table'), t => t.getAttribute('data-reading-source'));
    assert.deepEqual(modes, ['midi','manual','touch']);
    assert.doesNotMatch(html, /undefined|NaN/);
  }
});

test('the card distinguishes a full meter from a confirmed level, then advances the recommendation', () => {
  const data = {sessions:[session(take('one'),take('two'),take('three'))]};
  const sameDay = readingProgressMarkup(data,'en',today);
  assert.match(sameDay,/Level 1 · Three keys/);
  assert.match(sameDay,/3\/3/);
  assert.match(sameDay,/Levels confirmed · 0\/28/);
  assert.match(sameDay,/Come back another day/);
  data.sessions.push(session(take('yesterday',{day:before}), take('future',{day:'2026-12-29',level:8,variant:'changes'})));
  const confirmed = readingProgressMarkup(data,'en',today);
  assert.match(confirmed,/Level 2 · Bass clef/);
  assert.match(confirmed,/Levels confirmed · 1\/28/);
  assert.doesNotMatch(confirmed,/Come back another day/);
});
