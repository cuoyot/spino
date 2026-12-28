import { supplemental, translations } from './lessons-terms.js';

// Written bar numbers in performance order. The player and MIDI evaluator
// consume every visit, while the score only engraves each bar once.
export const routes = {
  repeat: [1, 2, 1, 2],
  endings: [1, 2, 3, 1, 2, 4],
  dc: [1, 2, 3, 4, 1, 2],
  ds: [1, 2, 3, 4, 2, 3],
  coda: [1, 2, 3, 4, 5, 2, 3, 6],
};

// Permanent recipes. Each application changes the notes, keeps the sign and
// asks the reader to use it in a new phrase before leaving the lesson.
const applications = {
  dynamics: [-9301, ['Soft echo, strong reply','Eco suave, respuesta fuerte','Eco suau, resposta forta','Leises Echo, starke Antwort','Halk visszhang, erős válasz'], ['CDED','CDED']],
  repeat: [-9302, ['Return without stopping','Vuelve sin parar','Torna sense parar','Ohne Pause zurück','Vissza megállás nélkül'], ['CDEF','GFED']],
  staccato: [-9303, ['Short second beats','Segundos pulsos cortos','Segons temps curts','Kurze zweite Schläge','Rövid második ütések'], ['CEGF','DEDC']],
  crescendo: [-9304, ['Two growing phrases','Dos frases en crescendo','Dues frases en crescendo','Zweimal lauter werden','Két erősödő frázis'], ['CDEG','GFED']],
  accent: [-9305, ['Bring out beat three','Destaca el tercer pulso','Destaca el tercer temps','Betone die Drei','Hangsúly a harmadik ütésen'], ['CDED','EFGC']],
  endings: [-9306, ['Two ways to finish','Dos formas de acabar','Dues maneres d’acabar','Zwei Schlüsse','Kétféle befejezés'], ['CEG','GFE','DEF','EDC']],
  slur: [-9307, ['Two connected gestures','Dos gestos ligados','Dos gestos lligats','Zwei gebundene Bögen','Két kötött mozdulat'], ['CDEG','FEDC']],
  dc: [-9308, ['Back to the first phrase','Vuelve a la primera frase','Torna a la primera frase','Zurück zur ersten Phrase','Vissza az első frázishoz'], ['CE','DC','FG','ED']],
  ds: [-9309, ['Find the sign again','Encuentra de nuevo el signo','Torna a trobar el signe','Zurück zum Zeichen','Keresd meg újra a jelet'], ['CD','EG','EC','FD']],
  pedal: [-9310, ['Clear the pedal between bars','Cambia el pedal entre compases','Canvia el pedal entre compassos','Pedalwechsel am Taktstrich','Pedálváltás az ütemvonalnál'], ['CEGE','DFAD']],
  fermata: [-9311, ['Wait before returning','Espera antes de volver','Espera abans de tornar','Vor der Rückkehr warten','Várj a visszatérés előtt'], ['CEGE']],
  tremolo: [-9312, ['Repeat the new key','Repite la nueva tecla','Repeteix la tecla nova','Wiederhole den neuen Ton','Ismételd az új hangot'], ['GFEG','GFEG']],
  coda: [-9313, ['Find the final jump','Busca el salto final','Cerca el salt final','Finde den letzten Sprung','Keresd meg az utolsó ugrást'], ['CD','EF','GF','ED','CE','DC']],
};
const relay = {
  seed:-9300, title:['Repeat with both hands','Repetición con relevo de manos','Repetició amb relleu de mans','Wiederholung mit Handwechsel','Ismétlés kézváltással'],
  tip:[
    'Place your thumbs on B3 (left) and middle C (right). Answer with the left in bars 2 and 4. At the dots, return to the right.',
    'Coloca los pulgares en Si3 (izquierda) y Do central (derecha). Contesta con la izquierda en los compases 2 y 4. En los dos puntos, vuelve a la derecha.',
    'Posa els polzes al Si3 (esquerra) i al Do central (dreta). Respon amb l’esquerra als compassos 2 i 4. Als dos punts, torna a la dreta.',
    'Lege die Daumen auf H3 (links) und das mittlere C (rechts). Antworte in Takt 2 und 4 mit links. An den Punkten beginnt wieder die rechte Hand.',
    'Bal hüvelykujjad a H3-on, a jobb a középső C-n legyen. A 2. és 4. ütemben bal kézzel válaszolj. A két pontnál ismét a jobb kéz kezd.',
  ],
  route:[1,2,3,4,1,2,3,4], music:['CDED','BAGB','EDCD','BAGG'],
};

const bySeed = new Map([[relay.seed,'repeat']]);
for (const [id, item] of Object.entries(supplemental)) {
  bySeed.set(item.seed, id);
  bySeed.set(applications[id][0], id);
}
export const signForSeed = seed => bySeed.get(seed);
export function signTitle(seed, lang) {
  const id = bySeed.get(seed);
  if (!id) return '';
  const row = seed === relay.seed ? relay.title : supplemental[id].seed === seed ? supplemental[id].title : applications[id][1];
  return translations(row, lang);
}

export function signPages(sign, variant, lang) {
  const { seed } = supplemental[sign.id];
  const pages = [{ sign, title:sign.title, seed, variant }];
  const application = applications[sign.id][0];
  pages.push({ practice:sign, title:signTitle(application,lang), seed:application, variant });
  if (sign.id === 'repeat') {
    pages.push({ practice:{ ...sign, tip:translations(relay.tip, lang), goal:'' }, title:signTitle(relay.seed,lang), seed:relay.seed, variant });
  }
  return pages;
}

function signBar(id, number, melody, left, both) {
  const barBeats = id === 'endings' && melody.length === 3 ? 3 : 4;
  const events = [];
  let beats = 0;
  function add(note, dur, detail = {}) {
    events.push({ at:beats, dur, hand:left ? 'L' : 'R', notes:[note], ...detail });
    beats += dur;
  }
  for (const [i, pitch] of [...melody].entries()) {
    const note = pitch + (left ? '3' : '4');
    if (id === 'tremolo' && i === 0) {
      add(note, .5);
      add(note, .5);
      continue;
    }
    const detail = {};
    if (id === 'dynamics' && !i) detail.dynamic = number === 1 ? 'p' : 'f';
    if (id === 'staccato' && i === 1) detail.detached = true;
    if (id === 'crescendo') detail.gain = [.12,.18,.24,.30][i];
    if (id === 'accent' && i === 2) detail.gain = .36;
    if (id === 'slur' && i < 3) detail.soundBeats = 1.08;
    if (id === 'pedal') detail.soundBeats = 4 - i;
    if (id === 'fermata' && i === 2) detail.writtenDuration = 1;
    add(note, detail.writtenDuration ? 2 : barBeats / melody.length, detail);
  }
  if (both) events.push({ at:0, dur:4, hand:left ? 'R' : 'L', notes:[] });
  return { events, beats };
}

export function signStudy(seed) {
  const id = bySeed.get(seed);
  const { level } = supplemental[id];
  const both = seed === relay.seed;
  const route = both ? relay.route : routes[id];
  let music;
  if (both) music = relay.music;
  else if (seed === applications[id][0]) music = applications[id][2];
  else if (id === 'repeat') music = ['EFGE','GFEE'];
  else if (route) music = [...'EFGFEC'].slice(0, Math.max(...route));
  else music = id === 'dynamics' || id === 'tremolo' ? ['EFGE','EFGE'] : ['EFGE'];
  const numbers = route || music.map((_,i) => i+1);
  const bars = numbers.map(n => signBar(id, n, music[n - 1], both && n % 2 === 0, both));
  const meter = bars[0].beats === 3 ? '3/4' : '4/4';
  // In the guided fermata, the third quarter lasts two pulses.
  const hold = id === 'fermata' ? { extraPulse:3 } : {};
  return { level, seed, sign:id, route:route?.slice(), meter, key:'C', bars, ...hold,
    beats:bars.reduce((sum,b) => sum + b.beats, 0) };
}

export function writtenScore(study) {
  if (study.route) {
    const bars = [];
    study.route.forEach((number, i) => { bars[number - 1] ??= study.bars[i]; });
    return { ...study, bars };
  }
  if (study.sign === 'tremolo' && !study.barOffset) {
    const [first, ...others] = study.bars;
    const [attack, , ...rest] = first.events;
    return { ...study, bars:[{ ...first, events:[{ ...attack, dur:1 }, ...rest] }, ...others] };
  }
  return study;
}
