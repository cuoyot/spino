import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReleaseNoticeState, RELEASE_NOTICE_KEY, releaseNoticeCopy, releaseNoticeMarkup} from '../src/companion/release-notice.js';
const memory=()=>{const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};};
test('new installations keep onboarding and do not receive an update prompt',()=>{
 const storage=memory();assert.equal(createReleaseNoticeState({storage,version:'6.2.1',existingNotebook:false}).pending,false);
 assert.equal(storage.getItem(RELEASE_NOTICE_KEY),'6.2');
});
test('only a known major/minor change prompts; patch, beta and legacy state migrate quietly',()=>{
 const storage=memory();
 assert.equal(createReleaseNoticeState({storage,version:'6.2.2-beta.3',existingNotebook:true}).pending,false);
 storage.setItem(RELEASE_NOTICE_KEY,'6.2.1');
 for(const version of ['6.2.2','6.2.2-beta.3','6.2.9'])assert.equal(createReleaseNoticeState({storage,version,existingNotebook:true}).pending,false);
 const state=createReleaseNoticeState({storage,version:'6.3.0',existingNotebook:true});assert.equal(state.pending,true);state.acknowledge();
 assert.equal(storage.getItem(RELEASE_NOTICE_KEY),'6.3');
 assert.equal(createReleaseNoticeState({storage,version:'6.3.1',existingNotebook:true}).pending,false);
 assert.equal(createReleaseNoticeState({storage,version:'7.0.0',existingNotebook:true}).pending,true);
});
test('unavailable local preferences never prevent startup or repeatedly request a rating',()=>{
 const storage={getItem(){throw Error('Unavailable');},setItem(){throw Error('Unavailable');}};
 const state=createReleaseNoticeState({storage,version:'6.2.1',existingNotebook:true});assert.equal(state.pending,false);state.acknowledge();
});
test('all five locales provide the three improvements and an optional neutral rating action',()=>{
 for(const lang of ['en','es','ca','de','hu']){
  const copy=releaseNoticeCopy(lang),html=releaseNoticeMarkup('6.2.1',lang);
  assert.equal((html.match(/<li>/g)||[]).length,3);assert.ok(copy.feedback);assert.ok(copy.rate);
  assert.match(html,/data-action="close-dialog"/);assert.match(html,/data-action="release-notice-rate"/);
 }
});

test('the stable update invites existing users once and consumes the native review request once', () => {
 const storage=memory();
 const version='6.2.4';
 const restore=()=>createReleaseNoticeState({storage,version,existingNotebook:true});
 storage.setItem(RELEASE_NOTICE_KEY,'6.2');
 const first=restore();
 assert.equal(first.pending,true);
 first.acknowledge(true);
 const reopened=restore();
 assert.equal(reopened.pending,false);
 assert.equal(reopened.takeNativeReview(),true);
 assert.equal(restore().takeNativeReview(),false);
 for (const lang of ['en','es','ca','de','hu']) {
  assert.match(releaseNoticeMarkup(version,lang),/data-action="release-notice-feedback"/);
  assert.match(releaseNoticeMarkup(version,lang),/data-action="release-notice-rate"/);
  assert.doesNotMatch(releaseNoticeMarkup(version,lang,{nativeReview:true}),/data-action="release-notice-rate"/);
 }
});

test('6.3 highlights Studio and offline scores in every language', () => {
  for (const language of ['es','ca','en','de','hu']) {
    assert.match(releaseNoticeMarkup('6.3.0', language), /Studio.*11.*22/);
  }
});

test('7.1 shows the new highlights once after stable 7.0 or beta 184 and skips patch updates', () => {
  for (const previous of ['7.0.0', '7.0.1-beta.14']) {
    const storage = memory();
    createReleaseNoticeState({storage, version:previous, existingNotebook:false});
    const upgrade = createReleaseNoticeState({storage, version:'7.1.0', existingNotebook:true});
    assert.equal(upgrade.pending, true);
    upgrade.acknowledge();
    assert.equal(storage.getItem(RELEASE_NOTICE_KEY), '7.1');
    for (const version of ['7.1.0', '7.1.1', '7.1.2-beta.1']) {
      assert.equal(createReleaseNoticeState({storage, version, existingNotebook:true}).pending, false);
    }
  }
  assert.equal(createReleaseNoticeState({storage:memory(), version:'7.1.0', existingNotebook:false}).pending, false);
});

test('7.1 explains Studio sync, the PDF metronome, annotations and performance comparison in five languages', () => {
  for (const [lang, heading] of Object.entries({
    en:'Studio on both devices', es:'Estudio en ambos dispositivos', ca:'Estudi als dos dispositius',
    de:'Studio auf beiden Geräten', hu:'Stúdió mindkét eszközön',
  })) {
    const html = releaseNoticeMarkup('7.1.0', lang);
    assert.ok(html.includes(heading));
    assert.equal((html.match(/<li>/g) || []).length, 4);
    assert.match(html, /Google Drive.*JSON.*ZIP.*PDF.*MusicXML.*MIDI.*MXL/);
    assert.match(html, /data-action="close-dialog"/);
    assert.match(html, /data-action="release-notice-rate"/);
    assert.match(html, /data-action="feature-request"/);
    assert.doesNotMatch(html, /cp-seven/);
  }
  assert.equal(releaseNoticeMarkup('7.1.0', 'unknown'), releaseNoticeMarkup('7.1.0', 'en'));
});

test('the 6.3.0 upgrade and the earlier 7.0 preview each show the four highlights once', () => {
  const marker = 'spino.release-notice.7-social';
  for (const previous of ['6.3.0','7.0']) {
    const storage = memory();
    if (previous === '6.3.0') {
      createReleaseNoticeState({storage,version:previous,existingNotebook:false});
      assert.equal(storage.getItem(RELEASE_NOTICE_KEY),'6.3');
    } else {
      storage.setItem(RELEASE_NOTICE_KEY,previous);
    }
    const upgrade = () => createReleaseNoticeState({storage,version:'7.0.0',existingNotebook:true});
    const notice = upgrade();
    assert.equal(notice.pending,true);
    assert.equal(storage.getItem(marker),null);
    assert.equal(upgrade().pending,true);
    notice.acknowledge();
    assert.equal(storage.getItem(marker),'seen');
    assert.equal(upgrade().pending,false);
  }
  const fresh = memory();
  assert.equal(createReleaseNoticeState({storage:fresh,version:'7.0.0',existingNotebook:false}).pending,false);
  assert.equal(fresh.getItem(marker),'seen');
  assert.equal(createReleaseNoticeState({storage:fresh,version:'7.0.0',existingNotebook:true}).pending,false);
  const beta = memory();
  beta.setItem(RELEASE_NOTICE_KEY,'7.0');
  createReleaseNoticeState({storage:beta,version:'7.0.1-beta.3',existingNotebook:true}).acknowledge();
  assert.equal(createReleaseNoticeState({storage:beta,version:'7.0.0',existingNotebook:true}).pending,false);
});

test('7.0 introduces the piano practice notebook once across the website beta and subsequent updates', () => {
  const storage = memory();
  storage.setItem(RELEASE_NOTICE_KEY, '6.3');
  const upgrade = createReleaseNoticeState({storage, version: '7.0.0-beta.1', existingNotebook: true});
  assert.equal(upgrade.pending, true);
  upgrade.acknowledge();
  assert.equal(storage.getItem(RELEASE_NOTICE_KEY), '7.0');
  assert.equal(createReleaseNoticeState({storage, version: '7.0.0', existingNotebook: true}).pending, false);
  for (const [language, [title, phrase, action]] of Object.entries({
    en: ['Your piano practice notebook', 'sight-reading', 'Practise sight-reading'],
    es: ['Tu cuaderno de piano', 'lectura de partituras', 'Practicar lectura'],
    ca: ['El teu quadern de piano', 'lectura de partitures', 'Practica la lectura'],
    de: ['Dein Klaviertagebuch', 'Blattspiel', 'Blattspiel üben'],
    hu: ['A zongoranaplód', 'lapról olvasáshoz', 'Lapról olvasás'],
  })) {
    const html = releaseNoticeMarkup('7.0.0', language);
    assert.ok(html.replaceAll(/<\/?span>/g, '').includes('<h3>' + title + '</h3>'));
    assert.ok(html.includes(phrase));
    assert.match(html, /class="cp-seven-tablet" aria-hidden="true"/);
    assert.match(html, /href=".\/catalogue-previews\/pdf\/mutopia-75.png"/);
    if (language === 'es') {
      assert.ok(html.includes('Planifica tus sesiones y sigue tu progreso. Practica la lectura de partituras con 28 niveles de dificultad.'));
      assert.ok(html.includes('>Anotar</text>'));
    }
    assert.ok(html.includes('data-action="release-notice-read">' + action));
    assert.match(html, /<p>[^<]*28[^<]*<\/p>[\s\S]*MIDI/);
    const copy = releaseNoticeCopy(language, '7.0.0');
    assert.match(copy.title, /SPino 7/);
    assert.ok(copy.skip);
    assert.deepEqual([...html.matchAll(/<img src="\.\/brand\/update-(\w+)\.svg"/g)].map(match => match[1]),
      ['social', 'midi', 'studio', 'journal']);
    assert.match(html, /<h4>[^<]+<\/h4><p>[^<]*20[^<]*<\/p>/);
    assert.match(html, /data-action="release-notice-read"/);
    assert.match(html, /data-action="release-notice-rate"/);
    assert.match(html, /PDF/);
    assert.doesNotMatch(html, /MusicXML|cp-release-list/);
    assert.match(html, /data-action="feature-request"/);
  }
});
