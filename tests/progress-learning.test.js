import test from 'node:test';
import assert from 'node:assert/strict';
import {areaSessions,techniqueComparisons,techniqueProgress,techniqueProgressMarkup} from '../src/companion/progress-learning.js';
import {block,emptyData} from '../src/companion/model.js';
import {practiceTime,practiceTimeDetailMarkup} from '../src/companion/progress-time.js';
import {setAppLanguage} from '../src/companion/locale.js';
const sample=(i,bpm=60)=>({elapsedMs:60000,date:`2026-10-${String(i+1).padStart(2,'0')}`,results:[{block:block('technique',{bpm}),context:'piano',measurement:{source:'midi',correct:i<3?5:9,wrong:i<3?5:1,guide:'off'}}]});
test('Technique compares disjoint groups with matching conditions only',()=>{
 const sessions=Array.from({length:6},(_,i)=>sample(i));
 const [g]=techniqueComparisons(sessions,'2026-10-14');assert.equal(g.before,50);assert.equal(g.after,90);
 assert.equal(techniqueComparisons(sessions.slice(0,5),'2026-10-14')[0].before,null);
 sessions[5].results[0].block.bpm=80;assert.equal(techniqueComparisons(sessions,'2026-10-14').length,2);
 assert.equal(techniqueComparisons(sessions,'2026-10-14')[0].before,null);
});
test('Manual and future entries cannot imply measured improvement',()=>{
 const s=sample(0);s.results[0].measurement=null;
 assert.deepEqual(techniqueComparisons([s,sample(6)],'2026-10-01'),[]);
});

const today='2026-12-22';
function mixedData(){
 const result=(type,seconds,fields={})=>({block:block(type,fields),elapsedMs:seconds*1000,context:'mobile',
   measurement:{source:'screen',correct:8,wrong:2}});
 const data=emptyData();
 const results=[result('reading',60),result('technique',80),result('technique',40),result('reading',20,{quickPractice:true}),result('repertoire',90)];
 const session={id:'mixed',date:today,elapsedMs:290000,results,quickScore:{points:980,correct:8,wrong:2}};
 data.sessions=[session,{...session,id:'future',date:'2027-01-01'},{
   id:'past',date:'2026-03-01',results:[result('reading',40,{quickPractice:true})],elapsedMs:40000,quickScore:{points:1320,correct:10,wrong:1},
 }];
 data.active={...session,id:'pending'};
 return data;
}

test('Technique rows, filtered details and histories classify each saved block once',()=>{
 const d=mixedData(), original=structuredClone(d);
 const rows=techniqueProgress(d,today);
 assert.deepEqual(rows.map(r=>[r.type,r.totalMs,r.count,r.weeks.at(-1),r.last]),[
   ['reading',60000,1,60000,today],['technique',120000,1,120000,today],['quick',60000,2,20000,today],
 ]);
 for(const r of rows){
  const detail=practiceTime(d,{today,type:r.type});
  assert.equal(detail.totalMs,r.weeks.reduce((sum,n)=>sum+n,0));
  assert.equal(detail.sessions.length,1);
 }
 assert.equal(practiceTime(d,{today}).totalMs,290000);
 assert.deepEqual(areaSessions(d,'reading',today,'C-major').map(s=>s.id),['mixed']);
 assert.deepEqual(techniqueComparisons(d.sessions,today).map(g=>g.samples.length),[1,2]);
 assert.deepEqual(d,original);
});

test('unfinished entries cannot change the measured history, scores or technique totals',()=>{
 const d=mixedData();
 const rows=techniqueProgress(d,today);
 const groups=techniqueComparisons(d.sessions,today);
 d.sessions.push({...d.active,status:'active'},{...d.active,runningSince:7});
 assert.deepEqual(techniqueProgress(d,today),rows);
 assert.deepEqual(techniqueComparisons(d.sessions,today),groups);
});

test('Three compact rows, quick record, last score and localized detail filters',()=>{
 const d=mixedData();
 try {
  for(const lang of ['en','es','de','hu','ca']){
   setAppLanguage(lang);
   const html=techniqueProgressMarkup(d,today);
   assert.equal(html.match(/data-action="area-history"/g).length,3);
   assert.equal(html.match(/data-action="progress-area-time"/g).length,3);
   assert.doesNotMatch(html,/undefined|NaN/);
   assert.match(practiceTimeDetailMarkup(d,{type:'quick',today}),/value="quick" selected/);
   if(lang==='es'){
    assert.match(html,/Lectura de partituras/);
    assert.match(html,/Récord · 1320 puntos/);
    assert.match(html,/Última puntuación · 980 puntos · Aciertos 80%/);
   }
  }
 } finally {setAppLanguage('en');}
});

test('A new notebook has all three launch actions and no invented measurements',()=>{
 const html=techniqueProgressMarkup(emptyData(),today);
 assert.match(html,/data-action="prepare" data-id="reading"/);
 assert.match(html,/data-action="prepare" data-id="technique"/);
 assert.match(html,/data-action="quick-practice"/);
 assert.doesNotMatch(html,/progress-area-time|area-history|NaN|undefined|Level 0/);
});

test('Shared history cards distinguish quick practice from regular reading',async()=>{
 const {savedSessionCardMarkup}=await import('../src/companion/saved-session-card.js');
 const d=mixedData();
 const quick=savedSessionCardMarkup({...d.sessions.at(-1),title:'Test'});
 assert.match(quick,/Quick practice/);
 assert.doesNotMatch(quick,/Sight-reading/);
 const mixed=savedSessionCardMarkup({...d.sessions[0],title:'Test'});
 assert.match(mixed,/Quick practice/);
 assert.match(mixed,/Sight-reading/);
});
