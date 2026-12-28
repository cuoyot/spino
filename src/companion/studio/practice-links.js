import {blockEditor} from './edit.js';
import {escapeHTML as esc} from '../views.js';
import {readMap, emptyMap, changeBlock, blockStart, systemBarNumbers} from './map.js';
import {entryCopy} from './copy.js';
import {blockTones} from './tones.js';
import {digest} from '../library.js';
import {ui} from '../locale.js';

// Partition each staff system only where the set of linked blocks changes.
export function practiceRanges(map, page, crop) {
  const ranges = [];
  for (const system of map.score?.systems || []) {
    const {cuts, start, movement, top, bottom} = system;
    if (system.page !== page || (crop && (bottom <= crop.y || top >= crop.y + crop.h))) continue;
    const numbers = systemBarNumbers(system);
    const blocks = map.blocks.filter(b => b.movement === movement && b.end >= start && b.start <= numbers.at(-1));
    let last;
    for (let i = 0; i < cuts.length - 1; i++) {
      const left = Math.max(cuts[i], crop?.x ?? 0);
      const right = Math.min(cuts[i+1], crop ? crop.x + crop.w : 1);
      if (right <= left) continue;
      const bar = numbers[i];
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
const rangeLabel = range => range.blocks.find(b => b.kind === 'section') ?? range.blocks[0];
function append(parent, tag, text, action) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (action) { el.type = 'button'; el.onclick = action; }
  parent.append(el);
  return el;
}

export async function practiceLinks(modal, paper, load, asset, initialId, goToStart, pulses, loopStudy) {
  const local = await load();
  if (!modal.isConnected) return;
  const t = entryCopy();
  let map = local.snapshot ? readMap(local.snapshot.map) : emptyMap();
  let revision = local.snapshot?.revision ?? 0;
  // A different PDF disables the overlay without discarding the saved coordinates.
  const hash = initialId || map.score || map.blocks.some(b=>b.pdfStart)
    ? await digest(Uint8Array.from(atob(asset.base64), c => c.charCodeAt(0))) : null;
  const mapped = !!map.score && map.score.sha256 === hash;
  const pinned = b => !!b.pdfStart && b.pdfStart.sha256 === hash;
  const hasLinks = () => mapped || map.blocks.some(pinned);
  const initial = map.blocks.find(b => b.id === initialId);
  let focusedId = initial?.id;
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
  let placing = null;
  const prompt = append(modal,'div','');
  prompt.className = 'pdf-study-prompt';
  prompt.hidden = true;
  function cancelPlacement() {
    if (!placing) return;
    placing = null;
    tools.hidden = false;
    prompt.hidden = true;
  }
  function mark(b) {
    if (saving) return;
    pulses.exitBlock();
    sheet.close();
    placing = b;
    tools.hidden = true;
    prompt.replaceChildren();
    append(prompt,'strong',t.tapStart + ' · ' + b.name + ' (' + b.start + ')');
    append(prompt,'button',ui('Cancel','Cancelar'),cancelPlacement);
    prompt.hidden = false;
  }
  async function saveBlock(next,id,refresh = true) {
    await local.save(next, revision);
    revision++;
    map = next;
    if (refresh && previous) {
      const frame = previous;
      previous = null;
      update(frame.page, frame.crop, !tools.hidden);
    }
    return map.blocks.find(b => b.id === id);
  }
  // Keep the map revision and block identity current even during rapid tempo changes.
  let pending = Promise.resolve();
  function startLoop(b) {
    if (saving) return;
    if (!mapped && !pinned(b) && (map.score || b.pdfStart)) {
      show([b], null, t.loopUnavailable);
      return;
    }
    sheet.close();
    focusBlock(b.id);
    pulses.loopBlock({
      block: {...b, pdfStart: pinned(b) ? b.pdfStart : undefined},
      score: mapped ? map.score : undefined,
      t, range: bars(b),
      saveTempo(lastTempo) {
        const save = pending.then(async () => {
          const blocks = map.blocks.map(block => block.id === b.id ? {...block,lastTempo} : block);
          await saveBlock({...map,blocks},b.id,false);
        });
        pending = save.catch(() => {});
        return save;
      },
    });
  }
  async function setStart(b,pdfStart) {
    if (saving) return;
    pulses.exitBlock();
    saving = true;
    try {
      enabled = true;
      const saved = await saveBlock(changeBlock(map,{...b,pdfStart}),b.id);
      if (sheet.open) show([saved]);
    } catch (error) {
      show([b], null, Object.hasOwn(t,error.message) ? t[error.message] : t.failed);
    } finally { saving = false; }
  }
  function edit(original, focusNote = false) {
    pulses.exitBlock();
    blockEditor({
      map, original, t, esc, dialog:editor, selected: map.blocks.find(b => b.id === focusedId),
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
        const saved = await saveBlock(change(map),id);
        delete sheet.dataset.dock;
        show([saved]);
      }
    });
    editor.showModal();
    editor.scrollTop = 0;
    if (focusNote) editor.querySelector('[name=note]').focus();
  }
  function focusBlock(id) {
    focusedId = id;
    for (const button of layer.querySelectorAll('button[data-blocks]')) {
      button.classList.toggle('pdf-study-current', button.dataset.blocks.split(' ').includes(focusedId));
    }
  }
  async function show(blocks, marker, error) {
    const all = blocks === map.blocks;
    pulses.pause();
    pulses.dismiss();
    await pending;
    if (!modal.isConnected) return;
    blocks = all ? map.blocks : blocks.map(b => map.blocks.find(current => current.id === b.id));
    if (initialId && !marker && blocks.length === 1 && blocks !== map.blocks) {
      const point = blockStart(map,blocks[0],hash);
      sheet.dataset.dock = !point || point.y < .5 ? 'bottom' : 'top';
      if (point) goToStart(point);
    } else if (marker) {
      const rect = marker.getBoundingClientRect();
      sheet.dataset.dock = rect.top + rect.height / 2 < modal.clientHeight / 2 ? 'bottom' : 'top';
    } else if (blocks === map.blocks) delete sheet.dataset.dock;
    if (initialId && blocks !== map.blocks && blocks.length === 1) focusBlock(blocks[0].id);
    sheet.replaceChildren();
    const header = append(sheet, 'header', '');
    append(header, 'strong', t.title);
    if (blocks !== map.blocks) append(header, 'button', t.map, () => show(map.blocks));
    const close = append(header, 'button', '×', () => sheet.close());
    close.setAttribute('aria-label', ui('Close','Cerrar'));
    if (blocks === map.blocks) {
      append(sheet, 'button', '+ ' + t.new, () => edit(null)).className = 'pdf-study-add';
      if (!initialId && !hasLinks() && blocks.length) append(sheet, 'p', map.score ? t.unavailable : t.unmapped);
    }
    for (const b of blocks) {
      const item = append(sheet, 'article', '');
      append(item, 'small', t[b.kind] + ' · ' + t.movement + ' ' + b.movement + ' · ' + t.bars + ' ' + bars(b));
      append(item, 'h3', b.name);
      if (b.lastTempo) append(item,'strong',t.lastTempo + ' · ' + b.lastTempo + ' BPM').className = 'pdf-study-tempo';
      if (b.cue) append(item, 'strong', b.cue);
      if (b.note) append(item, 'p', b.note);
      const actions = append(item, 'div', '');
      if (initialId) {
        const point = blockStart(map,b,hash);
        if (blocks === map.blocks && point) append(actions,'button',t.page + ' ' + point.page,()=>show([b]));
        append(actions,'button',t.markStart,()=>mark(b));
        if (pinned(b)) append(actions,'button',t.clearStart,()=>setStart(b,undefined));
      }
      append(actions,'button',t.loopBlock,()=>startLoop(b)).dataset.loopBlock = b.id;
      append(actions, 'button', t.note, () => edit(b, true));
      append(actions, 'button', t.edit, () => edit(b));
      const linked = b.link && map.blocks.find(x => x.id === b.link);
      if (linked) append(item, 'button', t[b.relation] + ' → ' + linked.name, () => show([linked]));
    }
    if (error) append(sheet,'p',error).setAttribute('role','alert');
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    close.focus({preventScroll:true});
  }
  let enabled = !!initialId, previous;
  const toggle = append(tools, 'button', t.title, () => {
    if (!hasLinks()) return show(map.blocks);
    enabled = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    layer.hidden = !enabled;
  });

  const index = append(tools, 'button', '☰', () => show(map.blocks));
  index.setAttribute('aria-label', t.map);
  layer.hidden = true;
  function markCurrent(button,blocks) {
    if (!initialId) return;
    button.dataset.blocks=blocks.map(b=>b.id).join(' ');
    button.classList.toggle('pdf-study-current',blocks.some(b=>b.id===focusedId));
  }
  function update(page, crop, visible) {
    tools.hidden = !visible || !!placing;
    if (hasLinks()) toggle.setAttribute('aria-pressed',String(enabled));
    else toggle.removeAttribute('aria-pressed');
    layer.hidden = !visible || !enabled || !hasLinks();
    if (!visible || (previous?.page === page && previous.crop === crop)) return;
    previous = {page, crop};
    layer.replaceChildren();
    const tones = blockTones(map.blocks);
    const ranges = mapped ? practiceRanges(map, page, crop) : [];
    const visibleBlocks = new Set(ranges.map(rangeLabel));
    for (const block of map.blocks.filter(pinned)) {
      const {x,y,page:p} = block.pdfStart;
      if (p !== page || (crop && (x<crop.x || x>crop.x+crop.w || y<crop.y || y>crop.y+crop.h))) continue;
      const pin = append(layer,'button',String(block.start),()=>show([block],pin));
      pin.className = 'pdf-study-pin';
      pin.dataset.tone = tones.get(block.id);
      markCurrent(pin,[block]);
      pin.style.left = x*100+'%';
      pin.style.top = y*100+'%';
      pin.setAttribute('aria-label',block.name + ' · ' + t.bars + ' ' + bars(block));
      pin.title = pin.getAttribute('aria-label');
      // Keep the tap point fixed. Only add a caption if no rail already names this block.
      if (!visibleBlocks.has(block)) {
        const caption = append(pin, 'span', block.name);
        const left = crop?.x ?? 0, right = left + (crop?.w ?? 1);
        caption.style[x - left > right - x ? 'right' : 'left'] = '100%';
        caption.style.maxWidth = `min(160px, ${Math.max(x-left, right-x)*100}cqw - 26px)`;
      }
    }
    for (const range of ranges) {
      const section = rangeLabel(range);
      const rail = append(layer, 'div', '');
      rail.dataset.tone = tones.get(section.id);
      const marker = append(rail, 'button', '', () => show(range.blocks, marker));
      append(marker, 'span', section.name).className = 'pdf-study-name';
      append(marker, 'span', ' · ').className = 'pdf-study-divider';
      append(marker, 'span', bars(range));
      markCurrent(marker,range.blocks);
      marker.setAttribute('aria-label', t.bars + ' ' + bars(range) + ' · ' + range.blocks.map(b => b.name).join(', '));
      marker.title = marker.getAttribute('aria-label');
      rail.style.left = range.left * 100 + '%';
      rail.style.top = range.top * 100 + '%';
      rail.style.width = (range.right - range.left) * 100 + '%';
    }
  }
  if (initial) {
    if (loopStudy) startLoop(initial);
    else show([initial]);
  }
  return {
    update, cancelPlacement,
    flush: () => pending,
    place(page,point) {
      if (!placing) return false;
      const b = placing;
      cancelPlacement();
      void setStart(b,{page,...point,sha256:hash});
      return true;
    },
    close() {
      if (placing) { cancelPlacement(); return true; }
      if (saving) return true;
      if (editor.open) { editor.close(); return true; }
      if (!sheet.open) return false;
      sheet.close();
      return true;
    },
    get open() { return sheet.open || editor.open; }
  };
}
