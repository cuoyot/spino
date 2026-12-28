import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyMap, changeBlock, readMap, removeBlock, parseCopy, defaultRestSeconds, maxRestSeconds} from '../src/companion/studio/map.js';
import {blockEditor} from '../src/companion/studio/edit.js';
import {entryCopy} from '../src/companion/studio/copy.js';
import {APP_LANGUAGES, setAppLanguage} from '../src/companion/locale.js';
import {workDetailMarkup} from '../src/companion/work-detail.js';

const a = {id:'a',kind:'section',name:'A',start:0,end:4,movement:1,parent:'',cue:'',note:'',link:'',relation:''};
const phrase = {...a,kind:'phrase',id:'intro',name:'First phrase',parent:'a',end:2};
const repeat = {...a,id:'return',name:'A′',start:9,end:12,link:'a',relation:'opening',cue:'Bass changes'};
const documentWith = (...blocks) => readMap({...emptyMap(),blocks});

test('pickup, multiple movements, nested phrases and overlapping practice ranges preserve written order', () => {
  const passage = {...a,kind:'passage',id:'join',start:4,end:10};
  const next = {...a,id:'next',movement:2};
  const map = documentWith(next,repeat,phrase,a,passage);
  assert.deepEqual(map.blocks.map(b=>b.id),['a','intro','join','return','next']);
  const edited = changeBlock(map,{...a,name:'Opening'});
  assert.equal(edited.blocks[3].link,'a');
  assert.equal(map.blocks[0].name,'A');
  assert.deepEqual(removeBlock(edited,'intro').blocks.map(b=>b.id),['a','join','return','next']);
});

test('a saved loop tempo belongs to its own block and survives a portable map copy', () => {
  const passage = {...a,kind:'passage',id:'join',start:4,end:10};
  const map = documentWith({...a,lastTempo:30}, {...phrase,lastTempo:140}, {...passage,lastTempo:240}, repeat);
  const restored = parseCopy(JSON.stringify(map));
  assert.deepEqual(restored.blocks.map(b=>b.lastTempo), [30,140,240,undefined]);
  assert.deepEqual(restored.blocks[3], repeat);
  for (const lastTempo of [null,29,241,60.5,'136',true,{},NaN,Infinity]) {
    assert.throws(() => documentWith({...a,lastTempo}), /invalid/);
  }
});

test('block rests preserve zero, explicit durations and the absence of a setting in older maps', () => {
  const passage = {...a,kind:'passage',id:'join',start:4,end:10};
  const map = documentWith({...a,restSeconds:0}, {...phrase,restSeconds:15}, {...passage,restSeconds:300}, repeat);
  const restored = parseCopy(JSON.stringify(map));
  assert.equal(maxRestSeconds,300);
  assert.deepEqual(restored.blocks.map(b=>b.restSeconds ?? defaultRestSeconds), [0,15,300,10]);
  assert.deepEqual(restored.blocks[3], repeat);
  for (const restSeconds of [null,-1,301,3.5,'20',false,{},NaN,Infinity]) {
    assert.throws(() => documentWith({...a,restSeconds}), /invalid/);
  }
});

test('editing a name or note retains the latest loop settings even if saved after opening', async () => {
  const map = documentWith({...a,lastTempo:80,restSeconds:25}, phrase);
  const current = changeBlock(map, {...a,lastTempo:92,restSeconds:0});
  let submit, edited;
  const elements = {kind:{value:'section'}, parent:{closest:()=>({})}, movement:{}, start:{}, end:{}, link:{}, relation:{}};
  blockEditor({
    map, original:map.blocks[0], t:entryCopy(), esc:String, formEnd:()=>'',
    showDialog(title, body, save) { submit = save; },
    dialog:{querySelector:()=>({elements}), close(){}},
    commit(change) { edited = change(current); },
  });
  const values = {...a,name:'Opening',note:'Relax the wrist'};
  await submit(Object.entries(values));
  assert.deepEqual(edited.blocks, [{...values,lastTempo:92,restSeconds:0},phrase]);
});

test('formal ranges are inclusive, ordered and constrained to their parent and movement', () => {
  for (const change of [{start:-1},{start:3.5},{end:10000},{start:5},{movement:0}]) {
    assert.throws(()=>documentWith({...a,...change}),/range/);
  }
  assert.throws(()=>documentWith(a,{...repeat,start:4}),/overlap/);
  assert.throws(()=>documentWith(a,phrase,{...phrase,id:'second',start:2,end:4}),/overlap/);
  assert.throws(()=>documentWith(a,{...phrase,movement:2}),/outside/);
  assert.throws(()=>changeBlock(documentWith(a,phrase),{...a,end:1}),/outside/);
  assert.throws(()=>documentWith({...a,parent:'a'}),/outside/);
});

test('deletion and edits cannot strand phrases, break links or introduce cycles', () => {
  assert.throws(()=>removeBlock(documentWith(a,phrase),'a'),/linked/);
  assert.throws(()=>removeBlock(documentWith(a,repeat),'a'),/linked/);
  assert.throws(()=>documentWith(repeat),/broken/);
  assert.throws(()=>documentWith({...a,link:'a',relation:'opening'}),/broken/);
  assert.throws(()=>documentWith({...a,link:repeat.id,relation:'repeat'},repeat),/broken/);
  assert.throws(()=>documentWith(a,a),/invalid/);
});

test('map files contain only known fields and never select a notebook, work or asset', () => {
  const clean = documentWith(a,repeat);
  const external = {...clean,workId:'another',blocks:[{...a,assetId:'other'},repeat]};
  assert.deepEqual(parseCopy(JSON.stringify(external)),clean);
  for (const file of ['bad JSON',null,{...clean,version:2},{...clean,blocks:[repeat]},
    {...clean,blocks:[{...a,id:'" onclick="'}]}, {...clean,blocks:[{...a,note:'x'.repeat(2001)}]}]) {
    assert.throws(()=>parseCopy(JSON.stringify(file)),/invalid/);
  }
});

test('Studio appears only in opted-in active work details in each supported language', () => {
  const names = {en:'Studio',es:'Estudio',ca:'Estudi',de:'Studio',hu:'Stúdió'};
  const work = {id:'musical-id',title:'A′',bpm:80};
  try {
    for (const lang of Object.keys(APP_LANGUAGES)) {
      setAppLanguage(lang);
      const studio = entryCopy();
      assert.equal(studio.title,names[lang]);
      assert.ok(Object.values(studio).every(value=>value?.trim()));
      assert.ok(workDetailMarkup(work,{studio}).includes(studio.title));
      assert.doesNotMatch(workDetailMarkup(work),/open-studio/);
      assert.doesNotMatch(workDetailMarkup({...work,trashedAt:'2026-01-02'},{studio}),/open-studio/);
    }
  } finally {setAppLanguage('en');}
});

test('legacy grouping is reversible and does not change identities',async()=>{
  const {groupRuns}=await import('../src/companion/studio/map.js');
  const blocks=Array.from({length:15},(_,i)=>({...a,id:'s'+i,start:i,end:i}));
  assert.deepEqual(groupRuns(blocks,'Part').map(r=>r.items.length),[4,4,4,3]);
  assert.equal(groupRuns(blocks.slice(0,4),'Part')[0].name,'');
  const cleared=documentWith(...blocks.map(b=>({...b,group:''})));
  assert.equal(groupRuns(cleared.blocks,'Part')[0].name,'');
  assert.deepEqual(cleared.blocks.map(b=>b.id),blocks.map(b=>b.id));
  assert.equal(blocks[0].group,undefined);
});
