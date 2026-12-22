import { glyphs } from './reading-demo.mjs';
import { escapeHtml as esc } from './seo.mjs';

const words = {
  en: {
    hand: 'Right hand', score: 'View score', finger: 'Finger', note: 'Note', empty: 'No fingering',
    help: 'Choose a finger and tap a note. Tap it again with the same finger to erase the number.',
    mark: 'Highlight the run', reset: 'Reset', restored: 'Original markings restored.',
    names: ['D5', 'G4', 'A4', 'B4', 'C5']
  },
  es: {
    hand: 'Mano derecha', score: 'Ver partitura', finger: 'Dedo', note: 'Nota', empty: 'Sin digitación',
    help: 'Elige un dedo y toca una nota. Vuelve a tocarla con el mismo dedo para borrar el número.',
    mark: 'Resaltar el pasaje', reset: 'Restablecer', restored: 'Se han restaurado las marcas iniciales.',
    names: ['Re5', 'Sol4', 'La4', 'Si4', 'Do5']
  },
  ca: {
    hand: 'Mà dreta', score: 'Veure partitura', finger: 'Dit', note: 'Nota', empty: 'Sense digitació',
    help: 'Tria un dit i toca una nota. Torna a tocar-la amb el mateix dit per esborrar el número.',
    mark: 'Ressalta el passatge', reset: 'Restableix', restored: 'S’han restaurat les marques inicials.',
    names: ['Re5', 'Sol4', 'La4', 'Si4', 'Do5']
  },
  de: {
    hand: 'Rechte Hand', score: 'Noten ansehen', finger: 'Finger', note: 'Note', empty: 'Kein Fingersatz',
    help: 'Wähle einen Finger und tippe auf eine Note. Tippe mit derselben Auswahl erneut darauf, um die Zahl zu löschen.',
    mark: 'Lauf markieren', reset: 'Zurücksetzen', restored: 'Die ursprünglichen Markierungen sind wiederhergestellt.',
    names: ['D5', 'G4', 'A4', 'H4', 'C5']
  },
  hu: {
    hand: 'Jobb kéz', score: 'Kotta', finger: 'Ujj', note: 'Hang', empty: 'Nincs ujjrend',
    help: 'Válassz egy ujjat, majd koppints egy hangra. A szám törléséhez koppints rá újra ugyanazzal a kijelölt ujjal.',
    mark: 'Futam kiemelése', reset: 'Visszaállítás', restored: 'Az eredeti jelölések visszaálltak.',
    names: ['D5', 'G4', 'A4', 'H4', 'C5']
  }
};

// Petzold, Menuet in G, BWV Anh. 114, bar 1. The wider spacing leaves room for touch targets.
// Bravura clef, notehead and time signature digit from the site’s reading demo.
const phrase = [[138,85], [222,115], [285,107.5], [348,100], [411,92.5]];
const initial = ['5', '1', '', '', ''];
function treble() {
  const glyph = (key,x,y) => `<path transform="translate(${x} ${y}) scale(.06 -.06)" d="${glyphs[key]}"/>`;
  return `<svg class="sap-staff" viewBox="0 0 456 164" aria-hidden="true" focusable="false">
    <rect class="sap-ink" x="202" y="46" width="233" height="90" rx="6" transform="rotate(-1 318 91)"/>
    <g fill="#172334">
      <path d="M12 70H444M12 85H444M12 100H444M12 115H444M12 130H444M12 70V130M444 70V130" stroke="#394352" stroke-width="1.25"/>
      ${glyph('clef',19,115)}
      <path d="M70 52V91M79 49V88" stroke="#172334" stroke-width="1.8"/>
      <path d="M65 64L84 58V64L65 70ZM65 78L84 72V78L65 84Z"/>
      <path d="M88 77C88 68 111 68 111 77Q111 82 104 84Q112 85 112 91C112 101 88 102 88 92A3.5 3.5 0 1 1 92 95C96 99 104 97 104 91Q104 85 96 85V83Q103 83 103 77C103 72 97 71 93 74A3.5 3.5 0 1 1 88 77Z"/>
      ${glyph('four',86,115)}
      ${phrase.map(([x,y])=>glyph('note',x-8.85,y)).join('')}
      <path d="M130 85V137M230 115V59M293 107.5V54M356 100V49M419 92.5V44" stroke="#172334" stroke-width="2"/>
      <path d="M229 57L420 42V49L229 64Z"/>
    </g>
  </svg>`;
}

export function scoreExercise(lang, root) {
  const t = words[lang] || words.en;
  const fingers = [1,2,3,4,5].map(n => `<button type="button" class="sap-finger" data-finger="${n}" aria-pressed="${n===2}" aria-label="${t.finger} ${n}">${n}</button>`).join('');
  const notes = phrase.map(([x], i) => {
    const name = `${t.note} ${i+1} · ${t.names[i]}`;
    const value = initial[i];
    return `<button type="button" class="sap-note" style="left:${x/456*100}%" disabled
      data-name="${name}" data-initial="${value}" aria-label="${name} · ${value ? t.finger+' '+value : t.empty}"><span>${value}</span></button>`;
  }).join('');
  return `<div class="sap-exercise" role="group" aria-label="Menuet in G · ${t.hand}" data-finger-name="${t.finger}" data-empty="${t.empty}" data-restored="${t.restored}">
    <div class="sap-paper">
      <div class="sap-head">
        <div><strong>Menuet in G</strong><span>Christian Petzold · BWV Anh. 114</span></div>
        <a href="${esc(root)}img/menuet-bwv-anh-114.png" target="_blank" rel="noopener">${t.score} <span aria-hidden="true">↗</span></a>
      </div>
      <div class="sap-controls" hidden>
        <div class="sap-palette" role="group" aria-label="${t.finger} · ${t.hand}">
          <span>${t.hand}</span>${fingers}
        </div>
        <p class="sap-help">${t.help}</p>
      </div>
      <div class="sap-music" role="group" aria-label="${t.hand} · ${t.names.join(', ')}">${treble()}${notes}</div>
    </div>
    <div class="sap-actions" hidden>
      <button class="sap-mark" type="button" aria-pressed="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m8 11 10-10 5 5-10 10-5-5Zm1 1-5 5h4l3-3"/><path stroke="#e6af21" stroke-width="4" d="M2 21H22"/></svg>${t.mark}
      </button>
      <button class="sap-reset" type="button"><span aria-hidden="true">↺</span>${t.reset}</button>
    </div>
    <span class="sap-status" role="status" aria-atomic="true"></span>
  </div>`;
}
