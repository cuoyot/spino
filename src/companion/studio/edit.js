import {kinds, relations, changeBlock} from './map.js';
import {ui} from '../locale.js';

export function blockEditor({map, original, parent, t, esc, formEnd, showDialog, dialog, commit}) {
  const others = map.blocks.filter(b => b !== original);
  const sections = others.filter(b => b.kind === 'section');
  const multiple = others.some(b => b.movement !== 1);
  const choices = (items, selected) => items.map(b => {
    const key = b.id ?? b;
    const label = b.id ? `${b.name} · ${multiple ? t.movement+' '+b.movement+' · ' : ''}${b.start}–${b.end}` : t[b];
    return `<option value="${key}" ${key === selected ? 'selected' : ''}>${esc(label)}</option>`;
  }).join('');
  const previous = parent || map.blocks.at(-1);
  const last = parent && map.blocks.filter(b => b.parent === parent.id).at(-1);
  const start = parent ? (last && last.end < parent.end ? last.end + 1 : parent.start)
    : previous ? Math.max(...map.blocks.filter(b => b.movement === previous.movement).map(b => b.end)) + 1 : 1;
  const block = original ?? { id: crypto.randomUUID(), kind:parent ? 'phrase' : 'section',
    name:'', movement:previous?.movement ?? 1, start, end:parent?.end ?? start,
    parent:parent?.id ?? '', cue:'', note:'', link:'', relation:'' };
  const numeric = key => `<label>${t[key]}<input name="${key}" type="number" min="${key === 'movement' ? 1 : 0}" max="9999" required value="${block[key]}"></label>`;
  const types = sections.length ? kinds : kinds.filter(type=>type !== 'phrase');
  showDialog(original ? t.edit : parent ? t.addPhrase : t.new, `<form class="studio-editor">
    <label>${t.name}<input name="name" maxlength="80" required autofocus value="${esc(block.name)}"></label>
    <div class="studio-pair">
      <label>${t.type}<select name="kind">${choices(types,block.kind)}</select></label>
      ${numeric('movement')}
    </div>
    <label>${t.parent}<select name="parent">${choices(sections,block.parent)}</select></label>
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
    await commit((current = map) => {
      const saved = current.blocks.find(b => b.id === block.id);
      if (original && !saved) throw new Error('conflict');
      return changeBlock(current, {...saved,...next,id:block.id});
    }, block.id);
    dialog.close();
  });
  const fields = dialog.querySelector('form').elements;
  function refresh() {
    fields.parent.closest('label').hidden = fields.kind.value !== 'phrase';
    fields.relation.disabled = !fields.link.value;
  }
  fields.kind.onchange = fields.link.onchange = refresh;
  refresh();
}
