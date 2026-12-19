// SPDX-License-Identifier: GPL-3.0-only
// This layer only reacts to completed inputs. Nothing here schedules a note.
const stageNames = {
  en: ['Twilight', 'Aurora', 'Sunrise', 'Encore'],
  es: ['Anochecer', 'Aurora', 'Amanecer', 'Bis'],
  ca: ['Capvespre', 'Aurora', 'Alba', 'Bis'],
};
export function stageAt(seconds) {
  return Math.min(3, Math.floor(seconds / 300));
}
export function stageName(seconds, language) {
  return stageNames[language][stageAt(seconds)];
}

let enabled = true;
let reduced;
let stage;
const pref = 'spino-flow-lights';

function setLights() {
  document.body.classList.toggle('stage-lit', enabled);
  stage.checked = enabled;
  if (!enabled) document.querySelectorAll('.key-glow').forEach(el => el.remove());
}

export function setupStage(language) {
  if (!stage) {
    reduced = matchMedia('(prefers-reduced-motion: reduce)');
    try { enabled = localStorage.getItem(pref) !== 'off'; } catch {}
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = new URL('./flow.css', import.meta.url).href;
    document.head.append(style);
    const sky = document.querySelector('.floating-background');
    sky.insertAdjacentHTML('beforeend', `<div class="night-sky">
      <div class="stars"></div><div class="moon"></div>
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="skyline" x2="0" y2="1">
            <stop stop-color="var(--aura)" stop-opacity=".48"/>
            <stop offset="1" stop-color="var(--aura)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path d="M0 75 Q155 8 300 78 T600 94 T980 68 L1000 75 V225 H0Z" fill="url(#skyline)"/>
        <path d="M0 100 C200 205 330 12 515 105 S835 185 1000 82 V225 H0Z" fill="url(#skyline)"/>
        <g fill="none" stroke="var(--light)" vector-effect="non-scaling-stroke">
          ${Array.from({length: 9}, (_, i) =>
            `<path opacity="${.7 - .06 * i}" d="M0 ${84 + i * 7} C240 ${260 - i * 7} 365 ${12 + i * 12} 570 ${100 + i * 8} S800 ${213 - i * 15} 1000 ${70 + i * 14}"/>`
          ).join('')}
        </g>
      </svg></div>`);
    const label = document.createElement('label');
    stage = document.createElement('input');
    stage.type = 'checkbox';
    stage.onchange = () => {
      enabled = stage.checked;
      try { localStorage.setItem(pref, enabled ? 'on' : 'off'); } catch {}
      setLights();
    };
    label.append(stage, document.createTextNode(''));
    setLights();
  }
  // The main language picker rewrites the pause text on each change.
  document.getElementById('pause-copy').replaceChildren(stage.parentElement);
  stage.nextSibling.textContent = ' ' + {en: 'Stage lights', es: 'Luces del escenario', ca: 'Llums de l’escenari'}[language];
}

export function updateStage(seconds, goal) {
  const phase = String(stageAt(seconds));
  if (document.body.dataset.stage !== phase) document.body.dataset.stage = phase;
  document.querySelector('.keyboard-info').style.setProperty('--played', Math.min(100, 100 * seconds / goal) + '%');
}

export function lightKeys(result) {
  if (!enabled || reduced.matches) return;
  const piano = document.getElementById('piano');
  const played = piano.querySelector(`[data-midi="${result.note.midi}"]`);
  if (!played) return;
  const gold = result.type === 'perfect' || result.streakBonus;
  const light = gold ? '#ffe485' : 'var(--light)';
  const keys = result.streakBonus ? piano.querySelectorAll('[data-midi]') : [played];
  for (const key of keys) {
    const delay = Math.abs(Number(key.dataset.midi) - result.note.midi) * 32;
    const glow = document.createElement('span');
    glow.className = 'key-glow';
    glow.setAttribute('aria-hidden', 'true');
    glow.style.color = light;
    glow.style.animationDelay = delay + 'ms';
    glow.onanimationend = glow.onanimationcancel = () => glow.remove();
    key.append(glow);
  }
  if (gold) piano.animate([{boxShadow: '0 0 22px #ffcf6080'}, {boxShadow: '0 6px 0 #161426'}], {duration: 650});
}
