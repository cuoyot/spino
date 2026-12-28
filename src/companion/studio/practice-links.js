import {blockEditor} from './edit.js';
import {blockRestControl} from './rest-control.js';
import {escapeHTML as esc} from '../views.js';
import {readMap, emptyMap, changeBlock, blockStart, scoreRows, systemBarNumbers} from './map.js';
import {pinnedRange} from '../pdf-pulse-route.js';
import {TAP_SLOP} from '../score-gestures.js';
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

// Use the same printed bar boundaries as the loop, independent of how many
// phrase labels or overlapping passages split a system into separate links.
export function focusAreas(score, block, page, crop) {
  const pin = block.pdfStart?.sha256 === score.sha256 && block.pdfStart;
  const range = pin ? pinnedRange(block, score.systems, block.movement) : block;
  if (!range) return [];
  const areas = [];
  for (const row of scoreRows(score, range)) {
    if (row.page !== page) continue;
    let left = row.cuts[0];
    const right = row.cuts.at(-1), {top, bottom} = row;
    // Both endings can share the same bar number. A pin on the second
    // excludes the first, even if they are printed on different pages.
    if (range.second && row.start === range.start) {
      if (page !== pin.page || pin.y < top || pin.y > bottom || pin.x < left || pin.x >= right) continue;
      left = row.cuts.findLast(cut => cut <= pin.x);
    }
    if (crop && (right <= crop.x || left >= crop.x + crop.w ||
        bottom <= crop.y || top >= crop.y + crop.h)) continue;
    areas.push({left, right, top, bottom});
  }
  return areas;
}

// A single translucent layer leaves the PDF, annotations and touch targets intact.
// The mask combines overlapping margins of consecutive systems without seams.
function scoreFade(areas) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('pdf-study-fade');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 1 1');
  svg.setAttribute('preserveAspectRatio', 'none');
  const id = 'study-' + crypto.randomUUID();
  const holes = areas.map(({left,right,top,bottom}) =>
    `<rect x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" fill="black"/>`).join('');
  svg.innerHTML = `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1" height="1">
    <rect width="1" height="1" fill="white"/>${holes}</mask>
    <rect width="1" height="1" fill="white" mask="url(#${id})"/>`;
  return svg;
}

const bars = b => b.start === b.end ? String(b.start) : b.start + '–' + b.end;
const rangeLabel = range => range.blocks.find(b => b.kind === 'section') ?? range.blocks[0];
// Number the whole, ordered map so a phrase keeps its label across line and page breaks.
export function phraseNumbers(blocks) {
  const counts = new Map(), numbers = new Map();
  for (const b of blocks) {
    if (b.kind !== 'phrase') continue;
    const number = (counts.get(b.parent) ?? 0) + 1;
    counts.set(b.parent, number);
    numbers.set(b.id, number);
  }
  return numbers;
}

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
  const kindLabel = (block, numbers) => block.kind === 'phrase' ? t.phrase + ' ' + numbers.get(block.id) : t[block.kind];
  const blockLabel = (block, numbers) => (block.kind === 'phrase' ? kindLabel(block, numbers) + ' · ' : '') +
    block.name + ' · ' + t.bars + ' ' + bars(block);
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
  let saving = false, cancelEdit = null;
  function closeSheet() {
    if (saving) return;
    if (cancelEdit) cancelEdit();
    else sheet.close();
  }
  // The dialog receives events for both its padding and its backdrop. Wait
  // for the click so the closing tap cannot activate a marker underneath.
  function onBackdrop(event) {
    if (event.target !== sheet) return false;
    const r = sheet.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  }
  let backdropPress;
  sheet.onpointerdown = event => {
    backdropPress = !saving && !cancelEdit && event.isPrimary && event.button === 0 && onBackdrop(event) ? event : null;
  };
  sheet.onpointermove = sheet.onpointerup = event => {
    if (backdropPress && (event.pointerId !== backdropPress.pointerId || !onBackdrop(event) ||
        Math.hypot(event.clientX - backdropPress.clientX, event.clientY - backdropPress.clientY) > TAP_SLOP)) backdropPress = null;
  };
  sheet.onpointercancel = () => { backdropPress = null; };
  sheet.onclick = event => {
    const dismiss = backdropPress && !cancelEdit && onBackdrop(event);
    backdropPress = null;
    if (!dismiss) return;
    event.preventDefault();
    event.stopPropagation();
    closeSheet();
  };
  // Escape can dismiss both the sheet and the PDF in a single non-cancelable event.
  sheet.onkeydown = event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) closeSheet();
  };
  sheet.oncancel = event => {
    event.stopPropagation();
    if (saving || cancelEdit) event.preventDefault();
    if (!saving) cancelEdit?.();
  };
  let placing = null;
  const prompt = append(modal,'div','');
  prompt.className = 'pdf-study-prompt';
  prompt.hidden = true;
  function cancelPlacement() {
    if (!placing) return;
    placing = null;
    layer.classList.remove('is-placing');
    tools.hidden = false;
    prompt.hidden = true;
  }
  function mark(b) {
    if (saving) return;
    pulses.exitBlock();
    sheet.close();
    placing = b;
    layer.classList.add('is-placing');
    tools.hidden = true;
    prompt.replaceChildren();
    append(prompt,'strong',t.tapStart + ' · ' + b.name + ' (' + b.start + ')');
    append(prompt,'button',ui('Cancel','Cancelar'),cancelPlacement);
    prompt.hidden = false;
  }
  // Apply every change to the latest revision. A tempo or rest can finish
  // saving while a card is open, including while its form is being edited.
  let pending = Promise.resolve();
  function saveBlock(change, id, refresh = true) {
    const save = pending.then(async () => {
      const next = change(map);
      await local.save(next, revision);
      revision++;
      map = next;
      if (refresh && previous) {
        const frame = previous;
        previous = null;
        update(frame.page, frame.crop, !tools.hidden);
      }
      return map.blocks.find(b => b.id === id);
    });
    pending = save.catch(() => {});
    return save;
  }
  function saveSettings(id, fields) {
    return saveBlock(current => ({
      ...current, blocks: current.blocks.map(b => b.id === id ? {...b, ...fields} : b)
    }), id, false);
  }
  async function startLoop(id) {
    await pending;
    if (!modal.isConnected || saving || cancelEdit) return;
    const b = map.blocks.find(block => block.id === id);
    if (!b) return;
    if (!mapped && !pinned(b) && (map.score || b.pdfStart)) {
      show(b, null, t.loopUnavailable);
      return;
    }
    sheet.close();
    if (hasLinks()) setEnabled(true);
    focusBlock(b.id);
    pulses.loopBlock({
      block: {...b, pdfStart: pinned(b) ? b.pdfStart : undefined},
      score: mapped ? map.score : undefined,
      t, range: bars(b), kind: kindLabel(b, phraseNumbers(map.blocks)),
      onPlay: () => focusBlock(b.id),
      saveTempo: lastTempo => saveSettings(b.id, {lastTempo}),
      saveRest: restSeconds => saveSettings(b.id, {restSeconds}),
    });
  }
  function loopButton(actions, block) {
    const button = append(actions, 'button', '', () => {
      if (saving) return;
      if (pulses.loopBlockId !== block.id) return startLoop(block.id);
      pulses.exitBlock();
      updateButton();
    });
    button.dataset.loopBlock = block.id;
    function updateButton() {
      const active = pulses.loopBlockId === block.id;
      button.setAttribute('aria-pressed', String(active));
      button.textContent = active ? t.exitLoop : t.loopBlock;
    }
    updateButton();
  }
  async function setStart(b,pdfStart) {
    if (saving) return;
    pulses.exitBlock();
    saving = true;
    try {
      enabled = true;
      const saved = await saveBlock(current => changeBlock(current, {
        ...current.blocks.find(block => block.id === b.id), pdfStart
      }), b.id);
      if (sheet.open) show(saved);
    } catch (error) {
      show(b, null, Object.hasOwn(t,error.message) ? t[error.message] : t.failed);
    } finally { saving = false; }
  }
  function finishEdit() {
    cancelEdit = null;
    sheet.classList.remove('pdf-study-editor');
  }
  function edit(original, focusNote = false) {
    if (saving || cancelEdit) return;
    // Saving a rest replaces this block in the map without rebuilding the card.
    if (original) original = map.blocks.find(b => b.id === original.id);
    // Keep the original controls and scroll position for Cancel, Escape and device Back.
    const contents = [...sheet.children], focus = document.activeElement;
    const label = sheet.getAttribute('aria-label');
    const {scrollTop} = sheet, {dock} = sheet.dataset;
    cancelEdit = () => {
      if (saving) return;
      finishEdit();
      sheet.setAttribute('aria-label', label);
      if (dock) sheet.dataset.dock = dock;
      sheet.replaceChildren(...contents);
      sheet.scrollTop = scrollTop;
      if (sheet.contains(focus)) focus.focus({preventScroll:true});
    };
    delete sheet.dataset.dock;
    sheet.classList.add('pdf-study-editor');
    blockEditor({
      map, original, t, esc, dialog:sheet, selected: map.blocks.find(b => b.id === focusedId),
      formEnd: label => `<footer><p role="alert"></p><button type="button">${ui('Cancel','Cancelar')}</button><button type="submit">${label}</button></footer>`,
      showDialog(title, body, submit) {
        sheet.setAttribute('aria-label', title);
        sheet.innerHTML = `<h2>${esc(title)}</h2>${body}`;
        const form = sheet.querySelector('form');
        form.querySelector('button[type=button]').onclick = cancelEdit;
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
      commit: saveBlock,
      onSaved(saved) {
        if (pulses.loopBlockId === saved.id &&
            ['name','movement','start','end'].some(key => original[key] !== saved[key])) pulses.exitBlock();
        finishEdit();
        return show(saved);
      }
    });
    sheet.scrollTop = 0;
    sheet.querySelector(focusNote ? '[name=note]' : '[name=name]').focus();
  }
  function focusBlock(id) {
    focusedId = id;
    const block = map.blocks.find(b => b.id === id);
    for (const button of layer.querySelectorAll('button[data-blocks]')) {
      // Passages may share the same strip as a named section and phrase.
      const selected = !!block && (button.dataset[block.kind] === id ||
        (block.kind === 'passage' && !button.dataset.phrase && button.dataset.blocks.split(' ').includes(id)));
      button.classList.toggle('pdf-study-current', selected);
      if (selected) button.setAttribute('aria-current','true');
      else button.removeAttribute('aria-current');
    }
    layer.querySelector('.pdf-study-fade')?.remove();
    if (!block || !mapped || !previous) return;
    const areas = focusAreas(map.score, block, previous.page, previous.crop);
    if (areas.length) layer.prepend(scoreFade(areas));
  }
  // Only the map lists multiple blocks. A split marker opens the specific
  // section or phrase that was tapped, even if several blocks share a bar.
  async function show(block, marker, error) {
    pulses.pause();
    pulses.dismiss();
    await pending;
    if (!modal.isConnected) return;
    if (block) block = map.blocks.find(current => current.id === block.id);
    if (initialId && !marker && block) {
      const point = blockStart(map,block,hash);
      sheet.dataset.dock = !point || point.y < .5 ? 'bottom' : 'top';
      if (point) goToStart(point);
    } else if (marker) {
      const rect = marker.getBoundingClientRect();
      sheet.dataset.dock = rect.top + rect.height / 2 < modal.clientHeight / 2 ? 'bottom' : 'top';
    } else if (!block) delete sheet.dataset.dock;
    if (block && !error) focusBlock(block.id);
    const numbers = phraseNumbers(map.blocks);
    sheet.replaceChildren();
    sheet.setAttribute('aria-label', block ? blockLabel(block, numbers) : t.title);
    const header = append(sheet, 'header', '');
    const heading = append(header, 'strong', block ? kindLabel(block, numbers) : t.title);
    if (block) {
      heading.className = 'st-kind';
      heading.dataset.kind = block.kind;
    }
    if (block) append(header, 'button', t.map, () => show());
    const close = append(header, 'button', '×', closeSheet);
    close.setAttribute('aria-label', ui('Close','Cerrar'));
    if (!block) {
      append(sheet, 'button', '+ ' + t.new, () => edit(null)).className = 'pdf-study-add';
      if (!initialId && !hasLinks() && map.blocks.length) append(sheet, 'p', map.score ? t.unavailable : t.unmapped);
    }
    for (const b of block ? [block] : map.blocks) {
      const item = append(sheet, 'article', '');
      append(item, 'small', (block ? '' : t[b.kind] + ' · ') + t.movement + ' ' + b.movement + ' · ' + t.bars + ' ' + bars(b));
      append(item, 'h3', b.name);
      if (b.lastTempo) append(item,'strong',t.lastTempo + ' · ' + b.lastTempo + ' BPM').className = 'pdf-study-tempo';
      item.append(blockRestControl(b, t, async restSeconds => {
        await saveSettings(b.id, {restSeconds});
        if (pulses.loopBlockId === b.id) pulses.setRestSeconds(b.id, restSeconds);
      }));
      if (b.cue) append(item, 'strong', b.cue);
      if (b.note) append(item, 'p', b.note);
      const actions = append(item, 'div', '');
      if (initialId) {
        const point = blockStart(map,b,hash);
        if (!block && point) append(actions,'button',t.page + ' ' + point.page,()=>show(b));
        append(actions,'button',t.markStart,()=>mark(b));
        if (pinned(b)) append(actions,'button',t.clearStart,()=>setStart(b,undefined));
      }
      loopButton(actions, b);
      append(actions, 'button', t.note, () => edit(b, true));
      append(actions, 'button', t.edit, () => edit(b));
      const linked = b.link && map.blocks.find(x => x.id === b.link);
      if (linked) append(item, 'button', t[b.relation] + ' → ' + linked.name, () => show(linked));
    }
    if (error) append(sheet,'p',error).setAttribute('role','alert');
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    close.focus({preventScroll:true});
  }
  let enabled = !!initialId, previous;
  function setEnabled(value) {
    enabled = value;
    toggle.setAttribute('aria-pressed', String(enabled));
    layer.hidden = !enabled;
  }
  const toggle = append(tools, 'button', t.title, () => {
    if (!hasLinks()) return show();
    setEnabled(!enabled);
  });

  const index = append(tools, 'button', '☰', () => show());
  index.setAttribute('aria-label', t.map);
  layer.hidden = true;
  function update(page, crop, visible) {
    tools.hidden = !visible || !!placing;
    if (hasLinks()) toggle.setAttribute('aria-pressed',String(enabled));
    else toggle.removeAttribute('aria-pressed');
    layer.hidden = !visible || !enabled || !hasLinks();
    if (!visible || (previous?.page === page && previous.crop === crop)) return;
    previous = {page, crop};
    layer.replaceChildren();
    const tones = blockTones(map.blocks);
    const numbers = phraseNumbers(map.blocks);
    const shortPhrase = b => t.phrase[0] + numbers.get(b.id);
    function target(parent, block, blocks, text = '') {
      const button = append(parent, 'button', text, () => show(block, button));
      button.dataset.blocks = blocks.map(b => b.id).join(' ');
      button.dataset[block.kind] = block.id;
      button.title = blockLabel(block, numbers);
      button.setAttribute('aria-label', button.title);
      return button;
    }
    const ranges = mapped ? practiceRanges(map, page, crop) : [];
    const visibleBlocks = new Set(ranges.flatMap(range => [rangeLabel(range), ...range.blocks.filter(b=>b.kind==='phrase')]));
    for (const block of map.blocks.filter(pinned)) {
      const {x,y,page:p} = block.pdfStart;
      if (p !== page || (crop && (x<crop.x || x>crop.x+crop.w || y<crop.y || y>crop.y+crop.h))) continue;
      const phrase = block.kind === 'phrase';
      const pin = target(layer, block, [block], phrase ? shortPhrase(block) : String(block.start));
      pin.className = 'pdf-study-pin';
      pin.dataset.tone = tones.get(block.id);
      pin.style.left = x*100+'%';
      pin.style.top = y*100+'%';
      // Keep the tap point fixed. Only add a caption if no rail already names this block.
      if (!visibleBlocks.has(block)) {
        const caption = append(pin, 'span', phrase ? block.name + ' · ' + bars(block) : block.name);
        const left = crop?.x ?? 0, right = left + (crop?.w ?? 1);
        caption.style[x - left > right - x ? 'right' : 'left'] = '100%';
        caption.style.maxWidth = `min(160px, ${Math.max(x-left, right-x)*100}cqw - 26px)`;
      }
    }
    for (const range of ranges) {
      const section = rangeLabel(range);
      const phrase = range.blocks.find(b => b.kind === 'phrase');
      const rail = append(layer, 'div', '');
      rail.dataset.tone = tones.get(section.id);
      const parent = target(rail, section, range.blocks);
      append(parent, 'span', section.name).className = 'pdf-study-name';
      const marker = phrase ? target(rail, phrase, range.blocks) : parent;
      if (phrase) {
        rail.className = 'pdf-study-phrase';
        const short = section.name.startsWith(t.section + ' ') ? section.name.slice(t.section.length + 1) : section.name;
        append(parent, 'span', short).className = 'pdf-study-short';
        append(marker, 'span', shortPhrase(phrase)).className = 'pdf-study-phrase-id';
        append(marker, 'span', phrase.name).className = 'pdf-study-phrase-name';
      }
      append(marker, 'span', ' · ').className = 'pdf-study-divider';
      append(marker, 'span', bars(range)).className = 'pdf-study-bars';
      rail.style.left = range.left * 100 + '%';
      rail.style.top = range.top * 100 + '%';
      rail.style.width = (range.right - range.left) * 100 + '%';
    }
    focusBlock(focusedId);
  }
  if (initial) {
    if (loopStudy) startLoop(initial.id);
    else show(initial);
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
      if (!sheet.open) return saving;
      closeSheet();
      return true;
    },
    get open() { return sheet.open; }
  };
}
