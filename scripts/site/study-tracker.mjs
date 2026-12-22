import { escapeHtml as esc } from './seo.mjs';

const copy = {
  en: {
    title: 'Weekly piano practice', goal: 'Weekly goal', unit: 'min', total: 'Practice time',
    example: 'Example week', mine: 'Your week', remaining: '{n} min to go', reached: 'Goal reached',
    over: '{n} min above goal', reset: 'Clear week', print: 'Print', week: 'Week of',
    hint: 'Enter minutes for each day. Print your week before leaving. Entries are not saved.',
    error: 'Use whole minutes. Enter 0–1440 per day and 1–10080 for the weekly goal.'
  },
  es: {
    title: 'Práctica semanal de piano', goal: 'Objetivo semanal', unit: 'min', total: 'Tiempo de práctica',
    example: 'Semana de ejemplo', mine: 'Tu semana', remaining: 'Faltan {n} min', reached: 'Objetivo conseguido',
    over: '{n} min por encima del objetivo', reset: 'Vaciar semana', print: 'Imprimir', week: 'Semana del',
    hint: 'Introduce los minutos de cada día. Imprime tu semana antes de salir. Los datos no se guardan.',
    error: 'Usa minutos enteros. Indica entre 0 y 1440 al día y entre 1 y 10080 para el objetivo semanal.'
  },
  ca: {
    title: 'Pràctica setmanal de piano', goal: 'Objectiu setmanal', unit: 'min', total: 'Temps de pràctica',
    example: 'Setmana d’exemple', mine: 'La teva setmana', remaining: 'Falten {n} min', reached: 'Objectiu assolit',
    over: '{n} min per sobre de l’objectiu', reset: 'Buida la setmana', print: 'Imprimeix', week: 'Setmana del',
    hint: 'Introdueix els minuts de cada dia. Imprimeix la setmana abans de sortir. Les dades no es desen.',
    error: 'Fes servir minuts enters. Indica entre 0 i 1440 al dia i entre 1 i 10080 per a l’objectiu setmanal.'
  },
  de: {
    title: 'Klavierüben im Wochenüberblick', goal: 'Wochenziel', unit: 'Min.', total: 'Übungszeit',
    example: 'Beispielwoche', mine: 'Deine Woche', remaining: 'Noch {n} Min. bis zum Ziel', reached: 'Ziel erreicht',
    over: '{n} Min. über dem Ziel', reset: 'Woche leeren', print: 'Drucken', week: 'Woche ab',
    hint: 'Trage für jeden Tag die Minuten ein. Drucke deine Woche vor dem Verlassen aus. Die Einträge werden nicht gespeichert.',
    error: 'Gib ganze Minuten ein. Pro Tag sind 0 bis 1440 möglich, für das Wochenziel 1 bis 10080.'
  },
  hu: {
    title: 'Heti zongoragyakorlás', goal: 'Heti cél', unit: 'perc', total: 'Gyakorlási idő',
    example: 'Mintahét', mine: 'Saját hetem', remaining: 'Még {n} perc a célig', reached: 'Elérted a célt',
    over: '{n} perccel a cél felett', reset: 'Hét törlése', print: 'Nyomtatás', week: 'A hét kezdete',
    hint: 'Írd be, hány percet gyakoroltál naponta. Kilépés előtt nyomtasd ki a hetet. A bejegyzéseket nem mentjük.',
    error: 'Egész perceket adj meg. A napi érték 0 és 1440, a heti cél 1 és 10080 között lehet.'
  }
};
const sample = [20, 30, 0, 25, 15, 0, 0];
const goal = 150;
const total = sample.reduce((sum, minutes) => sum + minutes, 0);
const formatDay = (lang, weekday) => new Intl.DateTimeFormat(lang, { weekday, timeZone: 'UTC' });

export function trackerExercise(lang, root) {
  const t = copy[lang] || copy.en;
  const short = formatDay(lang, 'short'), full = formatDay(lang, 'long');
  const days = sample.map((minutes, i) => {
    // A fixed Monday start keeps the week in the same order in every time zone.
    const date = Date.UTC(2026, 0, 5 + i);
    return `<label class="stp-day">
      <span class="stp-name">${esc(short.format(date))}</span>
      <span class="stp-track" aria-hidden="true"><span style="--stp-height:${minutes/Math.max(...sample)*100}%"></span></span>
      <input type="number" inputmode="numeric" min="0" max="1440" step="1" autocomplete="off" disabled
        value="${minutes || ''}" placeholder="0" aria-label="${esc(full.format(date))} · ${t.unit}">
    </label>`;
  }).join('');
  return `<div class="stp-tracker" role="group" aria-label="${t.title}" data-remaining="${t.remaining}" data-over="${t.over}" data-reached="${t.reached}" data-error="${t.error}">
    <div class="stp-print-only"><strong>SPino · ${t.title}</strong><span>${t.week} __________________</span></div>
    <div class="stp-header">
      <strong class="stp-title" data-mine="${t.mine}">${t.example}</strong>
      <label class="stp-target">${t.goal}
        <span><input class="stp-goal" type="number" inputmode="numeric" autocomplete="off" disabled required value="${goal}" min="1" max="10080" step="1"> ${t.unit}</span>
      </label>
    </div>
    <div class="stp-week">${days}</div>
    <div class="stp-summary" role="status" aria-atomic="true">
      <div class="stp-results">
        <span>${t.total} <strong><span class="stp-total">${total}</span> ${t.unit}</strong></span>
        <span class="stp-message">${t.remaining.replace('{n}', goal - total)}</span>
      </div>
      <progress class="stp-progress" aria-label="${t.goal}" max="${goal}" value="${total}"></progress>
    </div>
    <div class="stp-tools" hidden>
      <button type="button" class="stp-reset">${t.reset}</button>
      <button type="button" class="stp-example" hidden>${t.example}</button>
      <button type="button" class="stp-print">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 13h12v8H6zM16 10.5h2"/></svg>${t.print}
      </button>
    </div>
    <p class="stp-hint" hidden>${esc(t.hint)}</p>
  </div>`;
}
