import { escapeHtml as esc } from './seo.mjs';

const copy = {
  es: {
    title: 'Lectura a primera vista',
    intro: 'Empieza con tres notas y una mano. A lo largo de 20 niveles, practica con las dos manos, prepara cambios de posición y lee piezas nuevas sin pistas.',
    download: 'Descargar beta para Android',
    example: 'Prueba estos ejemplos', hints: 'Pistas', labels: ['Notas', 'Intervalos', 'Ritmo'],
    names: ['Do', 'Re', 'Mi', 'Fa', 'Sol'], and: 'y', ordinal: '.ª',
    tips: ['Busca el Do en la línea corta bajo el pentagrama. Oculta las pistas e intenta encontrarlo otra vez.',
      'Del Do al Mi subes una tercera. Busca otro salto de línea a línea o de espacio a espacio.',
      'Cuenta «uno, dos y, tres, cuatro». Las dos corcheas comparten un pulso. Prueba a dar palmas sin acelerar.'],
  },
  en: {
    title: 'Sight-reading',
    intro: 'Start with three notes in one hand. Across 20 levels, bring in both hands, prepare changes of position and read new pieces without hints.',
    download: 'Download the Android beta',
    example: 'Try these examples', hints: 'Hints', labels: ['Notes', 'Intervals', 'Rhythm'],
    names: ['C', 'D', 'E', 'F', 'G'], and: '&', ordinal: '',
    tips: ['Find middle C on the short line below the staff. Hide the hints and try to find it again.',
      'From C to E you go up a third. Find another skip from line to line or space to space.',
      'Count “one, two and, three, four”. The two eighth notes share a beat. Clap the rhythm without speeding up.'],
  },
  ca: {
    title: 'Lectura a vista',
    intro: 'Comença amb tres notes i una mà. Al llarg de 20 nivells, practica amb les dues mans, prepara els canvis de posició i llegeix peces noves sense pistes.',
    download: 'Descarrega la beta per a Android',
    example: 'Prova aquests exemples', hints: 'Pistes', labels: ['Notes', 'Intervals', 'Ritme'],
    names: ['Do', 'Re', 'Mi', 'Fa', 'Sol'], and: 'i', ordinal: 'a',
    tips: ['Cerca el Do a la línia curta sota el pentagrama. Amaga les pistes i prova de tornar-lo a trobar.',
      'Del Do al Mi puges una tercera. Cerca un altre salt de línia a línia o d’espai a espai.',
      'Compta «un, dos i, tres, quatre». Les dues corxeres comparteixen una pulsació. Pica el ritme de mans sense accelerar.'],
  },
  de: {
    title: 'Vom Blatt spielen',
    intro: 'Beginne mit drei Noten in einer Hand. In 20 Stufen lernst du, beide Hände einzusetzen, Lagenwechsel vorzubereiten und neue Stücke ohne Hilfen zu lesen.',
    download: 'Android-Beta herunterladen',
    example: 'Probiere die Beispiele aus', hints: 'Hilfen', labels: ['Noten', 'Intervalle', 'Rhythmus'],
    names: ['C', 'D', 'E', 'F', 'G'], and: '+', ordinal: '',
    tips: ['Suche das mittlere C auf der kurzen Hilfslinie unter dem System. Blende die Hilfen aus und finde es erneut.',
      'Von C zu E geht es eine Terz aufwärts. Suche einen weiteren Sprung von Linie zu Linie oder von Zwischenraum zu Zwischenraum.',
      'Zähle „eins, zwei und, drei, vier“. Die beiden Achtel teilen sich einen Schlag. Klatsche den Rhythmus im gleichen Tempo.'],
  },
  hu: {
    title: 'Lapról olvasás',
    intro: 'Kezdj három hanggal, egy kézzel. A 20 szint során két kézzel is gyakorolhatsz, felkészülhetsz a kézhelyzetváltásokra, és segítség nélkül olvashatsz új darabokat.',
    download: 'Android-béta letöltése',
    example: 'Próbáld ki a példákat', hints: 'Súgó', labels: ['Hangok', 'Hangközök', 'Ritmus'],
    names: ['C', 'D', 'E', 'F', 'G'], and: 'és', ordinal: '',
    tips: ['Keresd meg a középső C-t a vonalrendszer alatti rövid pótvonalon. Kapcsold ki a súgót, és keresd meg újra.',
      'C-ről E-re egy tercet lépsz felfelé. Keress még egy ugrást vonalról vonalra vagy vonalközből vonalközbe.',
      'Számolj az „egy, kettő és, három, négy” ritmusára. A két nyolcad egy ütésre esik. Tapsold el a ritmust gyorsítás nélkül.'],
  },
};

// These original two-bar examples use diatonic pitches above middle C.
// The third example divides beat two of the opening bar into two eighths.
const melodies = [
  [[0, 1, 2, 1], [1, 2, 1, 0]],
  [[0, 2, 3, 1], [2, 4, 2, 0]],
  [[0, 1, 2, 1, 0], [1, 2, 1, 0]],
];

// Three engraved glyph outlines from Bravura by Steinberg Media Technologies
// (SIL Open Font License 1.1), as used by the app. No font download required.
export const glyphs = {
  clef: 'M376 415Q375 424 376 427Q378 430 382 434Q465 510 518 605Q570 700 572 815Q572 881 555 942Q538 1002 507 1048Q495 1066 480 1081Q464 1097 455 1098Q444 1097 425 1082Q406 1067 390 1050Q335 987 313 903Q291 819 292 739Q292 695 296 651Q301 607 306 575Q308 567 307 562Q306 558 297 551Q184 463 95 350Q5 237 0 87Q0 -48 90 -148Q180 -247 364 -252Q382 -252 400 -250Q418 -249 433 -246Q441 -244 444 -245Q447 -246 448 -255Q458 -307 466 -363Q474 -419 475 -456Q471 -563 418 -594Q365 -625 316 -622Q276 -621 256 -612Q236 -603 236 -593Q236 -588 243 -584Q251 -581 268 -576Q293 -570 313 -547Q334 -525 335 -482Q335 -440 310 -410Q285 -381 239 -380Q188 -381 160 -414Q132 -447 132 -495Q130 -548 170 -601Q211 -654 322 -658Q378 -661 446 -622Q513 -582 519 -458Q518 -413 509 -353Q499 -293 490 -244Q488 -236 491 -233Q493 -231 503 -227Q580 -196 625 -135Q670 -74 671 11Q670 110 606 180Q542 249 430 252Q411 251 407 254Q402 257 401 270ZM470 943Q495 943 512 923Q529 902 530 861Q527 778 473 710Q419 643 356 591Q351 586 348 588Q344 589 343 599Q340 619 339 643Q337 667 337 691Q340 809 381 876Q422 942 470 943ZM361 262Q364 249 361 245Q359 242 346 238Q279 214 241 162Q202 109 201 44Q202 -24 233 -70Q264 -115 316 -133Q322 -135 330 -137Q337 -139 343 -139Q349 -139 352 -136Q355 -133 355 -128Q355 -123 350 -120Q346 -117 340 -115Q308 -101 288 -72Q269 -43 268 -8Q269 35 295 66Q322 96 368 109Q380 112 383 111Q387 109 388 101L438 -197Q440 -205 437 -207Q435 -209 424 -211Q412 -213 398 -215Q383 -216 368 -216Q235 -214 158 -150Q82 -86 80 20Q78 64 95 123Q113 181 173 252Q218 301 254 334Q291 366 326 394Q333 400 336 399Q339 398 340 390ZM430 103Q428 112 430 115Q432 118 441 117Q503 110 545 66Q587 21 589 -46Q588 -94 563 -130Q538 -167 495 -188Q486 -193 483 -192Q480 -191 479 -182Z',
  four: 'M362 -74V140Q362 146 360 152Q358 157 350 157Q343 157 339 155Q334 153 330 148L235 33Q232 29 229 24Q226 19 226 10V-74H91Q158 -11 241 101Q324 212 334 233L335 236Q335 243 331 247Q326 251 320 251Q312 251 289 250Q267 249 252 249Q237 249 213 250Q189 251 181 251Q174 251 166 248Q159 244 158 232Q153 136 105 49Q58 -38 30 -73L24 -81Q24 -81 24 -82L23 -83Q20 -90 20 -95Q20 -103 26 -107Q31 -112 40 -112H226V-175Q225 -195 213 -203Q200 -210 186 -210Q174 -210 169 -216Q163 -221 163 -229Q163 -237 167 -243Q171 -250 182 -250H395Q403 -250 409 -245Q415 -239 415 -229Q415 -219 408 -214Q401 -209 393 -209Q385 -210 374 -202Q363 -194 362 -171V-112H435Q450 -111 450 -93Q450 -84 447 -79Q443 -74 435 -74Z',
  note: 'M97 -125Q168 -123 229 -73Q291 -24 295 42Q294 81 268 103Q241 125 198 125Q113 123 58 74Q2 25 0 -42Q1 -81 28 -103Q56 -125 97 -125Z',
};

function score(c, index) {
  const bars = melodies[index];
  const prefix = 'rd-' + index;
  const shapes = Object.entries(glyphs).map(([name, path]) => `<path id="${prefix}-${name}" d="${path}"/>`).join('');
  const glyph = (name, x, y) => `<use href="#${prefix}-${name}" transform="translate(${x} ${y}) scale(.056 -.056)"/>`;
  const hints = [], notes = [];
  let previous;
  for (const [bar, pitches] of bars.entries()) {
    const split = pitches.length === 5;
    const positions = split ? [0, 1, 1.5, 2, 3] : [0, 1, 2, 3];
    for (const [i, pitch] of pitches.entries()) {
      const beat = positions[i];
      const x = 119 + 168 * bar + 42 * beat;
      const y = 110 - pitch * 7;
      const beamed = split && (i === 1 || i === 2);
      const top = beamed ? 52 : y - 48;
      if (pitch === 0) notes.push(`<path stroke-width="1.6" d="M${x-14} 110h28"/>`);
      notes.push(glyph('note', x-8.25, y), `<path stroke-width="1.8" d="M${x+7.5} ${y}V${top}"/>`);
      if (split && i === 1) notes.push(`<path stroke-width="6" d="M${x+6.6} 54h22.8"/>`);
      let cue;
      if (index === 0) cue = c.names[pitch];
      if (index === 1 && previous !== undefined) {
        const d = pitch - previous;
        cue = (d > 0 ? '↑' : '↓') + (Math.abs(d) + 1) + c.ordinal;
      }
      if (index === 2) cue = Number.isInteger(beat) ? String(beat + 1) : c.and;
      if (cue) hints.push(`<text x="${x}" y="148">${esc(cue)}</text>`);
      previous = pitch;
    }
  }
  const description = bars.map(bar => bar.map(i => c.names[i]).join(', ')).join(' · ');
  return `<svg class="rd-score" viewBox="0 0 448 170" role="img" aria-label="${esc(c.labels[index] + ' · ' + description)}">
    <defs>${shapes}</defs>
    <g fill="#192334">
      <path d="M13 40H434M13 54H434M13 68H434M13 82H434M13 96H434M13 40V96M265 40V96M428 40V96" fill="none" stroke="#424c59" stroke-width="1.1"/>
      <path d="M434 40V96" stroke="#192334" stroke-width="4"/>
      ${glyph('clef',21,82)}${glyph('four',66,54)}${glyph('four',66,82)}
      <g stroke="#192334">${notes.join('')}</g>
    </g>
    <g class="rd-guide" fill="#184da7" font-size="17" font-weight="650" text-anchor="middle">${hints.join('')}</g>
  </svg>`;
}

export function readingDemo(t, beta) {
  const c = copy[t.lang] || copy.en;
  const file = `${t.root}downloads/spino-${beta.version}-${beta.build}-beta-android.apk`;
  return `<section id="beta" aria-labelledby="rd-title">
    <div class="rd-intro">
      <span class="rd-kicker">SPino 7 · Beta</span>
      <h2 id="rd-title">${esc(c.title)}</h2>
      <p>${esc(c.intro)}</p>
    </div>
    <fieldset class="rd-player">
      <legend>${esc(c.example)}</legend>
      <span class="rd-sample" aria-hidden="true">${esc(c.example)}</span>
      ${c.labels.map((label,i) => `<input type="radio" name="rd-example" id="rd-example-${i}" aria-controls="rd-panel-${i}" ${i ? '' : 'checked'}><label for="rd-example-${i}">${esc(label)}</label>`).join('')}
      <input type="checkbox" id="rd-hints" checked>
      <label for="rd-hints">${esc(c.hints)}<span aria-hidden="true"></span></label>
      ${c.tips.map((tip,i) => `<div id="rd-panel-${i}" class="rd-panel">${score(c,i)}<p>${esc(tip)}</p></div>`).join('')}
    </fieldset>
    <div class="rd-download"><a class="cta" href="${esc(file)}" download>
      <svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
      ${esc(c.download)}</a><small>APK · ${esc(beta.version)} (${beta.build})</small></div>
  </section>`;
}
