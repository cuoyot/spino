import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeNotebooks } from '../src/companion/cloud-merge.js';
import { mergeCommitGraph } from '../src/companion/atomic-notebook.js';
import { notebookConflictReview, notebookConflictValues, studioReviewWork } from '../src/companion/cloud-conflict-review.js';
import { cloudConflictMarkup } from '../src/companion/cloud-backup-view.js';
import { createNotebookCloud } from '../src/companion/cloud-sync.js';
import { createCloudBackup } from '../src/companion/cloud-backup.js';
import { cloudRecoveryFixture } from '../scripts/review/cloud-recovery-fixture.mjs';
import { emptyMap, readMap } from '../src/companion/studio/map.js';

const id = 'score/left %25';
const key = 'data/works/' + encodeURIComponent(id);
const path = '/' + key + '/studioMap';
const title = 'Shared <score>';
const block = {id:'a',kind:'section',name:'Theme',movement:1,start:1,end:8,parent:'',link:'',relation:'',cue:'',note:''};
const study = (note, extra = {}) => readMap({...emptyMap(),blocks:[{...block,note,...extra}]});
const work = studioMap => ({id,title,notes:'',bpm:60,...(studioMap ? {studioMap} : {})});
const book = map => ({data:{works:[work(map),{id:'other',title:'Second work'}]}});

test('a map merges with other changes to the work and with a different study',()=>{
  const base=book(), local=book(study('Phone')), remote=book();
  remote.data.works[1].studioMap=study('Tablet');
  for(const baseline of [null,base]){
    if(baseline)remote.data.works[0].bpm=92;
    const result=mergeNotebooks(baseline,local,remote);
    assert.deepEqual(result.conflicts,[]);
    assert.equal(result.backup.data.works[0].bpm,remote.data.works[0].bpm);
    assert.deepEqual(result.backup.data.works.map(w=>w.studioMap),[study('Phone'),study('Tablet')]);
  }
  assert.deepEqual(mergeNotebooks(base,local,local).conflicts,[]);
  assert.deepEqual(mergeNotebooks(local,base,local).backup,base);
});

test('independent block edits require one whole-map choice, even without a baseline',()=>{
  for(const base of [null,book(),book(study(''))]){
    const local=book(study('Local')),remote=book(study('',{end:4}));
    if(base){
      local.data.works[0].notes='Separate notes';
      remote.data.works[0].bpm=96;
    }
    const result=mergeNotebooks(base,local,remote);
    assert.deepEqual(result.conflicts,[path]);
    for(const [choice,source] of [['local',local],['remote',remote]]){
      const {backup}=mergeNotebooks(base,local,remote,choice);
      assert.deepEqual(backup.data.works[0],{...source.data.works[0],notes:local.data.works[0].notes,bpm:remote.data.works[0].bpm});
    }
  }
});

test('a parent range and a new child phrase cannot silently form an invalid hierarchy',()=>{
  const base=book(study('')),local=book(study('',{end:4})),remote=book(readMap({...emptyMap(),blocks:[
    block,{...block,id:'b',kind:'phrase',parent:'a',start:5,end:8},
  ]}));
  assert.deepEqual(mergeNotebooks(base,local,remote).conflicts,[path]);
  for(const choice of ['local','remote']){
    const map=mergeNotebooks(base,local,remote,choice).backup.data.works[0].studioMap;
    assert.deepEqual(readMap(map),map);
  }
});

test('removing a map and editing it need review, with either side eligible for removal',()=>{
  const base=book(study('Before')),removed=book(),edited=book(study('New'));
  for(const [local,remote] of [[removed,edited],[edited,removed]]){
    const {backup,conflicts}=mergeNotebooks(base,local,remote);
    assert.deepEqual(conflicts,[path]);
    const [review]=notebookConflictReview(local,remote,backup,conflicts).values;
    assert.equal(review[local===removed?'local':'remote'].kind,'removed');
    assert.deepEqual(mergeNotebooks(base,local,remote,'local').backup,local);
    assert.deepEqual(mergeNotebooks(base,local,remote,'remote').backup,remote);
  }
});

test('review names the work and changed block, but only the conflict fingerprint sees the entire map',()=>{
  const hash='e'.repeat(64),local=book(study('<i>Quiet</i>',{pdfStart:{sha256:hash,page:2,x:.4,y:.3}}));
  const remote=book(study('Listen again')), {backup,conflicts}=mergeNotebooks(null,local,remote);
  for(const graph of [[],[path]]){
    const review=notebookConflictReview(local,remote,backup,conflicts,graph);
    const [item]=review.values;
    assert.equal(item.title,title);
    assert.equal(item.field,'studioMap');
    assert.equal(item.local.count,1);
    assert.match(item.local.text,/PDF 2/);
    assert.match(item.remote.text,/Listen again/);
    assert.ok(!JSON.stringify(review).includes(hash));
    const [values]=notebookConflictValues(local,remote,conflicts,graph);
    assert.deepEqual(values.local.value,local.data.works[0].studioMap);
    assert.deepEqual(values.remote.value,remote.data.works[0].studioMap);
    const html=cloudConflictMarkup({conflicts,conflictReview:review},{lang:'es'});
    for(const expected of ['Shared &lt;score&gt;','Esquema de Estudio','Bloques · 1','Theme','&lt;i&gt;Quiet&lt;/i&gt;','Listen again'])
      assert.ok(html.includes(expected),expected);
  }
});

test('Drive graph preserves both map choices and resolves only /record/studioMap',()=>{
  const entry=(value,parents=[])=>({parents,changes:[{key,value,previous:parents}]});
  const base=work(study('Before')),local={...work(study('Here')),notes:'Other local field'};
  for(const map of [study('Before',{end:4}),undefined]){
    const remote={...work(map),bpm:112};
    for(const [first,second] of [[local,remote],[remote,local]]){
      const graph=mergeCommitGraph(new Map([['0',entry(base)],['1',entry(first,['0'])],['2',entry(second,['0'])]]));
      const detail=graph.conflictDetails[key];
      assert.deepEqual(graph.conflicts,[path]);
      assert.deepEqual(detail.paths,['/record/studioMap']);
      const materialized=graph.records[key];
      const reviewed=studioReviewWork(local,materialized,detail);
      assert.deepEqual(reviewed,{...remote,notes:local.notes});
      assert.deepEqual(materialized.studioMap,first.studioMap);
      const resolved=mergeNotebooks({record:base},{record:local},{record:reviewed},'local',detail.paths);
      assert.deepEqual(resolved.backup.record,{...local,bpm:112});
    }
  }
});

test('a Drive graph without a shared work ancestor does not combine unrelated maps',()=>{
  const first=work(study('First')),second=work(study('Second',{id:'b',start:10,end:15}));
  const entry=value=>({parents:[],changes:[{key,value,previous:[]}]});
  const graph=mergeCommitGraph(new Map([['1',entry(first)],['2',entry(second)]]));
  assert.deepEqual(graph.conflicts,[path]);
  assert.equal(graph.conflictDetails[key].hasBase,false);
  assert.deepEqual(graph.records[key],first);
  assert.deepEqual(studioReviewWork(first,graph.records[key],graph.conflictDetails[key]),second);
});

test('a change beyond the displayed Studio preview invalidates an earlier conflict choice',async t=>{
  const base=cloudRecoveryFixture('en'),local=structuredClone(base),remote=structuredClone(base);
  local.data.works[0].studioMap=study('Phone');
  remote.data.works[0].studioMap=study('x'.repeat(300)+'A');
  let writes=0,applied=0;
  const cloud=createNotebookCloud({
    adapter:{readLinked:async()=>({text:JSON.stringify(remote)}),write:async()=>{writes++;}},
    settings:{read:()=>({mode:'sync',enabled:true,notebookId:base.cloudBackup.sharedNotebookId}),save:()=>{}},
    snapshot:async()=>JSON.stringify(local),eligible:()=>true,readBase:async()=>base,saveBase:async()=>{},
    apply:async()=>{applied++;},backupFactory:options=>createCloudBackup({...options,settings:{read:()=>null,save:()=>{}}}),
  });
  t.after(()=>cloud.stop());
  await cloud.sync();
  assert.equal(cloud.state.status,'conflict',cloud.state.error);
  const before=cloud.state;
  remote.data.works[0].studioMap=study('x'.repeat(300)+'B');
  await cloud.resolve('local');
  assert.equal(cloud.state.status,'conflict',cloud.state.error);
  assert.deepEqual(cloud.state.conflictReview,before.conflictReview);
  assert.notEqual(cloud.state.conflictHash,before.conflictHash);
  assert.equal(writes,0);
  assert.equal(applied,0);
});
