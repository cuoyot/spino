import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { cloudRecoveryFixture } from '../scripts/review/cloud-recovery-fixture.mjs';
import { syntheticNotebookDrive } from './fixtures/drive/notebook-server.js';
import { createIncrementalNotebookAdapter } from '../src/companion/drive-incremental.js';
import { createNotebookCloud } from '../src/companion/cloud-sync.js';
import { backupHash, createCloudBackup } from '../src/companion/cloud-backup.js';
import { backupFingerprint, createCompleteBackup, inspectCompleteBackup } from '../src/companion/complete-backup.js';
import { convertBackup, inspectBackup } from '../src/companion/backup-format.js';
import { beginSession, block, saveSession } from '../src/companion/model.js';
import { digest } from '../src/companion/library.js';
import { emptyMap, readMap } from '../src/companion/studio/map.js';

async function notebook() {
  const book = cloudRecoveryFixture('en');
  const work = book.data.works[0];
  work.addedAt = '2026-12-01T10:00:00Z';
  book.data.works.push({ ...work, id: 'same-title' });
  const practice = beginSession({ title: 'Review', context: 'piano', blocks: [block('repertoire', { workId: work.id })] });
  practice.elapsedMs = practice.blockElapsedMs = 60000;
  saveSession(book.data, practice);
  const sha256 = await digest(Buffer.from(book.assets[0].base64, 'base64'));
  work.studioMap = readMap({
    ...emptyMap(),
    blocks: [{
      id: 'pickup', kind: 'section', name: 'Opening', movement: 1, start: 0, end: 1,
      parent: '', link: '', relation: '', group: 'A', cue: 'Lift', note: 'Softly',
      pdfStart: { sha256, page: 1, x: .15, y: .2 },
    }],
    score: { sha256, systems: [{ movement: 1, page: 1, start: 0, top: .1, bottom: .4, cuts: [.1, .4, .9] }] },
  });
  return book;
}

function settings() {
  let value = {};
  return { read: () => value, save: next => { value = structuredClone(next); } };
}

function device(t, server, initial) {
  let local = structuredClone(initial), base = null;
  const journal = new Map();
  const adapter = createIncrementalNotebookAdapter({
    native: server.native(), fastReads: true, settings: settings(), recovery: { saveRecovery: async () => {} },
    journal: { get: async key => structuredClone(journal.get(key)), set: async (key, value) => journal.set(key, structuredClone(value)) },
  });
  const cloud = createNotebookCloud({
    adapter, settings: settings(), eligible: () => true, delay: 100000,
    backupFactory: options => createCloudBackup({ ...options, settings: settings() }),
    snapshot: async () => JSON.stringify(local),
    readBase: async () => base, saveBase: async value => { base = structuredClone(value); },
    apply: async (text, value) => { local = JSON.parse(text); base = structuredClone(value); },
  });
  t.after(() => cloud.stop());
  return {
    adapter, cloud, get book() { return local; },
    edit(fn) { fn(local.data.works[0]); cloud.markDirty(); },
    async sync() { await cloud.sync(); assert.equal(cloud.state.status, 'saved', cloud.state.error); },
  };
}

test('joining an older Drive notebook can add a local Studio map without duplicating its work', async t => {
  const server = syntheticNotebookDrive(), local = await notebook(), older = structuredClone(local);
  delete older.data.works[0].studioMap;
  const a = device(t, server, older), b = device(t, server, local);
  await a.cloud.createShared();
  assert.equal(a.cloud.state.status, 'saved', a.cloud.state.error);
  b.adapter.choose(a.adapter.info.fileId);
  await b.cloud.joinShared();
  assert.equal(b.cloud.state.status, 'saved', b.cloud.state.error);
  await a.sync();
  for (const d of [a, b]) assert.deepEqual(d.book.data.works, local.data.works);
});

test('Studio survives incremental Drive sync both ways, including clearing the last block before downloading a PDF', async t => {
  const server = syntheticNotebookDrive(), source = await notebook();
  const a = device(t, server, source), b = device(t, server, cloudRecoveryFixture('en'));
  await a.cloud.createShared();
  assert.equal(a.cloud.state.status, 'saved', a.cloud.state.error);
  b.adapter.choose(a.adapter.info.fileId);
  await b.cloud.joinShared(null, { keepLocal: false });
  assert.equal(b.cloud.state.status, 'saved', b.cloud.state.error);
  assert.deepEqual(b.book.data.works, source.data.works);
  assert.equal(b.book.assets[0].base64, undefined);
  const original = structuredClone(b.book.assets);
  b.edit(work => { work.studioMap.blocks[0].note = 'Relax the wrist'; });
  a.edit(work => { work.bpm = 76; });
  await b.sync();
  await a.sync();
  await b.sync();
  const expected = structuredClone(source.data.works);
  expected[0].bpm = 76;
  expected[0].studioMap.blocks[0].note = 'Relax the wrist';
  for (const d of [a, b]) assert.deepEqual(d.book.data.works, expected);

  for (const [writer, reader, settings] of [
    [a, b, {lastTempo:106, restSeconds:15}],
    [b, a, {lastTempo:114}],
    [a, b, {restSeconds:0}],
    [b, a, {restSeconds:30}],
  ]) {
    writer.edit(work => { Object.assign(work.studioMap.blocks[0], settings); });
    await writer.sync();
    await reader.sync();
    Object.assign(expected[0].studioMap.blocks[0], settings);
    assert.deepEqual(reader.book.data.works, expected);
    assert.deepEqual(reader.book.assets, original);
  }

  a.edit(work => { work.studioMap = emptyMap(); });
  await a.sync();
  await b.sync();
  expected[0].studioMap = emptyMap();
  for (const d of [a, b]) {
    assert.deepEqual(d.book.data.works, expected);
    assert.deepEqual(d.book.data.sessions, source.data.sessions);
    assert.deepEqual(d.book.assets, original);
  }
  const { remoteContent, ...pdf } = await b.adapter.downloadAsset(source.assets[0].id);
  assert.deepEqual(remoteContent, original[0].remoteContent);
  assert.deepEqual(pdf, source.assets[0]);
});

test('Studio edits change the daily backup fingerprint and survive organized JSON and complete ZIP round trips', async () => {
  const book = await notebook();
  book.data.works[0].studioMap.blocks[0].lastTempo = 140;
  book.data.works[0].studioMap.blocks[0].restSeconds = 0;
  const rows = book.data.works[0].studioMap.score.systems;
  rows.push({ ...rows[0], page: 2, start: 1, cuts: [.1, .3, .7, .9], alternates: [0, 2] });
  const text = JSON.stringify(book);
  const changed = structuredClone(book);
  changed.data.works[0].studioMap.blocks[0].cue = 'Breathe';
  assert.notEqual(await backupFingerprint(text, []), await backupFingerprint(JSON.stringify(changed), []));
  const organized = inspectBackup(convertBackup(text, 2)).backup;
  const archive = await createCompleteBackup({ text, records: [] });
  const restored = await inspectCompleteBackup(archive);
  for (const result of [organized, restored.backup]) {
    assert.deepEqual(result.data, book.data);
    assert.deepEqual(result.assets, book.assets);
  }
});

test('an invalid Studio marker cannot replace the last valid incremental notebook', async t => {
  const d = device(t, syntheticNotebookDrive(), await notebook());
  await d.cloud.createShared();
  assert.equal(d.cloud.state.status, 'saved', d.cloud.state.error);
  const original = await d.adapter.readLinked();
  const invalid = JSON.parse(original.text);
  invalid.data.works[0].studioMap.blocks[0].pdfStart.x = 1.1;
  await assert.rejects(d.adapter.write({ text: JSON.stringify(invalid), expectedHash: original.hash }), /invalid/);
  assert.equal((await d.adapter.readLinked()).text, original.text);
});

test('a complete ZIP with a valid checksum still rejects an invalid Studio map', async () => {
  const book = await notebook();
  book.data.works[0].studioMap.score.systems[0].cuts = [.1, .7, .4];
  const text = JSON.stringify(book);
  const manifest = { format: 'spino-complete-backup', version: 1, recordings: [], notebookHash: await backupHash(text) };
  const archive = new Blob([zipSync({
    'notebook.json': strToU8(text),
    'manifest.json': strToU8(JSON.stringify(manifest)),
  })]);
  await assert.rejects(inspectCompleteBackup(archive), /invalid/);
});
