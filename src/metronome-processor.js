// Beat synthesis stays on the audio rendering thread, independent of UI work.
class MetronomeProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    // Audio can render before messages on the port are dispatched.
    this.configure(options?.processorOptions?.config ?? null);
    this.port.onmessage = ({data}) => {
      if (data?.appendBeats) {
        // Later PDF pages can arrive while a performance is already running.
        if (this.config?.pattern) for (const beat of data.appendBeats) this.config.pattern.push(beat);
        return;
      }
      if (data?.settings) {
        if (!this.config) return;
        if (data.settings.pattern) {
          this.config.pattern = data.settings.pattern;
          this.config.loop = data.settings.loop;
        }
        if (data.settings.volume != null) this.config.volume = data.settings.volume;
        this.settings = { ...this.settings, ...data.settings };
        return;
      }
      this.configure(data);
    };
  }
  configure(data) {
    this.settings = null;
    this.config = data;
    this.voice = null;
    this.pending = !!data;
    if (data) {
      this.period = sampleRate * 60 / data.bpm / (data.subdivision || 1);
      this.step = data.firstStep || 0;
      this.originFrame = (data.origin ?? 0) * sampleRate;
    }
  }
  process(inputs, outputs) {
    const out = outputs[0][0], c = this.config;
    if (!c) return true;
    if (this.pending) {
      if (c.startNow) {
        // Reserve negative steps for the PDF lead-in so loops start at step 0.
        this.step = c.pattern && c.countIn ? -c.countIn * (c.subdivision || 1) : 0;
        this.originFrame = currentFrame - this.step * this.period;
      }
      this.pending = false;
    }
    // On a delayed start or device resume, skip stale clicks but keep one
    // whose fractional onset rounds to the very first sample in this block.
    let nextFrame = Math.round(this.originFrame + this.step * this.period);
    if (nextFrame < currentFrame) {
      this.step = Math.ceil((currentFrame - .5 - this.originFrame) / this.period);
      nextFrame = Math.round(this.originFrame + this.step * this.period);
    }
    for (let i = 0; i < out.length; i++) {
      const frame = currentFrame + i;
      if (frame >= nextFrame) {
        // Finish the current beat, then change the interval without a new
        // attack or an extra downbeat. Volume alone never shifts the grid.
        if (this.settings && this.step % (c.subdivision || 1) === 0) {
          const next = this.settings;
          this.settings = null;
          const index = this.step / (c.subdivision || 1);
          c.beats = next.beats ?? c.beats;
          c.bpm = next.bpm ?? c.bpm;
          c.subdivision = next.subdivision ?? c.subdivision ?? 1;
          const period = sampleRate * 60 / c.bpm / c.subdivision;
          if (period !== this.period || this.step !== index * c.subdivision) {
            this.period = period;
            this.step = index * c.subdivision;
            this.originFrame = frame - this.step * this.period;
          }
        }
        const step = this.step++, subdivision = c.subdivision || 1;
        nextFrame = Math.round(this.originFrame + this.step * this.period);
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
          else if (!c.pattern || main) this.port.postMessage({step, beat, index, accent, time: frame / sampleRate, subdivision, beats:c.beats});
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
