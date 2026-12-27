export const kinds = ['section', 'phrase', 'passage'];
export const relations = ['repeat', 'variation', 'transposition', 'pattern', 'opening'];
export const order = (a,b) => a.movement - b.movement || a.start - b.start || b.end - a.end;
export const emptyMap = () => ({ format: 'spino-studio-map', version: 1, blocks: [] });
export const maxCopyBytes = 20000000;
const validText = (s, max) => typeof s === 'string' && s.length <= max;
const bar = n => Number.isInteger(n) && n >= 0 && n <= 9999;
const id = s => validText(s, 100) && /^[a-zA-Z0-9_-]+$/.test(s);
function fail(code) { throw new Error(code); }

// Each pair of adjacent cuts bounds one written bar on the rendered PDF page.
function readScore(score) {
  if (!score || typeof score.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(score.sha256) ||
      !Array.isArray(score.systems) || !score.systems.length || score.systems.length > 1000) fail('invalid');
  const fraction = x => Number.isFinite(x) && x >= 0 && x <= 1;
  const last = new Map();
  const systems = score.systems.map(s => {
    if (!s || !bar(s.movement) || !s.movement || !bar(s.page) || !s.page || !bar(s.start) ||
        !fraction(s.top) || !fraction(s.bottom) || s.bottom <= s.top ||
        !Array.isArray(s.cuts) || s.cuts.length < 2 || s.cuts.length > 65 ||
        !s.cuts.every((x,i) => fraction(x) && (!i || x > s.cuts[i-1]))) fail('invalid');
    const end = s.start + s.cuts.length - 2;
    if (!bar(end) || last.get(s.movement) >= s.start) fail('invalid');
    last.set(s.movement,end);
    return {movement:s.movement, page:s.page, start:s.start, top:s.top, bottom:s.bottom, cuts:[...s.cuts]};
  });
  return {sha256:score.sha256, systems};
}

export function scoreRows(score, block) {
  const rows = [];
  for (const s of score?.systems || []) {
    const start = Math.max(s.start,block.start);
    const end = Math.min(s.start+s.cuts.length-2,block.end);
    if (s.movement !== block.movement || start > end) continue;
    const cuts = s.cuts.slice(start-s.start, end-s.start+2);
    rows.push({page:s.page,top:s.top,bottom:s.bottom,start,end,cuts});
  }
  return rows;
}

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
    // A block marker is a single point, never a guess about surrounding bar widths.
    if (b.pdfStart !== undefined) {
      const p = b.pdfStart;
      if (!p || typeof p.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(p.sha256) ||
          !bar(p.page) || !p.page || ![p.x,p.y].every(n=>Number.isFinite(n) && n>=0 && n<=1)) fail('invalid');
      block.pdfStart = {sha256:p.sha256,page:p.page,x:p.x,y:p.y};
    }
    if (b.group !== undefined && kind === 'section') {
      if (!validText(b.group,80)) fail('invalid');
      block.group = b.group.trim();
    }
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
  return {...emptyMap(), blocks, ...(value.score === undefined ? {} : {score:readScore(value.score)})};
}

export function blockStart(map, block, hash) {
  if (block.pdfStart && block.pdfStart.sha256 === hash) return block.pdfStart;
  if (!map.score || map.score.sha256 !== hash) return null;
  const [row] = scoreRows(map.score,block);
  if (!row || row.start !== block.start) return null;
  return {page:row.page,x:(row.cuts[0]+row.cuts[1])/2,y:(row.top+row.bottom)/2};
}

export function changeBlock(map, block) {
  const previous = map.blocks.find(b => b.id === block.id);
  if (previous && (previous.start !== block.start || previous.movement !== block.movement))
    block = {...block,pdfStart:undefined};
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

// Numbered parts on legacy maps are display defaults only.
export function groupRuns(sections,label) {
  const automatic = sections.length >= 8 && sections.every(b=>b.group === undefined);
  const count = Math.ceil(sections.length / 4);
  const runs = [];
  sections.forEach((b,i)=>{
    const name = automatic ? label+' '+(1+Math.floor(i*count/sections.length)) : b.group || '';
    if (!runs.length || name !== runs.at(-1).name) runs.push({name,items:[]});
    runs.at(-1).items.push(b);
  });
  return runs;
}
