import { pitchLabel } from './flow.js';
import { translations } from './lessons-terms.js';

// White keys in keyboard order, including neighbours for orientation. A
// negative number means the left hand. Keep each diagram tied to its score.
const relay = ['B3 C4 D4 E4 F4 G4 A4', [0, -1, 1, 2, 3, 4, 5]];
const twoCs = ['C3 D3 E3 F3 G3 A3 B3 C4', [-5, 0, 0, 0, 0, 0, 0, 1]];
const maps = new Map([
  [-9001, ['A3 B3 C4 D4 E4 F4 G4', [0, 0, 1, 2, 3, 0, 0]]],
  [-9002, ['D3 E3 F3 G3 A3 B3 C4', [0, 0, -3, -2, -1, 0, 0]]],
  [-9005, ['F3 G3 A3 B3 C4 D4 E4', [0, -3, -2, -1, 1, 2, 3]]],
  [-9205, relay], [-501, relay],
  [-9007, twoCs], [-9207, twoCs],
]);

export function openingKeys(study) {
  const map = maps.get(study.seed);
  if (!map) return;
  const [notes, fingers] = map;
  return notes.split(' ').map((note, i) => {
    const finger = fingers[i];
    return { note, hand: finger < 0 ? 'L' : finger > 0 ? 'R' : null, finger: Math.abs(finger) };
  });
}

// In the first relay piece the left hand takes over middle C. The other
// relays use different starting positions, so read both thumbs from the score.
export function positionPrompt(study, lang) {
  if (study.seed === -501) return translations([
    'Put your left thumb on middle C and your right thumb on D. Play C twice with the left. On beat three, play G with right finger 4.',
    'Pon el pulgar izquierdo en el Do central y el derecho en Re. Toca dos Do con la izquierda. En el tercer pulso, toca Sol con el dedo 4 de la derecha.',
    'Posa el polze esquerre al Do central i el dret al Re. Toca dos Do amb l’esquerra. Al tercer temps, toca Sol amb el dit 4 de la dreta.',
    'Lege den linken Daumen aufs mittlere C und den rechten aufs D. Spiele links zweimal C. Auf drei spielt rechts der 4. Finger das G.',
    'A bal hüvelykujjad a középső C-n legyen, a jobb a D-n. Bal kézzel játssz két C-t. Háromra a jobb kezed 4. ujjával üsd le a G-t.',
  ], lang);
  const { L, R } = study.windows;
  if (!L || study.level > 9) return;
  if (study.level === 5 && study.position) return translations([
    'Left hand from {low} (little finger, 5) to {left} (thumb, 1). Right thumb on {right}. Keep both hands in place during the rests.',
    'Izquierda de {low} (meñique, 5) a {left} (pulgar, 1). Pulgar derecho en {right}. Mantén las manos en su sitio durante los silencios.',
    'Esquerra de {low} (dit petit, 5) a {left} (polze, 1). Polze dret al {right}. Mantén les mans a lloc durant els silencis.',
    'Links von {low} (kleiner Finger, 5) bis {left} (Daumen, 1). Rechter Daumen auf {right}. Lass beide Hände in den Pausen liegen.',
    'Bal kéz {low} (kisujj, 5) és {left} (hüvelykujj, 1) között. A jobb hüvelykujj a {right} billentyűn. A szünetekben is tartsd helyben a kezed.',
  ], lang).replace('{low}',pitchLabel(L[0],lang)).replace('{left}',pitchLabel(L[1],lang)).replace('{right}',pitchLabel(R[0],lang));
  if (study.level === 5) return translations([
    'Rest your left thumb on {left} and your right thumb on {right}. Keep both hands ready during the rests.',
    'Apoya el pulgar izquierdo en {left} y el derecho en {right}. Mantén las dos manos preparadas durante los silencios.',
    'Deixa el polze esquerre a {left} i el dret a {right}. Mantén les dues mans preparades durant els silencis.',
    'Lege den linken Daumen auf {left} und den rechten auf {right}. Halte beide Hände in den Pausen bereit.',
    'A bal hüvelykujjad a {left} billentyűn legyen, a jobb a {right} billentyűn. A szünetekben is tartsd készen mindkét kezed.',
  ], lang).replace('{left}',pitchLabel(L[1],lang)).replace('{right}',pitchLabel(R[0],lang));
  return translations([
    'Left hand · {low} to {high}, one finger per white key, {fingers}.',
    'Mano izquierda · De {low} a {high}, un dedo por tecla blanca, {fingers}.',
    'Mà esquerra · De {low} a {high}, un dit per tecla blanca, {fingers}.',
    'Linke Hand · Von {low} bis {high}, ein Finger pro weißer Taste, {fingers}.',
    'Bal kéz · {low} – {high}. Minden fehér billentyűre egy ujj jut, {fingers}.',
  ], lang).replace('{low}',pitchLabel(L[0],lang)).replace('{high}',pitchLabel(L[1],lang))
    .replace('{fingers}', study.level === 2 ? '3–2–1' : '5–4–3–2–1');
}
