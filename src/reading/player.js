import { ac, click, holdNote } from '../audio.js';
import * as midi from '../midi.js';
import { clockFor } from './flow.js';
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

// The score and the assessment share one clock. UI updates can miss frames
// without changing the scheduled tempo or generating extra expected notes.
export function createPlayer({ onBeat, onInput, onEnd, onInterrupt, onListenEnd }) {
  let timer = null, start, clock, events, down, source, tickNumber, clickOn, frame, last;
  let preview = null;
  const voices = new Map(), pending = new Set();
  function noteOn(midi, time = performance.now()) {
    if (!timer || time < start - clock.quarterMs * 0.24 || events.length >= 2048) return;
    noteOff(midi, time);
    const e = { midi, time:time-start };
    events.push(e);
    down.set(midi,e);
    onInput?.(midi,e.time/clock.quarterMs);
  }
  function noteOff(midi, time = performance.now()) {
    if (!timer || !down.has(midi)) return;
    const event=down.get(midi);
    event.duration=Math.max(0,time-start-event.time);
    down.delete(midi);
  }
  const cleanups=[
    midi.on('note', e=>{ if(source==='midi') noteOn(e.midi); }),
    midi.on('noteOff',e=>{ if(source==='midi') noteOff(e.midi); }),
    midi.on('devices',ds=>{ if(!ds.length && source==='midi' && timer) onInterrupt('disconnected'); })
  ];
  function release(pointerId) {
    const voice = voices.get(pointerId);
    if (!voice) return;
    if(source==='touch') noteOff(voice.key);
    voice.element.classList.remove('rp-down');
    voice.sound?.stop();
    voices.delete(pointerId);
  }
  function stop(){
    clearInterval(timer);timer=null;
    if (preview) {
      for (const sound of preview.held.keys()) sound.stop();
      preview = null;
    }
    for(const id of voices.keys()) release(id);
    for(const sound of pending) sound.stop();
    pending.clear();
    source=null;
    return events || [];
  }
  function soundPreview(beat) {
    const {held, cues} = preview;
    for (const [sound,end] of held) {
      if (beat >= end) {
        sound.stop();
        held.delete(sound);
      }
    }
    while (cues[preview.next]?.at <= beat) {
      const cue = cues[preview.next++];
      if (cue.end <= beat) continue;
      for (const key of cue.keys) held.set(preview.voice(key, cue.gain, (cue.end-beat)*clock.quarterMs/1000), cue.end);
    }
  }
  function endPreview(reason) {
    stop();
    onListenEnd?.(reason);
  }
  function tick() {
    if (timer === null) return;
    const now=performance.now(), elapsed=now-start, beat=elapsed/clock.quarterMs;
    // A delayed repaint is not a pause. Keep the original performance clock
    // and skip stale clicks. Visibility and MIDI loss have explicit handlers.
    if(preview && now-last>750) return endPreview('paused');
    last=now;
    if (preview) {
      if (elapsed >= clock.duration) return endPreview();
      try { soundPreview(beat); } catch { return endPreview('paused'); }
    }
    while(!preview && tickNumber*clock.pulseMs < clock.duration && tickNumber*clock.pulseMs <= elapsed+95) {
      if((tickNumber<0 || clickOn) && tickNumber*clock.pulseMs>=elapsed-55){
        const strong=(tickNumber+clock.pickup)%clock.perBar===0;
        try {
          const s=click(strong,ac().currentTime+(tickNumber*clock.pulseMs-elapsed)/1000,.56);
          pending.add(s);
        } catch { /* Silent counting remains available. */ }
      }
      tickNumber++;
    }
    const step=Math.floor(beat*4);
    if(step!==frame) {
      frame=step;
      onBeat(beat,beat<0 ? Math.max(0,clock.count+Math.floor(elapsed/clock.pulseMs)+1) : 0);
    }
    if(!preview && elapsed>=clock.duration+90)onEnd(stop());
  }
  return {
    get playing(){return timer!==null;},
    get listening(){return preview!==null;},
    listen(study,bpm,voice=holdNote) {
      stop();
      events=[];
      if (!Number.isFinite(bpm) || bpm <= 0) return false;
      try { if (ac().state === 'closed') return false; } catch { return false; }
      clock=clockFor(study,bpm);
      preview={voice,cues:listeningCues(study),next:0,held:new Map()};
      start=last=performance.now();
      frame=null;timer=setInterval(tick,10);tick();
      return preview!==null;
    },
    play(study,bpm,input,metronome,firstKey) {
      stop();
      try { ac(); } catch { /* Touch and MIDI still work without Web Audio. */ }
      source=input;clock=clockFor(study,bpm);clickOn=metronome;events=[];down=new Map();
      const direct=input==='midi' && Number.isInteger(firstKey);
      last=performance.now();
      start=direct?last:last+clock.count*clock.pulseMs+80;
      tickNumber=direct?0:-clock.count;
      frame=null;timer=setInterval(tick,20);
      if(direct)noteOn(firstKey,start);
      tick();
    },
    press(element,pointerId){
      if (preview) return;
      release(pointerId);
      const key=Number(element.dataset.pitch);
      if(source==='touch')noteOn(key);
      element.classList.add('rp-down');
      let sound;
      try { sound=holdNote(key); } catch { /* Silent touch input. */ }
      voices.set(pointerId,{key,sound,element});
    },
    release, stop, destroy(){stop();cleanups.forEach(off=>off());},
  };
}
