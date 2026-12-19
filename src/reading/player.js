import { ac, click, holdNote } from '../audio.js';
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

export function createPlayer({ onBeat, onEnd, onInterrupt, onInput, onListenEnd }) {
  let run = null;
  const voices = new Map();

  function inputTime(timestamp) {
    const now = performance.now();
    // Web MIDI and DOM events use performance time. Native timestamps may
    // have a completely different epoch, so use receipt time for those.
    const lag = timestamp > 0 && timestamp <= now ? now - timestamp : 0;
    return run.read(now) - run.origin - lag;
  }
  function noteOn(midi, timestamp) {
    if (!run || run.preview || run.events.length >= 2048) return;
    if (!run.track) {
      if (run.queued.length < 2048) run.queued.push({ midi, timestamp: timestamp ?? performance.now() });
      return;
    }
    const time = inputTime(timestamp);
    if (time < -run.clock.quarterMs * .24) return;
    noteOff(midi, timestamp);
    const event = { midi, time };
    run.events.push(event);
    run.down.set(midi, event);
    onInput?.(midi, time / run.clock.quarterMs);
  }
  function noteOff(midi, timestamp) {
    if (run && !run.track) {
      if (run.queued.length < 2048) run.queued.push({ midi, timestamp: timestamp ?? performance.now(), off: true });
      return;
    }
    const event = run?.down.get(midi);
    if (!event) return;
    event.duration = Math.max(0, inputTime(timestamp) - event.time);
    run.down.delete(midi);
  }
  const cleanups = [
    midi.on('note', e => { if (run?.source === 'midi') noteOn(e.midi, midi.isNative ? undefined : e.timestamp); }),
    midi.on('noteOff', e => { if (run?.source === 'midi') noteOff(e.midi, midi.isNative ? undefined : e.timestamp); }),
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
    stop();
    const clock = clockFor(study, bpm);
    const direct = source === 'midi' && Number.isInteger(firstKey);
    const requested = timestamp > 0 && timestamp <= performance.now() ? timestamp : performance.now();
    const current = run = { source, clock, events: [], down: new Map(), preview, queued: [] };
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
      const directStart = direct ? (current.read(now) - (now - requested)) / 1000 : undefined;
      current.track = preview ? schedulePreview(context, study, clock, preview)
        : scheduleStudy(context, clock, metronome, click, directStart);
      current.origin = current.track.start * 1000;
    } catch (error) {
      if (run === current) {
        console.warn('Reading audio unavailable', error);
        interrupt('audioError');
      }
      return;
    }
    if (direct) {
      const first = { midi: firstKey, time: 0 };
      current.events.push(first);
      current.down.set(firstKey, first);
      onInput?.(firstKey, 0);
    }
    for (const e of current.queued) (e.off ? noteOff : noteOn)(e.midi, e.timestamp);
    current.queued.length = 0;
    tick(current);
  }
  return {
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
