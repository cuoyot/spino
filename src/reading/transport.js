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
export function scheduleStudy(context, clock, enabled, directStart) {
  const rate = context.sampleRate;
  const period = rate * clock.pulseMs / 1000;
  const direct = directStart != null;
  const count = direct ? 0 : clock.count;
  const total = count + (enabled ? Math.round(clock.duration / clock.pulseMs) : 0);
  const frame = i => Math.round(i * period);
  const sources = [];
  function stop() {
    for (const source of sources.splice(0)) {
      try { source.stop(); } finally { source.disconnect(); }
    }
  }
  function play(buffer, when, length, loop = false) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(context.destination);
    try { source.start(when, 0, length / rate); }
    catch (error) { source.disconnect(); throw error; }
    sources.push(source);
  }
  if (!total) return {start:directStart, stop};
  const normal = pulse(rate, false);
  const strong = pulse(rate, true);
  const sound = i => (i - count + clock.pickup) % clock.perBar === 0 ? strong : normal;
  let origin = direct ? Math.round(directStart * rate) : 0;
  try {
    // A live MIDI note has already sounded. Play its click immediately but
    // keep the next downbeat anchored to the event, even on a latent device.
    if (direct) {
      const first = context.createBuffer(1, normal.length, rate);
      first.getChannelData(0).set(sound(0));
      play(first, context.currentTime, first.length);
    }
    const from = direct ? 1 : 0;
    if (total > from) {
      const loop = total - from > clock.perBar && Number.isInteger(period * clock.perBar);
      const end = loop ? from + clock.perBar : total;
      const length = frame(total - 1) - frame(from) + normal.length;
      const buffer = context.createBuffer(1, loop ? frame(clock.perBar) : length, rate);
      const data = buffer.getChannelData(0);
      for (let i = from; i < end; i++) data.set(sound(i), frame(i) - frame(from));
      if (!direct) origin = Math.ceil((context.currentTime + .08) * rate);
      const when = (origin + frame(from)) / rate;
      if (when <= context.currentTime) throw Error('Missed audio start');
      play(buffer, when, length, loop);
      if (when <= context.currentTime) throw Error('Missed audio start');
    }
    return {start:(origin + count * period) / rate, stop};
  } catch (error) {
    stop();
    throw error;
  }
}

// A technique block has no fixed duration. Repeat one measure of the same
// PCM clicks as reading. Correct fractional frame lengths with playbackRate
// so tempo stays exact even when a measure does not fit whole sample frames.
export function loopTechniquePulse(context, {origin, bpm, beats, enabled, countTo}) {
  const period = 60 / bpm;
  const rate = context.sampleRate;
  const frames = Math.round(rate * beats * period);
  const buffer = context.createBuffer(1,frames,rate);
  const data = buffer.getChannelData(0);
  const normal = pulse(rate,false);
  for (let i=0;i<beats;i++) data.set(i ? normal : pulse(rate,true),Math.round(i*frames/beats));
  const first = Math.max(countTo-beats,Math.ceil((context.currentTime-origin)/period));
  if (!enabled && first>=countTo) return null;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.playbackRate.value = frames / (rate * beats * period);
  source.connect(context.destination);
  const phase = ((first%beats)+beats)%beats;
  source.start(origin+first*period,Math.round(phase*frames/beats)/rate);
  if (!enabled) source.stop(origin+countTo*period);
  source.onended=()=>source.disconnect();
  return {stop(){source.stop();source.disconnect();}};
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
