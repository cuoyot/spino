import { ac } from '../audio.js';
import { pitchToMidi } from './studies.js';

// SPino Arcade's FluidR3 grand. See public/arcade-grand/NOTICE.md.
const samples = new Map();
const sampleKey = key => Math.max(43, Math.min(79, key));

async function decode(context, key) {
  const name = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'][key%12] + (Math.floor(key/12)-1);
  const response = await fetch(import.meta.env.BASE_URL+'arcade-grand/'+name+'.mp3');
  if (!response.ok) throw new Error('Missing piano sample '+name);
  return context.decodeAudioData(await response.arrayBuffer());
}

export async function prepareGrand(study) {
  const context = ac();
  const keys = new Set(study.bars.flatMap(bar=>bar.events.flatMap(event=>
    event.notes.map(note=>sampleKey(pitchToMidi(note))))));
  const buffers = new Map();
  await Promise.all([...keys].map(async key=>{
    if (!samples.has(key)) samples.set(key,decode(context,key).catch(error=>{
      samples.delete(key);
      throw error;
    }));
    buffers.set(key,await samples.get(key));
  }));
  return (key,gain,duration)=>{
    const source=context.createBufferSource(), out=context.createGain();
    const base=sampleKey(key);
    source.buffer=buffers.get(base);
    source.playbackRate.value=2**((key-base)/12);
    const start=context.currentTime, length=Math.max(.05,duration);
    const end=start+length;
    out.gain.setValueAtTime(gain*1.6,start);
    out.gain.setValueAtTime(gain*1.6,end-Math.min(.08,length*.2));
    out.gain.exponentialRampToValueAtTime(.0001,end);
    source.connect(out).connect(context.destination);
    source.onended=()=>{source.disconnect();out.disconnect();};
    source.start(start);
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
