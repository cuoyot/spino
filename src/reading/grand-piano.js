import { ac, holdNote } from '../audio.js';
import { pitchToMidi } from './studies.js';

// SPino Arcade's FluidR3 grand. See public/arcade-grand/NOTICE.md.
const samples = new Map();
const loading = new Map();
const sampleKey = key => Math.max(43, Math.min(79, key));

async function decode(context, key) {
  const name = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'][key%12] + (Math.floor(key/12)-1);
  const response = await fetch(import.meta.env.BASE_URL+'arcade-grand/'+name+'.mp3');
  if (!response.ok) throw new Error('Missing piano sample '+name);
  return context.decodeAudioData(await response.arrayBuffer());
}

async function loadSample(context, key) {
  if (samples.has(key)) return samples.get(key);
  if (!loading.has(key)) {
    const pending=decode(context,key).then(buffer=>{
      samples.set(key,buffer);
      return buffer;
    }).finally(()=>loading.delete(key));
    loading.set(key,pending);
  }
  return loading.get(key);
}

function grandVoice(context, buffer, key, gain, start) {
  const source=context.createBufferSource(), out=context.createGain();
  source.buffer=buffer;
  source.playbackRate.value=2**((key-sampleKey(key))/12);
  out.gain.setValueAtTime(gain*1.6,start);
  source.connect(out).connect(context.destination);
  source.onended=()=>{source.disconnect();out.disconnect();};
  source.start(start);
  return {source,out};
}

// Warm up only the pitches in the current exercise. The keyboard and
// scheduled listening share the same decoded samples, including retries.
export function warmGrand(notes) {
  const context=ac(false);
  for (const key of new Set(notes.map(note=>sampleKey(note.midi)))) {
    if (!samples.has(key)) loadSample(context,key).catch(()=>{});
  }
}

export function holdGrand(key, gain=.22) {
  const context=ac();
  let stopped=false, release;
  const play=buffer=>{
    if (stopped) return;
    const start=context.currentTime;
    const {source,out}=grandVoice(context,buffer,key,gain,start);
    release=()=>{
      // Keep the hammer attack on short taps, then damp the string.
      const at=Math.max(start+.055,context.currentTime);
      out.gain.setTargetAtTime(0,at,.035);
      source.stop(at+.18);
    };
  };
  const base=sampleKey(key);
  if (samples.has(base)) play(samples.get(base));
  else loadSample(context,base).then(play,()=>{
    if (!stopped) release=holdNote(key,gain).stop;
  });
  return {stop(){
    if (stopped) return;
    stopped=true;
    release?.();
  }};
}

export async function prepareGrand(study) {
  const context = ac();
  const keys = new Set(study.bars.flatMap(bar=>bar.events.flatMap(event=>
    event.notes.map(note=>sampleKey(pitchToMidi(note))))));
  const buffers = new Map();
  await Promise.all([...keys].map(async key=>{
    buffers.set(key,await loadSample(context,key));
  }));
  return (key,gain,duration,start=context.currentTime)=>{
    const {source,out}=grandVoice(context,buffers.get(sampleKey(key)),key,gain,start);
    const length=Math.max(.05,duration);
    const end=start+length;
    out.gain.setValueAtTime(gain*1.6,end-Math.min(.08,length*.2));
    out.gain.exponentialRampToValueAtTime(.0001,end);
    source.stop(end);
    return {stop(){
      const now=context.currentTime;
      if(now>=end)return;
      out.gain.cancelScheduledValues(now);
      out.gain.setTargetAtTime(0,now,.005);
      source.stop(Math.min(end,now+.025));
    }};
  };
}
