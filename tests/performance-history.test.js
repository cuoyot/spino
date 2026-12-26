import test from 'node:test';
import assert from 'node:assert/strict';
import {performanceSeries,performanceSummary} from '../src/companion/performance-history.js';
import {performanceHistoryMarkup} from '../src/companion/performance-history-view.js';
import {setAppLanguage} from '../src/companion/locale.js';

const record = (id, day='2026-12-21',fields={}) => ({
  id, createdAt:day+'T12:00:00', installation:'local', kind:'midi', title:'<practice>',
  blob:new Blob(['original']), ...fields,
});
const comparison = (take, stats={}, settings={}) => ({
  record:take,workId:'work',workTitle:'A piece',assetId:'asset',assetHash:'revision',
  scoreTitle:'Edition',partIds:['P2','P1'],start:4,end:8,repeats:true,bpm:null,
  result:{
    bpm:92,score:80,correct:8,expected:11,evaluated:10,extra:0,onTime:4,paired:5,
    events:[{measure:5,kind:'missing'},{measure:5,kind:'wrong'},{measure:5,kind:'correct',timing:'late'},
      {measure:7,kind:'uncertain',timing:'early'},{measure:9,kind:'wrong'}],
    ...stats,
  },
  ...settings,
});
const summary = (...args) => performanceSummary(comparison(...args));

test('summaries retain counts without notes, audio, raw MIDI or uncertain issues',()=>{
  const take=record('one');
  const row=summary(take);
  assert.deepEqual(row.parts,['P1','P2']);
  assert.deepEqual(row.bars,[5]);
  assert.equal(row.evaluated,10);
  assert.equal(row.expected,11);
  for(const field of ['blob','record','events','result']) assert.equal(field in row,false);
  for(const invalid of [{score:null},{score:101},{paired:0},{evaluated:0}]) assert.throws(()=>summary(take,invalid));
  assert.throws(()=>summary({...take,draft:true}));
  assert.throws(()=>summary({...take,remoteOnly:true}));
  assert.throws(()=>summary(take,{}, {start:10,end:2}));
});

test('recorded dates group into local Monday weeks, without filling gaps or counting reanalysis twice',()=>{
  const takes=[record('sun','2026-12-06'),record('mon','2026-12-21'),record('wed','2026-12-23')];
  const rows=[summary(takes[0]),summary(takes[1]),summary(takes[2],{score:91,bpm:94}),
    summary(takes[1],{score:60,bpm:90,correct:6,extra:2,onTime:2},{partIds:['P1','P2']})];
  const [g]=performanceSeries(rows,takes);
  assert.equal(g.count,3);
  assert.equal(g.band,90);
  assert.deepEqual(g.weeks.map(w=>[w.monday,w.score,w.takes.length]),[['2026-12-21',75.5,2],['2026-11-30',80,1]]);
  assert.equal(g.weeks[0].notes,65);
  assert.equal(g.weeks[0].timing,60);
  assert.deepEqual(g.recurring,[[5,3]]);
});

test('separate work, edition, part, bars, repeats, source and tempo settings stay distinct',()=>{
  const a=record('a'),b=record('b','2026-12-22',{kind:'audio'});
  const variants=[{}, {workId:''}, {assetId:'another'}, {assetHash:'revision2'}, {partIds:['P2']},
    {start:1},{end:10},{repeats:false},{bpm:92},{bpm:93}];
  const rows=variants.map(settings=>summary(a,{},settings));
  rows.push(summary(b),summary(record('c'),{bpm:95}));
  const groups=performanceSeries(rows,[a,b,record('c')]);
  assert.equal(groups.length,rows.length);
  assert.ok(groups.every(g=>g.count===1 && g.recurring.length===0));
  const rerun=performanceSeries([summary(a),summary(a,{bpm:110})],[a]);
  assert.equal(rerun.length,1);
  assert.equal(rerun[0].band,110);
});

test('hidden orphan, stale trim, draft and other installation do not affect medians',()=>{
  const a=record('take'), old=summary(a);
  for (const media of [[],[{...a,installation:'other'}],[{...a,draft:true}],
    [{...a,mediaTakeId:'trim'}],[{...a,createdAt:'2026-01-03T08:13:00'}]]) {
    assert.deepEqual(performanceSeries([old],media),[]);
  }
  const trim={...a,mediaTakeId:'trim'};
  const [g]=performanceSeries([old,summary(trim)],[{...trim,remoteOnly:true,title:'Edited'}]);
  assert.equal(g.count,1);
  assert.equal(g.weeks[0].takes[0].title,'Edited');
  assert.equal(g.weeks[0].takes[0].remoteOnly,true);
});

test('free takes retain their chosen score without repertoire rows and render safely in five languages',()=>{
  const takes=[record('a'),record('b')];
  const series=performanceSeries(takes.map(r=>summary(r,{},{
    workId:'',workTitle:'',assetId:'file-digest',scoreTitle:'<Score & title>',partIds:['P1" onclick="<script>'],
  })),takes);
  assert.equal(performanceHistoryMarkup({works:[]},[]),'');
  try {
    for(const [lang,label] of Object.entries({en:'Performance',es:'Rendimiento',ca:'Rendiment',de:'Spielentwicklung',hu:'Teljesítmény'})) {
      setAppLanguage(lang);
      const html=performanceHistoryMarkup({works:[]},series);
      assert.ok(html.includes(label));
      assert.ok(html.includes('&lt;Score &amp; title&gt;'));
      assert.ok(html.includes('&lt;practice&gt;'));
      assert.doesNotMatch(html,/<script>|" onclick="/);
      assert.match(html,/data-performance-bars/);
      assert.match(html,/data-performance-week="2026-12-21"/);
      assert.equal(html.match(/data-action="media-play"/g).length,2);
    }
  } finally {setAppLanguage('en');}
});
