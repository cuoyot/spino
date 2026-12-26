import {nextOccurrences} from './event-recurrence.js';
import {getAppLanguage, ui} from './locale.js';
import {daysUntil, eventTypeLabel, localDate, stageLabel, weekOf} from './model.js';
import {moreInfo} from './more-info.js';
import {arrow,progressRow,symbol} from './progress-row.js';
import {practiceTime} from './progress-time.js';
import {shareablePractice} from './social-share-model.js';
import {escapeHTML as esc} from './views.js';
import {workPracticeTotals} from './work-practice.js';
import {performanceHistoryMarkup} from './performance-history-view.js';

const sortOptions = () => [
  ['time', ui('Most practiced','Más trabajadas')],
  ['recent', ui('Recently practiced','Última práctica')],
  ['title', ui('Title (A–Z)','Título (A–Z)')],
  ['event', ui('Next event','Próximo evento')],
];
const byDate = (a,b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '');

// Read the saved notebook once, irrespective of how many pieces it contains.
export function repertoireProgress(data, sort = 'time', now = new Date()) {
  const today = localDate(now);
  const time = now.toTimeString().slice(0,5);
  const period = practiceTime({sessions:[]}, {today,range:'3m'});
  const firstMonday = weekOf(period.start);
  const pieces = new Map(data.works.filter(w => !w.trashedAt).map(work => [work.id, {
    work, count:0, totalMs:0, last:'', started:'', weeks:period.buckets.map(() => 0), events:[],
  }]));
  const completedLessons = new Set();
  for (const session of data.sessions) {
    if (!shareablePractice(session,today)) continue;
    if (session.lessonEventId) completedLessons.add(session.lessonEventId);
    const times = workPracticeTotals([session]);
    const week = session.date >= period.start ? Math.floor(daysUntil(session.date,firstMonday)/7) : -1;
    // A session tag counts once in history, but supplies no time for a mixed practice.
    for (const id of new Set([...(session.workIds || []), ...times.keys()])) {
      const row = pieces.get(id);
      if (!row) continue;
      const ms = times.get(id) || 0;
      row.count++;
      row.totalMs += ms;
      if (week >= 0) row.weeks[week] += ms;
      const started = session.startedAt || '';
      if (session.date > row.last || (session.date === row.last && started > row.started)) {
        row.last = session.date;
        row.started = started;
      }
    }
  }

  // Today's earlier lesson must not hide the next occurrence in a series.
  for (const event of data.events || []) {
    if (!event.workIds?.some(id => pieces.has(id))) continue;
    const next = nextOccurrences(event,today,2).find(e =>
      !completedLessons.has(e.id) && (e.date > today || !e.time || e.time >= time));
    if (!next) continue;
    for (const id of new Set(next.workIds)) pieces.get(id)?.events.push(next);
  }
  for (const row of pieces.values()) {
    row.events.sort(byDate);
    row.events = row.events.slice(0,2);
  }

  const collator = new Intl.Collator(getAppLanguage(), {sensitivity:'base',numeric:true});
  const title = (a,b) => collator.compare(a.work.title,b.work.title);
  const recent = (a,b) => b.last.localeCompare(a.last) || b.started.localeCompare(a.started);
  const upcoming = (a,b) => a.events.length && b.events.length ? byDate(a.events[0],b.events[0])
    : Number(!!b.events.length) - Number(!!a.events.length);
  const compare = {title, recent, event:upcoming, time:(a,b) => b.totalMs - a.totalMs};
  const order = Object.hasOwn(compare,sort) ? compare[sort] : compare.time;
  return [...pieces.values()].sort((a,b) => order(a,b) || (order === compare.time ? recent(a,b) : 0) || title(a,b));
}

const calendar = symbol('M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4');

export function repertoireProgressMarkup(data, sort = 'time', now = new Date()) {
  const rows = repertoireProgress(data,sort,now);
  const performances = performanceHistoryMarkup(data);
  if (!rows.length) return performances ? `<section class="cp-piece-progress">${performances}</section>` :
    `<p>${ui('Add a piece to start following its progress.','Añade una obra para empezar a seguir su evolución.')}</p>`;
  const help = ui('Only time recorded for a piece counts towards its total. Each bar shows one week over the last three months. The last bar covers this week so far. Select the chart for exact times or the title for the history.',
    'Solo se suma el tiempo registrado para cada obra. Cada barra representa una semana de los últimos tres meses. La última muestra el tiempo de esta semana hasta hoy. Toca la gráfica para ver los tiempos exactos o el título para consultar el historial.');
  const dates = new Intl.DateTimeFormat(getAppLanguage(),{day:'numeric', month:'short', year:'numeric'});
  const shortDates = new Intl.DateTimeFormat(getAppLanguage(),{day:'numeric', month:'short'});
  const date = (value,formatter=dates) => formatter.format(new Date(value+'T12:00:00'));
  const today = localDate(now);
  const eventLink = event => {
    const sameYear = event.date.slice(0,4) === today.slice(0,4);
    const day = event.date === today ? ui('Today','Hoy') : date(event.date,sameYear ? shortDates : dates);
    const title = event.title || eventTypeLabel(event.type);
    return `<button type="button" class="cp-piece-event" data-action="event-detail" data-id="${esc(event.id)}">
      ${calendar}<time datetime="${esc(event.date)}">${esc(day)}${event.time ? ' · '+esc(event.time) : ''}</time><span>${esc(title)}</span>${arrow}
    </button>`;
  };
  return `<section class="cp-piece-progress">
    ${performances}
    <div class="cp-piece-tools">
      <strong>${rows.length} ${rows.length===1 ? ui('piece','obra') : ui('pieces','obras')}</strong>
      ${moreInfo(`<p>${help}</p>`)}
      <label class="cp-piece-sort">
        ${symbol('M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4')}
        <select data-piece-sort aria-label="${ui('Sort by','Ordenar por')}">${sortOptions().map(([value,label]) =>
          `<option value="${value}" ${sort===value?'selected':''}>${label}</option>`).join('')}</select>
        ${symbol('m6 9 6 6 6-6')}
      </label>
    </div>
    ${rows.map(row => {
      const {work,events} = row;
      const step = work.passage?.trim() ? `<div class="cp-piece-step"><b>${ui('Next step','Próximo paso')}</b> · ${esc(work.passage)}</div>` : '';
      return progressRow(row,{
        id:work.id,title:work.title,badge:stageLabel(work.stage),
        action:'work-detail',history:ui('Review piece and history','Revisar obra e historial'),
        timeAction:'progress-piece-time',extra:step+events.map(eventLink).join(''),
      });
    }).join('')}
  </section>`;
}
