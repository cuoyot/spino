import test from 'node:test';
import assert from 'node:assert/strict';
import {block, beginSession, saveSession, deleteSession, emptyData, validateData, validateBackup, summary, readingContext} from '../src/companion/model.js';
import {finishPracticePreview} from '../src/companion/finish-practice.js';
import {sessionMarkup} from '../src/companion/session-view.js';
import {cloudApplyBlocker} from '../src/companion/cloud-policy.js';
import {editSession, settleSuspendedBlocks} from '../src/companion/session-edit.js';
import {readReadingPath, readingPathOptions, readSessionBlockEditor, sessionBlockEditorMarkup} from '../src/companion/session-block-editor.js';
import {savedSessionCardMarkup} from '../src/companion/saved-session-card.js';
import {setAppLanguage} from '../src/companion/locale.js';
import {routineForPractice} from '../src/companion/routine-policy.js';
import {updateSavedPractice} from '../src/companion/saved-practice-edit.js';
import {mergeNotebooks} from '../src/companion/cloud-merge.js';
import {convertBackup, inspectBackup} from '../src/companion/backup-format.js';
import {generateStudy, variantsFor} from '../src/reading/studies.js';
import {guideFor, compactScores} from '../src/reading/flow.js';
import {evaluatePerformance, progressFor} from '../src/reading/assessment.js';
import {readingAttempts, recordAttempt} from '../src/reading/records.js';

const day = '2026-12-19';
const now = Date.parse(day + 'T09:00:00Z');
const pin = {level:8, variant:'changes', source:'manual'};
const resume = {seed:178, phase:'independent', aid:'none', seen:true, started:true, assisted:false, beat:5.25};
function attempt(id, seed=178) {
  return {id, ...pin, seed, day, recordedAt:now, fingerprint:generateStudy(pin.level,seed).fingerprint, bpm:60,
    passed:true, eligible:true, phase:'independent', answers:['yes','yes','yes']};
}
const backup = data => ({format:'cuaderno-piano',version:1,data,assets:[]});
function fixture() {
  const data = emptyData();
  data.active = beginSession({title:'Reading', context:'piano', blocks:[
    block('reading',{id:'read',readingPath:pin}), block('technique',{id:'scale'}),
  ]},now);
  data.active.elapsedMs = data.active.blockElapsedMs = 8000;
  return data;
}

test('a graded reading counts once on the live block, after reload, in the preview and in saved history', () => {
  const launch = block('reading',{readingPath:pin});
  let data = emptyData();
  data.active = beginSession({title:'Reading',context:readingContext(pin),blocks:[launch]},now);
  const meter = () => progressFor(readingAttempts(data),pin.level,pin.source,60);
  const active = data.active.blocks[data.active.blockIndex];
  assert.notEqual(active,launch);
  recordAttempt(active,attempt('first'));
  assert.equal(launch.readingAttempts,undefined);
  assert.equal(meter().successes,1);
  data = validateData(structuredClone(data));
  assert.equal(meter().successes,1);
  const live = data.active.blocks[data.active.blockIndex];
  recordAttempt(live,attempt('second',119));
  live.bpm=64;
  assert.equal(meter().successes,2);
  const preview=finishPracticePreview(data.active);
  assert.deepEqual(readingAttempts({sessions:[preview]}),readingAttempts(data));
  assert.equal(live.readingAttempts.length,2);
  assert.equal(data.sessions.length,0);
  const saved=saveSession(data,settleSuspendedBlocks(data.active),{},now);
  assert.match(savedSessionCardMarkup(saved),/60 BPM/);
  data=validateBackup(JSON.stringify(backup(data))).data;
  assert.equal(data.active,null);
  assert.equal(meter().successes,2);
  assert.equal(progressFor(readingAttempts(data),pin.level,pin.source,64).evidenceBpm,60);
});

test('a reader reopened from Progress keeps its live block when Drive offers a change during assessment', () => {
  const {active}=fixture();
  let open=true;
  const document={querySelector:q=>q==='dialog.rp[open]'&&open,querySelectorAll:()=>[]};
  const policy=()=>cloudApplyBlocker({active,allowPausedPractice:true,dialog:{open:false},document});
  assert.equal(policy(),'dialog');
  open=false;
  assert.equal(policy(),null);
});

test('the session screen follows the input of the current reading without changing a mixed routine', () => {
  const data=fixture();
  const b=data.active.blocks[0];
  b.readingPath={...pin,source:'midi'};
  assert.equal(readingContext(b.readingPath),'midi');
  assert.match(sessionMarkup(data),/data-session-state="midi-needed"/);
  b.readingPath={level:1,variant:'steps',source:'touch'};
  assert.equal(readingContext(b.readingPath),'mobile');
  assert.doesNotMatch(sessionMarkup(data),/data-session-state="midi-needed"/);
  assert.equal(data.active.context,'piano');
  const values = new FormData();
  for (const [k,v] of Object.entries({...b,readingPath:1,minutes:12})) values.set(k,String(v));
  assert.deepEqual(readSessionBlockEditor(values,b,data),{minutes:12});
});

test('round trip the exact pin, study and resume state, and do not replay evidence from a repeated session', () => {
  const data = fixture();
  const b = data.active.blocks[0];
  const a = attempt('take-A');
  assert.equal(recordAttempt(b,a),true);
  assert.equal(recordAttempt(b,a),false);
  a.answers[0] = 'notYet';
  b.readingResume = resume;
  const serialized = convertBackup(JSON.stringify(backup(data)),2);
  const restored = inspectBackup(serialized).backup.data;
  assert.deepEqual(restored.active.blocks[0].readingResume,resume);
  assert.deepEqual(readingAttempts(restored),[attempt('take-A')]);
  const saved = saveSession(restored,restored.active,{},now);
  assert.equal(saved.results[0].block.readingResume,undefined);
  assert.equal(saved.blocks[0].readingAttempts,undefined);
  assert.deepEqual(saved.blocks[0].readingPath,pin);
  const repeated = beginSession({...saved,blocks:saved.results.map(r=>r.block)});
  assert.equal(repeated.blocks[0].readingAttempts,undefined);
  assert.deepEqual(readingAttempts(restored),[attempt('take-A')]);
  assert.deepEqual(summary([saved]).byTarget,{});
  assert.equal(summary([saved]).byType.reading,8000);
  deleteSession(restored,saved.id);
  assert.deepEqual(readingAttempts(restored),[]);
});

test('reject malformed path data and raw performance arrays, leave old exercises and IDs unchanged', () => {
  const original = fixture();
  const legacy = structuredClone(original);
  delete legacy.active.blocks[0].readingPath;
  assert.deepEqual(validateData(legacy),legacy);
  const valid = original.active.blocks[0];
  valid.readingResume = resume;
  recordAttempt(valid,attempt('check'));
  assert.doesNotThrow(()=>validateData(original));
  for (const change of [
    b => {b.type='technique';}, b => {b.readingPath.level=0;}, b => {b.readingPath.variant='unrecognised';},
    b => {b.readingPath.level=29;}, b => {b.readingPath.source='combined';}, b => {b.readingResume.beat=-1;},
    b => {b.readingResume.assisted=0;}, b => {b.readingResume.events=[];}, b => {b.readingResume.phase='unknown';},
    b => {b.readingAttempts[0].events=[{time:100,midi:60}];}, b => {b.readingAttempts[0].day='2026-02-29';},
    b => {b.readingAttempts.push(b.readingAttempts[0]);}, b => {b.readingAttempts[0].answers=['yes'];},
    b => {b.readingAttempts[0].scores={correct:1,total:0};}, b => {b.readingAttempts[0].phase='guided';},
  ]) {
    const next = structuredClone(original);
    change(next.active.blocks[0]);
    assert.throws(()=>validateBackup(JSON.stringify(backup(next))),/invalid/);
  }
  assert.deepEqual(original.active.blocks[0].readingPath,pin);
});

test('preserve a partial attempt while switching, changing or deleting active path blocks', () => {
  const data = fixture();
  data.active.blocks[0].readingResume = resume;
  recordAttempt(data.active.blocks[0],attempt('switch'));
  const edit = change => {data.active=editSession(data.active,change,{now}).active;};
  edit({type:'select',blockId:'scale'});
  edit({type:'select',blockId:'read'});
  assert.deepEqual(data.active.blocks[0].readingResume,resume);
  edit({type:'update',blockId:'read',values:{passage:'Look ahead',minutes:12}});
  assert.equal(data.active.results.length,0);
  edit({type:'update',blockId:'read',values:{readingPath:{level:1,variant:'steps',source:'manual'}}});
  assert.equal(data.active.results[0].partial,true);
  assert.equal(data.active.results[0].block.readingPath.level,8);
  assert.equal(data.active.blocks[0].readingResume,undefined);
  assert.equal(data.active.blocks[0].readingAttempts,undefined);
  assert.deepEqual(readingAttempts(data),[attempt('switch')]);
  edit({type:'remove',blockId:'read'});
  assert.equal(data.active.blocks[0].id,'scale');
  const saved = saveSession(data,data.active,{},now);
  assert.deepEqual(readingAttempts(data),[attempt('switch')]);
  data.sessions[0]=updateSavedPractice(saved,[saved.results[1]],[],now);
  assert.deepEqual(readingAttempts(validateData(data)),[]);
});

test('suspended reading is credited just once; independent cloud additions merge chronologically', () => {
  function completed(id, seed, start) {
    const data = fixture();
    data.active.startedAt = new Date(start).toISOString();
    recordAttempt(data.active.blocks[0],attempt(id,seed));
    data.active=editSession(data.active,{type:'select',blockId:'scale'},{now:start}).active;
    data.active=settleSuspendedBlocks(data.active);
    saveSession(data,data.active,{},start+1000);
    return backup(data);
  }
  const base=backup(emptyData()), left=completed('left',1,now+60000), right=completed('right',2,now);
  const merged=mergeNotebooks(base,left,right);
  assert.deepEqual(merged.conflicts,[]);
  const data=validateBackup(JSON.stringify(merged.backup)).data;
  assert.deepEqual(readingAttempts(data).map(a=>a.id),['right','left']);
  assert.equal(progressFor(readingAttempts(data),8,'manual',60).canAdvance,true);
  assert.equal(progressFor(readingAttempts(data),8,'midi',60).canAdvance,false);
  const duplicate=structuredClone(data.sessions[0]);
  duplicate.id='cross-device-copy';
  data.sessions.push(duplicate);
  assert.equal(readingAttempts(validateData(data)).length,2);
});

test('active and routine editors offer the path alongside custom reading and keep a pin on unchanged settings', () => {
  const data = fixture(), b=data.active.blocks[0];
  assert.match(sessionBlockEditorMarkup(b,data,{routine:true}),/name="readingPath"/);
  assert.match(readingPathOptions(b,'piano'),/value="8" selected/);
  assert.match(readingPathOptions(b,'piano'),/value="28"/);
  assert.doesNotMatch(readingPathOptions(b,'mobile'),/value="(8|12|20|21|28)"/);
  assert.equal(readReadingPath('8',b,'piano'),b.readingPath);
  const values = new FormData();
  for (const [k,v] of Object.entries({...b,readingPath:8,level:0,presentation:'auto'})) values.set(k,String(v));
  assert.deepEqual(readSessionBlockEditor(values,b,data),{});
  values.set('readingPath','10');
  assert.deepEqual(readSessionBlockEditor(values,b,data),{readingPath:{level:10,variant:'onePair',source:'manual'}});
  values.set('readingPath','');
  const edit=readSessionBlockEditor(values,b,data);
  assert.deepEqual(edit,{readingPath:undefined});
  const changed=editSession(data.active,{type:'update',blockId:b.id,values:edit},{now}).active;
  assert.equal(changed.blocks[0].readingPath,undefined);
  const routine={blocks:[b],routinePolicy:{warmup:false,autoMidi:true,dynamicTempo:true}};
  assert.equal(routineForPractice(routine,data,true).blocks[0].readingPath.source,'midi');
  assert.equal(routine.blocks[0].readingPath.source,'manual');
});

test('shared card shows measured evidence or self-assessment in all five languages, without inventing a manual score', () => {
  const data = fixture(), a = attempt('midi');
  a.source='midi'; delete a.answers;
  a.scores=evaluatePerformance(generateStudy(8,178),{bpm:60,events:[],completed:true});
  a.passed=false;
  recordAttempt(data.active.blocks[0],a);
  const saved=saveSession(data,data.active,{},now);
  assert.doesNotThrow(()=>validateData(data));
  try {
    for(const lang of ['en','es','ca','de','hu']){
      setAppLanguage(lang);
      for(const compact of [false,true]){
        const markup=savedSessionCardMarkup(saved,[],{compact});
        assert.match(markup,/MIDI/);
        assert.match(markup,/0\/20/);
      }
    }
    setAppLanguage('es');
    saved.results[0].block.readingAttempts=[attempt('manual')];
    const html=savedSessionCardMarkup(saved);
    assert.match(html,/Nivel 8/);
    assert.match(html,/Autoevaluación/);
    assert.doesNotMatch(html,/0\/20|%/);
  } finally {setAppLanguage('en');}
});

test('interleaved path blocks keep the actual order of same-day attempts across suspended and final results', () => {
  const data = fixture();
  data.active.blocks[1] = block('reading',{id:'other',readingPath:pin});
  const select = blockId => {data.active=editSession(data.active,{type:'select',blockId},{now}).active;};
  recordAttempt(data.active.blocks[0],attempt('A'));
  select('other');
  recordAttempt(data.active.blocks[1],{...attempt('B',119), recordedAt:now+2000});
  select('read');
  recordAttempt(data.active.blocks[0],{...attempt('C',210), recordedAt:now+4000});
  const saved = saveSession(data,settleSuspendedBlocks(data.active),{},now+5000);
  assert.deepEqual(readingAttempts({sessions:[saved]}).map(a=>a.id),['A','B','C']);
});

test('all level variants restore the same score and compact evaluation without persisting input events', () => {
  for (let level=1; level<=28; level++) for (const variant of variantsFor(level)) {
    const data=fixture(), b=data.active.blocks[0], seed=0xffffffff;
    b.readingPath={level, variant, source:'midi'};
    const study=generateStudy(level,seed,{variant});
    b.readingResume={...resume, phase:'guided', aid:guideFor(level), seed, assisted:true};
    const scores=compactScores(evaluatePerformance(study,{bpm:60,events:[{midi:60,time:0,duration:150}],completed:true}));
    recordAttempt(b,{...b.readingPath,id:crypto.randomUUID(),day,seed,bpm:60,phase:'guided',passed:false,eligible:false,
      fingerprint:study.fingerprint,fingerprints:[study.fingerprint],scores});
    const recovered=validateBackup(JSON.stringify(backup(data))).data;
    const {readingPath:path,readingResume:cursor}=recovered.active.blocks[0];
    assert.deepEqual(generateStudy(path.level,cursor.seed,{variant:path.variant}),study);
    assert.deepEqual(readingAttempts(recovered)[0].scores,scores);
    assert.equal('events' in readingAttempts(recovered)[0].scores,false);
  }
});
