import {localDate, weekOf} from './model.js';

// Keep derived summaries out of the notebook, original takes and Drive uploads.
// The media store's existing meta store belongs to one local notebook. A full
// media reset clears those keys too, without a database migration.
const prefix = 'performance.v1.';
const revision = record => record.mediaTakeId || record.id;
const validCount = n => Number.isSafeInteger(n) && n >= 0;
const validTempo = n => Number.isFinite(n) && n > 0;
const validScore = n => validCount(n) && n <= 100;
let active;

function openDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    // Only the media store may create this database and assign an installation.
    request.onupgradeneeded = () => request.transaction.abort();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function bindPerformanceHistory(records) {
  const notebook = localStorage.getItem('spino.recovered-notebook');
  const database = notebook ? notebook + '-media' : 'spino-local-media';
  const context = active = {database, records, summaries:new Map()};
  if (!records().length) return;
  let db;
  try {
    db = await openDatabase(database);
    const meta = db.transaction('meta').objectStore('meta');
    const range = IDBKeyRange.bound(prefix, prefix + '\uffff');
    const entries = await new Promise((resolve, reject) => {
      const read = meta.getAll(range);
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
    for (const entry of entries) {
      if (validSummary(entry)) context.summaries.set(storageKey(entry), entry);
    }
  } catch (error) {
    console.warn('Could not read local performance summaries.', error);
  } finally {
    db?.close();
  }
}

function validSummary(row) {
  return row && row.recordId && row.installation && row.take && row.assetId &&
    ['audio','midi'].includes(row.source) && Number.isFinite(Date.parse(row.date)) &&
    validScore(row.score) && validCount(row.start) && validCount(row.end) && row.start <= row.end &&
    Array.isArray(row.parts) && row.parts.every(p => typeof p === 'string') &&
    Array.isArray(row.bars) && row.bars.every(validCount) &&
    [row.correct,row.expected,row.evaluated,row.extra,row.onTime,row.paired].every(validCount) &&
    row.expected >= row.evaluated && row.evaluated > 0 && row.correct <= row.evaluated && row.onTime <= row.paired &&
    (row.manual === null || validTempo(row.manual)) && (row.bpm === null || validTempo(row.bpm));
}

export function performanceSummary({record,workId,workTitle,assetId,assetHash,scoreTitle,partIds,start,end,repeats,bpm,result}) {
  if (!record || record.draft || record.remoteOnly || !validScore(result?.score)) throw Error('A scored recording is required.');
  // A repeated bar or a chord with several issues counts once in each take.
  const bars = new Set();
  for (const e of result.events || []) {
    if (!validCount(e.measure) || e.measure < start || e.measure > end || e.kind === 'uncertain') continue;
    if (['extra','wrong','missing'].includes(e.kind) || ['early','late'].includes(e.timing)) bars.add(e.measure);
  }
  const row = {
    installation:record.installation, recordId:record.id, take:revision(record), date:record.createdAt,
    source:record.kind, workId:workId || '', workTitle:workTitle || '', assetId, assetHash:assetHash || '',
    scoreTitle:scoreTitle || '', parts:[...new Set(partIds || [])].sort(), start, end, repeats:!!repeats,
    manual:bpm ?? null, bpm:validTempo(result.bpm) ? result.bpm : null,
    score:result.score, correct:result.correct, expected:result.expected,
    evaluated:result.evaluated ?? result.expected, extra:result.extra,
    onTime:result.onTime, paired:result.paired, bars:[...bars].sort((a,b) => a-b),
  };
  if (!validSummary(row)) throw Error('Invalid performance summary.');
  return row;
}

// Automatic estimates can move slightly. Reanalysis replaces a take's summary
// even if it now belongs to a different automatic tempo band.
const scope = r => [r.installation,r.workId,r.assetId,r.assetHash,r.parts,r.start,r.end,r.repeats,r.source,r.manual];
const storageKey = r => prefix + JSON.stringify([r.take, ...scope(r)]);
const tempoBand = r => r.manual ?? (r.bpm === null ? null : Math.floor(Math.round(r.bpm) / 5) * 5);

export async function savePerformance(input) {
  const context = active;
  if (!context) throw Error('Performance history is unavailable.');
  // The recorder can still be open immediately after saving. Its in-memory
  // draft lacks the installation identifier assigned when the bytes were put.
  const current = context.records().find(r=>r.id===input.record?.id);
  const summary = performanceSummary({...input,record:{
    ...input.record,installation:input.record?.installation || current?.installation,
  }});
  const key = storageKey(summary);
  const db = await openDatabase(context.database);
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['meta','recordings'],'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || Error('The saved recording changed.'));
      const read = tx.objectStore('recordings').get(summary.recordId);
      read.onsuccess = () => {
        const saved = read.result;
        if (!saved || saved.draft || saved.installation !== summary.installation ||
            revision(saved) !== summary.take || saved.kind !== summary.source || saved.createdAt !== summary.date) {
          tx.abort();
          return;
        }
        tx.objectStore('meta').put(summary,key);
      };
    });
    context.summaries.set(key,summary);
    return summary;
  } finally {
    db.close();
  }
}

function median(values) {
  const list = values.filter(Number.isFinite).sort((a,b) => a-b);
  if (!list.length) return null;
  const mid = Math.floor(list.length/2);
  return list.length % 2 ? list[mid] : (list[mid-1]+list[mid])/2;
}

export function performanceSeries(summaries, recordings) {
  const current = new Map(recordings.filter(r => !r.draft).map(r => [r.id,r]));
  const unique = new Map();
  for (const row of summaries) {
    if (!validSummary(row)) continue;
    const record = current.get(row.recordId);
    if (!record || record.installation !== row.installation || revision(record) !== row.take ||
        record.kind !== row.source || record.createdAt !== row.date) continue;
    unique.set(storageKey(row),row);
  }
  const groups = new Map();
  for (const row of [...unique.values()].sort((a,b) => Date.parse(b.date)-Date.parse(a.date))) {
    const band = tempoBand(row);
    const key = JSON.stringify([...scope(row),band]);
    if (!groups.has(key)) groups.set(key,{reference:row,band,weeks:new Map(),issues:new Map(),count:0});
    const group = groups.get(key);
    group.count++;
    const monday = weekOf(localDate(new Date(row.date)));
    if (!group.weeks.has(monday)) group.weeks.set(monday,[]);
    const recording = current.get(row.recordId);
    group.weeks.get(monday).push({
      ...row, title:recording.title, remoteOnly:recording.remoteOnly,
      notes:100*row.correct/(row.evaluated+row.extra), timing:row.paired ? 100*row.onTime/row.paired : null,
    });
    for (const bar of row.bars) group.issues.set(bar,(group.issues.get(bar)||0)+1);
  }
  return [...groups.values()].map(({reference,band,count,weeks,issues}) => ({
    reference, band, count,
    weeks:[...weeks].map(([monday,takes]) => ({
      monday,takes,score:median(takes.map(t=>t.score)),
      notes:median(takes.map(t=>t.notes)),timing:median(takes.map(t=>t.timing)),
    })),
    recurring:[...issues].filter(([,n])=>n>=2).sort(([a,x],[b,y])=>y-x||a-b).slice(0,3),
  }));
}

export function currentPerformances() {
  return active ? performanceSeries(active.summaries.values(),active.records()) : [];
}
