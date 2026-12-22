import { glyphs } from './reading-demo.mjs';
import { escapeHtml as esc } from './seo.mjs';

const copy = {
  en: {
    title: 'Treble clef', piano: 'Piano', names: ['C', 'D', 'E', 'F', 'G'], hints: 'Note names',
    start: 'Play the blue note. Tap a key or press 1–5.', next: 'Correct. Play the next blue note.',
    higher: 'Try a higher white key.', lower: 'Try a lower white key.', done: 'You got # of 8 right on your first try.',
    listen: 'Listen', stop: 'Stop', retry: 'Try again', fresh: 'New notes', silent: 'Sound is unavailable. You can still play.',
  },
  es: {
    title: 'Clave de sol', piano: 'Piano', names: ['Do', 'Re', 'Mi', 'Fa', 'Sol'], hints: 'Nombres',
    start: 'Toca la nota azul. Pulsa una tecla o usa los números del 1 al 5.', next: '¡Bien! Toca la siguiente nota azul.',
    higher: 'Prueba con una tecla blanca más aguda.', lower: 'Prueba con una tecla blanca más grave.', done: 'Acertaste # de 8 a la primera.',
    listen: 'Escuchar', stop: 'Parar', retry: 'Repetir', fresh: 'Nuevas notas', silent: 'No hay sonido. Puedes seguir tocando.',
  },
  ca: {
    title: 'Clau de sol', piano: 'Piano', names: ['Do', 'Re', 'Mi', 'Fa', 'Sol'], hints: 'Noms',
    start: 'Toca la nota blava. Prem una tecla o fes servir els números de l’1 al 5.', next: 'Molt bé! Toca la nota blava següent.',
    higher: 'Prova una tecla blanca més aguda.', lower: 'Prova una tecla blanca més greu.', done: 'Has encertat # de 8 a la primera.',
    listen: 'Escolta', stop: 'Atura', retry: 'Repeteix', fresh: 'Notes noves', silent: 'No hi ha so. Pots continuar tocant.',
  },
  de: {
    title: 'Violinschlüssel', piano: 'Klavier', names: ['C', 'D', 'E', 'F', 'G'], hints: 'Notennamen',
    start: 'Spiel die blaue Note. Tippe auf eine Taste oder drücke 1–5.', next: 'Richtig! Spiel die nächste blaue Note.',
    higher: 'Versuche eine höhere weiße Taste.', lower: 'Versuche eine tiefere weiße Taste.', done: 'Du hast # von 8 gleich richtig gespielt.',
    listen: 'Anhören', stop: 'Stopp', retry: 'Nochmal', fresh: 'Neue Noten', silent: 'Kein Ton verfügbar. Du kannst weiterspielen.',
  },
  hu: {
    title: 'Violinkulcs', piano: 'Zongora', names: ['C', 'D', 'E', 'F', 'G'], hints: 'Hangnevek',
    start: 'Játszd le a kék hangot a billentyűkön vagy az 1–5 számgombokkal.', next: 'Helyes! Játszd le a következő kék hangot.',
    higher: 'Próbálj egy magasabb fehér billentyűt.', lower: 'Próbálj egy mélyebb fehér billentyűt.', done: 'A 8 hangból # sikerült elsőre.',
    listen: 'Meghallgatás', stop: 'Állj', retry: 'Újra', fresh: 'Új hangok', silent: 'Nincs hang. Ettől még játszhatsz.',
  },
};

const initial = [0, 2, 1, 3, 4, 3, 2, 0];
const symbol = (name, x, y) => `<path fill="currentColor" d="${glyphs[name]}" transform="translate(${x} ${y}) scale(.056 -.056)"/>`;

// A 14-unit staff space is 250 Bravura units. C4 lies on the first ledger line.
function score(t) {
  return `<svg class="srp-score" role="img" aria-label="${t.title} · ${initial.map(n => t.names[n]).join(', ')}" viewBox="0 0 448 148">
    <g class="srp-ink">
      <path d="M12 32H436M12 46H436M12 60H436M12 74H436M12 88H436M12 32V88M264 32V88M430 32V88" fill="none" stroke="currentColor" stroke-width="1.1"/>
      <path d="M436 32V88" stroke="currentColor" stroke-width="4"/>
      ${symbol('clef',19,74)}${symbol('four',62,46)}${symbol('four',62,74)}
    </g>
    ${initial.map((n,i) => `<g class="srp-note" transform="translate(${117+i*42} 0)" data-step="${i===0?'now':'later'}">
      <rect x="-16" y="12" width="32" height="106" rx="8"/>
      <g class="srp-tone" transform="translate(0 ${102-n*7})">
        <path class="srp-ledger" d="M-14 0H14" stroke="currentColor" stroke-width="1.6" visibility="${n===0?'visible':'hidden'}"/>
        ${symbol('note',-8.25,0)}<path d="M7.5 0V-49" stroke="currentColor" stroke-width="1.8"/>
      </g>
      <text x="0" y="136" text-anchor="middle" font-size="17" font-weight="650">${t.names[n]}</text>
    </g>`).join('')}
  </svg>`;
}

function keyboard(t) {
  return `<div class="srp-keys" role="group" aria-label="${t.piano}">
    ${t.names.map((name,i) => {
      const pitch = [0, 2, 4, 5, 7][i];
      const white = `<button type="button" class="srp-white" data-pitch="${pitch}" aria-keyshortcuts="${i+1}">${name}<span aria-hidden="true">${i+1}</span></button>`;
      const black = `<button type="button" class="srp-black" data-pitch="${pitch+1}" aria-label="${name}♯4"></button>`;
      return white + (i===2 || i===4 ? '' : black);
    }).join('')}
  </div>`;
}

const icon = d => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

export function readingExercise(lang, root) {
  const t = copy[lang] || copy.en;
  return `<div class="srp-player" role="group" aria-label="${t.title}" tabindex="0" data-copy="${esc(JSON.stringify(t))}" data-notes="${initial.join('')}">
    <div class="srp-header">
      <strong>${t.title}</strong><span class="srp-progress">0 / 8</span>
      <button type="button" class="srp-hints" aria-pressed="false"><span aria-hidden="true"></span>${t.hints}</button>
    </div>
    ${score(t)}
    <div class="srp-feedback" role="status" aria-atomic="true">${t.start}</div>
    ${keyboard(t)}
    <div class="srp-actions">
      <button type="button" class="srp-listen">${icon('M6 4l13 8L6 20z')}<span>${t.listen}</span></button>
      <button type="button" class="srp-retry">${icon('M3 4v6h6M3.5 10a9 9 0 1 1 1 7')}${t.retry}</button>
      <button type="button" class="srp-new">${t.fresh}${icon('M4 12h16m-7-7 7 7-7 7')}</button>
    </div>
  </div>`;
}
