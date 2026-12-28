import { translations } from './lessons-terms.js';
import { studyFingerprint, validateStudy } from './studies.js';

// These short preparations have their own permanent notebook seeds. The
// exercise that follows each one stays playable from its original recipe.
const preparations = [
  {
    seed: -9205, level: 5, variant: 'beatRelay',
    title: ['Two thumbs side by side', 'Dos pulgares juntos', 'Dos polzes junts', 'Zwei Daumen nebeneinander', 'Két hüvelykujj egymás mellett'],
    instruction: [
      'Move both thumbs one white key to the right, the left to middle C and the right to D.',
      'Mueve los pulgares una tecla blanca a la derecha, el izquierdo al Do central y el derecho al Re.',
      'Desplaça els dos polzes una tecla blanca a la dreta. Posa l’esquerre al Do central i el dret al Re.',
      'Rücke beide Daumen eine weiße Taste nach rechts. Lege den linken aufs mittlere C, den rechten auf D.',
      'Mindkét hüvelykujjad told egy fehér billentyűvel jobbra. A bal legyen a középső C-n, a jobb a D-n.',
    ],
    prompt: [
      'Play the first bar with the left thumb alone. In bar 2, play C twice, then pass the tune to right finger 4 on G.',
      'Empieza solo con la izquierda. En el segundo compás, toca dos Do y pasa al Sol con el dedo 4 de la derecha.',
      'Toca el primer compàs només amb el polze esquerre. Al segon, toca dos Do i passa al Sol amb el dit 4 de la dreta.',
      'Spiele den ersten Takt nur mit dem linken Daumen. Spiele im zweiten Takt zweimal C, dann rechts mit Finger 4 das G.',
      'Az első ütemet csak a bal hüvelykujjaddal játszd. A másodikban két C után a jobb kéz 4. ujjával üsd le a G-t.',
    ],
  },
  {
    seed: -9207, level: 7, variant: 'slow',
    title: ['A steady low C', 'Mantén el Do grave', 'Un Do greu mantingut', 'Ein ruhiges tiefes C', 'Kitartott mély C'],
    instruction: [
      'Play low C with your left little finger (5) at the start of every bar. Hold for four beats. Let the right hand rest for the first bar.',
      'Al empezar cada compás, toca Do3 con el meñique izquierdo (5) y mantenlo cuatro pulsos.',
      'Toca el Do greu amb el dit petit esquerre (5) a l’inici de cada compàs. Mantén-lo quatre pulsacions. La dreta descansa el primer compàs.',
      'Spiele zu Beginn jedes Takts das tiefe C mit dem linken kleinen Finger (5). Halte es vier Schläge. Rechts hast du im ersten Takt Pause.',
      'Minden ütem elején üsd le a mély C-t a bal kisujjaddal (5). Tartsd négy ütésig. A jobb kéz az első ütemben pihen.',
    ],
    prompt: [
      'In bar 2, add middle C with your right thumb. When your right index finger plays D, keep holding the low C.',
      'En el segundo compás, añade el Do central con el pulgar derecho. Mantén el bajo al tocar Re con el índice.',
      'Al segon compàs, afegeix el Do central amb el polze dret. Quan l’índex dret toqui Re, mantén premut el Do greu.',
      'Spiele ab Takt 2 mit dem rechten Daumen das mittlere C dazu. Halte das tiefe C auch dann, wenn der rechte Zeigefinger D spielt.',
      'A második ütemben a jobb hüvelykujjaddal játszd hozzá a középső C-t. Amikor a jobb mutatóujjad D-t játszik, tartsd tovább a mély C-t.',
    ],
  },
];

export function handStudiesFor(level, lang) {
  return preparations.filter(item => item.level === level).map(({seed, variant, title, instruction, prompt}) => ({
    seed, level, variant, kind: 'preparation', bars: 4, title: translations(title, lang),
    instruction: translations(instruction, lang), prompt: translations(prompt, lang),
  }));
}

export function handStudyTitle(seed, lang) {
  return translations(preparations.find(item => item.seed === seed)?.title, lang) || '';
}

export function handStudy(seed) {
  const item = preparations.find(item => item.seed === seed);
  if (!item) return;
  const { level, variant } = item;
  const left = (at, dur, target = false) => ({ hand:'L', at, dur, notes:[level === 5 ? 'C4' : 'C3'], target });
  const right = (at, dur, note, target = false) => ({ hand:'R', at, dur, notes:[note], target });
  const rest = (hand, at, dur) => ({ hand, at, dur, notes:[] });
  const bar = (...events) => ({ beats:4, events });
  const bars = level === 5 ? [
    bar(rest('R',0,4), left(0,1), left(1,1), left(2,1), left(3,1)),
    bar(rest('R',0,2), left(0,1), left(1,1), right(2,1,'G4',true), rest('L',2,2), right(3,1,'G4')),
    bar(rest('R',0,2), left(0,1,true), left(1,1), right(2,1,'G4',true), rest('L',2,2), right(3,1,'F4')),
    bar(right(0,1,'E4'), rest('L',0,2), right(1,1,'D4'), rest('R',2,2), left(2,2,true)),
  ] : [
    bar(rest('R',0,4), left(0,4,true)),
    bar(right(0,4,'C4',true), left(0,4,true)),
    bar(right(0,2,'C4'), left(0,4,true), right(2,2,'D4')),
    bar(right(0,2,'D4'), left(0,4,true), right(2,2,'C4')),
  ];
  const windows = level === 5 ? { R:['D4','A4'], L:['G3','C4'] } : { R:['C4','E4'], L:['C3','G3'] };
  const study = { version:1, seed, level, variant, windows, meter:'4/4', key:'C', moves:[], bars, beats:16 };
  validateStudy(study);
  return { ...study, fingerprint:studyFingerprint(study) };
}
