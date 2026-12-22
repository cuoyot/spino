import test from 'node:test';
import assert from 'node:assert/strict';
import {findEvent} from '../src/companion/event-recurrence.js';
import {setAppLanguage} from '../src/companion/locale.js';
import {addDays, emptyData} from '../src/companion/model.js';
import {practiceTime} from '../src/companion/progress-time.js';
import {repertoireProgress, repertoireProgressMarkup} from '../src/companion/repertoire-progress.js';

const today = '2026-12-22', now = new Date(today+'T12:00:00');
const piece = (id,title) => ({id,title,stage:'En estudio',passage:''});
const practice = (date,blocks,extra={}) => ({
  date, startedAt:date+'T08:00:00Z', elapsedMs:blocks.reduce((sum,[,ms])=>sum+ms,0),
  results:blocks.map(([workId,elapsedMs])=>({block:{type:'repertoire',workId},elapsedMs})), ...extra,
});
function notebook() {
  const d = emptyData();
  d.works = [piece('a','Étude 10'),piece('b','Étude 2'),piece('c','Arabesque'),piece('d','Canon'),
    {...piece('e','Deleted'),trashedAt:today}];
  d.sessions = [
    practice('2025-01-03',[['a',3600000]]),
    practice('2026-12-18',[['a',60000],['b',120000],['a',32000],['e',5000000]],{workIds:['a','a','c']}),
    practice(today,[['c',10000]],{startedAt:today+'T10:00:00Z'}),
    practice(today,[['b',90000]],{partial:true}),
    practice('2026-12-23',[['d',7000000]]),
  ];
  d.active = practice(today,[['d',6000000]]);
  return d;
}

test('Time is per saved result, counts are per practice and every sort preserves the notebook',()=>{
  const d=notebook(), saved=structuredClone(d);
  const rows=sort=>repertoireProgress(d,sort,now);
  const ids=sort=>rows(sort).map(r=>r.work.id);
  assert.deepEqual(rows().map(r=>[r.work.id,r.count,r.totalMs,r.last]),[
    ['a',2,3692000,'2026-12-18'],['b',2,210000,today],['c',2,10000,today],['d',0,0,'']
  ]);
  assert.deepEqual(ids('recent'),['c','b','a','d']);
  assert.deepEqual(ids('title'),['c','d','b','a']);
  assert.deepEqual(ids('time'),ids());
  assert.deepEqual(ids('missing'),ids());
  assert.deepEqual(d,saved);
});

test('unfinished entries cannot change repertoire counts, time or upcoming lessons',()=>{
  const d=notebook();
  d.events=[{id:'lesson',title:'Lesson',date:today,time:'14:00',type:'Clase',workIds:['d']}];
  const rows=repertoireProgress(d,'time',now);
  d.sessions.push({...d.active,status:'active',lessonEventId:'lesson'},{...d.active,runningSince:7});
  assert.deepEqual(repertoireProgress(d,'time',now),rows);
});

test('Weekly bars use the same clipped weeks and credited times as the piece detail',()=>{
  const d=notebook();
  for(const date of ['2026-03-31','2026-10-25',today,'2027-01-01']){
    const {start}=practiceTime(d,{today:date,range:'3m'});
    d.sessions.push(...[addDays(start,-1),start,date].map(day=>practice(day,[['a',30000],['a',16000]])));
    for(const row of repertoireProgress(d,'time',new Date(date+'T12:00:00'))){
      const detail=practiceTime(d,{today:date,workId:row.work.id,range:'3m'});
      assert.deepEqual(row.weeks,detail.buckets.map(b=>b.ms));
      assert.equal(row.weeks.at(-1),detail.weekMs);
    }
  }
});

test('Upcoming links respect the clock, lesson completion, exceptions and individual occurrence IDs',()=>{
  const d=notebook();
  const event=(id,date,time,...workIds)=>({id,date,time,workIds,title:id,type:'Clase'});
  d.events=[
    event('past',today,'09:30','d'),event('finished',today,'14:00','d'),
    event('later',today,'17:00','a','b'),event('sooner',today,'15:15','b'),
    event('all-day',today,'','c'),event('future','2027-11-12','','a'),
    {...event('weekly','2026-12-15','10:00','b','a'),recurrence:{id:'weekly',rule:true,frequency:'weekly',excluded:['2026-12-29']}},
  ];
  d.sessions[2].lessonEventId='finished';
  const rows=repertoireProgress(d,'event',now);
  assert.deepEqual(rows.map(r=>r.work.id),['c','b','a','d']);
  assert.deepEqual(rows.map(r=>r.events.map(e=>e.id)),[
    ['all-day'],['sooner','later'],['later','weekly@2027-01-05'],[]
  ]);
  assert.deepEqual(findEvent(d.events,rows[2].events[1].id),rows[2].events[1]);
});

test('Unstarted pieces stay compact and short durations, titles and next steps remain accessible',()=>{
  setAppLanguage('es');
  const d=notebook();
  d.works[0].title='Bach <I>';
  d.works[0].passage='1 & 2';
  d.events=[{id:'one"',title:'<Audición>',date:today,time:'',workIds:['d']}];
  const html=repertoireProgressMarkup(d,'recent',now);
  assert.match(html,/value="recent" selected/);
  assert.match(html,/Bach &lt;I&gt;/);
  assert.match(html,/1 &amp; 2/);
  assert.match(html,/data-id="one&quot;"/);
  assert.match(html,/&lt;Audición&gt;/);
  assert.match(html,/10 s/);
  assert.equal(html.match(/data-action="work-detail"/g).length,4);
  assert.equal(html.match(/data-action="progress-piece-time"/g).length,3);
  assert.doesNotMatch(html,/Elige un pasaje|Deleted/);
  assert.doesNotMatch(repertoireProgressMarkup(emptyData()),/data-piece-sort/);
});
