import { performanceOrder } from './performance-engine-route.js';

// Times are in milliseconds from the start of the recording. The score uses
// quarter notes, zero-based written measure indices and one-based visits.
const MAX_GROUPS = 12000;
const MAX_NOTES = 50000;
const MAX_CELLS = 8000000;
const fail = code => { throw Error(code); };
const isKey = pitch => Number.isInteger(pitch) && pitch >= 0 && pitch <= 127;
function median(values) {
  if (!values.length) return null;
  values.sort((a,b) => a-b);
  const mid = values.length >> 1;
  return values.length % 2 ? values[mid] : (values[mid-1] + values[mid])/2;
}

function reference(score, {partIds, start=0, end, repeats=true}) {
  if (!score?.parts?.length) fail('empty');
  const ids = partIds ?? score.parts.map(p=>p.id);
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) fail('range');
  const parts = ids.map(id=>score.parts.find(p=>p.id===id) || fail('range'));
  const count = parts[0].measures.length;
  end ??= count-1;
  if (parts.some(p=>p.measures.length!==count) || !Number.isInteger(start) ||
      !Number.isInteger(end) || start<0 || end>=count || end<start) fail('range');
  const order = performanceOrder(parts, start, end, repeats);
  const groups = [], visits = new Map();
  let quarter=0, total=0;
  for (const measure of order) {
    const visit = (visits.get(measure)||0)+1;
    visits.set(measure,visit);
    const notes = [];
    let duration=0;
    for (const {id,measures} of parts) {
      const bar = measures[measure];
      if (!Number.isFinite(bar.duration) || bar.duration <= 0) fail('unsupported');
      duration = Math.max(duration,bar.duration);
      total+=bar.notes.length;
      if (total>MAX_NOTES) fail('limit');
      for (const [noteIndex,n] of bar.notes.entries()) {
        if (n.rest || n.cue || n.grace || n.tiedStop) continue;
        if (!isKey(n.pitch?.midi) || !Number.isFinite(n.onset)) fail('unsupported');
        const {step,alter,octave,midi:pitch}=n.pitch;
        notes.push({measure,visit,part:id,noteIndex,staff:n.staff,voice:n.voice,onset:n.onset,pitch,step,alter,octave});
      }
    }
    notes.sort((a,b)=>a.onset-b.onset || a.pitch-b.pitch);
    for (const note of notes) {
      const beat = quarter + note.onset;
      let group = groups.at(-1);
      if (!group || Math.abs(group.beat-beat)>1e-6) {
        if (groups.length>=MAX_GROUPS) fail('limit');
        groups.push(group={beat,notes:[],pitches:[]});
      }
      // A shared unison in two voices requires one physical key.
      if (!group.pitches.includes(note.pitch)) {
        group.notes.push(note);
        group.pitches.push(note.pitch);
      }
    }
    quarter += duration;
    if (!Number.isFinite(quarter)) fail('unsupported');
  }
  if (!groups.length) fail('empty');
  return {groups,order};
}

function observed(attacks, audio) {
  if (!Array.isArray(attacks) || !attacks.length) fail('empty');
  if (attacks.length>MAX_GROUPS) fail('limit');
  const result=[];
  let total=0;
  for (const a of attacks) {
    if (!Number.isFinite(a?.time) || a.time<0 || !Array.isArray(a.pitches)) continue;
    total+=a.pitches.length;
    if (total>MAX_NOTES) fail('limit');
    const pitches=[...new Set(a.pitches.filter(isKey))];
    if (!pitches.length && !audio) continue;
    const offsets = pitches.map(p=>a.noteOffsetsMs?.[a.pitches.indexOf(p)] || 0);
    const reliable = pitches.length>0 && (!audio || (a.confidence??1)>=.55);
    result.push({time:a.time,pitches,offsets,reliable});
  }
  if (!result.length) fail('empty');
  return result.sort((a,b)=>a.time-b.time);
}

// Cache pitch membership once per observation. The common single-note case
// bypasses the mask. Larger chords use Dice overlap, independent of key order.
function pitchSet(pitches) {
  const bits = new Int32Array(4);
  for (const p of pitches) bits[p>>5] |= 1<<(p&31);
  return bits;
}
function shared(expected, played) {
  if (expected.pitches.length===1 && played.pitches.length===1)
    return Number(expected.pitches[0]===played.pitches[0]);
  let hits=0;
  for (const p of expected.pitches) if (played.bits[p>>5] & (1<<(p&31))) hits++;
  return hits;
}

// Edit-distance alignment with independent insertion and omission transitions.
// For long takes use a diagonal corridor, keeping a single byte of traceback
// per cell and two rows of floating point costs. A second pass uses timing
// anchors from the first to disambiguate repeated pitches and corrections.
function align(groups, take, predictions, period, strength) {
  const n=groups.length, m=take.length;
  const band = Math.max(Math.ceil(m/n), Math.floor((MAX_CELLS/n-1)/2));
  const trace=[], firstColumn=new Int32Array(n+1);
  let prev=Float64Array.from({length:m+1},(_,j)=>j), row=new Float64Array(m+1), prevLo=0, prevHi=m;
  for (let i=1; i<=n; i++) {
    const a=groups[i-1], target=predictions[i-1], center=Math.round(i*m/n);
    const lo=Math.max(0,center-band), hi=Math.min(m,center+band);
    const codes=trace[i]=new Uint8Array(hi-lo+1);
    firstColumn[i]=lo;
    if (!lo) row[0]=i;
    for (let j=Math.max(1,lo); j<=hi; j++) {
      const b=take[j-1];
      const difference = b.reliable ? 1-2*shared(a,b)/(a.pitches.length+b.pitches.length) : .55;
      const drift=Math.min(1,Math.abs(b.time-target)/(.55*period));
      const match = j-1>=prevLo && j-1<=prevHi ? prev[j-1]+1.15*difference+strength*drift : Infinity;
      const omit = j>=prevLo && j<=prevHi ? prev[j]+1 : Infinity;
      const add = j>lo ? row[j-1]+1 : Infinity;
      // Break ties toward the earlier visit when a whole repeat is omitted.
      if (omit<=match && omit<=add) { row[j]=omit; codes[j-lo]=1; }
      else if (add<=match) { row[j]=add; codes[j-lo]=2; }
      else row[j]=match;
    }
    [prev,row]=[row,prev]; prevLo=lo; prevHi=hi;
  }
  const path=[];
  for (let i=n,j=m; i||j;) {
    const code = !i ? 2 : !j ? 1 : trace[i][j-firstColumn[i]];
    path.push({index:code===2?null:i-1,played:code===1?null:j-1});
    if (code!==2) i--;
    if (code!==1) j--;
  }
  return path.reverse();
}

function intervals(values) {
  return values.slice(1).map((value,i)=>value-values[i]).filter(x=>x>0);
}

// Derive tempo from *matched score intervals*, avoiding the half/double-tempo
// ambiguity of counting attacks in a fast run. Distant anchors are more stable
// than consecutive attacks. A manual BPM fixes the slope, never the offset.
function clock(groups, take, path, manual, fallback) {
  const anchors=[];
  for (const {index,played} of path) {
    // A substituted key can still arrive exactly on the beat. Its timing is
    // independent evidence, unlike an extra or entirely omitted attack.
    if (index==null || played==null || !take[played].reliable) continue;
    anchors.push({index,beat:groups[index].beat,time:take[played].time});
  }
  // An omitted passage may consume no time at all. Slopes across that gap
  // would invent an acceleration and distort even the bars before the jump.
  const adjacent=[];
  for (let i=1;i<anchors.length;i++) {
    const a=anchors[i-1], b=anchors[i];
    if (b.index===a.index+1) adjacent.push((b.time-a.time)/(b.beat-a.beat));
  }
  const initial=manual || median(adjacent) || fallback;
  let run=0;
  for (const [i,b] of anchors.entries()) {
    const a=anchors[i-1];
    if (a && b.index>a.index+1 && Math.abs(b.time-a.time-(b.beat-a.beat)*initial)>.6*initial) run++;
    b.run=run;
  }
  const slopes=[];
  if (!manual) {
    for (let i=0; i<anchors.length; i++) {
      for (let j=i+1; j<=Math.min(i+10,anchors.length-1); j++) {
        const a=anchors[i], b=anchors[j], slope=(b.time-a.time)/(b.beat-a.beat);
        if (b.run!==a.run) break;
        if (slope>=150 && slope<=4000) slopes.push(slope);
      }
    }
  }
  const period=manual || median(slopes) || fallback;
  const phase=median(anchors.slice(0,10).filter(a=>!a.run).map(a=>a.time-a.beat*period)) ?? take[0].time-groups[0].beat*period;
  let pivot=0;
  const predictions=groups.map(({beat},i)=>{
    if (manual || (anchors.length<7 && !run)) return phase+beat*period;
    // Predict each note from its neighbours, not from its own attack. The
    // local slope follows gradual tempo changes without hiding a single miss.
    while (pivot<anchors.length && anchors[pivot].index<i) pivot++;
    const from=Math.max(0,Math.min(anchors.length-11,pivot-5));
    const section=(anchors[pivot]||anchors.at(-1)).run;
    const local=anchors.slice(from,from+11).filter(a=>a.index!==i && a.run===section);
    if (!local.length) return phase+beat*period;
    const speeds=[];
    for (let a=0;local.length>=7 && a<local.length;a++) for (let b=a+2;b<local.length;b++) {
      const slope=(local[b].time-local[a].time)/(local[b].beat-local[a].beat);
      if (slope>=.65*period && slope<=1.55*period) speeds.push(slope);
    }
    const slope=median(speeds) || period;
    return median(local.map(a=>a.time+(beat-a.beat)*slope));
  });
  return {period,predictions};
}

// Exact pitches pair first, so a substitution never consumes another chord
// member's correct note. Remaining pitches pair from low to high. Surplus
// notes have an adjacent written anchor for the overlay but no target pitch.
function report(groups,take,order,path,{period,predictions},audio) {
  const toleranceMs=Math.max(35,Math.round(period)/10);
  const result={score:null,correct:0,expected:0,evaluated:0,extra:0,missing:0,wrong:0,
    onTime:0,paired:0,early:0,late:0,uncertain:0,bpm:Math.round(600000/period)/10,
    toleranceMs,order,events:[],reason:null};
  const classify=delta=>delta < -toleranceMs ? 'early' : delta>toleranceMs ? 'late' : 'ok';
  let cursor=0;
  for (const {index,played} of path) {
    const chord=index==null?null:groups[index], attack=played==null?null:take[played];
    let anchor=chord?.notes[0];
    if (!chord) {
      if (cursor<groups.length-1 && Math.abs(attack.time-predictions[cursor+1])<Math.abs(attack.time-predictions[cursor])) cursor++;
      anchor=groups[cursor].notes[0];
    } else {
      cursor=index;
      result.expected+=chord.notes.length;
    }
    const delta=chord && attack?.reliable ? Math.round(attack.time-predictions[index]) : null;
    const timing=delta==null?null:classify(delta);
    if (timing) { result.paired++; result[timing==='ok'?'onTime':timing]++; }
    function emit(note,kind,playedIndex) {
      const pitch=playedIndex==null?null:attack.pitches[playedIndex];
      const shift=playedIndex==null?0:attack.offsets[playedIndex];
      const time=attack?Math.round(attack.time+shift):null;
      const offset=delta!=null && playedIndex!=null && note && kind!=='uncertain' ? delta+shift : null;
      result[kind]++;
      if (note && kind!=='uncertain') result.evaluated++;
      result.events.push({...(note||anchor),pitch:note?.pitch??null,played:pitch,time,
        delta:offset,timing:offset==null?null:classify(offset),kind});
    }
    if (!attack) {
      for (const note of chord.notes) emit(note,'missing',null);
    } else if (!attack.reliable) {
      if (chord) for (const note of chord.notes) emit(note,'uncertain',null);
      else emit(null,'uncertain',null);
    } else {
      const unmatched=attack.pitches.map((_,i)=>i).sort((a,b)=>attack.pitches[a]-attack.pitches[b]);
      const pending=[];
      for (const note of chord?.notes||[]) {
        const k=unmatched.findIndex(i=>attack.pitches[i]===note.pitch);
        if (k>=0) emit(note,'correct',unmatched.splice(k,1)[0]);
        else pending.push(note);
      }
      // In microphone audio the absence of an inner voice is weak evidence.
      const ambiguous=audio && (chord?.notes.length>1 || attack.pitches.length>1);
      for (const note of pending) {
        const k=unmatched.shift();
        emit(note,ambiguous?'uncertain':k==null?'missing':'wrong',k);
      }
      for (const k of unmatched) emit(null,ambiguous?'uncertain':'extra',k);
    }
  }
  const {evaluated,extra,correct,expected,paired,onTime,uncertain}=result;
  if (groups.length<3 || take.length<2) result.reason='short';
  else if (paired<2 || paired<.25*groups.length || paired<.25*take.length ||
    correct<.25*(evaluated+extra) || uncertain>.2*expected || (audio && paired<.55*groups.length)) result.reason='confidence';
  else result.score=Math.round(70*correct/(evaluated+extra)+30*onTime/paired);
  return result;
}

export function comparePerformance(score, attacks, options={}) {
  const {groups,order}=reference(score,options);
  const audio=options.source==='audio';
  const take=observed(attacks,audio);
  for (const a of take) a.bits=pitchSet(a.pitches);
  const manual=options.bpm==null?null:60000/options.bpm;
  if (manual!=null && (!Number.isFinite(manual) || manual<150 || manual>4000)) fail('range');
  const nominal=median(intervals(take.map(a=>a.time))) / median(intervals(groups.map(a=>a.beat)));
  const period=manual || (nominal>=150 && nominal<=4000 ? nominal : 500);
  const first=groups.map(g=>take[0].time+(g.beat-groups[0].beat)*period);
  const rough=align(groups,take,first,period,.24);
  const fitted=clock(groups,take,rough,manual,period);
  const path=align(groups,take,fitted.predictions,fitted.period,.78);
  return report(groups,take,order,path,clock(groups,take,path,manual,fitted.period),audio);
}
