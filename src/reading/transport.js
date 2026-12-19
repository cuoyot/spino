// A study is finite. Queue the entire count-in and piece before the first
// pulse so painting, saving or a long event handler cannot drop a click.
export function scheduleStudy(context, clock, enabled, click, directStart) {
  const rate = context.sampleRate;
  const period = rate * clock.pulseMs / 1000;
  const direct = directStart != null;
  const count = direct ? 0 : clock.count;
  const first = direct ? Math.round(directStart * rate) : Math.ceil((context.currentTime + .08) * rate);
  const clicks = [];
  const stop = () => { for (const sound of clicks.splice(0)) sound.stop(); };
  try {
    const pulses = enabled ? Math.round(clock.duration / clock.pulseMs) : 0;
    for (let step = -count; step < pulses; step++) {
      const frame = first + Math.round((step + count) * period);
      // A MIDI downbeat is live. Only the first click can be immediate.
      if (direct && step > 0 && frame <= context.currentTime * rate) throw Error('Late MIDI start');
      clicks.push(click((step + clock.pickup) % clock.perBar === 0, frame / rate, .56));
    }
    if (!direct && context.currentTime * rate >= first) throw Error('Missed audio start');
  } catch (error) {
    stop();
    throw error;
  }
  return { start: (first + count * period) / rate, stop };
}

// Map event and animation times onto the audible audio timeline. Some
// WebViews only expose the render clock, which advances in audio quanta.
// Interpolate between observations instead of stepping the cursor by quanta.
export function outputClock(context) {
  let offset, previous = -Infinity, lastSample;
  return (now = performance.now()) => {
    const render = context.currentTime * 1000;
    const stamp = context.getOutputTimestamp?.();
    const audible = stamp?.performanceTime > 0 && stamp.contextTime > 0 &&
      Math.abs(now - stamp.performanceTime) < 500 && stamp.contextTime <= context.currentTime;
    const sample = audible ? stamp.performanceTime : render;
    if (sample !== lastSample) {
      const observed = audible ? stamp.contextTime * 1000 - stamp.performanceTime
        : render - now - 1000 * ((context.baseLatency || 0) + (context.outputLatency || 0));
      // Filter timestamp noise but re-lock immediately after a route change.
      const error = observed - offset;
      offset = offset == null || Math.abs(error) > 30 ? observed : offset + error * .1;
      lastSample = sample;
    }
    previous = Math.max(previous, Math.min(render, now + offset));
    return previous;
  };
}
