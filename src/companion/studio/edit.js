import {kinds, relations, changeBlock} from './map.js';
import {ui} from '../locale.js';

// Continue after the last phrase when possible. If it reaches the end,
// use an earlier gap before falling back to the section's own bounds.
function phraseRange(section, blocks) {
  const {movement, start, end} = section;
  let next = start, gap;
  for (const phrase of blocks) {
    if (phrase.parent !== section.id) continue;
    if (next < phrase.start && !gap) gap = {movement, start:next, end:phrase.start - 1};
    next = phrase.end + 1;
  }
  return next <= end ? {movement, start:next, end} : gap ?? {movement, start, end};
}

export function blockEditor({map, original, parent, selected, t, esc, formEnd, showDialog, dialog, commit,
  onSaved = () => dialog.close()}) {
  const others = map.blocks.filter(b => b !== original);
  const sections = others.filter(b => b.kind === 'section');
  const multiple = others.some(b => b.movement !== 1);
  const choices = (items, selected) => items.map(b => {
    const key = b.id ?? b;
    const label = b.id ? `${b.name} · ${multiple ? t.movement+' '+b.movement+' · ' : ''}${b.start}–${b.end}` : t[b];
    return `<option value="${key}" ${key === selected ? 'selected' : ''}>${esc(label)}</option>`;
  }).join('');
  const previous = map.blocks.at(-1);
  const start = previous ? Math.max(...map.blocks.filter(b => b.movement === previous.movement).map(b => b.end)) + 1 : 1;
  const block = original ?? { id: crypto.randomUUID(), kind:parent ? 'phrase' : 'section',
    name:'', movement:previous?.movement ?? 1, start, end:start,
    parent:parent?.id ?? '', cue:'', note:'', link:'', relation:'' };
  const preferred = block.parent || selected?.parent || selected?.id;
  const numeric = key => `<label>${t[key]}<input name="${key}" type="number" min="${key === 'movement' ? 1 : 0}" max="9999" required value="${block[key]}"></label>`;
  const types = sections.length ? kinds : kinds.filter(type=>type !== 'phrase');
  showDialog(original ? t.edit : parent ? t.addPhrase : t.new, `<form class="studio-editor">
    <label>${t.name}<input name="name" maxlength="80" required autofocus value="${esc(block.name)}"></label>
    <div class="studio-pair">
      <label>${t.type}<select name="kind">${choices(types,block.kind)}</select></label>
      ${numeric('movement')}
    </div>
    <label>${t.parent}<select name="parent">${choices(sections,preferred)}</select></label>
    <div class="studio-pair">${numeric('start')}${numeric('end')}</div>
    <div class="studio-pair studio-links" ${others.length ? '' : 'hidden'}>
      <label>${t.link}<select name="link"><option value="">—</option>${choices(others,block.link)}</select></label>
      <label>${t.relation}<select name="relation">${choices(relations, block.relation)}</select></label>
    </div>
    <label>${t.cue}<textarea rows="2" name="cue" maxlength="500">${esc(block.cue)}</textarea></label>
    <label>${t.note}<textarea rows="3" name="note" maxlength="2000">${esc(block.note)}</textarea></label>
    ${formEnd(ui('Save','Guardar'))}
  </form>`, async data => {
    const next = Object.fromEntries(data);
    for (const key of ['movement','start','end']) next[key] = Number(next[key]);
    if (next.kind !== 'phrase') next.parent = '';
    if (!next.link) next.relation = '';
    // A practice tempo can finish saving while the form is open.
    const savedBlock = await commit((current = map) => {
      const saved = current.blocks.find(b => b.id === block.id);
      if (original && !saved) throw new Error('conflict');
      return changeBlock(current, {...saved,...next,id:block.id});
    }, block.id);
    await onSaved(savedBlock);
  });
  const fields = dialog.querySelector('form').elements;
  const drafts = new Map();
  const alert = dialog.querySelector('[role=alert]');
  function clearRangeError() {
    if (alert.textContent === t.outside) alert.textContent = '';
  }
  let activeParent = original?.parent ?? '';
  function refreshSection() {
    const section = fields.kind.value === 'phrase' ? sections.find(s => s.id === fields.parent.value) : null;
    const id = section?.id ?? '';
    if (activeParent !== id) {
      // Remember valid edits per section, using the old bounds before changing them.
      const {movement, start, end} = fields;
      if (start.validity.valid && end.validity.valid && start.valueAsNumber <= end.valueAsNumber) {
        drafts.set(activeParent, {movement:movement.value, start:start.value, end:end.value});
      }
      const range = drafts.get(id) ?? (section ? phraseRange(section, others) : block);
      movement.value = range.movement;
      start.value = range.start;
      end.value = range.end;
      activeParent = id;
      clearRangeError();
    }
    fields.parent.closest('label').hidden = !section;
    fields.movement.readOnly = !!section;
    for (const field of [fields.start, fields.end]) {
      field.min = section ? section.start : 0;
      field.max = section ? section.end : 9999;
    }
  }
  for (const field of [fields.start, fields.end]) {
    field.oninput = clearRangeError;
    field.oninvalid = () => {
      if (activeParent && (field.validity.rangeOverflow || field.validity.rangeUnderflow)) alert.textContent = t.outside;
    };
  }
  fields.kind.onchange = fields.parent.onchange = refreshSection;
  fields.link.onchange = () => { fields.relation.disabled = !fields.link.value; };
  refreshSection();
  fields.link.onchange();
}
