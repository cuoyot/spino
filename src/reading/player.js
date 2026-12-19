import { ac, click, holdNote } from '../audio.js';
import * as midi from '../midi.js';
import { clockFor } from './flow.js';

// The score and the assessment share one clock. UI updates can miss frames
// without changing the scheduled tempo or generating extra expected notes.
export function createPlayer({ onBeat, onEnd, onInterrupt }) {
  let timer = null, start, clock, events, down, source, tickNumber, clickOn, frame, last;
  const voices = new Map(), pending = new Set();
  function noteOn(midi, time = performance.now()) {
    if (!timer || time < start - clock.quarterMs * 0.24 || events.length >= 2048) return;
    noteOff(midi, time);
    const e = { midi, time:time-start };
    events.push(e);
    down.set(midi,e);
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
    for(const id of voices.keys()) release(id);
    for(const sound of pending) sound.stop();
    pending.clear();
    source=null;
    return events || [];
  }
  function tick() {
    const now=performance.now(), elapsed=now-start, beat=elapsed/clock.quarterMs;
    if(now-last>750) { onInterrupt('paused');return; }
    last=now;
    while(tickNumber*clock.pulseMs < clock.duration && tickNumber*clock.pulseMs <= elapsed+95) {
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
    if(elapsed>=clock.duration+90)onEnd(stop());
  }
  return {
    get playing(){return timer!==null;},
    play(study,bpm,input,metronome) {
      stop();
      try { ac(); } catch { /* Touch and MIDI still work without Web Audio. */ }
      source=input;clock=clockFor(study,bpm);clickOn=metronome;events=[];down=new Map();
      last=performance.now();start=last+clock.count*clock.pulseMs+80;
      tickNumber=-clock.count;frame=null;timer=setInterval(tick,20);tick();
    },
    press(element,pointerId){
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
