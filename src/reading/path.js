import { recommendReading, studySettings } from './recommend.js';
import { tunesFor, tuneStudy, tuneTitle } from './tunes.js';
import { generateStudy, pitchToMidi, variantsFor } from './studies.js';
import { renderScore } from './notation.js';
import { lesson, concepts, renderConcept, variantTitle } from './lessons.js';
import { readingCopy } from './copy.js';
import { readingAttempts, recordAttempt } from './records.js';
import { evaluatePerformance, combinePerformances, gradeManual, progressFor, needsAnotherDay } from './assessment.js';
import { guideFor, stageOrder, canTouch, clockFor, sample, pickStudy, compactScores, pitchLabel, keyboardKeys } from './flow.js';
import { prepareGrand } from './grand-piano.js';
import { createPlayer } from './player.js';
import { midiIndicatorMarkup } from '../midi-indicator.js';
import '../midi-indicator.css';
import { connectedDevices, initMidi, isNative, refreshMidi, on as onMidi } from '../midi.js';
import { localDate, uid } from '../companion/model.js';
import { icon } from '../companion/icons.js';
import './path.css';

const esc = v=>String(v??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const button = (action,label,cls='',attrs='')=>`<button type="button" class="${cls}" data-rp="${esc(action)}" ${attrs}>${esc(label)}</button>`;
const choice = (action,label,on)=>button(action,label,'',`aria-pressed="${on}"`);
const pill = text=>`<span class="rp-pill">${esc(text)}</span>`;
const tip = (title,detail,symbol)=>`<aside class="rp-tip">${symbol?icon(symbol):''}<b>${esc(title)}</b>${detail?`<span>${esc(detail)}</span>`:''}</aside>`;
const cue = (title,detail)=>tip(title,detail,'reading');
const meter = (t,s,bpm,anotherDay=false)=>`<section class="rp-progress">
  <div class="rp-line"><strong>${esc(t.progress)} · ${s.evidenceBpm || bpm} bpm</strong>
    <div class="rp-count" aria-label="${s.successes}/3">${[1,2,3].map(i=>`<i aria-hidden="true" class="${s.successes>=i?'rp-full':''}">${s.successes>=i?'✓':i}</i>`).join('')}</div>
  </div>
  <small>${esc(s.confirmed?t.levelPassed:s.missingVariant?t.coverage:anotherDay?t.nextDay:t.levelRule)}</small>
</section>`;
const keyboard = (study,lang,labels=true) => {
  const keys=keyboardKeys(study,lang);
  const count=keys.filter(k=>!k.black).length;
  return `<div class="rp-keys" style="--num:${count}">${keys.map(k=>`<button type="button" aria-label="${esc(k.label)}" data-pitch="${k.midi}" style="--at:${k.left}" class="${k.black?'rp-black':''} ${labels&&(k.used||!k.black)?'rp-used':''}">${labels&&(k.used||!k.black)?esc(k.black?k.label.slice(0,-1):k.label):''}</button>`).join('')}</div>`;
};
const randomSeed = ()=>crypto.getRandomValues(new Uint32Array(1))[0];
const number = (v,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(Number(v)||lo)));

export function openPath({lang, data, block, begin, pause, resume, save, exit, firstLesson=false}) {
  const t=readingCopy(lang);
  const all=concepts(lang);
  const panel=document.createElement('dialog');
  panel.className='rp';
  panel.setAttribute('aria-label',t.course);
  document.body.append(panel);
  const attempts = ()=>readingAttempts(data());
  const last = attempts().findLast(a=>!a.discarded);
  let current=block(), sourceChosen=false;
  let source=connectedDevices().length ? 'midi' : current?.readingPath.source || last?.source || 'manual';
  const introductory = firstLesson && !current && !last;
  if (introductory && source!=='midi') source='touch';
  const recommendation=recommendReading(data(),source);
  let bpm=current?.bpm || recommendation.bpm;
  let level=current?.readingPath.level || recommendation.level;
  const stats=(l=level)=>progressFor(attempts(),l,source,bpm);
  let variant=current?.readingPath.variant || recommendation.variant;
  let tune=chooseTune(), checkSetup=false, chosen=!!current || introductory;
  function chooseTune() {
    const choices=tunesFor(level,lang).filter(t=>t.variant===variant);
    const history=attempts().filter(a=>!a.discarded && a.source===source && a.level===level);
    const seen=new Set(history.map(a=>a.seed));
    return choices.find(t=>!seen.has(t.seed))?.seed ?? null;
  }
  function model() { return tune == null ? sample(level,variant) : tuneStudy(tune); }
  let view='map', concept, help=true, stage='guided', study, guide, assisted, beat=0, interrupted='', scoreView;
  let answers=[],result=null,evals=[],pieces=[],previewed=new Set(),busy=false,probe=0,example=null;
  const testLevels=[1,2,5,8];
  const layoutKey=()=> 'spino.reading.layout.'+(innerWidth>innerHeight?'landscape':'portrait');
  function layout() {
    try {
      const o=JSON.parse(localStorage.getItem(layoutKey()));
      if(o && [10,12,14].includes(o.size))return {size:o.size,wide:!!o.wide};
    } catch { /* Defaults also work when storage is disabled. */ }
    const compact=innerHeight<=500 && innerWidth>innerHeight;
    const preferred=level<=8||level===12?14:12;
    const size=compact && level>=5 ? (innerHeight<365||level>10?10:12) : preferred;
    return {size,wide:false};
  }
  let settings=layout(),metronome=true;
  const info=()=>lesson(level,lang,variant);
  const title=()=>t.level+' '+level+' · '+info().title;
  const noteName=p=>pitchLabel(p,lang);
  const pin=()=>({level,variant,source});
  // Don't mix sources within a take or a multi-piece assessment. The
  // explicit selector wins over discovery for the rest of this visit.
  function preferMidi() {
    if(sourceChosen || source==='midi' || !connectedDevices().length || player.playing || evals.length)return false;
    source='midi';
    if(view==='play' && current){
      current.readingPath.source=source;
      save();
    }
    return true;
  }
  let leaving=false;
  const stopMidiStatus=onMidi('devices',devices=>{
    if(!devices.length)pedalDown=false;
    if(leaving)return;
    if(devices.length && !busy && ['map','prepare','play'].includes(view) && preferMidi()){
      if(view==='map')return map();
      if(view==='prepare')return prepare();
      return playScreen();
    }
    updateMidi(devices);
    if(source==='midi'&&devices.length&&interrupted==='disconnected'&&view==='play'){
      interrupted='';
      updateButtons();
      $('.rp-cue').innerHTML=cue(t.tip,readyMessage());
    }
  });
  function strategy(){
    if(study?.position)return positionLabel(study);
    if(stage==='independent' && !assisted)return t.test;
    if(stage==='reduced')return t.reduce;
    if(stage==='independent')return t.assisted;
    return info().tip;
  }
  const clock=()=>clockFor(study,bpm);
  const player=createPlayer({onBeat,onInput,onEnd:complete,onInterrupt:interrupt,onListenEnd:endListen});
  const $=s=>panel.querySelector(s);
  function paint() {
    if (view==='prepare'){
      const preview=$('.rp-fragment');
      if (!preview.clientWidth) return;
      if (tune!=null) {
        const score=renderScore(preview,model(),{size:12,wide:false,lang,noteName,aid:guideFor(level)});
        preview.style.height=Math.ceil(score.rowHeight)+2+'px';
      } else renderConcept(preview,all.find(c=>c.level===level).id,{lang,help:true});
      return;
    }
    if (view==='map')return renderConcept($('.rp-fragment'),all.find(c=>c.level===level).id,{lang,help:false,compact:innerHeight<700||innerWidth<620});
    if (view==='concept')return renderConcept($('.rp-fragment'),concept.id,{lang,help});
    const node=$('[data-paper]');
    if(!node || !node.clientWidth)return;
    const c=example || study;
    if(!c)return;
    const isPlayer=view==='play';
    scoreView=renderScore(node,c,{...settings,lang,noteName,aid:isPlayer?guide:'none',
      ...(view==='result'?{size:10,wide:false}:{}), ...(view==='result' && result?.scores?.focusBar!=null?{mark:result.scores.focusBar}:{})});
    const sheet=node.firstElementChild;
    const narrow=innerHeight<=500&&innerWidth>innerHeight;
    node.style.removeProperty('--sheet-limit');
    if(sheet){
      const h=sheet.getBoundingClientRect().height;
      const row=scoreView.rowHeight;
      if(isPlayer && narrow && h>node.clientHeight && row<=node.clientHeight){
        node.style.setProperty('--sheet-limit',Math.ceil(row*Math.floor(node.clientHeight/row))+2+'px');
      }else if(view==='result'){
        node.style.setProperty('--sheet-limit',Math.ceil(narrow?row:Math.min(h,innerHeight*.38))+2+'px');
      }
    }
    if(isPlayer && beat>0){
      if(player.playing && (assisted||stage!=='independent'))scoreView.highlight(beat);
      else scoreView.follow(beat);
    }
    if(view==='result' && result.scores?.focusBar!=null)scoreView.showBar(result.scores.focusBar);
  }
  let lastWidth=0, lastHeight=0;
  const observer=new ResizeObserver(([e])=>{
    const w=Math.round(e.contentRect.width);
    if(!w||(w===lastWidth && lastHeight===innerHeight))return;
    lastHeight=innerHeight;
    lastWidth=w;
    settings=layout();
    paint();
  });
  function header(name,back='close',right=''){
    const label=back==='map'?t.map:back==='session'?t.session:t.back;
    const link=back==='close'?'':button(back,'‹ '+label,'rp-back');
    return `<header class="rp-header">${link}<h1>${esc(name)}</h1>${right}
      <button type="button" class="rp-exit" data-rp="exit">${icon('close')}${esc(t.leave)}</button>
    </header>`;
  }
  const paper=()=>'<div data-paper class="rp-sheet"></div>';
  function updateMidi(devices){
    const status=$('.rp-midi [role=status]');
    if(!status)return;
    status.textContent=devices.length?t.midiOnline+' · '+devices.join(', '):t.midiOffline;
    status.title=status.textContent;
    const warning=$('[data-midi-warning]');
    if(warning)warning.hidden=!!devices.length;
  }
  let acceptAfter=0;
  function show(screen,body) {
    example=null;
    view=screen;
    if(screen==='result'||screen==='more')acceptAfter=performance.now()+400;
    panel.dataset.screen=screen;
    panel.dataset.chapter=String(Math.floor((level-1)/4));
    panel.innerHTML=body;
    const heading=$('.rp-header h1');
    if(['prepare','options','play','more','questions','result'].includes(screen)){
      const step=screen==='play'?(study.position?t.practice+' '+study.position+'/3':t[stage]):heading.textContent;
      heading.className='rp-trail';
      heading.innerHTML='<span>'+esc(t.level+' '+level)+'</span><span aria-hidden="true"> › </span><span aria-current="page">'+esc(step)+'</span>';
      if(screen==='play' && (study.position||study.seed<0)){
        const caption=study.position?positionLabel(study):tuneTitle(study.seed,lang);
        $('.rp-play-goal b').textContent=caption;
        $('.rp-cue b').textContent=caption;
      }
    }
    if(source==='midi' && ['map','prepare','play'].includes(screen)){
      const title=$('.rp-header h1');
      const group=document.createElement('div');
      group.className='rp-heading';
      title.replaceWith(group);
      group.append(title);
      group.insertAdjacentHTML('beforeend','<div class="rp-midi">'+midiIndicatorMarkup()+'<span role="status"></span></div>');
      updateMidi(connectedDevices());
    }
    // Anchor the main action in one place, even when the content scrolls.
    const primary=$('main .rp-primary');
    if(primary){
      const dock=document.createElement('footer');
      dock.className='rp-dock';
      const secondary=$('main .rp-link:not([data-rp=locate]),main [data-rp=working],main [data-rp=hint],main [data-rp=map]');
      if(secondary)dock.append(secondary);
      if(source==='midi' && ['map','prepare','result','more'].includes(screen)){
        const hint=document.createElement('span');
        hint.className='rp-midi-next';
        hint.textContent=t.midiNext;
        primary.append(hint);
      }
      dock.append(primary);
      panel.append(dock);
      for(const row of panel.querySelectorAll('.rp-actions:empty'))row.remove();
    }
    panel.scrollTop=0;
    $('.rp-main')?.scrollTo(0,0);
    panel.focus({preventScroll:true});
  }
  function select(l,v){
    chosen=true;
    level=l;variant=v||stats().nextVariant;
    tune=chooseTune();checkSetup=false;
    settings=layout();
  }
  function positionLabel(item){
    return Object.values(item.windows).map(notes=>notes.map(noteName).join('–')).join(' / ');
  }
  function positionSeries(){
    return tunesFor(level,lang).filter(item=>item.position).map(item=>tuneStudy(item.seed));
  }
  function levelRow(n,progress){
    const item=lesson(n,lang);
    const label=current?.readingResume && current.readingPath.level===n?t.resume:t.practise;
    const mark=progress.confirmed?'✓':progress.successes?progress.successes+'/3':'';
    return `<div class="rp-level-row">
      <button type="button" class="rp-level-info" data-rp="level:${n}" aria-pressed="${n===level}" aria-controls="rp-detail">
        <i>${n}</i><span>${esc(item.title)}${mark?` <b>${mark}</b>`:''}<small>${esc(item.objective)}</small></span>
      </button>
      ${button('practise:'+n,label,'rp-practise',`aria-label="${esc(label+' · '+t.level+' '+n+' · '+item.title)}"`)}
    </div>`;
  }
  function map(){
    if(view==='play')acceptAfter=performance.now()+400;
    if(player.playing){
      if(!player.listening){assisted=true;checkpoint(true);}
      player.stop();
    }
    preferMidi();
    startReading();
    const resume=current?.readingResume && current.readingPath.level===level;
    const series=positionSeries();
    const history=attempts();
    const seen=new Set(history.filter(a=>!a.discarded&&a.source===source).map(a=>a.seed));
    const next=series.find(item=>!seen.has(item.seed));
    const suitable=next&&(source!=='touch'||canTouch(next));
    const chapter=Math.floor((level-1)/4);
    const progress=Array.from({length:20},(_,i)=>progressFor(history,i+1,source,bpm));
    const s=progress[level-1], l=info(), has=history.some(a=>a.level===level&&a.source===source&&!a.discarded);
    const list=Array.from({length:4},(_,j)=>chapter*4+j+1);
    const anotherDay=needsAnotherDay(history,level,source,s.evidenceBpm||bpm,localDate());
    const ready=has && (s.successes>0 || !suitable);
    const proceed=s.confirmed && level<20 && (source!=='touch'||canTouch(sample(level+1)));
    const main=resume?button('resume',t.resume,'rp-primary'):
      proceed?button('advance',t.level+' '+(level+1)+' ›','rp-primary'):
      ready?button('checkLevel',anotherDay?t.tryAgain:t.checkLevel,'rp-primary'):
      button(suitable?'position:'+next.seed:'begin:guided',t.openExercise,'rp-primary');
    const summary=!resume&&!proceed&&!ready&&suitable
      ?`<small class="rp-exercise-info">${next.bars.length} ${esc(t.bars.toLowerCase())} · ${bpm} bpm · ${playTime(next)}</small>` : '';
    show('map',header(t.path+' · '+progress.filter(p=>p.confirmed).length+'/20',current?'session':'close',button('concepts',t.concepts))+
      `<main class="rp-main">${!current?'<div class="rp-line">'+button('locate',t.locate,'rp-link')+'</div>':''}
      <nav class="rp-chapters">${[1,5,9,13,17].map((n,i)=>`<button type="button" data-rp="level:${n}" aria-pressed="${i===chapter}"><span>${n}–${n+3}</span><b>${esc(lesson(n,lang).chapter)}</b></button>`).join('')}</nav>
      <div class="rp-grid"><article><div class="rp-line"><h2>${esc(l.chapter)}</h2>${pill(list.filter(n=>progress[n-1].confirmed).length+'/4')}</div>
      <div class="rp-list">${list.map(n=>levelRow(n,progress[n-1])).join('')}</div></article>
      <article class="rp-detail" id="rp-detail"><div class="rp-line"><span class="rp-eyebrow">${t.level} ${level}</span>${pill(s.confirmed?t.confirmed:resume||has?t.inProgress:t.notStarted)}</div>
      <div><h2>${esc(l.title)}</h2>${summary}</div><p>${esc(l.objective)}</p>
      <div class="rp-fragment"></div>
      ${series.length?'<div class="rp-series">'+series.map(item=>button('position:'+item.seed,(seen.has(item.seed)?'✓ ':'')+positionLabel(item),'', 'aria-label="'+esc(tuneTitle(item.seed,lang)+' · '+positionLabel(item)+(seen.has(item.seed)?' · '+t.completed:''))+'"')).join('')+'</div>':''}
      ${meter(t,s,bpm,anotherDay)}${series.length?'':'<div class="rp-map-tip">'+tip(t.tip,l.tip)+'</div>'}
      ${button('prepare',t.choosePiece,'rp-link')}
      ${!ready&&!resume&&!proceed?button('checkLevel',t.checkLevel,'rp-check-link'):''}
      ${main}
      </article></div></main>`);
    // A concept illustration is never one of the learner's assessment items.
    paint();
  }
  function chooseConcept(id){
    if(!id) {
      show('concepts',header(t.concepts,'map')+`<main class="rp-main"><div class="rp-grid rp-concept-list">${all.map(c=>`<button type="button" data-rp="concept:${esc(c.id)}"><i>${c.level}</i>${esc(c.title)}<b>›</b></button>`).join('')}</div></main>`);
      return;
    }
    concept=all.find(c=>c.id===id);
    show('concept',header(t.concepts,'concepts')+`<main class="rp-main"><span class="rp-eyebrow">${t.level} ${concept.level}</span><h2>${esc(concept.title)}</h2>
      <p>${esc(concept.goal)}</p><div class="rp-fragment rp-large"></div>${help?tip(t.tip,concept.tip):''}
      <div class="rp-actions">${button('hint',help?t.hide:t.show)}${button('try:'+concept.level,t.try,'rp-primary')}</div></main>`);
    paint();
  }
  function placement(){
    if(probe===testLevels.length) return recommend(9);
    const l=testLevels[probe];
    const ex=generateStudy(l,randomSeed());
    previewed.add(ex.fingerprint);
    show('placement',header(t.locate,'map')+`<main class="rp-main"><span class="rp-eyebrow">${probe+1} / 4</span><p>${t.starting}</p>${paper()}<h2>${t.probe}</h2><div class="rp-actions">${button('found',t.yes,'rp-primary')}${button('working',t.notYet)}</div></main>`);
    example=ex;paint();
  }
  function recommend(n){
    select(n);
    show('recommend',header(t.locate,'map')+`<main class="rp-main"><article><span class="rp-eyebrow">${t.recommend}</span><h2>${esc(title())}</h2><p>${t.reason}</p>${tip(t.goal,info().goal)}${button('prepare',t.try,'rp-primary')}${button('map',t.choose)}</article></main>`);
  }
  function playTime(ex){
    const sec=Math.round(clockFor(ex,bpm).duration/1000);
    return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  }
  function prepare(){
    preferMidi();
    const ex=model(), l=info();
    const music=tunesFor(level,lang);
    const plays=new Map();
    for(const a of attempts())if(a.seed<0 && !a.discarded)plays.set(a.seed,(plays.get(a.seed)||0)+1);
    const variants=variantsFor(level);
    const playable=canTouch(ex);
    const needsPiano=variants.some(v=>!canTouch(sample(level,v)));
    if(!playable&&source==='touch')source='manual';
    const pos=Object.entries(ex.windows).map(([hand,notes])=>`<div><b>${t[hand]}</b> ${notes.map(noteName).join(' – ')}</div>`).join('');
    show('prepare',header(innerHeight<=500?t.setup+' · '+playTime(ex):t.setup,'map',button('options',t.options))+
      `<main class="rp-main"><div class="rp-line rp-intro"><h2>${esc(l.title)}</h2><span class="rp-eyebrow">${t.level} ${level} · ${ex.meter} · ${ex.bars.length} ${t.bars.toLowerCase()} · <span data-duration>${playTime(ex)}</span></span></div>
      <div class="rp-grid"><article class="rp-position">
      ${music.length?`<label class="rp-music">${t.music}<select data-tune>
        <option value="" ${tune==null?'selected':''}>${t.sight}</option>
        ${music.map(item=>`<option value="${item.seed}" ${item.seed===tune?'selected':''}>${esc(item.title)}${plays.has(item.seed)?' · '+plays.get(item.seed)+'×':''}</option>`).join('')}
      </select></label>`:''}<h3>${t.hands}</h3><div class="rp-window">${pos}</div>
      ${ex.moves.length?`<b>${t.shift} ${ex.moves[0].to.map(noteName).join(' – ')}</b>`:''}
      ${keyboard(ex,lang)}
      ${tip(t.tip,ex.position?positionLabel(ex):l.tip)}<div class="rp-fragment"></div></article>
      <article>${tip(t.goal,tune==null?l.goal:t.guidedMusic)}
      ${variants.length>1?`<label class="rp-variant">${t.preset}<select data-variant>${variants.map(v=>`<option value="${v}" ${v===variant?'selected':''}>${esc(variantTitle(level,lang,v))}</option>`).join('')}</select></label>`:''}
      <div class="rp-line rp-tempo"><b>${t.tempo}</b>${button('minus','−','',`aria-label="${t.slow}"`)}<label class="rp-bpm">${ex.meter==='6/8'?'♩.':'♩'} = <input type="number" aria-label="${t.tempo}" min="30" max="160" value="${bpm}" data-tempo></label>${button('plus','+','',`aria-label="${t.fast}"`)}</div>
      <div class="rp-choices">${['manual','midi',...(playable?['touch']:[])].map(mode=>choice('source:'+mode,t[mode],source===mode)).join('')}</div>
      <small>${source==='touch'&&needsPiano?t.completeOnPiano:playable?t.separate:t.limited}</small>
      ${source==='midi'?'<div data-midi-warning>'+tip(t.connect,t.disconnected)+'</div>':''}
      <div class="rp-steps">${stageOrder.map((p,j)=>`<b>${j+1} · ${t[p]}</b>`).join('')}</div>
      ${button('begin:guided',t.start,checkSetup?'rp-link':'rp-primary')}${button('begin:independent',t.independent,checkSetup?'rp-primary':'rp-link')}</article></div></main>`);
    paint();
  }
  function options(){
    show('options',header(t.options,'prepare')+`<main class="rp-main">${paper()}
      <article><h3>${t.size}</h3><div class="rp-choices">${[10,12,14].map((n,i)=>choice('size:'+n,[t.standard,t.comfortable,t.large][i],n===settings.size)).join('')}</div>
      <h3>${t.spacing}</h3><div class="rp-choices">${choice('wide:0',t.standard,!settings.wide)}${choice('wide:1',t.wide,settings.wide)}</div>
      ${button('prepare',t.done,'rp-primary')}</article></main>`);
    example=model();previewed.add(example.fingerprint);paint();
  }

  function archive(active,fields={}){
    const paths=[...pieces,study].filter(Boolean);
    const fingerprints=[...new Set(paths.map(p=>p.fingerprint))];
    if(!fingerprints.length)return;
    const a={id:uid(),...active.readingPath,bpm:active.bpm,day:localDate(),phase:stage,
      ...(paths[0].barOffset==null?{seed:paths[0].seed}:{}),
      eligible:false,passed:false,fingerprint:fingerprints[0],fingerprints,...fields};
    recordAttempt(active,a);
    delete active.readingResume;
    save();
    return a;
  }
  function checkpoint(started=false) {
    if(!current||!study||study.barOffset!=null)return;
    current.readingResume={seed:study.seed,phase:stage,aid:guide,seen:true,started,assisted,beat:Math.max(0,beat)};
    save();
  }
  function startGuided(){
    const played=new Set(attempts().filter(a=>!a.discarded&&a.source===source).map(a=>a.seed));
    const first=positionSeries().find(item=>!played.has(item.seed));
    return first?startPosition(first.seed):beginPractice('guided');
  }
  function startPosition(seed){
    const item=positionSeries().find(item=>item.seed===seed);
    if(!item)return;
    tune=seed;variant=item.variant;checkSetup=false;chosen=true;
    return beginPractice('guided');
  }
  async function beginPractice(phase){
    preferMidi();
    if(source==='touch'&&!canTouch(model()))return prepare();
    if(source==='midi'){
      try{await initMidi();}catch { /* The disconnected message offers alternatives. */ }
      if(!connectedDevices().length){prepare();return;}
    }
    // A named melody is a guided model. Let the student see the new
    // positions before switching to an unfamiliar, unassisted check.
    if (phase==='independent' && tune!=null) {
      const prior=model();
      tune=null;checkSetup=true;
      const next=model();
      if(JSON.stringify(prior.windows)!==JSON.stringify(next.windows) || prior.moves.length || next.moves.length || prior.bars.length!==next.bars.length) return prepare();
    }
    if(current?.readingResume){
      if(!study||study.seed!==current.readingResume.seed){
        const state=current.readingResume, pin=current.readingPath;
        study=state.seed<0?tuneStudy(state.seed):generateStudy(pin.level,state.seed,{variant:pin.variant});
        stage=state.phase;
      }
      drop();
    }
    chosen=true;
    const config={...pin(),bpm,...studySettings(model())};
    if(!current) {
      current=await begin(config);
      if(!current)return close('session');
    } else {
      current.bpm=bpm;current.readingPath=pin();
      current.hand=config.hand;current.target=config.target;
    }
    startReading();
    fresh(phase);
  }
  function fresh(phase,continuing=false){
    if(!continuing){
      evals=[];pieces=[];
      preferMidi();
      current.readingPath.source=source;
    }
    const seen=new Set([...attempts().flatMap(a=>a.fingerprints||[a.fingerprint]),...previewed]);
    const named=phase!=='independent' && tune!=null;
    if (phase==='independent') {
      for (const item of tunesFor(level)) seen.add(tuneStudy(item.seed).fingerprint);
    }
    const pick=named ? {study:tuneStudy(tune),fresh:true} : pickStudy(level,variant,seen,randomSeed(),phase==='independent');
    study=pick.study;stage=phase;beat=0;result=null;answers=[];
    previewed.add(study.fingerprint);
    guide=phase==='guided'?guideFor(level):phase==='reduced'?'start':'none';
    assisted=phase!=='independent'||!pick.fresh;
    interrupted=pick.fresh?'':'freshUnavailable';
    checkpoint();
    playScreen();
  }
  function playScreen(){
    const independent=stage==='independent'&&!assisted;
    const touch=source==='touch', active=player.playing;
    const aids=['focus','names','pulse','intervals','none'];
    const extra=stage==='reduced'&&guide==='start'?'start':null;
    const caption=interrupted?t[interrupted]:readyMessage();
    panel.dataset.input=source;
    const name=study.position?positionLabel(study):tuneTitle(study.seed,lang);
    show('play',header(t.level+' '+level+' · '+(name||t[stage]),'map',button('stop',active?t.stop:name?t.choosePiece:t.new))+
      `<div class="rp-controls">
      <button type="button" class="rp-primary" data-rp="play"><span aria-hidden="true"></span><b></b></button>
      ${!independent?button('listen',t.listen,'rp-listen'):''}
      <button type="button" data-rp="metro" aria-pressed="${metronome}">${esc(t.click)} <span>${bpm} bpm</span></button>
      ${independent?button('help',t.ask):`<label class="rp-aids"><span>${t.help}</span><select data-aid aria-label="${t.help}">${[...(extra?[extra]:[]),...aids].map(a=>`<option value="${a}" ${a===guide?'selected':''}>${esc(t[a==='start'?'startNote':a])}</option>`).join('')}</select></label>`}
      <strong class="rp-beat" aria-live="off">${study.meter}</strong></div>
      <div class="rp-play-goal">${tip(t.goal,study.position?variantTitle(level,lang,variant)+' · '+positionLabel(study):info().goal,'flag')}</div>
      ${paper()}
      ${touch?keyboard(study,lang,!independent&&guide==='names'):''}
      <div class="rp-cue" ${interrupted==='audioError'?'role="alert"':''}>${cue(independent?t.check:t.tip,caption)}</div>
      <footer class="rp-line"><small>${t[source]} · ${study.bars.length} ${t.bars.toLowerCase()}</small><small>${esc(variantTitle(level,lang,variant))}</small></footer>`);
    paint();
    updateButtons();
  }
  function updateButtons(){
    const active=player.playing;
    const listen=$('[data-rp=listen]');
    if (listen) {
      listen.disabled=active&&!player.listening;
      listen.textContent=player.listening?t.stop:t.listen;
      listen.setAttribute('aria-pressed', String(player.listening));
    }
    $('[data-rp=play]').disabled=player.listening;
    const running=active&&!player.listening;
    $('[data-rp=play] b').textContent=running?t.pause:interrupted && interrupted!=='freshUnavailable'?t.restart:t.startReading;
    $('[data-rp=play]').classList.toggle('is-playing',running);
    $('[data-rp=stop]').disabled=player.listening;
    $('[data-rp=stop]').textContent=active&&!player.listening?t.stop:study.seed<0?t.choosePiece:t.new;
    $('[data-rp=metro]').disabled=active;

  }
  function endListen(reason){
    if (!panel.open || view!=='play') return;
    scoreView.clear();scoreView.showBar(0);
    $('.rp-beat').textContent=study.meter;
    $('.rp-cue').innerHTML=reason?cue(t.listen,t.listenError):cue(t.tip,interrupted?t[interrupted]:readyMessage());
    updateButtons();
  }
  let cancelVoiceLoad=null;
  async function listen(){
    if (player.listening) { player.stop();return endListen(); }
    if (player.playing || (stage==='independent'&&!assisted)) return;
    startReading();
    scoreView.clear();scoreView.showBar(0);
    const button=$('[data-rp=listen]');
    button.disabled=true;
    button.textContent='…';
    // Exit must stay usable while the piano samples are loading.
    const cancelled=new Promise(resolve=>{cancelVoiceLoad=resolve;});
    let voice;
    try { voice=await Promise.race([prepareGrand(study),cancelled]); }
    catch { if(button.isConnected && !leaving)endListen('unavailable');return; }
    finally { cancelVoiceLoad=null; }
    if (!button.isConnected || leaving || !button.disabled) return;
    if (document.hidden) return endListen();
    if (!player.listen(study,bpm,voice)) return endListen('unavailable');
    updateButtons();
  }
  function startsOnBeat(){
    return study.bars[0].events.some(e=>e.at===0&&e.notes.length&&!e.tieIn);
  }
  function readyMessage(){
    if(source==='midi')return startsOnBeat()?t.midiStart:t.midiCount;
    return t.readyPlay.replace('{n}',clock().count);
  }
  let timing=false, lastInput='', inputBeat=0;
  function guidedPitch(pos){
    if(guide!=='names'||(!assisted&&stage==='independent'))return;
    for(const bar of study.bars){
      if(pos<bar.beats){
        const notes=bar.events.filter(e=>!e.tieIn&&e.at<=pos&&pos<e.at+e.dur).flatMap(e=>e.notes);
        return notes.length===1?notes[0]:null;
      }
      pos-=bar.beats;
    }
  }
  function onInput(key,pos){
    if(guide!=='names'||(stage==='independent'&&!assisted))return;
    inputBeat=Math.max(0,pos);
    const expected=guidedPitch(inputBeat);
    const pitch=expected&&pitchToMidi(expected)===key?expected:
      ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][key%12]+(Math.floor(key/12)-1);
    lastInput=t.playedKey+' '+noteName(pitch);
    if(timing)showCue(beat);
  }
  function showCue(pos){
    const expected=guidedPitch(pos);
    const detail=[expected&&t.playKey+' '+noteName(expected),expected&&Math.floor(inputBeat)===Math.floor(pos)&&lastInput].filter(Boolean).join(' · ');
    const node=$('.rp-cue span');
    const text=detail||strategy();
    if(node.textContent!==text)node.textContent=text;
  }
  function onBeat(pos,count,c){
    if(!panel.open||view!=='play')return;
    if(pos<0){
      const counter=$('.rp-beat'), text=count?String(count):'…';
      if(counter.textContent===text)return;
      counter.textContent=text;
      const first=guidedPitch(0);
      const detail=t.countWait.replace('{n}',c.count)+(first?' '+t.startNote+' · '+noteName(first):'');
      if($('.rp-cue span').textContent!==detail)$('.rp-cue span').textContent=detail;
      return;
    }
    if(player.listening) { scoreView.highlight(pos);return; }
    if (!timing) {
      timing=true;
      $('.rp-cue b').textContent=t.keepPlaying;
    }
    if(beat===0 || Math.floor(pos*2)!==Math.floor(beat*2))showCue(pos);
    beat=Math.min(pos,study.beats);
    if(current?.readingResume)current.readingResume.beat=beat;
    const independent=stage==='independent'&&!assisted;
    const counter=$('.rp-beat');
    const text=independent?study.meter:String(1+Math.floor(pos/c.unit+c.pickup)%c.perBar);
    if(pos<study.beats && counter.textContent!==text)counter.textContent=text;
    if(independent)scoreView.follow(beat);
    else scoreView.highlight(beat);
  }
  function run(firstKey, timestamp){
    if(player.playing)return interrupt('paused',true);
    if(preferMidi())playScreen();
    startReading();
    if(source==='midi'&&!connectedDevices().length)return interrupt('disconnected');
    if(interrupted && interrupted!=='freshUnavailable')interrupted='';
    beat=0;scoreView.clear();scoreView.showBar(0);timing=false;
    lastInput='';
    $('.rp-cue').removeAttribute('role');
    $('.rp-cue').innerHTML=cue(t.countInPlay,t.countWait.replace('{n}',clock().count));
    checkpoint(true);
    player.play(study,bpm,source,metronome,firstKey,timestamp);
    updateButtons();
  }
  function interrupt(reason,manual=false){
    player.stop();assisted=true;interrupted=reason;
    checkpoint();
    if(manual||reason==='audioError'){pausedByUser=true;syncPractice();}
    playScreen();
  }
  function complete(events){
    const eligible=stage==='independent'&&!assisted;
    if(source==='manual'){
      result={eligible};
      if(eligible)questions();
      else finish(false);
      return;
    }
    if(!events.length){
      interrupt('empty');return;
    }
    const performance=evaluatePerformance(study,{bpm,events,completed:true,click:metronome});
    const scores=combinePerformances([...evals,performance]);
    if(eligible&&!scores.sufficient&&evals.length<7){
      evals.push(performance);pieces.push(study);
      show('more',header(t.check,'map')+`<main class="rp-main"><article><h2>${t.remaining}</h2><p>${t.notes} · ${scores.total} / 16</p>${button('more',t.continue,'rp-primary')}</article></main>`);
      return;
    }
    result={scores,eligible:eligible&&scores.sufficient};
    if(eligible&&(scores.needsReview||study.moves.length))questions();
    else finish(scores.passed);
  }
  function questions(){
    const prompts=source==='manual'?[t.question1,t.question2,t.question3]:[];
    if(result.scores?.needsReview)prompts.push(t.hold);
    if(study.moves.length)prompts.push(t.comfort);
    show('questions',header(t.manualResult,'map')+`<main class="rp-main"><span class="rp-eyebrow">${esc(title())} · ${bpm} bpm</span>
      ${tip(t.goal,info().goal)}
      ${prompts.map((q,j)=>`<article><h3>${esc(q)}</h3><div class="rp-choices">${['yes','sometimes','notYet'].map(o=>choice('answer:'+j+':'+o,t[o],answers[j]===o)).join('')}</div></article>`).join('')}
      ${button('grade',t.save,'rp-primary',prompts.every((_,i)=>answers[i])?'':'disabled')}</main>`);
  }
  function finish(ok){
    const eligible=result.eligible, scores=result.scores;
    const passed=eligible&&ok;
    const event=archive(current,{passed,eligible,...(scores?{scores:compactScores(scores)}:{}),
      ...(source==='manual'&&answers.length?{answers:answers.slice(0,3)}:{})});
    result={...result,passed,event};
    const s=stats(),ix=stageOrder.indexOf(stage);
    const complete=stage==='independent'&&eligible;
    const anotherDay=needsAnotherDay(attempts(),level,source,s.evidenceBpm||bpm,localDate());
    const confirmed=passed&&s.confirmed;
    const advance=confirmed&&level<20&&(source!=='touch'||canTouch(sample(level+1)));
    const msg=complete?(passed?confirmed?'✓ '+t.levelPassed:t.readPassed:t.retry):t.practiceOnly;
    const done=new Set(attempts().filter(a=>!a.discarded&&a.source===source).map(a=>a.seed));
    const nextPosition=study.position&&study.barOffset==null&&stage==='guided'?positionSeries().find(item=>!done.has(item.seed)):null;
    const detail=nextPosition?positionLabel(nextPosition):!complete?(stage==='guided'?t.reduce:stage==='reduced'?t.test:t.assisted):!passed?info().tip:
      advance?t.level+' '+(level+1)+' · '+lesson(level+1,lang).title:s.confirmed?t.confirmedText:s.missingVariant?variantTitle(level,lang,s.missingVariant):anotherDay?'':t.more;
    const bar=scores?.focusBar;
    const focusStudy=pieces[scores?.focusStudy]||study;
    const first=focusStudy.firstBarNumber??(clockFor(focusStudy,bpm).pickup?0:1);
    show('result',header(t.evaluation,'map')+
      `<main class="rp-main"><div class="rp-line"><span class="rp-eyebrow">${esc(title())}</span>${pill(t[source]+' · '+bpm+' bpm')}</div>
      <div class="rp-grid"><article><h2>${esc(msg)}</h2>${study.seed<0 && study.barOffset==null?`<strong>${esc(tuneTitle(study.seed,lang))} · ${attempts().filter(a=>!a.discarded&&a.seed===study.seed).length}×</strong>`:''}${scores?`<div class="rp-metrics">${[[scores.correct+'/'+scores.total,t.notes],[scores.onTime+'/'+scores.groups,t.timing],...(scores.targets?[[scores.targetsHit+'/'+scores.targets,t.targets]]:[])].map(([v,k])=>`<div><b>${v}</b><small>${esc(k)}</small></div>`).join('')}</div>
      <p>${t.extra} · ${scores.extras} &nbsp; ${t.continuity} · ${scores.continuous?t.yes:t.no}</p>`:`<p>${esc(info().goal)}</p>`}
      ${bar!=null?`<strong>${t.reviewBar} · ${bar+first} ${scores.lateBars?.includes(bar)?t.late:''}</strong>`:''}
      ${paper()}</article>
      <article>${complete?meter(t,s,bpm,anotherDay):`<div class="rp-step-done"><span>✓ ${t.completed}</span><b>${esc(t[stage==='independent'?'practice':stage])}</b></div>`}${detail?tip(t.next,detail):''}
      ${nextPosition?button('position:'+nextPosition.seed,t.next+' · '+nextPosition.position+'/3','rp-primary'):ix<2?button('next:'+stageOrder[ix+1],t[stageOrder[ix+1]],'rp-primary'):
        advance?button('advance',t.level+' '+(level+1)+' ›','rp-primary'):button('checkLevel',anotherDay?t.tryAgain:t.checkLevel,'rp-primary')}
      <div class="rp-result-actions">
      ${s.canAdvance&&!s.confirmed&&passed&&level<20?button('previewLevel',t.nextLevel):''}
      ${ix<2?button('checkLevel',t.checkLevel):''}
      ${bar!=null?button('drill',t.drill):''}
      ${button('next:guided',t.review)}</div>${button('finish',t.finish,'rp-link')}</article></div></main>`);
    example=focusStudy;paint();
    evals=[];pieces=[];
  }
  function drop(){
    player.stop();
    if(current?.readingResume && study)archive(current,{discarded:true});
    evals=[];pieces=[];study=null;
  }
  function askToLeave(){
    if(leaving)return;
    if(!current)return close();
    const wasPlaying=player.playing&&!player.listening;
    const wasPaused=pausedByUser;
    if(wasPlaying)interrupt('paused',true);
    else {
      if(player.listening || cancelVoiceLoad){
        cancelVoiceLoad?.();
        player.stop();
        endListen();
      }
      pause();
    }
    leaving=true;
    const multiple=data().active?.blocks.length>1;
    const pending=view==='questions'||view==='more';
    const prompt=document.createElement('dialog');
    prompt.className='rp-leave';
    prompt.setAttribute('aria-labelledby','rp-leave-title');
    prompt.setAttribute('aria-describedby','rp-leave-hint');
    prompt.innerHTML=`<h2 id="rp-leave-title">${esc(t.leaveTitle)}</h2>
      <p id="rp-leave-hint">${esc(pending?t.unfinished:t.leaveHint)}</p>
      ${button('later',t.later,'rp-primary')}
      ${button(multiple?'session':'finish',multiple?t.goSession:t.finish)}
      ${button('stay',t.stay,'rp-back')}`;
    prompt.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();stay();});
    panel.append(prompt);
    prompt.showModal();
    function stay(){
      prompt.close();
      prompt.remove();
      leaving=false;
      if(!wasPlaying && !wasPaused)syncPractice();
      updateMidi(connectedDevices());
      acceptAfter=performance.now()+400;
      $('[data-rp=exit]').focus({preventScroll:true});
    }
    prompt.querySelector('[data-rp=stay]').addEventListener('click',e=>{e.stopPropagation();stay();});
  }
  function close(dest='close'){
    if(player.playing&&!player.listening){assisted=true;checkpoint(true);}
    if(current)pause();
    if(!panel.open)return;
    $('.rp-leave')?.close();
    panel.close();panel.remove();observer.disconnect();stopMidiStatus();stopKeys();stopPedal();player.destroy();document.removeEventListener('visibilitychange',hidden);
    return exit(dest==='finish',dest==='later');
  }
  // Count visible study time before the first exercise without creating an empty session.
  let pendingMs=0, pendingSince=null, pausedByUser=false;
  function startReading(){
    pausedByUser=false;
    syncPractice();
  }
  function syncPractice(){
    const now=Math.round(performance.now());
    if(pendingSince!=null){
      pendingMs+=Math.max(0,now-pendingSince);
      pendingSince=null;
    }
    if(!panel.open||document.hidden||pausedByUser||leaving){
      if(current)pause();
    }else if(current){
      resume(pendingMs);
      pendingMs=0;
    }else pendingSince=now;
  }
  const hidden=()=>{
    syncPractice();
    if(!document.hidden||!player.playing)return;
    if(player.listening){player.stop();endListen();}
    else interrupt('backgrounded');
  };
  async function action(value) {
    const [key,id,val]=value.split(':');
    switch(key){
      case 'exit':return askToLeave();
      case 'later':case 'session':case 'finish':return close(key);
      case 'level':select(Number(id));return map();
      case 'map':return map();
      case 'practise':{
        const target=Number(id);
        if(current?.readingResume && current.readingPath.level===target)return restore();
        if(target!==level)select(target);
        return startGuided();
      }
      case 'position':return startPosition(Number(id));
      case 'resume':return restore();
      case 'prepare':return prepare();
      case 'locate':probe=0;return placement();
      case 'found':probe++;return placement();
      case 'working':return recommend(testLevels[probe]);
      case 'try':select(Number(id));return prepare();
      case 'concepts':return chooseConcept();
      case 'concept':help=true;return chooseConcept(id);
      case 'hint':help=!help;return chooseConcept(concept.id);
      case 'options':return options();
      case 'size':case 'wide':
        settings[key]=key==='wide'?id==='1':+id;
        try{localStorage.setItem(layoutKey(),JSON.stringify(settings));}catch { /* Use session-only preferences. */ }
        return options();
      case 'plus':case 'minus':chosen=true;bpm=number(bpm+(key==='plus'?4:-4),30,160);return prepare();
      case 'source':
        sourceChosen=true;
        if (source!==id && !chosen) {
          const suggested=recommendReading(data(),id);
          source=id;level=suggested.level;variant=suggested.variant;bpm=suggested.bpm;
          tune=chooseTune();checkSetup=false;settings=layout();
        } else source=id;
        if(id==='midi')try{await initMidi();}catch { /* Manual tracking stays available. */ }
        return prepare();
      case 'begin':return beginPractice(id);
      case 'play':return run();
      case 'listen':return listen();
      case 'metro':metronome=!metronome;return playScreen();
      case 'help':assisted=true;guide=guideFor(level);checkpoint(player.playing);return playScreen();
      case 'stop':{
        const changeMusic=!player.playing && study.seed<0;
        if(player.playing)player.stop();
        if(changeMusic)return prepare();
        drop();
        return fresh(stage);
      }
      case 'more':return fresh(stage,true);
      case 'answer':{
        answers[Number(id)]=val;
        for(const btn of panel.querySelectorAll(`[data-rp^="answer:${id}:"]`))btn.setAttribute('aria-pressed',String(btn.dataset.rp===value));
        $('[data-rp=grade]').disabled=panel.querySelectorAll('article').length!==answers.filter(Boolean).length;
        return;
      }
      case 'grade':return finish(source==='manual'?gradeManual(answers.slice(0,3))&&answers.every(v=>v==='yes'):result.scores.passed&&answers.every(v=>v==='yes'));
      case 'next':
        if(id==='independent'&&tune!=null)return action('checkLevel');
        return fresh(id);
      case 'checkLevel':{
        const s=stats();
        variant=s.nextVariant;
        bpm=s.evidenceBpm||bpm;
        tune=null;
        checkSetup=true;
        return beginPractice('independent');
      }
      case 'previewLevel':select(Math.min(20,level+1));return map();
      case 'advance':{
        select(Math.min(20,level+1));
        return startGuided();
      }
      case 'drill':{
        const focus=example;
        if(!focus)return;
        const {drillStudy}=await import('./drill.js');
        study=drillStudy(focus,result.scores.focusBar);
        stage='guided';assisted=true;guide=guideFor(level);beat=0;interrupted='';
        playScreen();scoreView.showBar(study.targetBar);return;
      }
    }
  }
  // Subscribe after the player so the starting key is recorded exactly once.
  function midiAction(key,timestamp){
    if(source!=='midi'||busy||leaving||player.playing||document.hidden||!panel.open||
       !connectedDevices().length||performance.now()<acceptAfter)return;
    if(view==='play'){
      if(key!=null&&!startsOnBeat())return;
      run(key,timestamp);
    }else if(['map','prepare','result','more'].includes(view)){
      // Ignore the remaining keys of a chord during the screen transition.
      acceptAfter=performance.now()+350;
      $('.rp-dock .rp-primary')?.click();
    }
  }
  const stopKeys=onMidi('note',e=>midiAction(e.midi,isNative?performance.now():e.timestamp));
  let pedalDown=false;
  const stopPedal=onMidi('control',e=>{
    if(e.controller!==64)return;
    const pressed=e.value>=64;
    const rising=pressed&&!pedalDown;
    pedalDown=pressed;
    if(rising)midiAction();
  });
  panel.addEventListener('click',async e=>{
    const button=e.target.closest('button[data-rp]');
    if(!button)return;
    if(busy && button.dataset.rp==='exit' && cancelVoiceLoad)return askToLeave();
    if(busy)return;
    busy=true;
    try{await action(button.dataset.rp);}
    catch(error){console.error(error);const msg=document.createElement('div');msg.setAttribute('role','alert');msg.textContent=t.saveError;panel.prepend(msg);}
    finally{busy=false;}
  });
  panel.addEventListener('change',e=>{
    if(e.target.matches('[data-variant]')){select(level,e.target.value);prepare();}
    if(e.target.matches('[data-tune]')){
      const selected=tunesFor(level,lang).find(t=>String(t.seed)===e.target.value);
      chosen=true;tune=selected?.seed??null;
      if(selected)variant=selected.variant;
      checkSetup=false;prepare();
    }
    if(e.target.matches('[data-tempo]')){chosen=true;bpm=number(e.target.value,30,160);e.target.value=bpm;$('[data-duration]').textContent=playTime(model());if(innerHeight<=500)$('.rp-trail [aria-current]').textContent=t.setup+' · '+playTime(model());}
    if(e.target.matches('[data-aid]')){guide=e.target.value;assisted=true;checkpoint(player.playing);paint();}
  });
  panel.addEventListener('pointerdown',e=>{
    const key=e.target.closest('[data-pitch]');
    if(key){e.preventDefault();key.setPointerCapture(e.pointerId);player.press(key,e.pointerId,e.timeStamp);}
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(name,e=>player.release(e.pointerId,e.timeStamp));
  panel.addEventListener('cancel',e=>{
    e.preventDefault();
    if(leaving)return;
    if(view==='map'||view==='play')askToLeave();
    else map();
  });
  document.addEventListener('visibilitychange',hidden);
  panel.showModal();
  observer.observe(panel);
  function restore(){
    const state=current?.readingResume;
    if(!state)return map();
    ({level,variant}=current.readingPath);
    if(!sourceChosen)source=connectedDevices().length?'midi':current.readingPath.source;
    if(source==='touch'&&!canTouch(sample(level,variant)))source='manual';
    if(current.readingPath.source!==source){current.readingPath.source=source;save();}
    bpm=current.bpm;
    tune=tunesFor(level,lang).find(t=>t.seed===state.seed&&t.variant===variant)?.seed??null;
    study=tune==null?generateStudy(level,state.seed,{variant}):tuneStudy(tune);
    stage=state.phase;guide=state.aid;
    beat=state.beat;assisted=tune!=null||state.assisted||state.started;interrupted=state.started?'paused':'';
    previewed.add(study.fingerprint);
    playScreen();
  }
  if(current&&!current.readingResume&&stats().confirmed&&recommendation.level>level){
    select(recommendation.level,recommendation.variant);
  }
  map();
  void refreshMidi().catch(()=>{}); // Discovery may complete after the screen opens.
}
