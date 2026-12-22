import test from 'node:test';
import assert from 'node:assert/strict';
import { savedSessionDetailMarkup } from '../src/companion/saved-session-card.js';
import { setAppLanguage, APP_LANGUAGES } from '../src/companion/locale.js';

const works = { a: 'FÜR ELISE', b: 'Bach & <Chopin>' };
const workName = id => works[id];
function example() {
  return {
    id: 's', date: '2026-12-21', title: 'Piano', mood: 4, context: 'midi', elapsedMs: 2449030,
    workIds: ['a'], notes: '  ', next: '\n',
    results: [
      { block: {type: 'reading', target: 'C-major'}, context:'midi', elapsedMs:880520 },
      { block: {type: 'repertoire', workId: 'a'}, context:'midi', elapsedMs:1568510 },
    ],
  };
}

test('show exact duration, shared context and performed works once, omitting empty sections', () => {
  const s = example(), original = structuredClone(s);
  for (const language of Object.keys(APP_LANGUAGES)) {
    setAppLanguage(language);
    const html = savedSessionDetailMarkup(s, {workName});
    for (const text of ['40:49', '14:40', '26:08', 'MIDI', 'FÜR ELISE']) assert.equal(html.split(text).length, 2);
    assert.doesNotMatch(html, /41 min|cp-result-note|undefined|share-practice/);
    assert.match(html, /data-action="repeat-session" data-id="s"/);
  }
  setAppLanguage('en');
  assert.deepEqual(s, original);
});

test('mixed contexts, measured results, additional works, passages and multiline notes survive', () => {
  const s = example();
  s.results[0].measurement = {source:'midi', correct:8, wrong:0, bpm:60, guide:'off'};
  s.results[1].context = 'piano';
  s.results[1].block.passage = 'Bars 3–6';
  s.workIds.push('b','b');
  s.notes = 'One\n<two>';
  s.next = 'Repeat slowly';
  const html = savedSessionDetailMarkup(s, {workName, shareLabel:'Share practice'});
  assert.match(html, /8 correct · 0 errors/);
  assert.match(html, /Notes received via MIDI · 60 BPM · Aids: without guide/);
  assert.match(html, /FÜR ELISE · With piano<\/div>/);
  assert.match(html, /Bars 3–6/);
  assert.equal(html.split('Bach &amp; &lt;Chopin&gt;').length, 2);
  assert.match(html, /One\n&lt;two&gt;/);
  assert.match(html, /Repeat slowly/);
  assert.match(html, /data-action="share-practice" data-id="s"/);
});

test('one manual block and linked lessons retain their specific data and actions', () => {
  const s = example();
  s.results.shift();
  Object.assign(s, {manual:true, mood:null, status:'partial', elapsedMs:s.results[0].elapsedMs});
  const html = savedSessionDetailMarkup(s, {workName});
  assert.equal(html.split('26:08').length, 2);
  assert.doesNotMatch(html, /cp-result-mood|cp-result-bar/);
  assert.match(html, /Manual entry · Partial/);
  s.lessonEventId = 'l';
  const lesson = savedSessionDetailMarkup(s, {workName, lesson:{id:'l'}, recordings:'<section>Recording</section>'});
  for (const action of ['event-detail','complete-lesson']) assert.ok(lesson.includes(`data-action="${action}" data-id="l"`));
  assert.match(lesson, /<section>Recording<\/section>/);
});

test('saved quick practice has the same activity name as history and sharing', () => {
  setAppLanguage('en');
  const s = example();
  s.results[0].block.quickPractice = true;
  const html = savedSessionDetailMarkup(s, {workName});
  assert.match(html, /Quick practice/);
  assert.doesNotMatch(html, /Sight-reading/);
});
