import { arcadeCopy, arcadeIcon } from './arcade-preview.mjs';
import { ARCADE_LANGUAGES, enhanceStaticPage, escapeHtml as esc, localizedPath } from './seo.mjs';
import { arcadePlayStore } from './store-links.mjs';
import { themeButton, themeHead } from './theme.mjs';
import { screenshotDialog } from './showcase.mjs';
import { glyphs } from './reading-demo.mjs';

const copy = {
  en: {
    title: 'SPino Arcade — Piano sight-reading game',
    lead: 'Play each note as it crosses the line. How many can you get right in a row?',
    game: 'The game', guide: 'How to play', back: 'Back to SPino', menu: 'Menu',
    download: 'Download', get: 'Download free', free: 'Android · No ads · Play offline',
    piano: 'Try five notes on the piano', play: 'Play', wrong: 'Try', lost: 'No lives left', win: 'Five notes!', retry: 'Play again',
    hearts: 'Lives', sound: 'Sound', hint: 'Try five notes at your own pace',
    steps: [
      ['Pick your level', 'Start with C, E and G on Easy, or jump straight to Expert. The note names fade as you learn.', 'See the four levels'],
      ['Follow the music', 'Tap the matching key as the note reaches the line. A short pause lets you find your place when the clef changes.', 'See the score'],
      ['Keep your streak', 'Ten hits in a row earn 250 extra points. Reach twenty to recharge a heart.', 'See landscape mode'],
    ],
    install: 'Get SPino Arcade', about: 'Play familiar tunes with seven instruments. No account, ads or in-app purchases.',
    langs: 'English, Spanish and Catalan', source: 'Source code', review: 'Test build',
    parked: 'Only play while parked. This experimental layout requires an Android 15+ phone and a compatible Android Auto display. Projection and parked-only operation still need testing in a car.',
    privacy: 'Privacy policy',
  },
  es: {
    title: 'SPino Arcade — Juego de lectura musical para piano',
    lead: 'Toca cada nota cuando cruce la línea. ¿Cuántas puedes encadenar sin fallar?',
    game: 'El juego', guide: 'Cómo jugar', back: 'Volver a SPino', menu: 'Menú',
    download: 'Descargar', get: 'Descargar gratis', free: 'Android · Sin anuncios · Sin conexión',
    piano: 'Prueba cinco notas en el piano', play: 'Toca', wrong: 'Prueba con', lost: 'Sin vidas', win: '¡Cinco notas!', retry: 'Otra vez',
    hearts: 'Vidas', sound: 'Sonido', hint: 'Prueba cinco notas a tu ritmo',
    steps: [
      ['Elige tu nivel', 'Empieza con do, mi y sol en modo fácil o salta a experto. Los nombres se van ocultando a medida que reconoces las notas.', 'Ver los cuatro niveles'],
      ['Sigue la partitura', 'Toca la tecla cuando la nota llegue a la línea. Si cambia la clave, una pausa breve te da tiempo para colocar las manos.', 'Ver el pentagrama'],
      ['Encadena aciertos', 'Diez aciertos seguidos te dan 250 puntos extra. Si llegas a veinte, recuperas un corazón.', 'Ver en horizontal'],
    ],
    install: 'Descarga SPino Arcade', about: 'Toca melodías conocidas con siete instrumentos. Sin cuentas, anuncios ni compras dentro de la app.',
    langs: 'Español, catalán e inglés', source: 'Código fuente', review: 'Versión de prueba',
    parked: 'Juega solo con el coche aparcado. Esta interfaz experimental requiere un móvil con Android 15 o superior y una pantalla compatible con Android Auto. Falta probar en el coche la proyección y el bloqueo durante la marcha.',
    privacy: 'Política de privacidad',
  },
  ca: {
    title: 'SPino Arcade — Joc de lectura musical per a piano',
    lead: 'Toca cada nota quan travessi la línia. Quantes en pots encadenar sense fallar?',
    game: 'El joc', guide: 'Com es juga', back: 'Torna a SPino', menu: 'Menú',
    download: 'Descarrega', get: 'Descarrega gratis', free: 'Android · Sense anuncis · Sense connexió',
    piano: 'Prova cinc notes al piano', play: 'Toca', wrong: 'Prova amb', lost: 'Sense vides', win: 'Cinc notes!', retry: 'Un altre cop',
    hearts: 'Vides', sound: 'So', hint: 'Prova cinc notes al teu ritme',
    steps: [
      ['Tria el nivell', 'Comença amb do, mi i sol en mode fàcil o passa directament a expert. Els noms es van amagant a mesura que reconeixes les notes.', 'Veure els quatre nivells'],
      ['Segueix la partitura', 'Toca la tecla quan la nota arribi a la línia. Si canvia la clau, una pausa breu et dona temps de col·locar les mans.', 'Veure el pentagrama'],
      ['Encadena encerts', 'Deu encerts seguits et donen 250 punts extra. Si arribes a vint, recuperes un cor.', 'Veure en horitzontal'],
    ],
    install: 'Descarrega SPino Arcade', about: 'Toca melodies conegudes amb set instruments. Sense comptes, anuncis ni compres dins de l’app.',
    langs: 'Català, castellà i anglès', source: 'Codi font', review: 'Versió de prova',
    parked: 'Juga només amb el cotxe aparcat. Aquesta interfície experimental requereix un mòbil amb Android 15 o superior i una pantalla compatible amb Android Auto. Falta provar al cotxe la projecció i el bloqueig durant la marxa.',
    privacy: 'Política de privacitat',
  },
};

const icon = paths => `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const arrow = icon('<path d="M5 12h14m-6-6 6 6-6 6"/>');
const download = icon('<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>');
const heart = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 22C9 19 1 14 1 8a6 6 0 0 1 11-3A6 6 0 0 1 23 8c0 6-8 11-11 14Z"/></svg>';
const sharedHead = `<link rel="icon" href="/arcade/img/icon-512.png">
${themeHead}
<link rel="stylesheet" href="/theme.css">
<link rel="stylesheet" href="/showcase.css">
<link rel="stylesheet" href="/arcade/arcade.css">
<script src="/showcase.js" defer></script>`;

function header(lang, picker) {
  const c = copy[lang];
  const home = localizedPath(lang, '/arcade/');
  const links = `<a href="#how-to">${c.guide}</a><a href="${localizedPath(lang)}">${c.back} ${arrow}</a>`;
  return `<header class="masthead">
    <nav class="shell" aria-label="SPino Arcade">
      <a class="brand" href="${home}">${arcadeIcon}<span>SPino <b>Arcade</b></span></a>
      ${picker ? `<div class="shortcuts">${links}</div>
      <details class="explore">
        <summary><span>${c.menu}</span><svg class="hamburger" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 8h18M3 16h18"/></svg></summary>
        <div class="flyout"><a href="#game">${c.game}</a>${links}<a href="#downloads">${c.download}</a></div>
      </details>` : ''}
      <div class="utilities">${themeButton(lang)}${picker ? picker(lang,'/arcade/','',ARCADE_LANGUAGES) : ''}</div>
      ${picker ? `<a href="#downloads" class="cta nav-download">${c.download}</a>` : ''}
    </nav>
  </header>`;
}

// Arcade's yellow mascot peeks over the instrument. Keep the artwork clear of the keys.
const mascot = `<svg class="mascot" viewBox="0 0 240 160" aria-hidden="true">
  <defs><linearGradient id="sunshine" x2=".2" y2="1"><stop stop-color="#ffe375"/><stop offset="1" stop-color="#ffad2e"/></linearGradient></defs>
  <g stroke="#21182d" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
    <g transform="rotate(12 120 90)">
      <rect x="57" y="27" width="124" height="129" rx="43" fill="url(#sunshine)"/>
      <path d="M72 62q6-23 32-23" stroke="#fff3ba" stroke-width="6" fill="none"/>
      <path d="M87 79v10m49-10v10" stroke-width="8"/>
      <path d="M98 101q14 18 29 0" fill="none"/>
      <path d="M75 100h9m55 0h9" stroke="#ff9662" stroke-width="9"/>
      <path d="M180 96q28-6 27-44" fill="none" stroke-width="8"/>
      <circle cx="207" cy="49" r="10" fill="#ffce55"/>
    </g>
    <path d="M39 142q0-24 19-24t20 24Z" fill="#ffce55"/>
  </g>
  <path d="m37 30 5 15 14 5-14 5-5 16-5-16-15-5 15-5Z" fill="#ffdc68"/>
  <path d="m188 22 5-10m15 17 10-7m1 19 12 1" stroke="#ff997b" stroke-linecap="round" stroke-width="5"/>
</svg>`;
const backdrop = `<svg class="staff-trail" viewBox="0 0 720 510" aria-hidden="true">
  <defs>
    <linearGradient id="trail"><stop stop-color="#866bff" stop-opacity="0"/><stop offset=".28" stop-color="#ad8cff"/><stop offset=".82" stop-color="#ffa48d"/><stop offset="1" stop-color="#ff9c83" stop-opacity="0"/></linearGradient>
  </defs>
  <g fill="none" stroke="url(#trail)" stroke-width="1.6" opacity=".48">
    ${[0,1,2,3,4].map(i=>`<path d="M0 ${178+i*12}Q175 ${-83+i*12} 389 ${169+i*12}T720 ${220+i*12}"/>`).join('')}
  </g>
  <path transform="translate(0 -32) rotate(-16 138 77)" fill="#b398ff" d="M121 64l35-8v29a9 7 0 1 1-5-6V66l-25 6v20a9 7 0 1 1-5-6Z"/>
  <path transform="translate(25 -19) rotate(12 651 406)" fill="#ff829a" d="M650 382l21-5v12l-15 4v22a11 8 0 1 1-6-7Z"/>
  <path fill="#ffde7f" d="m43 59 5 14 14 5-14 5-5 14-5-14-14-5 14-5Zm579 351 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z"/>
  <path fill="#9c8bff" d="m110 433 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z"/>
  <circle cx="238" cy="38" r="4" fill="#f589b2"/><circle cx="681" cy="203" r="5" fill="#ab95ff"/>
</svg>`;

// In the web example the cursor waits for the player, with one note per beat.
function piano(lang) {
  const c = copy[lang];
  const names = lang === 'en' ? ['C','D','E','F','G','A','B','C'] : ['Do','Re','Mi','Fa','Sol','La','Si','Do'];
  const offsets = [0,2,4,5,7,9,11,12];
  const keys = Array.from({length:13}, (_, semitone) => {
    const index = offsets.findIndex(n => n >= semitone);
    const black = offsets[index] !== semitone;
    const label = names[index] + (black ? '♭' : '');
    return `<button disabled type="button" class="${black ? 'accidental' : 'natural'}${!semitone ? ' is-next' : ''}" style="--key:${index}" data-midi="${60+semitone}" aria-label="${label} ${semitone === 12 ? 5 : 4}">${black ? '' : label}</button>`;
  });
  const sequence = [0,2,4,2,0];
  const score = sequence.map((i,step) => `<g data-note="${60+offsets[i]}" transform="translate(${114+step*86} 0)"${step ? '' : ' class="current"'}>
    <rect x="-29" y="12" width="58" height="136" rx="14"/>
    ${i === 0 ? '<path stroke="currentColor" stroke-width="2" d="M-19 118h38"/>' : ''}
    <path d="${glyphs.note}" transform="translate(-9.45 ${118-i*8}) scale(.064 -.064)"/>
    <path stroke="currentColor" stroke-width="2.4" d="M8.3 ${116-i*8}v-53"/>
  </g>`).join('');
  return `<figure class="instrument" aria-label="${c.piano}">
    ${backdrop}${mascot}
    <div class="console" data-play="${c.play}" data-wrong="${c.wrong}" data-lost="${c.lost}" data-win="${c.win}">
      <div class="gamebar">
        <span class="lives" role="img" data-name="${c.hearts}" aria-label="${c.hearts} 3">${heart.repeat(3)}</span>
        <span role="status">${sequence.map(n => names[n]).join(' · ')}</span>
        <button class="replay" type="button" hidden>${c.retry} ↻</button>
        <button class="sound" type="button" aria-pressed="true" aria-label="${c.sound}" hidden>
          ${icon('<path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="on" d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="off" d="m16 10 5 5m0-5-5 5"/>')}
        </button>
      </div>
      <svg class="staff" viewBox="0 0 512 160" aria-hidden="true">
        <path stroke="#6b6474" stroke-width="1.25" d="M16 38H496M16 54H496M16 70H496M16 86H496M16 102H496"/>
        <path d="${glyphs.clef}" transform="translate(24 86) scale(.064 -.064)"/>
        ${score}
      </svg>
      <div class="arcade-piano" role="group" aria-label="${c.piano}">${keys.join('')}</div>
    </div>
    <figcaption hidden>${icon('<path d="M9 10V4a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v4-2a2 2 0 0 1 4 0v5q0 7-7 7h-1c-4 0-5-2-10-8a2 2 0 0 1 3-3l3 3z"/>')}${c.hint}</figcaption>
  </figure>`;
}

const art = [
  '<g transform="rotate(-12 36 32)" fill="#b9a2ff"><path d="M20 14l39-5v34a11 8 0 1 1-6-7V21l-27 4v23a11 8 0 1 1-6-7Z"/><path d="M31 29l18-3" stroke="#8871eb" stroke-width="3" stroke-linecap="round"/></g><path fill="#ffe074" d="m10 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>',
  '<g transform="rotate(8 36 31)" stroke="#272038" stroke-width="2"><rect x="4" y="10" width="64" height="44" rx="8" fill="#aa91ff"/><rect x="4" y="6" width="64" height="44" rx="8" fill="#fff5ec"/><path d="M20 7v43m32-43v43M36 7v43"/><path fill="#ff9b7c" d="M20 7h16v43H20Z"/><path fill="#2a2440" d="M15 7h9v24h-9zm17 0h9v24h-9zm16 0h9v24h-9z"/></g>',
  '<path fill="#ff819a" d="M35 55C28 49 6 37 6 21a15 15 0 0 1 28-7 15 15 0 0 1 28 7c0 16-21 29-27 34Z"/><path fill="#ffdf72" d="m59 0 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><path stroke="#ffced5" stroke-width="4" fill="none" stroke-linecap="round" d="M14 22q0-7 7-8"/>',
];

function guide(lang) {
  const c = copy[lang];
  const shots = [`/arcade-preview-assets/levels-${lang}.jpg`, `/arcade/img/phone-game-${lang}.png`, `/arcade-preview-assets/landscape-${lang}.jpg`];
  return `<section id="how-to" aria-labelledby="guide-title">
    <h2 id="guide-title">${c.guide}</h2>
    <ol>${c.steps.map(([title, detail, action],i) => `<li>
      <svg aria-hidden="true" width="64" height="56" viewBox="0 0 72 62">${art[i]}</svg>
      <h3>${title}</h3><p>${detail}</p>
      <a href="${shots[i]}" data-alt="${esc(arcadeCopy[lang].alt[i])}">${action} ${arrow}</a>
    </li>`).join('')}</ol>
    ${screenshotDialog(lang)}
  </section>`;
}

// The original APKs are no longer in the Worker assets. Pin their last published
// revision and keep the matching GPL source archives on spinoapp.com.
const archive = 'https://raw.githubusercontent.com/cuoyot/spino/d0cdbf012718e10255f422610e3406c072a5a12c/site/downloads/';
function downloads(c) {
  return `<section id="downloads" aria-labelledby="install-title">
    <div><h2 id="install-title">${c.install}</h2><p>${c.about}</p><small>${c.langs}</small></div>
    <div class="install">
      <a class="cta" href="${esc(arcadePlayStore)}">${icon('<path fill="currentColor" stroke="none" d="M4 3v18l9-9Zm1-1 9 9 3-3ZM5 22l9-9 3 3Zm10-10 3-3 4 2q1 1 0 2l-4 2Z"/>')} Google Play</a>
      <div class="download-links"><a href="${archive}arcade-1.0.apk">APK 1.0</a><a href="/downloads/arcade-1.0-source.zip" download>${c.source} · GPLv3</a></div>
    </div>
    <details id="android-auto-review">
      <summary>Android Auto · ${c.review}</summary>
      <p>${c.parked}</p>
      <div class="download-links"><a href="${archive}arcade-android-auto-review.apk">APK · Android Auto</a><a href="/downloads/arcade-android-auto-review-source.zip" download>${c.source} · GPLv3</a></div>
    </details>
  </section>`;
}

export function arcadePage(lang, picker) {
  const c = copy[lang], preview = arcadeCopy[lang];
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${c.title}</title>
<meta name="description" content="${esc(c.lead)}">
${sharedHead}
<script src="/arcade/arcade.js" defer></script>
</head>
<body class="arcade-site">
${header(lang,picker)}
<main class="shell">
  <section id="game" class="hero">
    <div class="pitch">
      <h1><span class="sr">SPino Arcade · </span>${preview.title} <span class="tone">${preview.accent}</span></h1>
      <p>${c.lead}</p>
      <div class="actions">
        <a class="cta" href="#downloads">${download} ${c.get}</a>
        <a class="text-action" href="#how-to">${c.guide} ${arrow}</a>
      </div>
      <small>${c.free}</small>
    </div>
    ${piano(lang)}
  </section>
  ${guide(lang)}
  ${downloads(c)}
</main>
<footer class="shell">
  <span>© ${new Date().getFullYear()} SPino Arcade · <a href="${localizedPath(lang)}">SPino · Smart Piano Notebook</a></span>
  <nav><a href="/arcade/privacy/">${c.privacy}</a><a href="mailto:support@spinoapp.com">support@spinoapp.com</a></nav>
  <span>FluidR3 · Frank Wen / <a href="https://github.com/gleitz/midi-js-soundfonts">MIDI.js</a> · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a></span>
</footer>
</body>
</html>
`;
  return enhanceStaticPage(html.replace(/[ \t]+$/gm,''), {path:localizedPath(lang,'/arcade/'), lang, translationBase:'/arcade/', image:`/arcade/img/feature-${lang}.png`});
}

export function arcadePrivacyPage(policy) {
  const html = policy.replace('<head>', `<head>${sharedHead}`)
    .replace('<body>', `<body class="arcade-site">${header('en')}`);
  return enhanceStaticPage(html.replace(/[ \t]+$/gm,''), {path:'/arcade/privacy/',lang:'en'});
}
