import { readMap } from './map.js';

// Keep existing keys and revision counters on the device. Only the map belongs
// to the portable work. Titles and PDF filenames are not unique identifiers.
export const studyKey = (generation, {id, addedAt}) => ['study-v1', generation, id, addedAt || ''];
const identity = (id, addedAt) => JSON.stringify([id, addedAt || '']);
const workKey = work => identity(work.id, work.addedAt);
const same = (saved, map) => JSON.stringify(saved && readMap(saved.map)) === JSON.stringify(map);

// Read the current notebook's study keys in the same transaction as its works.
// The array upper bound sorts after every string work ID in IndexedDB.
function withStudies(state, visit) {
  const stamp = state.get('study-generation');
  stamp.onsuccess = () => {
    const generation = stamp.result;
    if (!generation) return visit(null, new Map());
    const prefix = ['study-v1', generation];
    const range = IDBKeyRange.bound(prefix, [...prefix, []], false, true);
    const keys = state.getAllKeys(range);
    const entries = state.getAll(range);
    entries.onsuccess = () => visit(generation, new Map(keys.result.map((key, index) =>
      [identity(key[2], key[3]), entries.result[index]])));
  };
}

export function exportStudies(state) {
  return new Promise((resolve, reject) => {
    state.transaction.addEventListener('abort', () => reject(state.transaction.error), {once:true});
    withStudies(state, (_, entries) => resolve(entries));
  });
}

export function attachStudies(data, entries) {
  for (const work of data.works) {
    const saved = entries.get(workKey(work));
    if (saved) work.studioMap = readMap(saved.map);
  }
}

// A device still on an older app can receive studioMap as an unknown work
// field. On upgrade, use it only if Studio has no independent local edits.
export function adoptInlineStudies(state) {
  const current = state.get('current');
  const baseline = state.get('cloud-sync-base-v1');
  withStudies(state, (generation, entries) => {
    const data = current.result;
    if (!data?.works.some(work => work.studioMap)) return;
    if (!generation) {
      generation = crypto.randomUUID();
      state.put(generation, 'study-generation');
    }
    const differing = new Set();
    for (const work of data.works) {
      if (!work.studioMap) continue;
      const saved = entries.get(workKey(work)), map = readMap(work.studioMap);
      if (!saved) state.put({revision: 1, map}, studyKey(generation, work));
      else if (!same(saved, map)) differing.add(workKey(work));
      delete work.studioMap;
    }
    state.put(data, 'current');
    // The old app acknowledged the work but never showed this map. Let the
    // next sync compare both full maps as additions and ask which to keep.
    if (differing.size && baseline.result?.data?.works) {
      for (const work of baseline.result.data.works) {
        if (differing.has(workKey(work))) delete work.studioMap;
      }
      state.put(baseline.result, 'cloud-sync-base-v1');
    }
  });
}

// A manual restore starts a fresh generation even when work IDs match.
// Normal sync only invalidates open editors whose map actually changed.
export function restoreStudies(state, works, {replace, expectedWorks, onConflict}) {
  const incoming = new Map();
  for (const work of works) {
    if (work.studioMap === undefined) continue;
    incoming.set(workKey(work), work.studioMap);
    delete work.studioMap;
  }
  if (replace) {
    const generation = crypto.randomUUID();
    state.put(generation, 'study-generation');
    for (const work of works) {
      const map = incoming.get(workKey(work));
      if (map) state.put({revision: 1, map}, studyKey(generation, work));
    }
    return;
  }
  withStudies(state, (generation, entries) => {
    // A local edit may have finished while the incoming scores were loading.
    if (expectedWorks?.some(work => !same(entries.get(workKey(work)), work.studioMap))) {
      onConflict();
      return;
    }
    if (!generation && incoming.size) {
      generation = crypto.randomUUID();
      state.put(generation, 'study-generation');
    }
    for (const work of works) {
      const key = workKey(work), previous = entries.get(key), map = incoming.get(key);
      if (same(previous, map)) continue;
      if (map) state.put({revision: (previous?.revision || 0) + 1, map}, studyKey(generation, work));
      else state.delete(studyKey(generation, work));
    }
  });
}
