import {blockEditor} from './edit.js';
import {escapeHTML as esc} from '../views.js';
import {readMap, emptyMap} from './map.js';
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
  const local = await load();
  if (!modal.isConnected) return;
  const t = entryCopy();
  let map = local.snapshot ? readMap(local.snapshot.map) : emptyMap();
  let revision = local.snapshot?.revision ?? 0;
  // A different PDF disables the overlay without discarding the saved coordinates.
  const mapped = map.score && map.score.sha256 === await digest(Uint8Array.from(atob(asset.base64), c => c.charCodeAt(0)));
  if (!modal.isConnected) return;
  const layer = append(paper, 'div', '');
  layer.className = 'pdf-study-links';
  const tools = append(modal, 'div', '');
  tools.className = 'pdf-study-tools';
  const sheet = append(modal, 'dialog', '');
  sheet.className = 'pdf-study-sheet';
  sheet.setAttribute('aria-label', t.title);
  sheet.oncancel = event => event.stopPropagation();
  const editor = append(modal, 'dialog', '');
  editor.className = 'pdf-study-sheet pdf-study-editor';
  let saving = false;
  editor.oncancel = event => {
    event.stopPropagation();
    if (saving) event.preventDefault();
  };
  function edit(original, focusNote = false) {
    blockEditor({
      map, original, t, esc, dialog:editor,
      formEnd: label => `<footer><p role="alert"></p><button type="button">${ui('Cancel','Cancelar')}</button><button type="submit">${label}</button></footer>`,
      showDialog(title, body, submit) {
        editor.setAttribute('aria-label', title);
        editor.innerHTML = `<h2>${esc(title)}</h2>${body}`;
        const form = editor.querySelector('form');
        form.querySelector('button[type=button]').onclick = () => editor.close();
        form.onsubmit = async event => {
          event.preventDefault();
          if (saving) return;
          saving = true;
          const data = new FormData(form);
          for (const field of form.elements) field.disabled = true;
          try {
            await submit(data);
          } catch (error) {
            form.querySelector('[role=alert]').textContent = Object.hasOwn(t,error.message) ? t[error.message] : t.failed;
          } finally {
            saving = false;
            for (const field of form.elements) field.disabled = false;
            form.elements.relation.disabled = !form.elements.link.value;
          }
        };
      },
      async commit(change, id) {
        const next = change();
        await local.save(next, revision);
        revision++;
        map = next;
        const frame = previous;
        previous = null;
        if (frame) update(frame.page, frame.crop, !tools.hidden);
        delete sheet.dataset.dock;
        show([map.blocks.find(b => b.id === id)]);
      }
    });
    editor.showModal();
    editor.scrollTop = 0;
    if (focusNote) editor.querySelector('[name=note]').focus();
  }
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
    if (blocks === map.blocks) {
      append(sheet, 'button', '+ ' + t.new, () => edit(null)).className = 'pdf-study-add';
      if (!mapped && blocks.length) append(sheet, 'p', map.score ? t.unavailable : t.unmapped);
    }
    for (const b of blocks) {
      const item = append(sheet, 'article', '');
      append(item, 'small', t[b.kind] + ' · ' + t.movement + ' ' + b.movement + ' · ' + t.bars + ' ' + bars(b));
      append(item, 'h3', b.name);
      if (b.cue) append(item, 'strong', b.cue);
      if (b.note) append(item, 'p', b.note);
      const actions = append(item, 'div', '');
      append(actions, 'button', t.note, () => edit(b, true));
      append(actions, 'button', t.edit, () => edit(b));
      const linked = b.link && map.blocks.find(x => x.id === b.link);
      if (linked) append(item, 'button', t[b.relation] + ' → ' + linked.name, () => show([linked]));
    }
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    close.focus({preventScroll:true});
  }
  let enabled = false, previous;
  const toggle = append(tools, 'button', t.title, () => {
    if (!mapped) return show(map.blocks);
    enabled = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    layer.hidden = !enabled;

  });
  if (mapped) toggle.setAttribute('aria-pressed','false');
  const index = append(tools, 'button', '☰', () => show(map.blocks));
  index.setAttribute('aria-label', t.map);
  layer.hidden = true;
  function update(page, crop, visible) {
    tools.hidden = !visible;
    layer.hidden = !visible || !enabled;
    if (!visible || !mapped || (previous?.page === page && previous.crop === crop)) return;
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
  return {
    update,
    close() {
      if (editor.open) { if (!saving) editor.close(); return true; }
      if (!sheet.open) return false;
      sheet.close();
      return true;
    },
    get open() { return sheet.open || editor.open; }
  };
}
