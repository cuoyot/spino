import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { importLibrary, catalogueRecords } from '../src/companion/library.js';
import { catalogueItems, catalogueMarkup } from '../src/companion/catalogue-view.js';
import { libraryDetailMarkup } from '../src/companion/library-view.js';
import { downloadMarkup } from '../src/companion/download-view.js';
import { emptyData } from '../src/companion/model.js';

const library = await importLibrary({ read: path => readFile(`Exercises_Library/${path}`,'utf8') });
const xml = catalogueRecords(library).find(record => record.assets.length);
test('one catalogue searches both formats, sorts titles and excludes research', () => {
  const items = catalogueItems(library);
  assert.equal(items.length,151);
  assert.equal(items.filter(item=>item.format==='pdf').length,96);
  const bach = catalogueItems(library,{}, {query:'Bach'});
  assert.ok(bach.some(item=>item.format==='pdf'));
  assert.ok(bach.some(item=>item.format==='musicxml'));
  assert.equal(catalogueItems(library,{}, {query:'Czerny Op.821'}).length,0);
  const before = structuredClone(library);
  const html = catalogueMarkup(library,{},1);
  assert.equal((html.match(/class="cp-catalogue-row"/g)||[]).length,48);
  assert.doesNotMatch(html,/data-action="(?:library-add-work|add-catalog-work)"/);
  assert.match(html,/data-action="library-more"/);
  assert.deepEqual(library,before);
});
test('downloaded filter and repertoire controls require a local score in either format', () => {
  const local = structuredClone(library), data = emptyData();
  local.executions[xml.piece_id]={assetId:'synthetic-xml'};
  data.downloads=[{catalogId:'mutopia-202',assetId:'synthetic-pdf'}];
  const items=catalogueItems(local,data,{state:'downloaded'});
  assert.equal(items.length,2);
  assert.ok(items.every(item=>item.assetId));
  const html=catalogueMarkup(local,{state:'downloaded'},0,false,{data});
  assert.match(html,/data-action="library-add-work"/);
  assert.match(html,/data-action="add-catalog-work"/);
  assert.doesNotMatch(libraryDetailMarkup(library,xml.piece_id),/data-action="library-add-work"/);
  assert.equal(catalogueItems(local,data,{state:'downloaded',format:'pdf'}).length,1);
});
test('transfers combine formats in one queue and do not duplicate empty panels', () => {
  const data=emptyData(), local=structuredClone(library);
  assert.match(downloadMarkup(data,false,local),/No pending transfers/);
  assert.doesNotMatch(downloadMarkup(data,false,local),/MusicXML \/ MXL transfers|Included library/);
  data.downloadJobs=[{catalogId:'mutopia-202',status:'failed',error:'Failed to fetch'}];
  local.executions[xml.piece_id]={job:{status:'waiting-wifi'}};
  const html=downloadMarkup(data,false,local);
  assert.match(html,/data-action="download-piece"/);
  assert.match(html,/data-action="library-pause"/);
  assert.match(html,/data-action="catalogue-local"/);
});

test('every PDF has a bundled first-page preview with exact edition and licence evidence', async () => {
  const {createHash}=await import('node:crypto');
  const {CATALOG}=await import('../src/companion/catalog.js');
  const index=JSON.parse(await readFile('public/catalogue-previews/pdf/index.json','utf8'));
  assert.equal(index.previews.length,CATALOG.length);
  for(const item of CATALOG) {
    const preview=index.previews.find(preview=>preview.id===item.id);
    assert.equal(preview.revision,item.revision);assert.equal(preview.page,1);
    assert.equal(preview.source,item.source);assert.equal(preview.license,item.licenseLabel);
    const bytes=await readFile(`public/catalogue-previews/pdf/${item.id}.png`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),preview.pngSha256);
    assert.equal(bytes.readUInt32BE(0),0x89504e47);
    if(item.downloadEvidence)assert.equal(preview.pdfSha256,item.downloadEvidence.sha256);
  }
});

test('composition count merges editions and movements and excludes unresolved identities', async () => {
  const {catalogueWorkCount,catalogueWorkId}=await import('../src/companion/catalogue-identity.js');
  const items=catalogueItems(library);
  assert.equal(catalogueWorkCount(items),117);
  assert.equal(items.filter(item=>!catalogueWorkId(item)).length,5);
  const elise=items.filter(item=>/elise/i.test(item.title));
  assert.equal(elise.length,4);assert.equal(catalogueWorkCount(elise),1);
  const minuet=items.filter(item=>catalogueWorkId(item)==='petzold-minuet-bwv-anh114');
  assert.equal(minuet.length,3);assert.equal(catalogueWorkCount(minuet),1);
  const moonlight=items.filter(item=>/moonlight/i.test(item.title));
  assert.equal(moonlight.length,3);assert.equal(catalogueWorkCount(moonlight),1);
  assert.match(catalogueMarkup(library),/117 identified works/);
});

test('period and composer filters combine without reclassifying source credits', () => {
  const classical=catalogueItems(library,{}, {period:'classical'});
  assert.ok(classical.some(item=>item.composer==='Ludwig van Beethoven'));
  assert.ok(classical.some(item=>item.composer==='Wolfgang Amadeus Mozart'));
  const mozart=catalogueItems(library,{}, {period:'classical',composer:'Wolfgang Amadeus Mozart'});
  assert.ok(mozart.length>0);assert.ok(mozart.every(item=>item.composer==='Wolfgang Amadeus Mozart'));
  assert.ok(catalogueItems(library,{}, {period:'impressionist'}).every(item=>item.composer==='Claude Debussy'));
  assert.equal(catalogueItems(library,{}, {period:'impressionist',composer:'Erik Satie'}).length,0);
  assert.ok(catalogueItems(library,{}, {period:'modern',composer:'Erik Satie'}).length>=4);
  const albeniz=catalogueItems(library,{}, {period:'romantic',composer:'Isaac Albéniz'});
  assert.equal(albeniz.length,1);assert.equal(albeniz[0].record.instrumentation,'Piano solo');
  assert.equal(albeniz[0].record.downloadEvidence.pages,8);
});

test('each Christmas study also appears in repertoire alongside personal notes', async () => {
  const { workDetailMarkup } = await import('../src/companion/work-detail.js');
  const songs = catalogueItems(library, {}, { query: 'Christmas' });
  assert.equal(songs.length, 22);
  const work = { id: 'test', title: 'My song', notes: 'Keep my fingering', bpm: 60 };
  assert.doesNotMatch(workDetailMarkup(work), /Suggested study/);
  for (const song of songs) {
    const html = workDetailMarkup({ ...work, catalogId: song.id });
    assert.match(html, /Keep my fingering/);
    assert.match(html, /Suggested study · 10 min/);
    assert.match(html, /Warm up · 2 min.*Practise · 5 min.*Check · 3 min/s);
  }
});

test('all suggested studies are valid editable Studio maps', async () => {
  const { suggestedBlocks } = await import('../src/companion/christmas-studies.js');
  const { emptyMap, readMap } = await import('../src/companion/studio/map.js');
  assert.equal(suggestedBlocks('mutopia-75'), null);
  for (const song of catalogueItems(library, {}, { query: 'Christmas' })) {
    const blocks = suggestedBlocks(song.id);
    assert.deepEqual(readMap({ ...emptyMap(), blocks }).blocks, blocks);
    assert.equal(blocks.length, 3);
    assert.ok(blocks.every(b => b.note && b.end <= ({'christmas-silent-night':12,'christmas-silent-night-eb':28,'christmas-jingle-bells-c':32,'christmas-jingle-bells-g':32}[song.id] || 16)));
  }
});

test('Christmas editions show levels and retain credits even for public domain music', async () => {
  const { CHRISTMAS_EDITIONS } = await import('../src/companion/christmas-editions.js');
  const { workDetailMarkup } = await import('../src/companion/work-detail.js');
  const { createHash } = await import('node:crypto');
  const { previews } = JSON.parse(await readFile('public/catalogue-previews/pdf/index.json'));
  const html = catalogueMarkup(library, { query: 'Christmas' }, 0, false, { lang: 'es' });
  assert.equal(CHRISTMAS_EDITIONS.length, 17);
  assert.equal(catalogueItems(library, {}, { query: 'Christmas intermedio' }, 'es').length, 9);
  for (const label of ['Principiante','Fácil','Intermedio','Avanzado']) assert.ok(html.includes(label));
  for (const item of CHRISTMAS_EDITIONS) {
    const markup = workDetailMarkup({ id: 'test', catalogId: item.id, title: item.title });
    assert.ok(markup.includes(item.provider) && markup.includes(item.editor));
    assert.ok(markup.includes(item.source) && markup.includes(item.licenseLabel));
    const pdf = await readFile('public/' + item.download);
    assert.equal(createHash('sha256').update(pdf).digest('hex'), previews.find(p => p.id === item.id).pdfSha256);
  }
});
