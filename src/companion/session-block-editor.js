import { recommendReading, sourceFor } from '../reading/recommend.js';
import { readingCopy } from '../reading/copy.js';
import { canTouch, sample } from '../reading/flow.js';
import { readingPathTitle } from '../reading/record-labels.js';
import { variantsFor, readingLevelCount } from '../reading/studies.js';
import { getAppLanguage, ui } from './locale.js';
import { ACTIVITIES, readingContext } from './model.js';
import { TARGETS } from './curriculum.js';
import { HANDS, RANGE_LEVELS } from './practice-defaults.js';
import { rhythmOptions, rhythmLevel } from './rhythm-levels.js';
import { warmupChoices, warmupChoice, readWarmupChoice } from './warmups.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const label = (text, control) => '<label>' + text + control + '</label>';
const select = (name, entries, value) => '<select name="' + name + '">' + entries.map(([id, text]) => '<option value="' + esc(id) + '"' + (String(id) === String(value) ? ' selected' : '') + '>' + esc(text) + '</option>').join('') + '</select>';
const number = (name, value, min, max) => '<input type="number" inputmode="numeric" name="' + name + '" min="' + min + '" max="' + max + '" step="1" value="' + value + '" required>';
const generated = type => ['reading', 'technique', 'theory', 'warmup'].includes(type);

export { readingPathTitle };
const pathContext = (block, data) => block.readingPath ? readingContext(block.readingPath) : data.active.context;
const levels = Array.from({length: readingLevelCount}, (_, i) => i + 1);
let mobileLevels;
function availableLevels(context) {
  if (context !== 'mobile') return levels;
  return mobileLevels ??= levels.filter(level => canTouch(sample(level)));
}

export function readingPathOptions(block, context, data={}) {
  const t = readingCopy(getAppLanguage());
  const current = recommendReading(data, sourceFor(context));
  return `<option value="auto"${block.readingPath?'':' selected'}>${esc(t.follow)} · ${esc(t.level)} ${current.level}</option>` + availableLevels(context).map(level =>
    `<option value="${level}"${block.readingPath?.level === level ? ' selected' : ''}>${esc(readingPathTitle({readingPath:{level}}))}</option>`
  ).join('');
}

export function readReadingPath(value, block, context) {
  if (value === 'auto') return undefined;
  const level = Number(value);
  if (!availableLevels(context).includes(level)) throw Error(ui('Choose valid block settings.', 'Elige ajustes válidos para el bloque.'));
  const source = sourceFor(context);
  const existing = block.readingPath;
  const keepVariant = existing?.level === level && (source !== 'touch' || canTouch(sample(level, existing.variant)));
  if (keepVariant && existing.source === source) return existing;
  const variant = keepVariant ? existing.variant : variantsFor(level)[0];
  return { level, variant, source };
}

export function sessionBlockEditorMarkup(block, data, {routine=false}={}) {
  const mobile = data.active.context === 'mobile';
  const warm = block.type === 'warmup';
  const types = warm ? ['warmup'] : mobile ? ['reading', 'technique'] : ['reading', 'technique', 'repertoire', 'free'];
  if (block.type === 'theory') types.unshift('theory');
  const works = data.works.filter(work => !work.trashedAt || work.id === block.workId);
  return '<form id="session-block-form" class="cp-block-editor"><div class="cp-block-editor-grid">' +
    label(ui('Activity', 'Actividad'), select('type', types.map(type => [type, ACTIVITIES[type]]), block.type)) +
    label(ui('Minutes', 'Minutos'), number('minutes', block.minutes, 1, 600)) + '</div>' +
    (warm || block.quickPractice || block.warmupKind ? '' : `<div data-editor-reading${block.type === 'reading' ? '' : ' hidden'}>${label(ACTIVITIES.reading, `<select name="readingPath">${readingPathOptions(block, pathContext(block, data), data)}</select>`)}</div>`) +
    '<div data-editor-generated class="cp-block-editor-grid">' +
    (warm ? label(ui('Exercises', 'Ejercicios'), select('warmup', warmupChoices(data, block), warmupChoice(block))) : label(ui('Scale or mode', 'Escala o modo'), select('target', TARGETS.map(target => [target.id, target.label]), block.target || 'C-major'))) +
    label(ui('Hands', 'Manos'), select('hand', HANDS.filter(([hand]) => !mobile || hand !== 'both' || block.hand === 'both').map(([hand]) => [hand, { right: ui('Right hand', 'Mano derecha'), left: ui('Left hand', 'Mano izquierda'), both: ui('Both hands', 'Ambas manos') }[hand]]), block.hand)) + '</div>' +
    '<div data-editor-work>' + label(ui('Work', 'Obra'), select('workId', [['', ui('Choose when practising', 'Elegir al practicar')], ...works.map(work => [work.id, work.title])], block.workId)) + '</div>' +
    '<div class="cp-block-editor-grid"><div data-editor-tempo '+(routine?'data-routine-tempo hidden':'')+'>' + (routine?'<input type="hidden" name="bpm" value="'+block.bpm+'">':label(ui('Tempo · BPM', 'Tempo · BPM'), number('bpm', block.bpm, 30, 160))) + '</div>' +
    (mobile ? '<div data-editor-generated>' + label(ui('Timing', 'Ritmo'), select('timing', [['timed', ui('With tempo', 'Con tempo')], ['wait', ui('No tempo', 'Sin tempo')]], block.timing || 'timed')) + '</div>' : '') + '</div>' +
    (mobile ? '<div data-editor-generated>' + label(ui('Answer with', 'Responder con'), select('input', [['piano', ui('On-screen keyboard', 'Teclado en pantalla')], ['names', ui('Note names', 'Nombres de notas')]], block.input)) + '</div>' : '') +
    '<details class="cp-block-editor-more"' + (block.type === 'technique' ? ' hidden' : '') + '><summary>' + ui('More settings', 'Más ajustes') + '</summary><div data-editor-generated class="cp-block-editor-grid">' +
    label(ui('Reading range', 'Rango de lectura'), select('level', RANGE_LEVELS, block.level ?? 0)) +
    label(ui('Rhythm level', 'Nivel de ritmo'), select('figures', rhythmOptions(), rhythmLevel(block.figures))) +
    label(ui('Score', 'Partitura'), select('presentation', [['auto', ui('Match device', 'Según dispositivo')], ['scroll', ui('Scrolling', 'Desplazamiento')], ['page', ui('Fixed page', 'Página fija')]], block.presentation || 'auto')) +
    '</div>' +
    label(ui('Focus or passage', 'Objetivo o pasaje'), '<textarea name="passage" rows="2" maxlength="10000">' + esc(block.passage) + '</textarea>') + '</details>' +
    (routine?'':'<p class="cp-block-editor-note">' + ui('Previous practice is kept.', 'Se conserva lo ya practicado.') + '</p>') + '<div class="cp-actions"><button type="button" data-action="close-dialog">' + ui('Cancel', 'Cancelar') + '</button><button type="submit" class="primary">' + (routine?ui('Apply block','Aplicar bloque'):ui('Save changes', 'Guardar cambios')) + '</button></div></form>';
}

export function bindSessionBlockEditor(form, data) {
  const fields = form.elements;
  const update = () => {
    const reading = fields.type.value === 'reading';
    const selector = form.querySelector('[data-editor-reading]');
    if (selector) selector.hidden = !reading;
    const isGenerated = generated(fields.type.value) && !(reading && fields.readingPath?.value);
    form.querySelectorAll('[data-editor-generated]').forEach(group => group.hidden = !isGenerated);
    form.querySelector('.cp-block-editor-more').hidden = fields.type.value === 'technique';
    form.querySelector('[data-editor-work]').hidden = fields.type.value !== 'repertoire';
    form.querySelector('[data-editor-tempo]').hidden = form.querySelector('[data-editor-tempo]').hasAttribute('data-routine-tempo') || (reading && fields.readingPath?.value === 'auto') || isGenerated && data.active.context === 'mobile' && fields.timing?.value === 'wait';
  };
  fields.type.addEventListener('change', update);
  fields.readingPath?.addEventListener('change', update);
  fields.timing?.addEventListener('change', update);
  fields.workId.addEventListener('change', () => {
    const work = data.works.find(work => work.id === fields.workId.value);
    if (work) { fields.bpm.value = Math.max(30, Math.min(160, work.bpm || 60)); fields.passage.value = work.passage || ''; }
  });
  update();
}

export function readSessionBlockEditor(form, original, data) {
  const type = String(form.get('type')), mobile = data.active.context === 'mobile';
  const work = data.works.find(item => item.id === form.get('workId'));
  if (type === 'repertoire' && work?.trashedAt && work.id !== original.workId) throw Error(ui('Choose a repertoire work.', 'Elige una obra del repertorio.'));
  const values = { type, minutes: Number(form.get('minutes')), bpm: Number(form.get('bpm')), passage: String(form.get('passage') || '') };
  if (type === 'technique') {
    // Never copy hidden reading settings or a repertoire goal into a scale.
    if (original.type === 'technique') delete values.passage;
    else values.passage = '';
    Object.assign(values,{target:String(form.get('target')),hand:String(form.get('hand')),workId:''});
    if (mobile) Object.assign(values, { timing: String(form.get('timing')), input: String(form.get('input')) });
  } else if (type === 'reading' && form.get('readingPath')) {
    const pin = readReadingPath(form.get('readingPath'), original, pathContext(original, data));
    if (pin !== original.readingPath) values.readingPath = pin;
    if (!generated(original.type)) Object.assign(values, { workId:'', target:'C-major' });
  } else if (generated(type)) {
    Object.assign(values, { ...(type === 'warmup' ? readWarmupChoice(form.get('warmup')) : { target: String(form.get('target')) }), hand: String(form.get('hand')), level: Number(form.get('level')), figures: String(form.get('figures')), presentation: String(form.get('presentation')) });
    if (!generated(original.type)) values.workId = '';
    if (mobile) Object.assign(values, { timing: String(form.get('timing')), input: String(form.get('input')) });
  } else {
    if (type !== original.type) Object.assign(values, { hand: 'right', workId: '', target: null });
    if (type === 'repertoire' && (type !== original.type || (work?.id || '') !== original.workId)) Object.assign(values, { workId: work?.id || '', target: work?.target ?? null });
  }
  if (original.readingPath && (type !== 'reading' || (form.has('readingPath') && !form.get('readingPath')))) values.readingPath = undefined;
  // Default-valued controls must not restart an unchanged imported block.
  const defaults = { level: 0, presentation: 'auto', timing: 'timed' };
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key] ?? defaults[key] ?? (key === 'exercises' ? [original.target] : undefined))));
}
