import { outputClock, pulse } from '../reading/transport.js';

// Keep several seconds of audio in the native graph while PDF.js is busy.
// Round from the origin, never from the previous click or chunk boundary.
export function createPdfPulseClock(context, onTick, onFrame = () => {}) {
  const rate = context.sampleRate;
  const audible = outputClock(context);
  const gain = context.createGain();
  gain.connect(context.destination);
  const clicks = [pulse(rate, false), pulse(rate, true)];
  const sources = new Map();
  let pattern, loop, countIn, subdivision, period, origin, next, first;
  let raf, stopped = false, previous;
  const time = i => origin + i * period;
  const frame = i => Math.round(time(i) * rate);

  function schedule() {
    const now = context.currentTime;
    const limit = loop ? Infinity : pattern.length;
    const size = Math.ceil(4 / period);
    // A resumed device can jump forward. Do not enqueue pages already missed.
    next = Math.max(next, Math.floor((now - origin) / period));
    while (next < limit && time(next) < now + 4) {
      const end = Math.min(next + size, limit);
      const start = frame(next);
      const buffer = context.createBuffer(1, frame(end) - start, rate);
      const data = buffer.getChannelData(0);
      for (let i = next; i < end; i++) {
        const parts = i < 0 ? 1 : subdivision;
        const strong = i < 0 ? i === -countIn : pattern[i % pattern.length] === 0;
        for (let j = 0; j < parts; j++) {
          const sample = clicks[strong && j === 0 ? 1 : 0];
          const offset = frame(i + j / parts) - start;
          const space = frame(i + (j + 1) / parts) - start - offset;
          // Shorten the tail at high subdivisions, keeping the attack unchanged.
          const length = Math.min(space, sample.length);
          const fade = length < sample.length ? Math.round(rate * .006) : 0;
          for (let k = 0; k < length; k++) {
            const level = k < length - fade ? 1 : (length - k) / fade;
            data[offset + k] = sample[k] * (j ? .4 : 1) * level;
          }
        }
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      sources.set(source, frame(end) / rate);
      source.onended = () => { sources.delete(source); source.disconnect(); };
      source.start(Math.max(now, start / rate), Math.max(0, now - start / rate));
      next = end;
    }
  }

  function paint() {
    if (stopped) return;
    if ((loop || next < pattern.length) && time(next) < context.currentTime + 4) schedule();
    const now = audible() / 1000;
    const index = Math.floor((now - origin) / period);
    if (index >= first) {
      if (!loop && index >= pattern.length) { onTick({ ended: true }); return; }
      if (index !== previous) {
        previous = index;
        onTick(index < 0 ? { countIn: -index } : { index });
      }
      if (!stopped && index >= 0) onFrame(index, period * 1000, (now - time(index)) * 1000, loop);
    }
    if (!stopped) raf = requestAnimationFrame(paint);
  }

  return {
    configure(settings) {
      ({ pattern, loop, countIn, subdivision } = settings);
      gain.gain.value = settings.volume;
      period = 60 / settings.bpm;
      first = next = -countIn;
      origin = Math.ceil((context.currentTime + .08) * rate) / rate + countIn * period;
      schedule();
      raf = requestAnimationFrame(paint);
    },
    appendBeats(beats) {
      for (const beat of beats) pattern.push(beat);
      schedule();
    },
    adjust(settings) {
      gain.gain.value = settings.volume;
      if (!settings.pattern && period === 60 / settings.bpm && subdivision === settings.subdivision) return;
      // Finish the current pulse. Keep the next attack fixed, including during
      // the count-in, even if several tempo changes arrive before it sounds.
      const boundary = Math.max(first, Math.ceil((context.currentTime + .035 - origin) / period));
      const at = frame(boundary) / rate;
      // Repeated stop() calls replace pending stops in Web Audio. Never
      // extend an old chunk into an already scheduled replacement.
      for (const [source, end] of sources) {
        if (at >= end) continue;
        source.stop(at);
        sources.set(source, at);
      }
      if (settings.pattern) {
        ({ pattern, loop } = settings);
        previous = undefined;
      }
      first = next = settings.pattern ? Math.min(0, boundary) : boundary;
      subdivision = settings.subdivision;
      period = 60 / settings.bpm;
      origin = at - first * period;
      schedule();
    },
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      for (const source of sources.keys()) { source.stop(); source.disconnect(); }
      sources.clear();
      gain.disconnect();
    },
  };
}
