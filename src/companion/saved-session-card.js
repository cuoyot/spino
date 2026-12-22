import { readingAttempts } from '../reading/records.js';
import { readingResultLabel, readingPathTitle } from '../reading/record-labels.js';
import { ACTIVITIES, CONTEXTS } from './model.js';
import { FACES, MOODS } from './views.js';
import { clock } from './practice-clock.js';
import { targetById } from './curriculum.js';
import { icon } from './icons.js';
import { ui, getAppLanguage } from './locale.js';
import { progressType, progressTypeLabel } from './practice-area.js';
import { formatSessionDuration } from './progress-duration.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// All saved-session summaries use this renderer, including calendar and dialog entries.
export function savedSessionsMarkup(sessions, works = [], options = {}) {
  if (!sessions.length) return `<p class="cp-empty">${ui('Your saved practices will appear here. Start with a few minutes at your own pace.', 'Tus prácticas guardadas aparecerán aquí. Empieza con unos minutos, a tu ritmo.')}</p>`;
  return `<div class="cp-history">${sessions.map(session => savedSessionCardMarkup(session, works, options)).join('')}</div>`;
}

export function savedSessionCardMarkup(session, works = [], { assetFor = work => work.assetId, workId = null, entryId = '', time = '', plannedMinutes = null, notes = false, compact = false } = {}) {
  const blocks = session.results?.length ? session.results.map(result => result.block) : session.blocks || [];
  const lastReading = blocks.some(block => block.readingAttempts?.length) ? readingAttempts({sessions:[session]}).findLast(a=>!a.discarded) : null;
  const reading = lastReading ? readingResultLabel(lastReading) : '';
  const types = [...new Set(blocks.filter(block => ACTIVITIES[block.type]).map(progressType))];
  const visual = type => type==='quick' ? 'reading' : type;
  const activity = visual(types.find(type => type !== 'warmup') || types[0] || 'free');
  const workIds = new Set([...(session.workIds || []), ...blocks.map(block => block.workId).filter(Boolean)]);
  const pieces = works.filter(work => workIds.has(work.id));
  const score = pieces.find(work => assetFor(work));
  const date = new Intl.DateTimeFormat(getAppLanguage(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(session.date + 'T12:00:00'));
  const mood = FACES[session.mood - 1];
  const passages = workId ? [...new Set(blocks.filter(block => block.workId === workId && block.passage).map(block => block.passage))] : [];
  const context = session.manual ? ui('Manual entry', 'Registro manual') : CONTEXTS[session.context] || '';
  const detail = [compact && session.status !== 'partial' ? ui('Completed','Realizada') : '', time, plannedMinutes != null ? `${plannedMinutes} ${ui('min planned', 'min previstos')}` : '', context, session.status === 'partial' ? ui('Partial', 'Parcial') : ''].filter(Boolean).join(' · ');
  if (compact) return `<article class="cp-card cp-history-card cp-history-card-compact" data-activity="${activity}"${entryId ? ` data-entry-id="${esc(entryId)}"` : ''}>
    <button type="button" class="cp-history-open" data-action="session-detail" data-id="${esc(session.id)}" aria-label="${esc([session.title, date, formatSessionDuration(session.elapsedMs), detail, reading, ...pieces.map(w=>w.title)].filter(Boolean).join(' · '))}">
      <span class="cp-compact-icon" aria-hidden="true">${icon(activity)}</span><span class="cp-compact-copy"><strong class="cp-history-title">${esc(session.title)}</strong><small>${time ? esc(time)+' · ' : ''}${formatSessionDuration(session.elapsedMs)}${plannedMinutes != null ? ` · ${plannedMinutes} ${ui('min planned','min previstos')}` : ''}${session.status === 'partial' ? ` · ${ui('Partial','Parcial')}` : ''}${lastReading ? ` · ${ui('Level','Nivel')} ${lastReading.level}` : ''}</small></span><span class="cp-compact-status${session.status === 'partial' ? ' is-partial' : ''}" aria-label="${session.status === 'partial' ? ui('Partial','Parcial') : ui('Completed','Realizada')}">${session.status === 'partial' ? '◐' : '✓'}</span>
    </button></article>`;
  return `<article class="cp-card cp-history-card${compact ? ' cp-history-card-compact' : ''}" data-activity="${activity}"${entryId ? ` data-entry-id="${esc(entryId)}"` : ''}>
    <button type="button" class="cp-history-open" data-action="session-detail" data-id="${esc(session.id)}">
      <span class="cp-history-visual" ${score ? `data-score-thumbnail="${esc(assetFor(score))}"` : ''} aria-hidden="true">${icon(activity)}</span>
      <span class="cp-history-copy"><strong class="cp-history-title">${esc(session.title)}</strong><time datetime="${esc(session.date)}">${esc(date)}</time>${pieces.length ? `<span class="cp-history-pieces">${pieces.map(work => esc(work.title)).join(' · ')}</span>` : ''}${passages.length ? `<span class="cp-work-part">${ui('Part', 'Parte')}: ${passages.map(esc).join(' · ')}</span>` : ''}</span>
      ${mood ? `<span class="cp-history-mood"><span class="cp-history-face" aria-hidden="true">${mood}</span><span>${esc(MOODS[session.mood - 1])}</span></span>` : ''}
      <span class="cp-history-types">${types.map(type => `<span data-activity="${visual(type)}">${icon(visual(type))}${esc(type==='quick'?progressTypeLabel(type):ACTIVITIES[type])}</span>`).join('')}</span>
      ${reading ? `<span class="cp-history-reading">${esc(reading)}</span>` : ''}
      ${notes && session.notes ? `<span class="cp-history-note">${esc(session.notes)}</span>` : ''}
      <span class="cp-history-footer"><span class="cp-history-duration">${formatSessionDuration(session.elapsedMs)}</span><span class="cp-history-context">${esc(detail)}</span><span class="cp-history-link">${ui('View session', 'Ver sesión')} <span aria-hidden="true">›</span></span></span>
    </button>
  </article>`;
}

function measuredResult(m) {
  if (!m) return '';
  const source = {
    screen: ui('On-screen responses', 'Respuestas en pantalla'),
    midi: ui('Notes received via MIDI', 'Notas recibidas por MIDI'),
    quiz: ui('Theory question', 'Pregunta de teoría'),
  }[m.source];
  const tempo = m.timing === 'wait' ? ui('No tempo', 'Sin tempo') : '';
  const aids = m.guide === 'off' ? ui('without guide', 'sin guía') : ui('with guide', 'con guía');
  const settings = m.bpm ? m.bpm + ui(' BPM · Aids: ', ' BPM · Ayudas: ') + aids : '';
  return `<div class="cp-result-score">${esc(m.correct)}${ui(' correct · ', ' aciertos · ')}${esc(m.wrong)}${ui(' errors', ' errores')}</div>
    <div class="muted">${esc([source, tempo, settings].filter(Boolean).join(' · '))}</div>`;
}

function resultRow(result, session, workName, mixed, showTime) {
  const {block, measurement, elapsedMs} = result;
  const {type, workId, passage} = block;
  const title = session.lessonEventId ? ui('Lesson','Clase') : block.quickPractice ? progressTypeLabel('quick') : ACTIVITIES[type];
  const attempt = block.readingAttempts?.length ? readingAttempts({sessions:[{results:[result]}]}).findLast(a => !a.discarded) : null;
  const target = ['reading', 'technique', 'theory'].includes(type) && block.target ? targetById(block.target).label : '';
  const subject = attempt ? readingResultLabel(attempt) : readingPathTitle(block) || target;
  const context = result.context || session.context;
  const sourceShown = (context === 'midi' && (measurement?.source === 'midi' || attempt?.source === 'midi')) ||
    (context === 'mobile' && (measurement?.source === 'screen' || attempt?.source === 'touch'));
  const details = [workId && workName(workId), subject, mixed && !sourceShown && CONTEXTS[context]].filter(Boolean);
  const symbol = session.lessonEventId ? 'calendar' : ({warmup:'piano', theory:'reading'})[type] || type;
  return `<li data-activity="${esc(type)}">
    <span class="cp-result-symbol">${icon(symbol)}</span>
    <div class="cp-result-copy">
      <div class="cp-result-line"><strong>${esc(title)}</strong>${showTime ? `<b>${clock(elapsedMs)}</b>` : ''}</div>
      ${details.length ? `<div class="muted">${esc(details.join(' · '))}</div>` : ''}
      ${passage?.trim() ? `<div class="cp-result-passage">${esc(passage)}</div>` : ''}
      ${measuredResult(measurement)}
    </div>
  </li>`;
}

// Detail uses the same activity colors as history, without a link back to itself.
export function savedSessionDetailMarkup(session, {workName, lesson, recordings = '', shareLabel = ''}) {
  const {id, results, mood, elapsedMs, date} = session;
  const dateText = new Intl.DateTimeFormat(getAppLanguage(), {dateStyle:'full'}).format(new Date(date + 'T12:00:00'));
  const contexts = new Set(results.map(r => r.context || session.context));
  const mixed = contexts.size > 1;
  const context = CONTEXTS[results[0]?.context || session.context];
  const metadata = [
    session.manual ? ui('Manual entry','Registro manual') : !mixed && context,
    session.status === 'partial' && ui('Partial','Parcial'),
  ].filter(Boolean);
  const shown = new Set(results.map(r => r.block.workId));
  const extraWorks = [...new Set(session.workIds)].filter(workId => workId && !shown.has(workId));
  const timed = results.filter(r => r.elapsedMs > 0);
  const showTime = results.length > 1 || results[0]?.elapsedMs !== elapsedMs;
  const feedback = [
    [ui('Practiced works','Obras practicadas'), extraWorks.map(workName).join(' · ')],
    [ui('Comments and annotations','Comentarios y anotaciones'), session.notes],
    [ui('Next step','Próximo paso'), session.next],
  ].filter(([, value]) => value?.trim());
  const more = ui('More options', 'Más opciones');
  const option = (action, label, key = id) =>
    `<button type="button" class="${action === 'delete-session' ? 'quiet danger' : 'quiet'}" data-action="${action}" data-id="${esc(key)}">${esc(label)}</button>`;
  return `<h1>${esc(session.title)}</h1>
    <article class="cp-saved-detail">
      <div class="cp-detail-tools">
        <button type="button" class="quiet" data-action="profile-back">${icon('back')}${ui('Back','Volver')}</button>
        ${shareLabel ? `<button type="button" class="quiet" data-action="share-practice" data-id="${esc(id)}" aria-label="${esc(shareLabel)}">${icon('share')}${ui('Share','Compartir')}</button>` : ''}
        <details class="cp-work-menu">
          <summary aria-label="${esc(more)}" title="${esc(more)}">•••</summary>
          <div class="cp-work-menu-items">
            ${lesson ? option('event-detail', ui('View lesson','Ver clase'), lesson.id) + option('complete-lesson', ui('Edit completed lesson','Editar clase completada'), lesson.id) : ''}
            ${option('edit-saved-practice', ui('Edit practice','Editar práctica'))}
            ${option('edit-session-notes', ui('Edit feedback','Editar valoración'))}
            ${option('delete-session', ui('Delete session','Eliminar sesión'))}
          </div>
        </details>
      </div>
      <section class="cp-card cp-result-summary">
        <div class="cp-result-overview">
          <time datetime="${esc(date)}">${esc(dateText)}</time>
          <div class="cp-result-line">
            <strong class="cp-result-total"><span class="sr-only">${ui('Practice time','Tiempo de práctica')} </span>${clock(elapsedMs)}</strong>
            ${FACES[mood-1] ? `<span class="cp-result-mood"><span aria-hidden="true">${FACES[mood-1]}</span>${esc(MOODS[mood-1])}</span>` : ''}
          </div>
          ${metadata.length ? `<div class="muted">${esc(metadata.join(' · '))}</div>` : ''}
          ${timed.length > 1 ? `<div class="cp-result-bar" aria-hidden="true">${timed.map(r => `<span data-activity="${esc(r.block.type)}" style="flex-grow:${Number(r.elapsedMs)}"></span>`).join('')}</div>` : ''}
        </div>
        ${results.length ? `<ul class="cp-result-list">${results.map(r => resultRow(r,session,workName,mixed,showTime)).join('')}</ul>` : ''}
        ${feedback.map(([label, value]) => `<section class="cp-result-note"><h2>${esc(label)}</h2><p>${esc(value)}</p></section>`).join('')}
      </section>
      ${recordings}
      <button type="button" class="primary" data-action="repeat-session" data-id="${esc(id)}">${ui('Prepare another session','Preparar otra sesión')}</button>
    </article>`;
}
