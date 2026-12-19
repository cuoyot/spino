// SPDX-License-Identifier: GPL-3.0-only
import {setupStage, stageName, updateStage} from './flow-stage.js';

const goal = 15 * 60;
const elapsed = game => Math.floor((game.endedAt ?? game.time) / 1000);
const clock = seconds => [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');

const copy = {
  en: {
    preview: 'FLOW · 15 MIN · PREVIEW',
    intro: 'Warm up with four notes. Then play shuffled tunes at a tempo that adapts between songs.',
    level: 'Level', pitches: 'pitches', timer: 'Playing time', reached: 'Goal reached', finished: 'Run complete',
    tunes: ['tune', 'tunes'], firstTry: 'on the first try',
    rules: [
      'Play each note at the line. Tap the piano, use MIDI or press A–K for white keys and W E T Y U for black keys. You can release the key right away.',
      'Every 24 correct notes earns a level. Your playing sets the tempo for the next tune. Note names briefly return when the keyboard range changes.',
      'Start with three hearts. The counter below them shows how many mistakes you have left before the next hit. Earn 250 points every 10 hits in a row and recharge a heart every 20, up to six hearts.'
    ],
    goal: 'Aim for 15 minutes. You can keep playing after that. Flow saves its own personal best.'
  },
  es: {
    preview: 'FLOW · 15 MIN · PRUEBA',
    intro: 'Calienta con cuatro notas. Toca melodías en orden aleatorio con un tempo que se adapta a ti.',
    level: 'Nivel', pitches: 'notas', timer: 'Tiempo de juego', reached: 'Objetivo logrado', finished: 'Partida terminada',
    tunes: ['melodía', 'melodías'], firstTry: 'a la primera',
    rules: [
      'Toca cada nota al llegar a la línea. Usa el piano de pantalla, MIDI o las teclas A–K para las blancas y W E T Y U para las negras. Puedes soltar la tecla enseguida.',
      'Subes de nivel cada 24 aciertos. El tempo de la siguiente melodía se adapta a cómo tocas. Al cambiar de posición en el teclado, vuelves a ver los nombres de las notas durante un rato.',
      'Empiezas con tres corazones. Debajo verás cuántos fallos te quedan antes del próximo golpe. Cada 10 aciertos seguidos ganas 250 puntos y cada 20 recargas un corazón, hasta seis.'
    ],
    goal: 'Intenta llegar a 15 minutos. Después puedes seguir tocando. Flow guarda un récord personal aparte.'
  },
  ca: {
    preview: 'FLOW · 15 MIN · PROVA',
    intro: 'Escalfa amb quatre notes. Toca melodies en ordre aleatori a un tempo que s’adapta a tu.',
    level: 'Nivell', pitches: 'notes', timer: 'Temps de joc', reached: 'Objectiu assolit', finished: 'Partida acabada',
    tunes: ['melodia', 'melodies'], firstTry: 'a la primera',
    rules: [
      'Toca cada nota quan arribi a la línia. Fes servir el piano de la pantalla, MIDI o les tecles A–K per a les blanques i W E T Y U per a les negres. Pots deixar anar la tecla de seguida.',
      'Puges de nivell cada 24 encerts. El tempo de la melodia següent s’adapta a com toques. Quan canvies de posició al teclat, tornes a veure els noms de les notes durant una estona.',
      'Comences amb tres cors. A sota veuràs quants errors et queden abans del proper cop. Cada 10 encerts seguits guanyes 250 punts i cada 20 recarregues un cor, fins a sis.'
    ],
    goal: 'Prova d’arribar als 15 minuts. Després pots seguir tocant. Flow desa un rècord personal a part.'
  }
};

let lastSecond = -1;

export function setupFlowUI({language, difficulty, level}) {
  const c = copy[language];
  document.body.classList.add('flow');
  setupStage(language);
  document.querySelector('#home .eyebrow').textContent = c.preview;
  document.querySelector('#home h1 + p').textContent = c.intro;
  document.getElementById('difficulty-description').textContent =
    `${c.level} ${level} · ${difficulty.bpm} BPM · ${difficulty.pitches.length} ${c.pitches}`;
  document.querySelectorAll('#home details > p').forEach((p, i) => p.textContent = c.rules[i]);
  document.getElementById('learning-rules').textContent = c.goal;
  const timer = document.getElementById('window');
  timer.setAttribute('role', 'timer');
  timer.setAttribute('aria-label', c.timer);
  Object.assign(timer.style, {fontVariantNumeric: 'tabular-nums', fontWeight: '750', whiteSpace: 'nowrap'});
  lastSecond = -1;
}

export function renderFlowUI(game, language) {
  const seconds = elapsed(game);
  if (seconds === lastSecond) return;
  lastSecond = seconds;
  updateStage(seconds, goal);
  const timer = document.getElementById('window');
  timer.textContent = seconds >= goal
    ? `✓ ${copy[language].reached} · ${clock(seconds)}`
    : `${stageName(seconds, language)} · ${clock(seconds)} / ${clock(goal)}`;
  timer.style.color = seconds >= goal ? '#ffdf69' : '#fff5ee';
}

export function finishFlowUI(game, language) {
  const c = copy[language];
  const seconds = elapsed(game);
  document.querySelector('#result .eyebrow').textContent = `Flow · ${seconds >= goal ? c.reached : c.finished}`;
  document.querySelector('#result h2').textContent = `${clock(seconds)} / ${clock(goal)}`;
  const stats = document.getElementById('stats');
  const tunes = `${game.tunesCompleted} ${c.tunes[game.tunesCompleted === 1 ? 0 : 1]}`;
  const accuracy = game.attempted ? ` · ${game.cleanHits}/${game.attempted} ${c.firstTry}` : '';
  stats.textContent = `${stageName(seconds, language)} · ${c.level} ${game.level} · ${tunes}${accuracy}`;
}
