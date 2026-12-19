import { pitchToMidi } from './studies.js';

const tonic = { C: 0, F: 5, G: 7, Am: 9 };
const consonant = new Set([0, 3, 4, 7, 8, 9]);

// Listen for the upper line, following it across both hands in a relay.
// Sample sounding notes at the strong pulses, including held and tied notes.
function lineAndHarmony(study) {
  const melody = [], answer = Math.floor(study.bars.length / 2);
  let split = 0, harmony = 0, weight = 0;
  const pulses = study.meter === '4/4' ? [0, 2] : study.meter === '6/8' ? [0, 1.5] : [0];
  const both = study.windows.R && study.windows.L && study.level !== 5;
  for (const [i, bar] of study.bars.entries()) {
    if (i === answer) split = melody.length;
    for (const e of bar.events) {
      if (!e.notes.length || e.tieIn || (both && e.hand === 'L')) continue;
      melody.push({ pitch: pitchToMidi(e.notes.at(-1)), dur: e.dur });
    }
    if (!both) continue;
    for (const pulse of pulses) {
      const voices = bar.events.filter(e => e.notes.length && e.at <= pulse && pulse < e.at + e.dur);
      if (voices.length !== 2) continue;
      const tones = voices.flatMap(e => e.notes.map(pitchToMidi));
      const bass = Math.min(...tones);
      const accent = pulse === 0 ? 2 : 1;
      weight += accent;
      if (tones.every(n => consonant.has((n - bass) % 12))) harmony += accent;
    }
  }
  return { melody, split, balance: weight ? harmony / weight : 0 };
}

// Prefer a three-note motif echoed or transposed at the start of the answer.
function echo(melody, split) {
  if (split < 3 || melody.length - split < 3) return 0;
  const first = melody.slice(0, 3);
  if (first.every(e => e.pitch === first[0].pitch)) return 0;
  const follows = first.every((e, i) => e.dur === melody[split + i].dur &&
    e.pitch - first[0].pitch === melody[split + i].pitch - melody[split].pitch);
  return follows ? 1 : 0;
}

// Only rank already valid studies. Keep passing dissonances possible and
// avoid rewriting notes, fingers, targets, timing or the saved seed.
export function phraseScore(study) {
  const { melody, split, balance } = lineAndHarmony(study);
  const notes = melody.map(e => e.pitch);
  const last = notes.at(-1);
  const home = (last - tonic[study.key] + 12) % 12;
  const third = study.key === 'Am' ? 3 : 4;
  const cadence = home === 0 ? 3 : home === 7 || home === third ? 1 : 0;
  const step = Math.abs(last - notes.at(-2));
  const arch = Math.max(...notes) > Math.max(notes[0], last) ? 1 : 0;
  // A repeated four-note rocking pattern can obscure the phrase contour.
  let rocking = 0;
  for (let i = 3; i < notes.length; i++) {
    if (notes[i] === notes[i-2] && notes[i-1] === notes[i-3]) rocking++;
  }
  return 6 * balance + cadence + (step > 0 && step <= 2 ? 1 : 0)
    + arch + 2 * echo(melody, split) - 0.5 * rocking;
}
