// Beat synthesis stays on the audio rendering thread, independent of UI work.
class MetronomeProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.config = null;
    this.voice = null;
    this.port.onmessage = ({data}) => {
      if (data?.appendBeats) {
        // Later PDF pages can arrive while a performance is already running.
        if (this.config?.pattern) for (const beat of data.appendBeats) this.config.pattern.push(beat);
        return;
      }
      if (data?.settings) {
        if (!this.config?.pattern) return;
        if (data.settings.pattern) {
          this.config.pattern = data.settings.pattern;
          this.config.loop = data.settings.loop;
        }
        this.config.volume = data.settings.volume;
        this.settings = data.settings;
        return;
      }
      this.settings = null;
      this.config = data;
      this.voice = null;
      this.pending = !!data;
      if (data) {
        this.period = sampleRate * 60 / data.bpm / (data.subdivision || 1);
        this.step = Math.max(data.firstStep || 0, Math.ceil((currentFrame - data.origin * sampleRate) / this.period));
      }
    };
  }
  process(inputs, outputs) {
    const out = outputs[0][0], c = this.config;
    if (!c) return true;
    if (this.pending) {
      if (c.startNow) {
        // Reserve negative steps for the PDF lead-in so loops start at step 0.
        this.step = c.pattern && c.countIn ? -c.countIn * (c.subdivision || 1) : 0;
        c.origin = (currentFrame - this.step * this.period) / sampleRate;
      } else this.step = Math.max(c.firstStep || 0, Math.ceil((currentFrame - c.origin * sampleRate) / this.period));
      this.pending = false;
    }
    // A resumed audio device may advance its frame clock between render calls.
    // Keep the original grid and skip missed beats rather than emitting a burst.
    if (Math.round(c.origin * sampleRate + this.step * this.period) < currentFrame) this.step = Math.ceil((currentFrame - c.origin * sampleRate) / this.period);
    for (let i = 0; i < out.length; i++) {
      const frame = currentFrame + i;
      if (frame >= Math.round(c.origin * sampleRate + this.step * this.period)) {
        const step = this.step++, subdivision = c.subdivision || 1;
        const index = Math.floor(step / subdivision);
        if (c.pattern && !c.loop && index >= c.pattern.length) {
          this.config = this.voice = null;
          this.port.postMessage({ ended: true });
          break;
        }
        const main = step % subdivision === 0;
        const counting = c.pattern && step < 0;
        if (!counting || main) {
          const beat = counting ? c.countIn + index : c.pattern ? c.pattern[index % c.pattern.length] : ((index % c.beats) + c.beats) % c.beats;
          const accent = beat === 0 && main;
          if (c.enabled !== false || step < 0) this.voice = {frame, frequency: accent ? 1600 : 1000, gain: c.pattern && !main ? .4 : 1};
          if (counting) this.port.postMessage({countIn: -index, time: frame / sampleRate});
          else if (!c.pattern || main) this.port.postMessage({step, beat, index, accent, time: frame / sampleRate});
        }
        if (main && this.settings) {
          // Change tempo on this boundary, preserving the beat and page index.
          const next = this.settings;
          this.settings = null;
          c.subdivision = next.subdivision;
          this.period = sampleRate * 60 / next.bpm / c.subdivision;
          this.step = index * c.subdivision + 1;
          c.origin = (frame - (this.step - 1) * this.period) / sampleRate;
        }
      }
      if (this.voice) {
        const age = (frame - this.voice.frame) / sampleRate;
        if (age < 0.05) out[i] = Math.sin(2 * Math.PI * this.voice.frequency * age) * 0.3 * this.voice.gain * (c.volume ?? 1) * Math.exp(-160 * age);
        else this.voice = null;
      }
    }
    return true;
  }
}
registerProcessor('spino-metronome', MetronomeProcessor);
