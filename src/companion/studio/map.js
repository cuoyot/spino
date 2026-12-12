export const kinds = ['section', 'phrase', 'passage'];
export const relations = ['repeat', 'variation', 'transposition', 'pattern', 'opening'];
export const order = (a,b) => a.movement - b.movement || a.start - b.start || b.end - a.end;
export const emptyMap = () => ({ format: 'spino-studio-map', version: 1, blocks: [] });
export const maxCopyBytes = 20000000;
const validText = (s, max) => typeof s === 'string' && s.length <= max;
const bar = n => Number.isInteger(n) && n >= 0 && n <= 9999;
const id = s => validText(s, 100) && /^[a-zA-Z0-9_-]+$/.test(s);
function fail(code) { throw new Error(code); }

// Only take known fields from a portable map. The destination work is always chosen locally.
export function readMap(value) {
  if (value?.format !== 'spino-studio-map' || value.version !== 1 ||
      !Array.isArray(value.blocks) || value.blocks.length > 1000) fail('invalid');
  const ids = new Map();
  const blocks = value.blocks.map(b => {
    if (!b || !id(b.id) || ids.has(b.id) || !kinds.includes(b.kind) ||
        !validText(b.name, 80) || !b.name.trim() || !validText(b.cue, 500) || !validText(b.note, 2000) ||
        !(b.parent === '' || id(b.parent)) || !(b.link === '' || id(b.link)) ||
        (b.link ? !relations.includes(b.relation) : b.relation !== '')) fail('invalid');
    if (!bar(b.start) || !bar(b.end) || b.start > b.end || !bar(b.movement) || !b.movement) fail('range');
    const {id: key, kind, name, movement, start, end, parent, link, relation, cue, note} = b;
    const block = {id:key, kind, name:name.trim(), movement, start, end, parent, link, relation, cue, note};
    ids.set(key, block);
    return block;
  }).sort(order);
  const last = new Map();
  for (const b of blocks) {
    if (b.link && (!ids.has(b.link) || b.link === b.id)) fail('broken');
    if (b.kind === 'phrase') {
      const section = ids.get(b.parent);
      if (section?.kind !== 'section' || section.movement !== b.movement ||
          b.start < section.start || b.end > section.end) fail('outside');
    } else if (b.parent) fail('outside');
    if (b.kind === 'passage') continue;
    const key = b.parent || b.movement;
    if (last.get(key) >= b.start) fail('overlap');
    last.set(key, b.end);
  }
  // A return can refer to an earlier variation, but cannot eventually reference itself.
  const resolved = new Set();
  for (const b of blocks) {
    const path = new Set();
    for (let item = b; item.link && !resolved.has(item.id); item = ids.get(item.link)) {
      if (path.has(item.id)) fail('broken');
      path.add(item.id);
    }
    for (const key of path) resolved.add(key);
  }
  return {...emptyMap(), blocks};
}

export function changeBlock(map, block) {
  return readMap({...map, blocks: [...map.blocks.filter(b => b.id !== block.id), block]});
}

export function removeBlock(map, key) {
  if (map.blocks.some(b => b.parent === key || b.link === key)) fail('linked');
  return readMap({...map, blocks:map.blocks.filter(b => b.id !== key)});
}

export function parseCopy(text) {
  if (typeof text !== 'string' || text.length > maxCopyBytes) fail('invalid');
  try { return readMap(JSON.parse(text)); }
  catch { fail('invalid'); }
}
