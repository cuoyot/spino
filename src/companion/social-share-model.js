import { ACTIVITIES, daysUntil, localDate, weekOf } from './model.js';
import { progressType, progressTypeLabel } from './practice-area.js';
import { getAppLanguage, ui } from './locale.js';

const COPY = {
  en: {
    sharePractice: 'Share practice', shareProgress: 'Share progress', shareWeek: 'Share week',
    saved: 'Practice saved', practice: 'My piano practice', week: 'My week at the piano', progress: 'My piano progress',
    selectedPiece: 'Selected piece', days: ['day', 'days'], sessions: ['session', 'sessions'],
    weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  },
  es: {
    sharePractice: 'Compartir práctica', shareProgress: 'Compartir progreso', shareWeek: 'Compartir semana',
    saved: 'Práctica guardada', practice: 'Mi práctica de piano', week: 'Mi semana al piano', progress: 'Mi progreso al piano',
    selectedPiece: 'Pieza seleccionada', days: ['día', 'días'], sessions: ['sesión', 'sesiones'],
    weekdays: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  },
  ca: {
    sharePractice: 'Comparteix la pràctica', shareProgress: 'Comparteix el progrés', shareWeek: 'Comparteix la setmana',
    saved: 'Pràctica desada', practice: 'La meva pràctica de piano', week: 'La meva setmana al piano', progress: 'El meu progrés al piano',
    selectedPiece: 'Peça seleccionada', days: ['dia', 'dies'], sessions: ['sessió', 'sessions'],
    weekdays: ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg'],
  },
  de: {
    sharePractice: 'Übung teilen', shareProgress: 'Fortschritt teilen', shareWeek: 'Woche teilen',
    saved: 'Übung gespeichert', practice: 'Mein Klavierüben', week: 'Meine Woche am Klavier', progress: 'Mein Fortschritt am Klavier',
    selectedPiece: 'Ausgewähltes Stück', days: ['Tag', 'Tage'], sessions: ['Einheit', 'Einheiten'],
    weekdays: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  },
  hu: {
    sharePractice: 'Gyakorlás megosztása', shareProgress: 'Haladás megosztása', shareWeek: 'Hét megosztása',
    saved: 'Gyakorlás mentve', practice: 'Zongoragyakorlásom', week: 'A hetem a zongoránál', progress: 'Fejlődésem a zongoránál',
    selectedPiece: 'Kiválasztott darab', days: ['nap', 'nap'], sessions: ['alkalom', 'alkalom'],
    weekdays: ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'],
  },
};
export const socialEntryCopy = () => COPY[getAppLanguage()];

export function shareablePractice(session, today = localDate()) {
  return session?.date <= today && session.elapsedMs > 0 && session.runningSince == null &&
    (!session.status || session.status === 'completed' || session.status === 'partial');
}

function dateLabel(start, end = start) {
  const format = new Intl.DateTimeFormat(getAppLanguage(), { day: 'numeric', month: 'short', year: 'numeric' });
  const a = new Date(start + 'T12:00:00'), b = new Date(end + 'T12:00:00');
  if (start === end) return format.format(a);
  return format.formatRange ? format.formatRange(a, b) : format.format(a) + ' – ' + format.format(b);
}

function pieceNames(works, ids) {
  const titles = new Map(works.map(work => [work.id, work.title]));
  return [...new Set(ids.map(id => titles.get(id)).filter(Boolean))];
}

// Resolve the saved ID at the time of the tap. Never send a complete record to the editor.
export function practiceShareModel(data, id, today = localDate()) {
  const session = data.sessions.find(s => s.id === id);
  if (!shareablePractice(session, today)) return null;
  const blocks = session.results.filter(result => result.elapsedMs > 0).map(result => result.block);
  const activities = [...new Set(blocks.map(progressType).map(type => type === 'quick' ? progressTypeLabel(type) : ACTIVITIES[type]).filter(Boolean))];
  const ids = [...blocks.map(block => block.workId), ...(session.workIds || [])].filter(Boolean);
  return {
    source: 'practice', language: getAppLanguage(), title: socialEntryCopy().practice,
    sub: session.lessonEventId ? ui('Lesson', 'Clase') : activities.join(' · '),
    date: dateLabel(session.date), elapsedMs: session.elapsedMs, pieces: pieceNames(data.works, ids),
    series: [], days: 1, sessions: 1, scope: '', pieceLabel: '',
  };
}

// Use the same calendar bounds, filtered days and sessions that produced the visible chart.
export function progressShareModel(metrics, works, { overview = false, selectedPeriod = '', type = '', workId = '' } = {}) {
  const selected = metrics.buckets.find(bucket => bucket.start === selectedPeriod);
  const period = selected || (overview ? metrics.buckets.at(-1) : metrics);
  const { start, end } = period;
  const elapsedMs = period.ms ?? metrics.totalMs;
  if (!(elapsedMs > 0)) return null;
  const copy = socialEntryCopy();
  const series = copy.weekdays.map(label => ({ label, ms: 0 }));
  let days = 0;
  for (const [date, ms] of metrics.byDate) {
    if (date < start || date > end) continue;
    days++;
    series[daysUntil(date, weekOf(date))].ms += ms;
  }
  const sessions = metrics.sessions.filter(session => session.date >= start && session.date <= end).length;
  const daysLabel = days + ' ' + copy.days[days === 1 ? 0 : 1];
  const sessionsLabel = sessions + ' ' + copy.sessions[sessions === 1 ? 0 : 1];
  const pieceLabel = workId ? copy.selectedPiece : '';
  const scope = [progressTypeLabel(type), pieceLabel].filter(Boolean).join(' · ');
  const week = overview || daysUntil(end, start) === 6 || (selected && !metrics.daily && start !== end);
  return {
    source: 'progress', language: getAppLanguage(), title: week ? copy.week : copy.progress,
    sub: [daysLabel, sessionsLabel, scope].filter(Boolean).join(' · '),
    date: dateLabel(start, end), elapsedMs, pieces: workId ? pieceNames(works, [workId]) : [],
    series: start === end ? [] : series, days, sessions, daysLabel, sessionsLabel, scope, pieceLabel,
  };
}
