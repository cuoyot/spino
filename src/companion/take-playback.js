import {pianoSampleKey,renderMidiAudio} from './midi-render.js';

// Reuse the saved audio player. For MIDI render only the selected few seconds,
// including notes still sounding from a previous passage.
export function excerptPlayer(audio, finished) {
  let context, source, check, request = 0;
  function stop() {
    request++;
    clearInterval(check);
    audio?.pause();
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = null;
    }
  }
  async function play(attacks, start, end) {
    stop();
    const id = request;
    if (audio) {
      audio.currentTime = start / 1000;
      await audio.play();
      if (request !== id) return;
      check = setInterval(() => {
        if (audio.ended || audio.paused || audio.currentTime * 1000 >= end) finished();
      }, 35);
      return;
    }
    context ||= new (window.AudioContext || window.webkitAudioContext)({sampleRate:32000});
    await context.resume();
    const notes = [];
    for (const a of attacks) {
      if (a.time >= end) break;
      a.pitches.forEach((midi, i) => {
        const time = a.time + a.noteOffsetsMs[i] - start;
        if (time + a.durationsMs[i] > 0 && time < end - start && time > -12000) {
          notes.push({midi, velocity:a.velocities[i], time, duration:a.durationsMs[i]/1000});
        }
      });
    }
    const keys = [...new Set(notes.map(pianoSampleKey))];
    const buffers = new Map();
    for (let i=0; i<keys.length && request===id; i+=4) {
      await Promise.all(keys.slice(i,i+4).map(async key => {
        const response = await fetch(import.meta.env.BASE_URL+'piano/'+key+'.mp3');
        if (!response.ok) throw Error('Piano unavailable');
        buffers.set(key, await context.decodeAudioData(await response.arrayBuffer()));
      }));
    }
    if (request !== id) return;
    const rendered = await renderMidiAudio(context, notes, buffers, end-start, () => request !== id);
    if (request !== id || !rendered) return;
    source = context.createBufferSource();
    source.buffer = rendered;
    source.connect(context.destination);
    source.onended = finished;
    source.start();
  }
  return {play, stop, dispose() { stop(); void context?.close().catch(()=>{}); }};
}
