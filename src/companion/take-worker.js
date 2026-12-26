import {detectAudio} from './take-audio.js';
import {analyzeAttacks, midiAttacks} from './take-metrics.js';

// Keep the raw detections only for the lifetime of the dialog. A BPM change
// does not require decoding the original or running the pitch detector again.
let attacks;
self.onmessage = ({data}) => {
  try {
    if (data.midi) attacks = midiAttacks(data.midi);
    if (data.samples) {
      let reported = 0;
      attacks = detectAudio(data.samples, data.sampleRate, value => {
        const progress = Math.round(100 * value);
        if (progress >= reported + 2) {
          self.postMessage({progress});
          reported = progress;
        }
      });
    }
    self.postMessage({result: analyzeAttacks(attacks, {bpm:data.bpm})});
  } catch {
    self.postMessage({error:true});
  }
};
