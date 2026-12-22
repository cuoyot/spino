import { readingLevelCount } from './studies.js';
import { escapeHTML as esc } from '../companion/activity-calendar.js';
import { localDate } from '../companion/model.js';
import { freshEligibleReadings, progressFor } from './assessment.js';
import { readingCopy } from './copy.js';
import { lessons } from './lessons-copy.js';
import { readingAttempts } from './records.js';
import { formatSessionDuration } from '../companion/progress-duration.js';
import { recommendReading } from './recommend.js';

const labels = {
  en: ['Recent progress', 'Levels confirmed', 'Passed', 'The fraction shows how many new readings you passed without help. Repeats and guided readings count as practice.'],
  es: ['Evolución reciente', 'Niveles confirmados', 'Superadas', 'La fracción indica cuántas lecturas nuevas has superado sin ayudas. Las repeticiones y las lecturas guiadas cuentan como práctica.'],
  ca: ['Evolució recent', 'Nivells confirmats', 'Superades', 'La fracció indica quantes lectures noves has superat sense ajudes. Les repeticions i les lectures guiades compten com a pràctica.'],
  de: ['Letzte Fortschritte', 'Bestätigte Stufen', 'Bestanden', 'Der Bruch zeigt, wie viele neue Stücke du ohne Hilfe gemeistert hast. Wiederholungen und angeleitete Stücke zählen als Übungen.'],
  hu: ['Legutóbbi fejlődés', 'Megerősített szintek', 'Sikeres', 'A tört mutatja, hány új darabot játszottál el sikeresen, segítség nélkül. Az ismétlések és az irányított feladatok gyakorlásnak számítanak.'],
};

// Each row compares attempts at one level and tempo, on one day and input.
// Keep discarded scores in the exposure check but out of the practice totals.
export function readingTrends(attempts) {
  const eligible = new Set(freshEligibleReadings(attempts));
  const sources = new Map();
  for (const a of attempts) {
    if (a.discarded) continue;
    if (!sources.has(a.source)) sources.set(a.source, { days:new Map(), levels:new Map() });
    const {days, levels} = sources.get(a.source);
    const key = [a.day, a.level, a.bpm].join('/');
    const row = days.get(key) || {day:a.day, level:a.level, bpm:a.bpm, practice:0, passed:0, checks:0};
    days.delete(key);
    days.set(key, row);
    if (!eligible.has(a)) {
      row.practice++;
      continue;
    }
    row.checks++;
    if (a.passed) row.passed++;
    if (!levels.has(a.level)) levels.set(a.level, []);
    levels.get(a.level).push(a);
  }
  return [...sources].map(([source, {days, levels}]) => ({
    source,
    confirmed:[...levels].filter(([level, rows]) => progressFor(rows, level, source, rows[0].bpm).confirmed).length,
    rows:[...days.values()].slice(-6).reverse(),
  }));
}

export function readingMilestone(data, today=localDate()) {
  const saved = {sessions:(data.sessions || []).filter(s => !s.date || s.date <= today)};
  const attempts = readingAttempts(saved).filter(a => a.day <= today);
  const last = attempts.findLast(a => !a.discarded);
  if (!last) return null;
  const {level, source, bpm} = recommendReading(saved, last.source, last.bpm, attempts);
  const meter = progressFor(attempts, level, source, bpm);
  return {saved,attempts,level,source,bpm,meter};
}

export function readingProgressMarkup(data, lang='en', today=localDate()) {
  const milestone = readingMilestone(data,today);
  if (!milestone) return '';
  const {saved,attempts,level,source,bpm,meter} = milestone;
  const locale = String(lang).toLowerCase().split(/[-_]/)[0];
  const code = Object.hasOwn(labels, locale) ? locale : 'en';
  const [trend, confirmed, passed, key] = labels[code];
  const t = readingCopy(code);
  // Only saved reading blocks contribute time, never an entire mixed routine.
  const seconds = Math.round(saved.sessions.flatMap(s=>s.results || []).reduce((total, row) =>
    total + (row.block?.readingPath && row.elapsedMs>0 ? row.elapsedMs : 0), 0)/1000);
  const duration = formatSessionDuration(seconds*1000);
  const tracks = readingTrends(attempts).sort((a,b) => Number(b.source === source) - Number(a.source === source));
  const mode = id => id === 'manual' ? t.manualResult : id === 'midi' ? 'MIDI' : t.touch;
  const stamp = new Intl.DateTimeFormat(code, {day:'numeric', month:'numeric', year:'2-digit'});
  const timeline = ({source,confirmed:count,rows}) => `<table data-reading-source="${esc(source)}">
    <caption><strong>${mode(source)}</strong>${tracks.length > 1 ? `<span>${confirmed} · ${count}/${readingLevelCount}</span>` : ''}</caption>
    <thead><tr><th scope="col">${t.day}</th><th scope="col">${t.level}</th><th scope="col">bpm</th><th scope="col">${t.practice}</th><th scope="col">${passed}</th></tr></thead>
    <tbody>${rows.map(r => `<tr><th scope="row"><time datetime="${r.day}">${stamp.format(new Date(r.day+'T12:00:00'))}</time></th>
      <td>${r.level}</td><td>${r.bpm}</td><td>${r.practice}</td><td>${r.checks ? r.passed+'/'+r.checks : '—'}</td></tr>`).join('')}</tbody>
  </table>`;
  const canOpen = !data.active || data.active.blocks?.[data.active.blockIndex]?.readingPath;
  return `<section class="cp-card cp-reading-progress">
    <div class="cp-reading-title">
      <div><h2>${t.course}</h2><strong>${t.level} ${level} · ${esc(lessons[code][level-1][0])}</strong></div>
      ${canOpen ? `<button type="button" data-action="reading-path" aria-label="${t.continue} · ${t.course}">${t.continue}</button>` : ''}
    </div>
    <div class="cp-reading-meter">
      <span>${mode(source)} · ${meter.evidenceBpm || bpm} bpm${seconds?' · '+duration:''}</span>
      <span>${t.progress} <strong>${meter.successes}/3</strong>
        <span aria-hidden="true">${[1,2,3].map(n => `<i class="${n<=meter.successes?'earned':''}"></i>`).join('')}</span>
      </span>
    </div>
    ${meter.successes === 3 && !meter.confirmed ? `<p>${meter.missingVariant ? t.coverage : t.nextDay}</p>` : ''}
    <details><summary>${trend}<span>${confirmed} · ${tracks[0].confirmed}/${readingLevelCount}</span></summary>
      <p>${key}</p>${tracks.map(timeline).join('')}
    </details>
  </section>`;
}
