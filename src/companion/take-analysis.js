import {getAppLanguage,ui} from './locale.js';
import {scoreIcon} from './score-controls.js';
import {takeText as t} from './take-copy.js';
import {excerptPlayer} from './take-playback.js';

const stamp = (ms, precise=false) => {
  const ticks = Math.floor(ms / 10);
  return Math.floor(ticks/6000)+':'+String(Math.floor(ticks/100)%60).padStart(2,'0')+
    (precise ? '.'+String(ticks%100).padStart(2,'0') : '');
};
const fixed = value => value == null ? '—' : value.toLocaleString(getAppLanguage(), {maximumFractionDigits:1});
const signed = value => (value>0?'+':'')+fixed(value||0);
function note(midi) {
  const names = ['es','ca'].includes(getAppLanguage())
    ? ['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si']
    : ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯',['de','hu'].includes(getAppLanguage())?'H':'B'];
  return names[midi%12]+(Math.floor(midi/12)-1);
}

async function start(worker, record, closed) {
  const buffer = await record.blob.arrayBuffer();
  if (closed()) return;
  if (record.kind==='midi') {
    worker.postMessage({midi:buffer}, [buffer]);
    return;
  }
  // decodeAudioData resamples even for compressed MediaRecorder takes.
  const decoder = new OfflineAudioContext(1, 1, 16000);
  const decoded = await decoder.decodeAudioData(buffer);
  if (closed()) return;
  const samples = new Float32Array(decoded.length);
  for (let channel=0; channel<decoded.numberOfChannels; channel++) {
    const input = decoded.getChannelData(channel);
    for (let i=0; i<input.length; i++) samples[i]+=input[i]/decoded.numberOfChannels;
  }
  worker.postMessage({samples,sampleRate:decoded.sampleRate},[samples.buffer]);
}

function timeline(segments, selected, slow, fast) {
  if (segments.length < 2) return '';
  const count = segments.length;
  const x = i => 3 + i * 394 / (count-1);
  const low = segments[slow]?.bpm, high = segments[fast]?.bpm;
  // Small fluctuations should look nearly flat even in a short take.
  const y = bpm => 42-60*(bpm-(low+high)/2)/Math.max(10,high-low);
  let path = '', dots = '', connected = false;
  segments.forEach((s,i) => {
    if (s.bpm==null) { connected=false; return; }
    if (i && s.startMs-segments[i-1].endMs>2500) connected=false;
    const point = x(i)+','+y(s.bpm);
    path += (connected?'L':'M')+point;
    connected=true;
    dots += `<circle cx="${x(i)}" cy="${y(s.bpm)}" r="${i===selected?4:2}"/>`;
  });
  const jump = (label,i) => `<button type="button" data-jump="${i}">${t(label)} · ${fixed(segments[i].bpm)}</button>`;
  return `<div class="ta-timeline">
    ${path?`<div class="ta-chart-title"><b>${t('sections')}</b><span>BPM</span></div>
    <svg viewBox="0 0 400 84" preserveAspectRatio="none" aria-hidden="true" data-take-plot>
      <path d="M0,12H400 M0,42H400 M0,72H400" stroke="var(--theme-line)"/>
      <path d="M${x(selected)},0V84" stroke="currentColor" stroke-dasharray="3 3"/>
      <path d="${path}" stroke="var(--theme-link)" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
      <g fill="var(--theme-link)">${dots}</g>
    </svg>`:''}
    <input type="range" min="0" max="${count-1}" value="${selected}" aria-label="${t('passage')}" data-take-slider>
    ${high-low>=1?`<div class="ta-jumps">${jump('slower',slow)}${jump('faster',fast)}</div>`:''}
  </div>`;
}

function attackRow(a, i, data, midi) {
  const uncertain = !midi && (a.confidence<.55 || a.pitches.length>1);
  const pitches = a.pitches.map(note).join(' · ');
  const ms = a.offsetMs==null ? null : Math.round(a.offsetMs);
  const x = ms==null ? null : Math.min(98,Math.max(2, 50+100*a.offsetMs*data.subdivision/data.beatMs));
  const strength = midi ? a.level : signed(Math.round(10*(a.level-data.dynamics.median))/10);
  return `<button type="button" class="ta-attack" data-take-row="${i}" aria-pressed="false">
    <span>${stamp(a.time,true)}</span>
    <strong>${pitches ? pitches+(uncertain?' ?':'') : '—'}</strong>
    <span class="ta-time">${ms==null?'—':signed(ms)+' ms'}<i>${x==null?'':`<b style="left:${x}%"></b>`}</i></span>
    <span class="ta-level">${strength}<i><b style="width:${Math.round(100*a.relativeLevel)}%"></b></i></span>
  </button>`;
}

export function openTakeAnalysis(record, audio, scores) {
  const midi = record.kind==='midi';
  const dialog = document.createElement('dialog');
  dialog.dataset.takeAnalysis='';
  dialog.setAttribute('aria-labelledby','ta-title');
  dialog.innerHTML = `<div class="ta-header"><div><h2 id="ta-title">${t('title')}</h2><p></p></div>
    <button type="button" data-take-close autofocus>${ui('Close','Cerrar')}</button></div>
    <div class="ta-body"><div role="status">${t('loading')}<progress max="100"></progress></div></div>`;
  dialog.querySelector('.ta-header p').textContent = (midi?'MIDI':'Audio')+' · '+record.title;
  document.body.append(dialog);
  const body = dialog.querySelector('.ta-body');
  const get = selector => dialog.querySelector(selector);
  let worker, data, selected=0, bpm=null, playing=null, limit=48, generation=0, closed=false;
  const player = excerptPlayer(audio, stop);
  let comparison, opening=false;
  function stop() {
    generation++;
    player.stop();
    playing?.setAttribute('aria-pressed','false');
    playing=null;
    const listen=get('[data-take-listen]');
    if (listen) listen.innerHTML=scoreIcon('play')+t('hear');
  }
  function background() { if (document.hidden) stop(); }
  function dispose() {
    if (closed) return;
    closed=true;
    comparison?.();
    generation++;
    worker?.terminate();
    data=null;
    player.dispose();
    document.removeEventListener('visibilitychange',background);
    dialog.remove();
  }
  function close() { if (!closed) { dialog.close(); dispose(); } }
  dialog.oncancel = event => { event.preventDefault(); close(); };
  dialog.onclose = dispose;
  dialog.onkeydown = event => event.stopPropagation();
  get('[data-take-close]').onclick = close;
  document.addEventListener('visibilitychange',background);
  dialog.showModal();
  function fail() {
    worker?.terminate();
    if (!closed) body.innerHTML=`<p role="alert" data-take-error>${t('error')}</p>`;
  }
  function render() {
    if (!data.attacks.length) {
      body.innerHTML=`<p data-take-empty>${t('empty')}</p>`;
      return;
    }
    const stat = (name, value, unit='') => `<div><span>${t(name)}</span><strong>${value} <small>${unit}</small></strong></div>`;
    body.innerHTML = `<div data-take-results>
      <div class="ta-stats">${stat('tempo',fixed(data.estimatedBpm)+(data.estimatedBpm && data.tempoConfidence<.4?' ?':''),'BPM')}${stat('count',data.attacks.length)}${stat('range',fixed(data.dynamics.range),midi?'':'dB')}</div>
      ${scores?'<button type="button" data-compare-score>'+t('compare')+' · MusicXML</button>':''}
      ${!midi?`<p class="ta-help">${t('audio')}</p>`:''}
      ${!data.timing.count?`<p>${t('unknown')}</p>`:''}
      <form class="ta-reference"><label for="ta-bpm">${t('pulse')} · BPM</label>
        <div><input id="ta-bpm" data-take-bpm min="30" max="240" step="any" type="number" inputmode="decimal" placeholder="${t('auto')}" value="${bpm??''}">
        <button type="submit" data-take-apply>${t('apply')}</button>${bpm?`<button type="button" data-take-auto>${t('auto')}</button>`:''}</div>
      </form>
      <details><summary>${t('details')}</summary><p>${t('grid')} ${data.subdivision? t('division')+' · '+data.subdivision:''}</p><p>${t(midi?'midi':'dynamics')}</p></details>
      <div data-take-chart></div>
      <div class="ta-controls"><div><b data-take-position></b><small data-take-local></small></div>
        <button type="button" data-take-listen aria-pressed="false">${scoreIcon('play')}${t('hear')}</button></div>
      <p class="ta-help">${t('hint')}</p>
      <p role="alert"></p>
      <div class="ta-columns"><span>${t('time')}</span><span>${t('notes')}</span><span>${t('early')} / ${t('late')}</span><span>${midi?t('velocity'):t('level')+' dB'}</span></div>
      <div data-take-rows></div>
    </div>`;
    select(selected);
  }
  function select(index, sliding=false) {
    stop();
    selected = index;
    limit=48;
    const sections=data.segments, s=sections[selected];
    let slow=-1,fast=-1;
    sections.forEach(({bpm},i)=>{
      if (bpm==null) return;
      if (slow<0 || bpm<sections[slow].bpm) slow=i;
      if (fast<0 || bpm>sections[fast].bpm) fast=i;
    });
    const chart=get('[data-take-chart]');
    if (!sliding) chart.innerHTML=timeline(sections,selected,slow,fast);
    else {
      const plot=get('[data-take-plot]');
      if (plot) {
        const marker=plot.querySelector('[stroke-dasharray]');
        marker.setAttribute('d','M'+(3+selected*394/(sections.length-1))+',0V84');
        for (const dot of plot.querySelectorAll('circle')) dot.setAttribute('r',Math.abs(Number(dot.getAttribute('cx'))-(3+selected*394/(sections.length-1)))<.01?4:2);
      }
    }
    get('[data-take-position]').textContent=t('passage')+' '+(selected+1)+' / '+sections.length;
    get('[data-take-local]').textContent=stamp(s.startMs)+' – '+stamp(s.endMs)+(s.bpm?' · '+fixed(s.bpm)+' BPM':'');
    get('[role=alert]').textContent='';
    rows();
  }
  function rows() {
    const s=data.segments[selected];
    const start=data.segments.slice(0,selected).reduce((sum,item)=>sum+item.count,0);
    const slice=data.attacks.slice(start,start+Math.min(s.count,limit));
    get('[data-take-rows]').innerHTML=slice.map((a,i)=>attackRow(a,start+i,data,midi)).join('')+
      (s.count>limit?`<button data-take-more type="button">${t('more')}</button>`:'');
  }
  async function listen(button) {
    const same = playing===button || Boolean(playing && button.hasAttribute('data-take-listen'));
    stop();
    if (same) return;
    const id=generation;
    playing=button;
    button.setAttribute('aria-pressed','true');
    get('[data-take-listen]').innerHTML=scoreIcon('pause')+t('stop');
    get('[role=alert]').textContent='';
    const a=data.attacks[button.dataset.takeRow], s=data.segments[selected];
    const from=Math.max(0, a ? a.time-350 : s.startMs-140);
    const to=a ? a.time+1650 : Math.min(s.endMs+850, data.segments[selected+1]?.startMs??Infinity);
    try { await player.play(data.attacks,from,to); }
    catch { if (generation===id) {stop();get('[role=alert]').textContent=t('playback');} }
  }
  function changeTempo(value) {
    stop();
    bpm=value;
    worker.postMessage({bpm});
  }
  async function compare(button) {
    if (opening || comparison) return;
    stop();
    opening=true;
    button.disabled=true;
    try {
      const {mountComparison}=await import('./performance-review.js');
      if(closed||!button.isConnected)return;
      const original=body.querySelector('[data-take-results]');
      const host=document.createElement('div');
      host.className='pr-review';
      original.hidden=true;
      body.append(host);
      dialog.scrollTop=0;
      const back=()=>{
        comparison?.();
        comparison=null;
        host.remove();
        original.hidden=false;
        button.focus({preventScroll:true});
        dialog.scrollTop=0;
      };
      try {
        comparison=mountComparison(host,{record,bpm,attacks:data.attacks,scores:scores(),back,stop,
          listen:async time=>{
            stop();
            await player.play(data.attacks,Math.max(0,time-600),time+1800);
          }});
      } catch(error) { back(); throw error; }
    } catch { if(!closed)get('[role=alert]').textContent=t('error'); }
    finally {button.disabled=false;opening=false;}
  }
  body.onsubmit = event => {
    if (!event.target.matches('.ta-reference')) return;
    event.preventDefault();
    changeTempo(get('[data-take-bpm]').valueAsNumber || null);
  };
  body.oninput = event => {
    if (event.target.matches('[data-take-slider]')) select(event.target.valueAsNumber,true);
  };
  body.onclick = event => {
    const button = event.target.closest('button');
    if (button?.matches('[data-compare-score]')) void compare(button);
    if (button?.matches('[data-take-auto]')) changeTempo(null);
    if (button?.matches('[data-take-listen],[data-take-row]')) void listen(button);
    if (button?.matches('[data-take-more]')) { stop(); limit+=48; rows(); }
    if (button?.matches('[data-jump]')) select(Number(button.dataset.jump));
    const plot=event.target.closest('[data-take-plot]');
    if (plot) {
      const rect=plot.getBoundingClientRect();
      select(Math.round(Math.min(1,Math.max(0,(event.clientX-rect.left)/rect.width))*(data.segments.length-1)));
    }
  };
  try {
    worker = new Worker(new URL('./take-worker.js',import.meta.url), {type:'module'});
    worker.onerror=fail;
    worker.onmessage = ({data:message}) => {
      if (closed) return;
      if (message.error) return fail();
      if (message.progress!=null) {
        get('progress').value=message.progress;
        return;
      }
      stop();
      const time = data?.segments[selected]?.startMs ?? 0;
      data=message.result;
      selected=0;
      while (data.segments[selected+1]?.startMs<=time) selected++;
      render();
    };
    void start(worker, record, () => closed).catch(fail);
  } catch { fail(); }
  return {close};
}
