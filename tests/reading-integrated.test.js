import test from 'node:test';
import assert from 'node:assert/strict';
import { beginSession, block, emptyData, validateBackup } from '../src/companion/model.js';
import { preparationMarkup } from '../src/companion/views.js';
import { readReadingPath } from '../src/companion/session-block-editor.js';
import { readingCapacity } from '../src/reading/duration.js';
import { readingProgressMarkup } from '../src/reading/progress.js';
import { recommendReading, resolveReadingBlock } from '../src/reading/recommend.js';
import { recordAttempt, validReadingBlock } from '../src/reading/records.js';
import { tunesFor, tuneStudy } from '../src/reading/tunes.js';
import { clockFor } from '../src/reading/flow.js';

const pin = {level:1, variant:'steps', source:'manual'};
const take = (id, fields={}) => ({...pin,id,day:'2026-12-19',phase:'independent',eligible:true,passed:true,
  bpm:72, fingerprint:id, ...fields});
const history = () => {
  const b = block('reading',{readingPath:pin});
  for (const a of [take('one',{day:'2026-12-18'}),take('two'),take('three'),take('skip',{level:3,variant:'third',passed:false,eligible:false,discarded:true})]) recordAttempt(b,a);
  return {sessions:[{date:'2026-12-19',results:[{block:b,elapsedMs:72000},{block:block('technique'),elapsedMs:720000}]}]};
};

test('preparation follows the notebook instead of offering a second reader', () => {
  for (const context of ['piano','midi','mobile']) {
    const data=emptyData(), b=block('reading',{timing:'wait'});
    const form=preparationMarkup({context,blocks:[b]},'start',data);
    assert.match(form,/name="readingPath-0"[^>]*><option value="auto" selected/);
    assert.doesNotMatch(form,/name="(target|hand|timing|level|figures|presentation|input|bpm)-0"/);
    assert.equal(b.timing,'wait');
    assert.equal(readReadingPath('auto',b,context),undefined);
  }
});

test('one reusable reading block advances only the student and input with evidence', () => {
  const data=history(), template=block('reading',{bpm:52,timing:'wait'});
  const selected=resolveReadingBlock(template,data,'piano');
  assert.equal(selected.id,template.id);
  assert.equal(selected.bpm,72);
  assert.equal(selected.readingPath.level,2);
  assert.equal(recommendReading(data,'midi').level,1);
  assert.equal(resolveReadingBlock(template,data,'mobile').readingPath.level,1);
  assert.equal(template.readingPath,undefined);
  assert.equal(template.bpm,52);
  const fixed=resolveReadingBlock({...template,readingPath:pin},data,'midi');
  assert.deepEqual(fixed.readingPath,{...pin,source:'midi'});
  assert.equal(fixed.bpm,52);
  const quick=block('reading',{quickPractice:true});
  assert.equal(resolveReadingBlock(quick,data,'mobile'),quick);
  const other=block('technique');
  assert.equal(resolveReadingBlock(other,data,'piano'),other);
  const warm=resolveReadingBlock({...template,warmupKind:'reading'},data,'piano');
  assert.ok(validReadingBlock(warm));
  const book=emptyData();
  book.active=beginSession({title:'Mixed',context:'piano',blocks:[warm,other]});
  const restored=validateBackup(JSON.stringify({format:'cuaderno-piano',version:1,data:book,assets:[]})).data;
  assert.equal(restored.active.blocks[0].readingPath.level,2);
  assert.equal(restored.active.blocks[0].id,template.id);
});

test('named practice never becomes assessment credit and skipped scores are excluded', () => {
  const b=block('reading',{readingPath:pin});
  const seed=tunesFor(1)[0].seed;
  assert.throws(()=>recordAttempt(b,take('named',{seed})));
  recordAttempt(b,take('repeat',{seed,phase:'guided',eligible:false,passed:false}));
  assert.equal(validReadingBlock(b),true);
  const html=readingProgressMarkup(history(),'es','2026-12-19');
  assert.match(html,/Nivel 2/);
  assert.match(html,/72 bpm · 1 min/);
  assert.doesNotMatch(html,/13 min/);
});

test('capacity uses elapsed score time across voices, compound metre and pickups',()=>{
  const {chapters,totals}=readingCapacity();
  assert.equal(totals.pieces,totals.original+totals.adapted);
  assert.equal(chapters.length,7);
  assert.ok(totals.pieces>=85);
  for(const chapter of chapters) {
    assert.equal(chapter.low,chapter.once*chapter.min);
    assert.equal(chapter.high,chapter.once*chapter.max);
  }
  assert.equal(readingCapacity(120).totals.high,totals.high/2);
  assert.throws(()=>readingCapacity(0), RangeError);
  const compound=tuneStudy(tunesFor(18)[0].seed);
  assert.equal(clockFor(compound,60).duration,compound.beats*1000/1.5);
  const pickup=tunesFor(19).map(t=>tuneStudy(t.seed)).find(s=>s.bars[0].beats<4);
  assert.equal(clockFor(pickup,60).duration,pickup.bars.reduce((sum,b)=>sum+b.beats,0)*1000);
  assert.equal(clockFor(pickup,60).count,4);
  assert.equal(clockFor(pickup,60).pickup,4-pickup.bars[0].beats);
});

test('saved cards and progress agree on a short reading, including compact summaries', async()=>{
  const {savedSessionCardMarkup}=await import('../src/companion/saved-session-card.js');
  const data=history(), session=data.sessions[0];
  Object.assign(session,{id:'short',title:'Sight-reading',context:'piano',elapsedMs:24000});
  session.results.length=1;
  session.results[0].elapsedMs=24000;
  for(const compact of [false,true]) assert.match(savedSessionCardMarkup(session,[],{compact}),/24 s/);
  assert.match(readingProgressMarkup(data,'en','2026-12-19'),/24 s/);
});

test('all guided scores can resume from a notebook backup including the minor key and alternate hands',async()=>{
  const {studySettings}=await import('../src/reading/recommend.js');
  const book=emptyData();
  for(let level=1;level<=28;level++) for(const {seed,variant} of tunesFor(level)) {
    const score=tuneStudy(seed);
    const pin={level,variant,source:'manual'};
    const item=block('reading',{readingPath:pin,...studySettings(score)});
    const active=book.active=beginSession({title:'Reading',context:'piano',blocks:[item]});
    active.blocks[0].readingResume={seed,phase:'guided',aid:'focus',seen:true,started:false,assisted:true,beat:0};
    recordAttempt(active.blocks[0],take('previous',{...pin,seed,fingerprint:score.fingerprint,phase:'guided',eligible:false,passed:false}));
    const saved=validateBackup(JSON.stringify({format:'cuaderno-piano',version:1,data:book,assets:[]})).data;
    assert.equal(saved.active.blocks[0].readingResume.seed,seed);
    assert.deepEqual(saved.active.blocks[0].readingPath,pin);
  }
});

test('Practice offers one reading activity in every language and no separate free generator',async()=>{
  const {practiceMarkup}=await import('../src/companion/agenda.js');
  const {setAppLanguage,getAppLanguage}=await import('../src/companion/locale.js');
  const before=getAppLanguage();
  try {
    for(const lang of ['en','es','ca','de','hu']) {
      setAppLanguage(lang);
      const html=practiceMarkup(emptyData(),()=> '');
      assert.equal(html.match(/data-action="reading-path"/g)?.length,1);
      assert.doesNotMatch(html,/data-action="prepare" data-id="reading"|Start with one hand and build up to full pieces/);
      assert.match(html,/data-action="reading-path" data-id="reading"/);
    }
  } finally {setAppLanguage(before);}
});
