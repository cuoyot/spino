// The same attack and sustained body on every beat. Only the tail changes
// pitch on a downbeat, at a shared zero crossing, without a volume boost.
export function pulse(rate, accent) {
  const pcm = new Float32Array(Math.round(rate * .080));
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate;
    const gain = t < .001 ? t / .001 : t < .020 ? 1 :
      .5 + .5 * Math.cos(Math.PI * (t - .020) / .060);
    const hz = accent && t >= .020 ? 1600 : 1000;
    pcm[i] = .15 * gain * Math.sin(2 * Math.PI * hz * t);
  }
  return pcm;
}

// One continuous audio source covers the count-in and the whole exercise.
// Reuse a measure only if its boundaries fall exactly on sample frames.
// Otherwise round every beat from the origin to avoid accumulating error.
export function scheduleStudy(context, clock, enabled) {
  const rate = context.sampleRate;
  const period = rate * clock.pulseMs / 1000;
  const total = clock.count + (enabled ? Math.round(clock.duration / clock.pulseMs) : 0);
  const frame = i => Math.round(i * period);
  const normal = pulse(rate, false);
  const strong = pulse(rate, true);
  const loop = clock.extraPulse == null && total > clock.perBar && Number.isInteger(period * clock.perBar);
  const length = frame(total - 1) + normal.length;
  const buffer = context.createBuffer(1, loop ? frame(clock.perBar) : length, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < (loop ? clock.perBar : total); i++) {
    const written = i - (clock.extraPulse != null && i - clock.count >= clock.extraPulse ? 1 : 0);
    data.set((written + clock.pickup) % clock.perBar === 0 ? strong : normal, frame(i));
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  source.connect(context.destination);
  let started = false;
  function stop() {
    if (!started) return;
    started = false;
    try { source.stop(); } finally { source.disconnect(); }
  }
  const origin = Math.ceil((context.currentTime + .08) * rate);
  const when = origin / rate;
  try {
    source.start(when, 0, length / rate);
    started = true;
  } catch (error) {
    source.disconnect();
    throw error;
  }
  if (when <= context.currentTime) {
    stop();
    throw Error('Missed audio start');
  }
  return {start:(origin + clock.count * period) / rate, stop};
}

// A generated exercise has no fixed duration. Repeat one measure of the same
// PCM clicks as reading. Correct fractional frame lengths with playbackRate
// so tempo stays exact even when a measure does not fit whole sample frames.
export function loopTechniquePulse(context, {origin, bpm, beats, enabled, countTo, firstStep, onEnd}) {
  const period = 60 / bpm;
  const first = firstStep ?? Math.max(Math.ceil(countTo)-beats,Math.ceil((context.currentTime-origin)/period));
  if (!enabled && first>=countTo) return null;
  const rate = context.sampleRate;
  const frames = Math.round(rate * beats * period);
  const buffer = context.createBuffer(1,frames,rate);
  const data = buffer.getChannelData(0);
  const normal = pulse(rate,false);
  for (let i=0;i<beats;i++) data.set(i ? normal : pulse(rate,true),Math.round(i*frames/beats));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.playbackRate.value = frames / (rate * beats * period);
  source.connect(context.destination);
  const phase = ((first%beats)+beats)%beats;
  source.start(Math.max(0,origin+first*period),Math.round(phase*frames/beats)/rate);
  if (!enabled) source.stop(origin+countTo*period);
  const track = {
    stop(at) {
      if (at == null) { source.stop(); source.disconnect(); }
      else if (enabled || at < origin+countTo*period) source.stop(at);
    },
  };
  source.onended=()=>{ source.disconnect(); onEnd?.(track); };
  return track;
}

// Generated reading, technique and warm-ups share one audible clock. Keep
// queued changes on the audio thread even if a page turn blocks the UI.
export function startPracticePulse(context, state, {bpm, beats, enabled, countInWhenMuted = true}, at = performance.now()) {
  const read = outputClock(context);
  state.audioOffset = context.currentTime - at/1000;
  const offset = state.audioOffset * 1000;
  state.period = 60000 / bpm;
  state.now = (time) => Math.max(at, read(time) - offset);
  const live = new Set();
  const schedule = (origin, bpm, firstStep) => {
    if (!enabled && !countInWhenMuted) return null;
    const track = loopTechniquePulse(context, {
      origin: (origin + offset)/1000, bpm, beats, enabled, firstStep,
      countTo: state.countTo ?? 0, onEnd: ended => live.delete(ended),
    });
    if (track) live.add(track);
    return track;
  };
  // Select the next attack from the same clock snapshot, before building PCM.
  const first = Math.max(Math.ceil(state.countTo ?? 0) - beats, Math.ceil((at-state.t0)/state.period - 1e-8));
  let current = schedule(state.t0, bpm, first);
  const changes = [];
  return {
    tempo(bpm) {
      // Only replace clicks at or beyond the next schedulable attack.
      // Repeated taps before that attack all target the same boundary.
      const last = changes.at(-1) ?? state;
      const period = 60000 / bpm;
      if (last.period === period) return;
      const earliest = context.currentTime * 1000 - offset + 35;
      const step = changes.length && earliest <= last.when
        ? Math.round((last.when - last.t0) / last.period)
        : Math.ceil((earliest - last.t0) / last.period);
      const when = last.t0 + step * last.period;
      const t0 = when - step * period;
      current?.stop((when + offset)/1000);
      current = schedule(t0, bpm, step);
      if (changes.length && Math.abs(when-last.when) < .001) changes.pop();
      changes.push({when, t0, period});
    },
    sync(now) {
      while (changes.length && changes[0].when <= now) {
        const change = changes.shift();
        state.t0 = change.t0;
        state.period = change.period;
      }
    },
    countBar() {
      // The repeated measure already supplies this count-in.
      state.t0 += beats * state.period;
      for (const change of changes) change.t0 += beats * change.period;
    },
    stop() {
      for (const track of live) track.stop();
      live.clear();
    },
  };
}

// Map event and animation times onto the audible audio timeline. Some
// WebViews only expose the render clock, which advances in audio quanta.
// Interpolate between observations instead of stepping the cursor by quanta.
export function outputClock(context) {
  const freshnessMs = 500;
  let offset, sampledAt, previous = -Infinity, lastOutput = -Infinity, lastRender;
  return (now = performance.now()) => {
    const render = context.currentTime * 1000;
    const stamp = context.getOutputTimestamp?.();
    const time = stamp?.performanceTime;
    let observed;
    if (time > 0 && time > lastOutput && Math.abs(now - time) < freshnessMs &&
        stamp.contextTime > 0 && stamp.contextTime * 1000 <= render) {
      observed = stamp.contextTime * 1000 - time;
      lastOutput = time;
    } else if (now - lastOutput >= freshnessMs && render !== lastRender) {
      // Bridge short dropouts with the last audible offset. The reported
      // latency can be very different from the actual output delay.
      observed = render - now - 1000 * ((context.baseLatency || 0) + (context.outputLatency || 0));
      lastRender = render;
    }
    if (observed != null) {
      if (offset == null) offset = observed;
      else {
        // Ease into a latency change. One bad sample must not push the
        // playhead forward and leave it waiting for the audio to catch up.
        const limit = Math.min(3, Math.max(1, (now - sampledAt) * .1));
        offset += Math.max(-limit, Math.min(limit, (observed - offset) * .1));
      }
      sampledAt = now;
    }
    previous = Math.max(previous, Math.min(render, now + offset));
    return previous;
  };
}
