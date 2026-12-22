import { HANON } from '../../src/companion/warmups.js';
import { glyphs } from './reading-demo.mjs';
import { escapeHtml as esc } from './seo.mjs';

const copy = {
  en: ['Right hand', '1 = thumb', 'Play', 'Pause', 'Restart', 'Mute', 'Unmute', 'Tempo', 'Finger', 'Select a note to hear it.', 'Sound unavailable'],
  es: ['Mano derecha', '1 = pulgar', 'Reproducir', 'Pausa', 'Reiniciar', 'Silenciar', 'Activar sonido', 'Tempo', 'Dedo', 'Elige una nota para escucharla.', 'Sonido no disponible'],
  ca: ['Mà dreta', '1 = polze', 'Reprodueix', 'Pausa', 'Reinicia', 'Silencia', 'Activa el so', 'Tempo', 'Dit', 'Tria una nota per sentir-la.', 'So no disponible'],
  de: ['Rechte Hand', '1 = Daumen', 'Abspielen', 'Pause', 'Von vorn', 'Stummschalten', 'Ton einschalten', 'Tempo', 'Finger', 'Wähle eine Note, um sie zu hören.', 'Ton nicht verfügbar'],
  hu: ['Jobb kéz', '1 = hüvelykujj', 'Lejátszás', 'Szünet', 'Újrakezdés', 'Némítás', 'Hang be', 'Tempó', 'Ujj', 'Válassz egy hangot a meghallgatásához.', 'A hang nem érhető el'],
};
const { steps, right } = HANON.find(item => item.id === 'hanon-1').up;
const icon = d => `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

// One bar in the app's eighth-note rhythm. The Bravura outlines use the same
// staff spacing as the reading examples. Each group of four shares a beam.
function notation() {
  const glyph = (shape, x, y) => `<path d="${glyphs[shape]}" transform="translate(${x} ${y}) scale(.056 -.056)"/>`;
  return `<svg class="shp-score" viewBox="0 0 480 155" aria-hidden="true" fill="currentColor">
    <path d="M5 55H474M5 69H474M5 83H474M5 97H474M5 111H474M5 55v56M474 55v56M86 125h28" fill="none" stroke="currentColor" stroke-width="1.25"/>
    ${glyph('clef',11,97)}${glyph('four',53,69)}${glyph('four',53,97)}
    <path d="M107 74l141 -17M291 51l141 16" stroke="currentColor" stroke-width="6"/>
    ${steps.map((step,i) => {
      const x = 100 + 46 * i, y = 125 - 7 * step;
      const top = i < 4 ? 74 - 17 * i / 3 : 51 + 16 * (i - 4) / 3;
      return `<g class="shp-note${i ? '' : ' shp-active'}">
        <circle cx="${x}" cy="21" r="18"/>
        <text x="${x}" y="29" text-anchor="middle">${right[i]}</text>
        ${glyph('note',x-8.25,y)}
        <path stroke="currentColor" stroke-width="2" d="M${x+7.25} ${y}V${top}"/>
      </g>`;
    }).join('')}
  </svg>`;
}

export function hanonExercise(lang, root) {
  const [hand, thumb, play, pause, restart, mute, unmute, tempo, finger, hint, unavailable] = copy[lang] || copy.en;
  const names = ['ca','es'].includes(lang) ? ['Do','Re','Mi','Fa','Sol','La','Si','Do']
    : ['C','D','E','F','G','A',['de','hu'].includes(lang) ? 'H' : 'B','C'];
  return `<div class="shp-player" role="group" aria-label="Hanon 1 · ${hand}">
    <div class="shp-sheet">
      <div class="shp-head"><strong>${hand}</strong><span>${thumb}</span></div>
      <div class="shp-bar">
        ${notation()}
        <div class="shp-steps">${steps.map((step,i) => `<button type="button" class="shp-step" data-key="${step}" aria-label="${i+1}/8 · ${names[step]} · ${finger} ${right[i]}"${i ? '' : ' aria-current="step"'} disabled></button>`).join('')}</div>
      </div>
      <div class="shp-keys" aria-hidden="true">${names.map((name,index) =>
        `<span class="shp-key${index ? '' : ' shp-active'}">${name}</span>`).join('')}</div>
    </div>
    <div class="shp-controls" hidden>
      <div class="shp-buttons">
        <button type="button" class="shp-play" data-play="${play}" data-pause="${pause}">
          ${icon('M6 4l13 8-13 8z')}${icon('M8 5v14M16 5v14')}<span>${play}</span>
        </button>
        <button type="button" class="shp-restart" aria-label="${restart}" title="${restart}">${icon('M4 5v6h6M4 11a8 8 0 1 1 2 7')}</button>
        <button type="button" class="shp-sound" aria-label="${mute}" title="${mute}" data-mute="${mute}" data-unmute="${unmute}" data-error="${unavailable}">
          ${icon('M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12')}${icon('M3 9h4l5-4v14l-5-4H3zM16 9l6 6M16 15l6-6')}
        </button>
      </div>
      <label class="shp-tempo">${tempo}<input type="range" min="40" max="144" step="1" value="72" aria-label="${tempo}"><span>72 BPM</span></label>
    </div>
    <div class="shp-hint" hidden>${esc(hint)}</div>
  </div>`;
}
