import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'vite';
import { openBrowser } from './browser.js';
import { cloudRecoveryFixture } from '../scripts/review/cloud-recovery-fixture.mjs';
import { emptyMap } from '../src/companion/studio/map.js';
import { mergeNotebooks } from '../src/companion/cloud-merge.js';

test('existing Studio maps follow notebook exports, sync and restores in IndexedDB', {timeout: 60000}, async t => {
  // Exercise the real store in a disposable Chromium profile without starting
  // the app's timers or connecting a real account.
  const [bundle] = await build({configFile:false, publicDir:false, logLevel:'error', build:{
    lib:{entry:'src/companion/store.js',name:'storeModule',formats:['iife']}, write:false,
  }});
  const {send, evaluate, url, errors} = await openBrowser(t, {rootDirectory:'src/companion/studio'});
  await send('Page.navigate', {url:new URL('/studio.css',url).href});
  await evaluate(bundle.output[0].code);
  const old = cloudRecoveryFixture();
  old.data.works.push({...old.data.works[0], id:'other', addedAt:'2026-10-19T10:00:00Z'});
  const map = {...emptyMap(), blocks:[{
    id:'a', name:'Opening', kind:'section', movement:1, start:0, end:2,
    cue:'Breathe', note:'Keep the pulse', parent:'', link:'', relation:'',
    pdfStart:{sha256:'b'.repeat(64), page:2, x:.2, y:.3},
  }]};
  const run = fn => evaluate('('+fn.toString()+')()');
  await evaluate('window.oldBook='+JSON.stringify(old)+'; window.study='+JSON.stringify(map)+'; true');
  // Simulate the layout in beta 183, including abandoned generations and
  // a recycled work ID with a different creation date.
  await run(async () => {
    window.a = await storeModule.openStore('device-a');
    window.b = await storeModule.openStore('device-b');
    window.one = oldBook.data.works[0];
    window.two = oldBook.data.works[1];
    window.snapshot = async store => JSON.parse(await store.export());
    await a.restore(JSON.stringify(oldBook));
    await new Promise((resolve,reject) => {
      const open = indexedDB.open('device-a');
      open.onsuccess = () => {
        const tx = open.result.transaction('state','readwrite'), state = tx.objectStore('state');
        state.put('beta183','study-generation');
        state.put({revision:9,map:study},['study-v1','beta183',one.id,'']);
        state.put({revision:3,map:study},['study-v1','retired',two.id,two.addedAt]);
        state.put({revision:4,map:study},['study-v1','beta183',two.id,'2023-01-01']);
        tx.oncomplete = () => {open.result.close();resolve();};
        tx.onabort = () => reject(tx.error);
      };
    });
    window.edits = 0;
    a.onChange(()=>edits++);
    window.editor = await a.localStudy(one);
    window.blank = await a.localStudy(two);
  });
  const first = await run(async () => snapshot(a));
  assert.deepEqual(first.data.works, [{...old.data.works[0],studioMap:map},old.data.works[1]]);
  assert.doesNotMatch(JSON.stringify(first),/beta183|study-generation|study-v1/);
  assert.equal(await evaluate('edits'), 0);
  assert.equal(await evaluate('editor.snapshot.revision'), 9);
  assert.equal(await evaluate('blank.snapshot === undefined'), true);

  const changed = await run(async () => {
    const next = structuredClone(study);
    next.blocks[0].note = 'After the pickup';
    const pending = editor.save(next,9);
    const copy = await snapshot(a);
    await pending;
    await b.restore(JSON.stringify(copy));
    window.received = await b.localStudy(one);
    return {edits, received:received.snapshot.map, stored:(await b.load()).works, assets:copy.assets};
  });
  assert.equal(changed.edits, 1);
  assert.equal(changed.received.blocks[0].note, 'After the pickup');
  assert.deepEqual(changed.stored,old.data.works);
  assert.deepEqual(changed.assets,first.assets);

  const synced = await run(async () => {
    const stale = await a.localStudy(one);
    const before = await snapshot(a);
    const next = structuredClone(received.snapshot.map);
    next.blocks[0].name = 'Reprise';
    await received.save(next,received.snapshot.revision);
    const incoming = await snapshot(b);
    const apply = () => a.restore(JSON.stringify(incoming),{syncBase:incoming,expectedWorks:before.data.works});
    await apply();
    const latest = await a.localStudy(one);
    const saved = await snapshot(a);
    await a.restore(JSON.stringify(saved), {syncBase:saved,expectedWorks:saved.data.works});
    const same = await a.localStudy(one);
    const failure = promise => promise.then(()=>null,e=>e.code||e.message);
    const rejected = await failure(stale.save(study,stale.snapshot.revision));
    await blank.save(study,0);
    const race = await failure(apply());
    return {revision:latest.snapshot.revision, same:same.snapshot.revision, rejected, race,
      works:(await snapshot(a)).data.works, baseline:(await a.syncBase()).data.works};
  });
  assert.equal(synced.revision,11);
  assert.equal(synced.same,11);
  assert.equal(synced.rejected,'conflict');
  assert.equal(synced.race,'CONFLICT');
  assert.equal(synced.works[0].studioMap.blocks[0].name,'Reprise');
  assert.deepEqual(synced.works[1].studioMap,map);
  assert.equal(synced.baseline[1].studioMap,undefined);

  const restored = await run(async () => {
    const before = await snapshot(a), invalid = structuredClone(before);
    invalid.data.works[0].studioMap.blocks[0].pdfStart.page = 0;
    const rejected = await a.restore(JSON.stringify(invalid)).then(()=>false,()=>true);
    const kept = await snapshot(a);
    const previous = await a.localStudy(one);
    await a.restore(JSON.stringify(oldBook));
    const absent = !(await a.localStudy(one)).snapshot;
    await a.restore(JSON.stringify(before));
    const stale = await previous.save(study,previous.snapshot.revision).then(()=>null,e=>e.message);
    return {rejected, kept:kept.data.works, absent, stale, final:(await snapshot(a)).data.works};
  });
  assert.equal(restored.rejected,true);
  assert.deepEqual(restored.kept,synced.works);
  assert.equal(restored.absent,true);
  assert.equal(restored.stale,'conflict');
  assert.deepEqual(restored.final,synced.works);

  // An older device may sync with an updated device before upgrading itself.
  // A map seen only as an unknown work field must not mask a local edit.
  const upgraded = await run(async () => {
    const tablet = await storeModule.openStore('older-tablet');
    await tablet.save(oldBook.data);
    const existing = await tablet.localStudy(one);
    await existing.save(study,0);
    const remote = structuredClone(oldBook);
    for (const work of remote.data.works) work.studioMap = structuredClone(study);
    remote.data.works[0].studioMap.blocks[0].note = 'Incoming tablet change';
    await tablet.save(remote.data);
    await tablet.saveSyncBase(remote);
    const current = await tablet.load();
    const local = await snapshot(tablet);
    return {current,local,remote,base:await tablet.syncBase(),second:(await tablet.localStudy(two)).snapshot};
  });
  assert.deepEqual(upgraded.current.works,old.data.works);
  assert.deepEqual(upgraded.local.data.works[0].studioMap,map);
  assert.deepEqual(upgraded.second.map,map);
  assert.deepEqual(mergeNotebooks(upgraded.base,upgraded.local,upgraded.remote).conflicts,
    ['/data/works/synthetic-work/studioMap']);
  assert.deepEqual(errors,[]);
});
