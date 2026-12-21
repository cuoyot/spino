import { ac, holdNote } from '../audio.js';
import * as midi from '../midi.js';
import { clockFor } from './flow.js';
import { outputClock, scheduleStudy } from './transport.js';
import { pitchToMidi } from './studies.js';

// Keep the notation's quarter units. A tie extends the previous attack in
// the same hand, even if the other staff plays between the two notes.
function listeningCues(study) {
  const cues = [], prior = {}, dynamics = {};
  let start = 0;
  for (const bar of study.bars) {
    for (const e of bar.events) {
      if (e.dynamic) dynamics[e.hand] = { p:.14, f:.30 }[e.dynamic];
      if (!e.notes.length) continue;
      if (e.tieIn && prior[e.hand]) {
        prior[e.hand].end = start + e.at + e.dur;
        continue;
      }
      const gain = (dynamics[e.hand] ?? .22) * (e.hand === 'L' && study.windows?.R ? .7 : 1);
      const cue = {
        at:start + e.at, end:start + e.at + e.dur * (e.detached ? .55 : 1),
        keys:e.notes.map(pitchToMidi), gain:gain / Math.sqrt(e.notes.length),
      };
      cues.push(cue);
      prior[e.hand] = cue;
    }
    start += bar.beats;
  }
  return cues.sort((a,b) => a.at - b.at);
}

function schedulePreview(context, study, clock, voice) {
  const cues = listeningCues(study);
  const start = context.currentTime + .08;
  const sounds = [];
  const stop = () => { for (const sound of sounds) sound.stop(); };
  try {
    for (const cue of cues) {
      const when = start + cue.at * clock.quarterMs / 1000;
      const duration = (cue.end - cue.at) * clock.quarterMs / 1000;
      for (const key of cue.keys) sounds.push(voice(key, cue.gain, duration, when));
    }
    if (context.currentTime >= start) throw Error('Missed preview start');
  } catch (error) {
    stop();
    throw error;
  }
  return { start, stop };
}

export function createPlayer({ onBeat, onEnd, onInterrupt, onInput, onListenEnd, nativeMidi = midi.isNative }) {
  let run = null, pendingStart = null;
  const voices = new Map();

  function midiStart(firstKey, timestamp) {
    const now = performance.now();
    const requested = !nativeMidi && Number.isFinite(timestamp) && timestamp >= 0 && timestamp <= now ? timestamp : now;
    return { firstKey, requested, timestamp, last:requested, queued:[] };
  }
  // The key that opened a take is already accounted for. Collect the rest
  // of its chord and any releases while the notebook commits the first block.
  function prepareMidiStart(firstKey, timestamp) {
    if (run || !Number.isInteger(firstKey)) return () => {};
    const pending = pendingStart = midiStart(firstKey, timestamp);
    return () => { if (pendingStart === pending) pendingStart = null; };
  }
  function queue(target, midi, timestamp, off = false) {
    if (target.queued.length < 2048) target.queued.push({ midi, timestamp: timestamp ?? performance.now(), off });
  }
  function midiEvent({ midi:key, timestamp }, off) {
    if (!pendingStart && run?.source !== 'midi') return;
    // Android uses a different monotonic epoch. A direct MIDI start gives
    // us an anchor for its deltas. Fall back to receipt on a clock reset
    // or when the bridge supplies no timestamps.
    if (nativeMidi) {
      const first = pendingStart || run.first;
      const now = performance.now();
      const mapped = first?.timestamp > 0 && timestamp > 0 ? first.requested + (timestamp - first.timestamp) : now;
      timestamp = first && mapped >= first.last && mapped <= now ? mapped : now;
      if (first) first.last = timestamp;
    }
    if (pendingStart) return queue(pendingStart, key, timestamp, off);
    (off ? noteOff : noteOn)(key, timestamp);
  }
  function inputTime(timestamp) {
    const now = performance.now();
    const lag = Number.isFinite(timestamp) && timestamp >= 0 && timestamp <= now ? now - timestamp : 0;
    return run.read(now) - run.origin - lag;
  }
  function noteOn(midi, timestamp) {
    if (!run || run.preview || run.events.length >= 2048) return;
    if (!run.track) return queue(run, midi, timestamp);
    const time = inputTime(timestamp);
    if (time < -run.clock.quarterMs * .24) return;
    noteOff(midi, timestamp);
    const event = { midi, time };
    run.events.push(event);
    run.down.set(midi, event);
    onInput?.(midi, time / run.clock.quarterMs);
  }
  function noteOff(midi, timestamp) {
    if (run && !run.track) return queue(run, midi, timestamp, true);
    const event = run?.down.get(midi);
    if (!event) return;
    event.duration = Math.max(0, inputTime(timestamp) - event.time);
    run.down.delete(midi);
  }
  const cleanups = [
    midi.on('note', e => midiEvent(e, false)),
    midi.on('noteOff', e => midiEvent(e, true)),
    midi.on('devices', ds => { if (!ds.length && run?.source === 'midi') interrupt('disconnected'); }),
  ];
  function release(pointerId, timestamp) {
    const voice = voices.get(pointerId);
    if (!voice) return;
    if (run?.source === 'touch') noteOff(voice.key, timestamp);
    voice.element.classList.remove('rp-down');
    voice.sound?.stop();
    voices.delete(pointerId);
  }
  function stop() {
    const current = run;
    run = null;
    pendingStart = null;
    if (current) {
      clearTimeout(current.timeout);
      cancelAnimationFrame(current.frame);
      current.context?.removeEventListener('statechange', current.stateChanged);
      current.track?.stop();
    }
    for (const id of voices.keys()) release(id);
    return current?.events || [];
  }
  function interrupt(reason) {
    const preview = run?.preview;
    stop();
    if (preview) onListenEnd?.(reason);
    else onInterrupt(reason);
  }
  function tick(current) {
    if (current !== run) return;
    const { clock, context } = current;
    const now = performance.now();
    if (context.currentTime !== current.renderTime) {
      current.lastAdvance = now;
      current.renderTime = context.currentTime;
    } else if (now - current.lastAdvance > 500) return interrupt('audioError');
    const elapsed = current.read(now) - current.origin;
    if (current.preview) {
      if (elapsed + 500 / context.sampleRate >= clock.duration) return interrupt();
      if (elapsed >= 0) onBeat(elapsed / clock.quarterMs, 0, clock);
      current.frame = requestAnimationFrame(() => tick(current));
      return;
    }
    const count = elapsed < 0 ? Math.max(0, clock.count + Math.floor(elapsed / clock.pulseMs) + 1) : 0;
    onBeat(elapsed / clock.quarterMs, count, clock);
    // Allow late releases without scheduling a click beyond the last bar.
    if (elapsed >= clock.duration + 90) return onEnd(stop());
    current.frame = requestAnimationFrame(() => tick(current));
  }
  async function start(study, bpm, { source, metronome, firstKey, timestamp, preview }) {
    const first = source === 'midi' && Number.isInteger(firstKey)
      ? pendingStart?.firstKey === firstKey ? pendingStart : midiStart(firstKey, timestamp)
      : null;
    stop();
    const clock = clockFor(study, bpm);
    const current = run = { source, clock, events: [], down: new Map(), preview, first, queued: first?.queued ?? [] };
    try {
      const context = current.context = ac(false);
      if (context.state !== 'running') {
        current.timeout = setTimeout(() => { if (run === current) interrupt('audioError'); }, 2500);
        await context.resume();
        if (run !== current) return;
        clearTimeout(current.timeout);
      }
      if (context.state !== 'running') return interrupt('audioError');
      current.stateChanged = () => {
        if (run === current && context.state !== 'running') interrupt('audioError');
      };
      context.addEventListener('statechange', current.stateChanged);
      current.read = outputClock(context);
      const now = performance.now();
      const directStart = first ? (current.read(now) - (now - first.requested)) / 1000 : undefined;
      current.track = preview ? schedulePreview(context, study, clock, preview)
        : scheduleStudy(context, clock, metronome, directStart);
      current.origin = current.track.start * 1000;
    } catch (error) {
      if (run === current) {
        console.warn('Reading audio unavailable', error);
        interrupt('audioError');
      }
      return;
    }
    if (first) {
      const attack = { midi: firstKey, time: 0 };
      current.events.push(attack);
      current.down.set(firstKey, attack);
      onInput?.(firstKey, 0);
    }
    for (const e of current.queued) (e.off ? noteOff : noteOn)(e.midi, e.timestamp);
    current.queued.length = 0;
    tick(current);
  }
  return {
    prepareMidiStart,
    get listening() { return !!run?.preview; },
    listen(study, bpm, voice = holdNote) {
      if (!Number.isFinite(bpm) || bpm <= 0 || !voice) return false;
      start(study, bpm, { preview: voice });
      return !!run;
    },
    get playing() { return run !== null; },
    play(study, bpm, source, metronome, firstKey, timestamp) {
      return start(study, bpm, { source, metronome, firstKey, timestamp });
    },
    press(element, pointerId, timestamp) {
      if (run?.preview) return;
      release(pointerId, timestamp);
      const key = Number(element.dataset.pitch);
      if (run?.source === 'touch') noteOn(key, timestamp);
      element.classList.add('rp-down');
      let sound;
      try { sound = holdNote(key); } catch { /* Silent touch input. */ }
      voices.set(pointerId, { key, sound, element });
    },
    release, stop, destroy() { stop(); cleanups.forEach(off => off()); },
  };
}
