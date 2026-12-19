import { generateStudy } from '../../src/reading/studies.js';
import { writtenInterval } from '../../src/reading/notation-layout.js';
import { glyphs } from './reading-demo.mjs';

const labels = {
  en: ['Sight-reading', 'Level 3', 'Intervals'],
  es: ['Lectura a primera vista', 'Nivel 3', 'Intervalos'],
  ca: ['Lectura a vista', 'Nivell 3', 'Intervals'],
  de: ['Blattspiel', 'Stufe 3', 'Intervalle'],
  hu: ['Lapról olvasás', '3. szint', 'Hangközök'],
};

// Illustrate an actual level 3 exercise. A single pitch sequence drives
// the engraving, interval cues and keyboard. Pause on the second downbeat.
const study = generateStudy(3, 960, { variant: 'thirds', bars: 2 });
const pitches = study.bars.flatMap(bar => bar.events.map(event => event.notes[0]));
const keyIndex = pitch => 'CDEFGAB'.indexOf(pitch[0]);
const keys = Array.from({length: 15}, (_, i) => i); // C3 through C5
const keyLeft = i => 18 + i * 51;
const glyph = (name, x, y, scale = .096) =>
  `<use href="#sh-${name}" transform="translate(${x} ${y}) scale(${scale} -${scale})"/>`;

function keyboardsAndScore() {
  const notes = [], strikes = [], cues = [];
  pitches.forEach((pitch, beat) => {
    const x = 278 + 60 * beat + (beat >= 4 ? 18 : 0);
    const y = 248 - keyIndex(pitch) * 12;
    const cue = writtenInterval(pitches[beat - 1], pitch);
    if (cue) cues.push(`<text x="${x}" y="309">${cue}</text>`);
    if (beat <= 4) {
      strikes.push(`<g class="sh-strike" style="--beat:${beat}s" opacity="${beat === 4 ? 1 : 0}">
        <rect x="${x - 26}" y="96" width="57" height="186" rx="14" fill="url(#sh-focus)"/>
        <path d="M${x - 26} 109v152" stroke="#ff7885" stroke-width="4" stroke-linecap="round"/>
        <circle cx="${x - 26}" cy="109" r="5" fill="#ff7885"/>
        <rect x="${keyLeft(7 + keyIndex(pitch))}" y="345" width="49" height="139" rx="6" fill="url(#sh-lit)"/>
      </g>`);
    }
    const tone = beat <= 4 ? ` class="sh-played" style="--beat:${beat}s" fill="#76ffeb"` : '';
    notes.push(`<g transform="translate(${x} ${y})"${tone}>
      ${y === 248 ? '<rect x="-22" y="-1.5" width="44" height="3"/>' : ''}
      ${glyph('note',-14,0)}<rect x="11.25" y="-83" width="3" height="81"/>
    </g>`);
  });
  const whites = keys.map(i => `<rect x="${keyLeft(i)}" y="345" width="49" height="139" rx="6"/>`);
  const blacks = keys.filter(i => i < 14 && ![2,6].includes(i % 7))
    .map(i => `<use href="#sh-black" x="${keyLeft(i+1) - 16}" y="345"/>`);
  return `<g fill="url(#sh-ivory)">${whites.join('')}</g>
    ${strikes.join('')}
    ${blacks.join('')}
    <path d="M18 345H781" stroke="#070f23" stroke-width="5"/>
    <path d="M108 128H762M108 152H762M108 176H762M108 200H762M108 224H762M108 128V224M497 128V224M751 128V224" stroke="#d3ddff" stroke-opacity=".67" stroke-width="2"/>
    <path d="M762 127v98" stroke="#fff" stroke-width="7"/>
    ${glyph('clef',119,200)}${glyph('four',196,152)}${glyph('four',196,200)}
    ${notes.join('')}
    <g fill="#99caff" text-anchor="middle" font-size="32" font-weight="600">${cues.join('')}</g>`;
}

export function scoreHero(t) {
  const [title, level, intervals] = labels[t.lang] || labels.en;
  const names = ['ca','es'].includes(t.lang) ? ['Do','Re','Mi','Fa','Sol'] : ['C','D','E','F','G'];
  const description = pitches.map(p => names[keyIndex(p)]).join(', ');
  return `<svg class="score-hero" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg" fill="#f7faff"
    role="img" aria-label="${title} · ${level} · ${intervals} · ${description}">
    <defs>
      ${Object.entries(glyphs).map(([name,d]) => `<path id="sh-${name}" d="${d}"/>`).join('')}
      <linearGradient id="sh-sky" x2="95%" y2="100%">
        <stop stop-color="#111c34"/><stop offset=".52" stop-color="#101c39"/><stop offset="1" stop-color="#17122c"/>
      </linearGradient>
      <radialGradient id="sh-halo" cx="56%" cy="35%" r="62%">
        <stop stop-color="#3077e0" stop-opacity=".47"/><stop offset="1" stop-color="#35236a" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="sh-focus" x2="0" y2="100%">
        <stop stop-color="#26ddff" stop-opacity="0"/><stop offset=".6" stop-color="#35e4ff" stop-opacity=".32"/><stop offset="1" stop-color="#36bbff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="sh-lit" x2="0" y2="100%">
        <stop stop-color="#157cf5"/><stop offset="1" stop-color="#66ffea"/>
      </linearGradient>
      <linearGradient id="sh-ivory" x2="0" y2="100%">
        <stop stop-color="#b3c0d8"/><stop offset=".36" stop-color="#e7edfc"/><stop offset=".93" stop-color="#ffffff"/><stop offset=".94" stop-color="#dae0ee"/><stop offset="1" stop-color="#99a4bd"/>
      </linearGradient>
      <linearGradient id="sh-ebony" x2="0" y2="100%">
        <stop stop-color="#182035"/><stop offset=".87" stop-color="#080c17"/><stop offset=".89" stop-color="#38405a"/><stop offset="1" stop-color="#161b29"/>
      </linearGradient>
      <g id="sh-black">
        <rect x="2" y="4" width="31" height="88" rx="4" fill="#080d20" opacity=".22"/>
        <rect width="30" height="88" rx="4" fill="url(#sh-ebony)" stroke="#090d18" stroke-width="2"/>
      </g>
    </defs>
    <rect width="800" height="500" fill="url(#sh-sky)"/>
    <rect width="800" height="500" fill="url(#sh-halo)"/>
    <text x="38" y="63" font-size="38" letter-spacing="-1.1" font-weight="650">${title}</text>
    <text x="619" y="62" text-anchor="end" font-size="31" font-weight="600" fill="#a2cfff">${level}</text>
    <path d="M646 37v28" stroke="#c1d4ff" opacity=".6" stroke-width="2"/>
    ${glyph('note',670,58,.052)}<rect x="683" y="26" width="2.4" height="31"/>
    <text x="696" y="62" font-size="30" font-weight="580">= 60</text>
    ${keyboardsAndScore()}
  </svg>`;
}
