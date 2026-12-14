import {readMap} from './map.js';
import {entryCopy} from './copy.js';
import {digest} from '../library.js';
import {ui} from '../locale.js';

// Partition each staff system only where the set of linked blocks changes.
export function practiceRanges(map, page, crop) {
  const ranges = [];
  for (const system of map.score?.systems || []) {
    const {cuts, start, movement, top, bottom} = system;
    if (system.page !== page || (crop && (bottom <= crop.y || top >= crop.y + crop.h))) continue;
    const blocks = map.blocks.filter(b => b.movement === movement && b.end >= start && b.start < start + cuts.length - 1);
    let last;
    for (let i = 0; i < cuts.length - 1; i++) {
      const left = Math.max(cuts[i], crop?.x ?? 0);
      const right = Math.min(cuts[i+1], crop ? crop.x + crop.w : 1);
      if (right <= left) continue;
      const bar = start + i;
      const matches = blocks.filter(b => b.start <= bar && b.end >= bar);
      if (!matches.length) { last = null; continue; }
      if (last && matches.length === last.blocks.length && matches.every((b,j) => b === last.blocks[j])) {
        last.right = right;
        last.end = bar;
      } else {
        last = {left, right, top:Math.max(top, crop?.y ?? 0), start:bar, end:bar, blocks:matches};
        ranges.push(last);
      }
    }
  }
  return ranges;
}

const bars = b => b.start === b.end ? String(b.start) : b.start + '–' + b.end;
function append(parent, tag, text, action) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (action) { el.type = 'button'; el.onclick = action; }
  parent.append(el);
  return el;
}

export async function practiceLinks(modal, paper, load, asset) {
  const snapshot = await load();
  if (!snapshot?.blocks?.length || !modal.isConnected) return;
  const map = readMap(snapshot), t = entryCopy();
  let hint = t.unmapped;
  if (map.score) {
    const hash = await digest(Uint8Array.from(atob(asset.base64), c => c.charCodeAt(0)));
    if (!modal.isConnected) return;
    if (hash !== map.score.sha256) { delete map.score; hint = t.unavailable; }
  }
  const layer = append(paper, 'div', '');
  layer.className = 'pdf-study-links';
  const tools = append(modal, 'div', '');
  tools.className = 'pdf-study-tools';
  const sheet = append(modal, 'dialog', '');
  sheet.className = 'pdf-study-sheet';
  sheet.setAttribute('aria-label', t.title);
  sheet.oncancel = event => event.stopPropagation();
  function show(blocks, marker) {
    if (marker) {
      const rect = marker.getBoundingClientRect();
      sheet.dataset.dock = rect.top + rect.height / 2 < modal.clientHeight / 2 ? 'bottom' : 'top';
    } else if (blocks === map.blocks) delete sheet.dataset.dock;
    sheet.replaceChildren();
    const header = append(sheet, 'header', '');
    append(header, 'strong', t.title);
    if (blocks !== map.blocks) append(header, 'button', t.map, () => show(map.blocks));
    const close = append(header, 'button', '×', () => sheet.close());
    close.setAttribute('aria-label', ui('Close','Cerrar'));
    if (!map.score) append(sheet, 'p', hint);
    for (const b of blocks) {
      const item = append(sheet, 'article', '');
      append(item, 'small', t[b.kind] + ' · ' + t.movement + ' ' + b.movement + ' · ' + t.bars + ' ' + bars(b));
      append(item, 'h3', b.name);
      if (b.cue) append(item, 'strong', b.cue);
      if (b.note) append(item, 'p', b.note);
      const linked = b.link && map.blocks.find(x => x.id === b.link);
      if (linked) append(item, 'button', t[b.relation] + ' → ' + linked.name, () => show([linked]));
    }
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    close.focus({preventScroll:true});
  }
  let enabled = false, previous;
  const toggle = append(tools, 'button', t.title, () => {
    if (!map.score) return show(map.blocks);
    enabled = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    layer.hidden = !enabled;
    index.hidden = !enabled;
  });
  if (map.score) toggle.setAttribute('aria-pressed','false');
  const index = append(tools, 'button', '☰', () => show(map.blocks));
  index.setAttribute('aria-label', t.map);
  index.hidden = layer.hidden = true;
  return {
    close() { if (!sheet.open) return false; sheet.close(); return true; },
    get open() { return sheet.open; },
    update(page, crop, visible) {
      tools.hidden = !visible;
      layer.hidden = !visible || !enabled;
      if (!visible || !map.score || (previous?.page === page && previous.crop === crop)) return;
      previous = {page, crop};
      layer.replaceChildren();
      for (const range of practiceRanges(map, page, crop)) {
        const rail = append(layer, 'div', '');
        const marker = append(rail, 'button', bars(range), () => show(range.blocks, marker));
        marker.setAttribute('aria-label', t.bars + ' ' + bars(range) + ' · ' + range.blocks.map(b => b.name).join(', '));
        rail.style.left = range.left * 100 + '%';
        rail.style.top = range.top * 100 + '%';
        rail.style.width = (range.right - range.left) * 100 + '%';
      }
    }
  };
}
