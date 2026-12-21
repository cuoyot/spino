import { examplePrompt } from './example-prompts.js';
import { tuneGuidance } from './harmony-lessons.js';
import { recommendReading, studySettings } from './recommend.js';
import { generateStudy, pitchToMidi, variantsFor } from './studies.js';
import { phoneScore } from './notation-layout.js';
import { renderScore } from './notation.js';
import { lesson, concepts, renderConcept, variantTitle } from './lessons.js';
import { cueFor } from './lessons-terms.js';
import { readingCopy } from './copy.js';
import { readingAttempts, recordAttempt } from './records.js';
import { evaluatePerformance, combinePerformances, gradeManual, progressFor, needsAnotherDay } from './assessment.js';
import { guideFor, canTouch, clockFor, sample, pickStudy, compactScores, pitchLabel, keyboardKeys } from './flow.js';
import { prepareGrand } from './grand-piano.js';
import { createPlayer } from './player.js';
import { preloadMetronome } from '../metronome.js';
import { midiIndicatorMarkup } from '../midi-indicator.js';
import '../midi-indicator.css';
import { connectedDevices, initMidi, refreshMidi, on as onMidi } from '../midi.js';
import { ACTIVITIES, localDate, uid } from '../companion/model.js';
import { clock as formatTime, watchPracticeClock } from '../companion/practice-clock.js';
import { updateScoreTimer } from '../companion/score-controls.js';
import { icon } from '../companion/icons.js';
import { paginateScore } from './pages.js';
import { readingCourse, courseStudy, adjacentPage, afterReading } from './course.js';
import { bindPageTurns } from './page-turns.js';
import './path.css';

const esc = v=>String(v??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const button = (action,label,cls='',attrs='')=>`<button type="button" class="${cls}" data-rp="${esc(action)}" ${attrs}>${esc(label)}</button>`;
const choice = (action,label,on)=>button(action,label,'',`aria-pressed="${on}"`);
const tip = (title,detail,symbol)=>`<aside class="rp-tip">${symbol?icon(symbol):''}<b>${esc(title)}</b>${detail?`<span>${esc(detail)}</span>`:''}</aside>`;
const cue = (title,detail)=>tip(title,detail,'reading');
const meter = (t,s,bpm,anotherDay=false)=>`<details class="rp-progress">
  <summary class="rp-line"><strong>${esc(t.progress)} · ${s.evidenceBpm || bpm} bpm</strong>
    <span class="rp-count" aria-label="${s.successes}/3">${[1,2,3].map(i=>`<i aria-hidden="true" class="${s.successes>=i?'rp-full':''}">${s.successes>=i?'✓':i}</i>`).join('')}</span>
  </summary>
  <small>${esc(s.confirmed?t.levelPassed:s.missingVariant?t.coverage:anotherDay?t.nextDay:t.levelRule)}</small>
</details>`;
const keyboard = (study,lang,labels=true) => {
  const keys=keyboardKeys(study,lang);
  const count=keys.filter(k=>!k.black).length;
  return `<div class="rp-keys" style="--num:${count}">${keys.map(k=>`<button type="button" aria-label="${esc(k.label)}" data-pitch="${k.midi}" style="--at:${k.left}" class="${k.black?'rp-black':''} ${labels&&(k.used||!k.black)?'rp-used':''}">${labels&&(k.used||!k.black)?esc(k.black?k.label.slice(0,-1):k.label):''}</button>`).join('')}</div>`;
};
const randomSeed = ()=>crypto.getRandomValues(new Uint32Array(1))[0];
const number = (v,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(Number(v)||lo)));

export function openPath({lang, data, block, begin, pause, resume, elapsed, save, exit, firstLesson=false}) {
  const t=readingCopy(lang);
  const all=concepts(lang);
  const course=readingCourse(lang);
  let page, bookmark, turnHint=true;
  const hintKey='spino.reading.turned';
  try { turnHint=!localStorage.getItem(hintKey); } catch { /* Show the hint until the first turn. */ }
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
  let tune=null;
  let view='play', concept=all.find(c=>c.level===level), help=true, stage='guided', study, guide, assisted, beat=0, interrupted='', scoreView;
  let answers=[],result=null,evals=[],pieces=[],previewed=new Set(),busy=false,probe=0,example=null;
  const testLevels=[1,2,5,8];
  const layoutKey=()=> 'spino.reading.layout.'+(innerWidth>innerHeight?'landscape':'portrait');
  function layout() {
    try {
      const o=JSON.parse(localStorage.getItem(layoutKey()));
      if(o && [10,12,14].includes(o.size))return {size:o.size,wide:!!o.wide};
    } catch { /* Defaults also work when storage is disabled. */ }
    const size=phoneScore(innerWidth,innerHeight)?10:level<=8||level===12?14:12;
    return {size,wide:false};
  }
  let settings=layout(),metronome=true,preferredAid=null;
  const aids=['focus','names','pulse','intervals','start','none'];
  const aidKey='spino.reading.aid';
  try{
    const saved=localStorage.getItem(aidKey);
    if(aids.includes(saved))preferredAid=saved;
  }catch { /* The selection still lasts for this visit. */ }
  const practiceAid=()=>preferredAid??guideFor(level);
  const info=()=>lesson(level,lang,variant);
  const title=()=>t.level+' '+level+' · '+info().title;
  const noteName=p=>pitchLabel(p,lang);
  const pin=()=>({level,variant,source});
  // Don't mix sources within a take or a multi-piece assessment. The
  // explicit selector wins over discovery for the rest of this visit.
  function preferMidi() {
    if(sourceChosen || source==='midi' || !connectedDevices().length || player.playing || evals.length)return false;
    source='midi';
    if(view==='play' && current && !draft){
      current.readingPath.source=source;
      save();
    }
    return true;
  }
  let leaving=false;
  const stopMidiStatus=onMidi('devices',devices=>{
    if(!devices.length)pedalDown=false;
    if(leaving)return;
    if(devices.length && !busy && view==='play' && preferMidi())return playScreen();
    updateMidi(devices);
    if(source==='midi'&&devices.length&&interrupted==='disconnected'&&view==='play'){
      interrupted='';
      updateButtons();
      $('.rp-cue').innerHTML=cue(t.tip,readyMessage());
    }
  });
  const clock=()=>clockFor(study,bpm);
  const player=createPlayer({onBeat,onInput,onEnd:complete,onInterrupt:interrupt,onListenEnd:endListen});
  const wide = matchMedia('(min-width: 1080px) and (min-height: 600px)');
  const $ = selector => panel.querySelector(selector);
  const trail = [];
  let pages, lastStudy, drawer = wide.matches, editing = false, draft = true;
  let placementStudy, placementLevel, browseChapter = Math.floor((level - 1) / 4);
  let listenBeat = 0, resizeFrame = 0;
  panel.innerHTML = `<header class="rp-header">
    <button data-rp="map" aria-controls="rp-nav" aria-label="${esc(t.map)}" class="rp-menu">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M9 4v16M5 8h1M5 12h1M5 16h1"/></svg>
      <span>${esc(t.map)}</span></button>
    <div class="rp-heading"><h1 class="rp-trail"></h1><div class="rp-device"></div></div>
    <button data-rp="prepare" aria-expanded="false" aria-label="${esc(t.settings)}" title="${esc(t.settings)}">${icon('settings')}</button>
    <button data-rp="timer" class="rp-timer" aria-describedby="rp-elapsed"></button>
    <button data-rp="exit" class="rp-exit">${esc(t.leave)}</button>
  </header>
  <div class="rp-workspace">
    <div class="rp-shade" data-dismiss></div>
    <nav id="rp-nav" aria-label="${esc(t.map)}"></nav>
    <main class="rp-notebook">
      <section class="rp-cell"></section>
      <section class="rp-output" tabindex="-1"></section>
    </main>
  </div>`;
  const book = $('.rp-notebook'), nav = $('#rp-nav'), cell = $('.rp-cell'), output = $('.rp-output');
  const menu = $('[data-rp=map]');
  function setDrawer(open, focus=false) {
    if(open&&!drawer)browseChapter=Math.floor((level-1)/4);
    drawer=open;
    panel.classList.toggle('has-nav',open);
    nav.hidden=!open;
    book.inert=open&&!wide.matches;
    $('[data-rp=prepare]').inert=book.inert;
    menu.setAttribute('aria-expanded',String(open));
    if(open) {
      drawMenu();
      if(focus) $('[data-rp=closeMenu]').focus({preventScroll:true});
    } else if(focus) menu.focus({preventScroll:true});
  }
  function resizeDrawer(){ setDrawer(wide.matches); }
  wide.addEventListener('change',resizeDrawer);
  function updateMidi(devices){
    const status=$('.rp-midi [role=status]');
    if(!status)return;
    status.textContent=devices.length?t.midiOnline+' · '+devices.join(', '):t.midiOffline;
    status.title=status.textContent;
    const warning=$('[data-midi-warning]');
    if(warning)warning.hidden=!!devices.length;
  }
  function heading(){
    $('.rp-trail').title=title();
    $('.rp-trail').innerHTML=`<span>${esc(t.level)} ${level}</span> <b>${esc(info().title)}</b>`;
    $('.rp-device').innerHTML=source==='midi'?`<div class="rp-midi">${midiIndicatorMarkup()}<span role="status"></span></div>`:'';
    panel.dataset.input=source;
    updateMidi(connectedDevices());
  }
  function positionLabel(item){
    return Object.values(item.windows).map(notes=>notes.map(noteName).join('–')).join(' / ');
  }
  function drawMenu(){
    const expanded=nav.querySelector('.rp-progress')?.open;
    const history=attempts();
    const progress=Array.from({length:course.length},(_,i)=>progressFor(history,i+1,source,bpm));
    const s=progress[level-1], l=info();
    const later=needsAnotherDay(history,level,source,s.evidenceBpm||bpm,localDate());
    const first=browseChapter*4+1;
    const locked=player.playing || (evals.length>0&&view==='play') || view==='more'||view==='questions';
    const disabled=locked?'disabled':'';
    const resume=current?.readingResume && draft ? current.readingPath.level : null;
    nav.innerHTML=`<div class="rp-nav-head"><strong>${esc(t.map)} <small>${progress.filter(p=>p.confirmed).length}/${course.length}</small></strong>
      <button data-rp="closeMenu" aria-label="${esc(t.close)}">${icon('close')}</button></div>
      <div class="rp-nav-body">
        <div class="rp-chapters">${Array.from({length:course.length/4},(_,i)=>4*i+1).map((n,i)=>choice('chapter:'+i,n+'–'+(n+3),browseChapter===i)).join('')}</div>
        <h3>${esc(lesson(first,lang).chapter)}</h3>
        <div class="rp-list">${progress.slice(first-1,first+3).map((p,i)=>{
          const n=first+i;
          const mark=p.confirmed?'✓':p.successes?p.successes+'/3':'';
          return `<button data-rp="level:${n}" aria-pressed="${n===level}" ${disabled}>
            <i>${n}</i><span>${esc(lesson(n,lang).title)}</span><b>${mark}</b></button>`;
        }).join('')}</div>
        ${resume?button('resume',t.resume+' · '+t.level+' '+resume,'rp-link',disabled):''}
        <section class="rp-detail">
          <h2>${esc(l.title)}</h2>
          <select data-page aria-label="${esc(t.pages)}" ${disabled}>
            ${!page?'<option selected disabled>'+esc(t.choosePiece)+'</option>':''}
            ${course[level-1].map(item=>`<option value="${item.index}" ${item===page?'selected':''}>${item.index+1} · ${esc(item.intro?t.example:item.title)}</option>`).join('')}
          </select>
          ${meter(t,s,bpm,later)}
          ${button('checkLevel',t.checkLevel,'rp-check',disabled)}
        </section>
        <details class="rp-concepts"><summary>${esc(t.concepts)}</summary>
          <select data-concept aria-label="${esc(t.concepts)}">${all.map(c=>`<option value="${esc(c.id)}" ${concept?.id===c.id?'selected':''}>${c.level} · ${esc(c.title)}</option>`).join('')}</select>
          <div class="rp-demo"></div></details>
        ${!current?button('locate',t.locate,'rp-link',disabled):button('session',t.session,'rp-link',disabled)}
        <div class="rp-probe"></div>
        <div class="rp-log"></div>
      </div>`;
    $('.rp-progress').open=!!expanded;
    drawLog();
    $('.rp-concepts').ontoggle=()=>{if($('.rp-concepts')?.open)drawConcept();};
    if(!locked && (placementStudy || placementLevel))drawPlacement();
  }
  function drawConcept(){
    concept=all.find(c=>c.id===$('[data-concept]').value);
    $('.rp-demo').innerHTML=`<p>${esc(concept.goal)}</p><div class="rp-fragment"></div>
      ${help?tip(t.tip,concept.tip):''}${button('hint',help?t.hide:t.show,'rp-link')}
      ${button('conceptPage',t.try,'',player.playing||evals.length||view==='more'||view==='questions'?'disabled':'')}`;
    renderConcept($('.rp-fragment'),concept.id,{lang,help,compact:true});
  }
  function placement(){
    placementLevel=probe===testLevels.length?9:null;
    placementStudy=placementLevel?null:generateStudy(testLevels[probe],randomSeed());
    if(placementStudy)previewed.add(placementStudy.fingerprint);
    drawPlacement();
  }
  function drawPlacement(){
    const target=$('.rp-probe');
    target.innerHTML=placementLevel?`<h3>${esc(t.recommend)}</h3>
      ${button('level:'+placementLevel,t.level+' '+placementLevel+' · '+lesson(placementLevel,lang).title,'rp-primary')}`:
      `<small>${probe+1}/4 · ${esc(t.starting)}</small><div class="rp-sample"></div>
      <p>${esc(t.probe)}</p><div class="rp-choices">${button('found',t.yes,'rp-primary')}${button('working',t.notYet)}</div>`;
    if(placementStudy)renderScore($('.rp-sample'),placementStudy,{lang,noteName,size:10});
    target.scrollIntoView({block:'nearest'});
  }
  function paint(){
    if(view==='sign'){
      renderConcept($('.rp-illustration'),page.sign.id,{lang,help:showSigns});
      return;
    }
    const node=$('[data-paper]');
    if(!node?.clientWidth || !study)return;
    const anchor=study===lastStudy ? pages?.anchor??0 : 0;
    lastStudy=study;
    scoreView?.clear();
    scoreView=renderScore(node,study,{...settings,lang,noteName,aid:guide,
      paged:true,onBar:index=>pages.showBar(index),
      ...(view==='result' && result.scores?.focusBar!=null?{mark:result.scores.focusBar}:{})});
    fitPages(node,anchor);
    if(player.listening)scoreView.highlight(listenBeat,clock().quarterMs);
    else if(beat>0){
      if(player.playing && (assisted||stage!=='independent'))scoreView.highlight(beat,clock().quarterMs);
      else scoreView.follow(beat);
    }else if(view==='play'&&!editing&&!player.playing&&!interrupted&&source==='midi'&&
        startsOnBeat()&&(assisted||stage!=='independent')){
      scoreView.highlight(0);
    }
    if(view==='result' && result.scores?.focusBar!=null)scoreView.showBar(result.scores.focusBar);
    if(player.playing)focusFrame();
  }
  function fitPages(node,anchor){
    // Budget the whole page, including its heading, instruction, keyboard and actions.
    // The score is the only element whose height depends on the number of systems.
    cell.style.removeProperty('--paper-pad');
    const height=book.clientHeight-(cell.offsetHeight-node.offsetHeight)-output.offsetHeight-2;
    const preview=(editing||view==='result') && book.clientHeight>=600;
    const pager=$('.rp-pager');
    const browsing=['play','result'].includes(view)&&!editing&&page&&study.barOffset==null;
    const after=view==='result'?result.destination.target:browsing&&adjacentPage(course,page,1);
    pages=paginateScore(node,scoreView,height,pager,anchor,{
      preview, before:browsing&&!!adjacentPage(course,page,-1),
      after:!!after,
    });
    node.parentElement.classList.toggle('has-overflow',node.scrollWidth>node.clientWidth+1);
    if(view==='play'&&!editing&&book.clientHeight>=580){
      const pad=Math.max(0,Math.min((height-node.offsetHeight)/2,book.clientHeight*.09));
      cell.style.setProperty('--paper-pad',Math.floor(pad)+'px');
    }
  }
  function focusFrame(){
    const frame=$('.rp-frame');
    const top=frame.getBoundingClientRect().top-book.getBoundingClientRect().top;
    const overflow=top+frame.offsetHeight-book.clientHeight;
    if(top<0 || overflow>0)book.scrollTop+=Math.min(top,overflow+4);
  }
  let lastWidth=0,lastHeight=0,orientation=layoutKey(),phone=phoneScore(innerWidth,innerHeight);
  function resizeScore(){
    if(!panel.open || (book.clientWidth===lastWidth && book.clientHeight===lastHeight))return;
    lastWidth=book.clientWidth;lastHeight=book.clientHeight;
    if(orientation!==layoutKey()||phone!==phoneScore(innerWidth,innerHeight)){
      orientation=layoutKey();phone=phoneScore(innerWidth,innerHeight);settings=layout();
    }
    paint();
    if($('.rp-concepts[open]'))drawConcept();
    if(drawer&&placementStudy&&$('.rp-probe .rp-sample'))drawPlacement();
    for(const entry of panel.querySelectorAll('[data-past][open]'))entry.ontoggle();
  }
  // VexFlow and scrollbar changes can resize the observed element. Commit
  // engraving in the next frame, outside the observer notification loop.
  const observer=new ResizeObserver(()=>{
    cancelAnimationFrame(resizeFrame);
    resizeFrame=requestAnimationFrame(resizeScore);
  });
  let acceptAfter=0;
  function showOutput(screen,html){
    view=screen;
    panel.dataset.screen=screen;
    acceptAfter=performance.now()+400;
    scoreView.clear();
    $('[data-rp=prepare]').hidden=true;
    $('.rp-controls').hidden=true;
    $('.rp-strip').hidden=true;
    const keys=$('.rp-keys');
    if(keys)keys.hidden=true;
    book.classList.remove('is-running');
    $('.rp-pager').inert=false;
    output.innerHTML=html;
    if(source==='midi'&&screen!=='questions'){
      output.querySelector('.rp-primary')?.insertAdjacentHTML('beforeend',`<span class="rp-midi-next">${esc(t.midiNext)}</span>`);
    }
    if(drawer)drawMenu();
    book.scrollTop=0;
    paint();
    output.focus({preventScroll:true});
    output.scrollIntoView({block:output.offsetHeight>book.clientHeight?'start':'nearest'});
  }
  function select(l,v){
    level=l;variant=v||stats().nextVariant;
    tune=null;
    settings=layout();
    concept=all.find(c=>c.level===level);
    browseChapter=Math.floor((level-1)/4);
    placementStudy=placementLevel=null;
  }
  function keyDiagram(){
    if(!study.example||level>2||source==='touch'||guide==='none')return '';
    const tones=level===1?['C4','D4','E4']:['F3','G3','A3'];
    const notes=level===1?['A3','B3','C4','D4','E4','F4','G4']:['D3','E3','F3','G3','A3','B3','C4'];
    return `<div class="rp-key-map" aria-hidden="true">${notes.map((n,i)=>
      `<span class="${tones.includes(n)?'marked':''} ${i<6&&!['B','E'].includes(n[0])?'sharp':''}">${tones.includes(n)?esc(noteName(n)):''}</span>`).join('')}</div>`;
  }
  function setup(){
    const music=course[level-1].filter(item=>!item.sign), variants=variantsFor(level);
    const independent=stage==='independent'&&!assisted;
    const hands=Object.entries(study.windows).map(([hand,notes])=>t[hand]+' · '+[...new Set(notes.map(noteName))].join('–')).join(' / ');
    const shift=study.moves[0];
    const plays=new Map();
    for(const a of attempts())if(a.seed<0 && !a.discarded)plays.set(a.seed,(plays.get(a.seed)||0)+1);
    const playable=canTouch(study);
    const hint=!playable?t.limited:source==='touch'&&variants.some(v=>!canTouch(sample(level,v)))?t.completeOnPiano:t.separate;
    // Keep the native picker and expose its whole selected title even on a narrow tablet.
    const picker=(label,key,selected,items)=>`<label>${esc(label)}
      <span class="rp-picker">
        <select data-${key}>${items.map(([value,name])=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(name)}</option>`).join('')}</select>
        <span aria-hidden="true">${esc((items.find(([value])=>value===selected)||items[0])[1])}</span>
      </span></label>`;
    const tunes=[...(tune==null?[['current',t.check]]:[]),['',t.sight],...music.map(item=>[item.seed,(item.intro?t.example:item.title)+(plays.has(item.seed)?' · '+plays.get(item.seed)+'×':'')])];
    return `<section class="rp-setup" aria-label="${esc(t.settings)}">
      <div class="rp-pieces">
        ${music.length?picker(t.music,'tune',tune??'current',tunes):''}
        ${variants.length>1?picker(t.preset,'variant',variant,variants.map(v=>[v,variantTitle(level,lang,v)])):''}
      </div>
      <div class="rp-source" role="group" aria-labelledby="rp-instrument" aria-describedby="rp-instrument-hint">
        <span id="rp-instrument">${esc(t.input)}</span>
        <div class="rp-choices">${['manual','midi',...(playable?['touch']:[])].map(mode=>choice('source:'+mode,t[mode],source===mode)).join('')}</div>
      </div>
      <div class="rp-tempo" role="group" aria-labelledby="rp-tempo-label">
        <label id="rp-tempo-label" for="rp-bpm">${esc(t.tempo)} <span>(${study.meter==='6/8'?'♩.':'♩'}/min)</span></label>
        <div class="rp-stepper">
          ${button('minus','−','',`aria-label="${esc(t.slow)}"`)}
          <input id="rp-bpm" type="number" inputmode="numeric" aria-label="${esc(t.tempo)}" min="30" max="160" value="${bpm}" data-tempo>
          ${button('plus','+','',`aria-label="${esc(t.fast)}"`)}
        </div>
      </div>
      <div class="rp-size" role="group" aria-labelledby="rp-size-label"><span id="rp-size-label">${esc(t.size)}</span>
        <div class="rp-choices">${[10,12,14].map((n,i)=>choice('size:'+n,[t.standard,t.comfortable,t.large][i],n===settings.size)).join('')}</div>
      </div>
      <div class="rp-spacing" role="group" aria-labelledby="rp-spacing-label"><span id="rp-spacing-label">${esc(t.spacing)}</span>
        <div class="rp-choices">${choice('wide:0',t.standard,!settings.wide)}${choice('wide:1',t.wide,settings.wide)}</div>
      </div>
      ${button('done',t.apply,'rp-primary')}
      <div class="rp-assists">
        ${independent?button('help',t.ask):picker(t.aids,'aid',guide,aids.map(a=>[a,t[a==='start'?'startNote':a]]))}
        <button type="button" data-rp="metro" aria-pressed="${metronome}">${esc(t.click)}</button>
        <small id="rp-instrument-hint"><span class="rp-hands">${esc(hands)}${shift?' · '+esc(t.shift+' '+shift.to.map(noteName).join('–')):''}</span>
          ${esc(hint)}${source==='midi'?'<span data-midi-warning> '+esc(t.disconnected)+'</span>':''}</small>
      </div>
    </section>`;
  }


  function archive(active,fields={},paths=[...pieces,study].filter(Boolean)){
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
    if(draft||!current||!study||study.barOffset!=null)return;
    current.readingResume={seed:study.seed,phase:stage,aid:guide,seen:true,started,assisted,beat:Math.max(0,beat)};
    save();
  }
  function startGuided(){
    const history=attempts().filter(a=>!a.discarded&&a.source===source&&a.level===level);
    const seen=new Set(history.map(a=>a.seed));
    const list=course[level-1];
    const lastPage=list.find(item=>item.seed===history.at(-1)?.seed && !item.sign);
    const next=lastPage&&list[lastPage.index+1];
    const entry=next || list.find(item=>!item.sign&&!seen.has(item.seed)) || list[0];
    openPage(entry);
  }
  function visit(target){
    if(current?.readingResume && current.readingPath.level===target && (draft||target!==level)){
      if(!wide.matches)setDrawer(false);
      return restore();
    }
    openPage(course[target-1][0]);
  }
  let showSigns=true;
  function signSettings(){
    return `<div class="rp-sign-settings" ${editing?'':'hidden'}>
      ${button('signHelp',showSigns?t.hide:t.show)}
      ${button('done',t.apply,'rp-primary')}
    </div>`;
  }
  function openPage(target,backwards=false){
    if(!target)return;
    if(!wide.matches)setDrawer(false);
    select(target.level,target.variant);
    page=target;bookmark=null;
    editing=false;
    if(target.sign){
      draft=true;view='sign';panel.dataset.screen=view;
      study=null;pages=null;scoreView=null;evals=[];pieces=[];
      output.replaceChildren();
      concept=page.sign;
      heading();
      prepareButton();
      cell.innerHTML=pageHeading(page.title,'')+`
        ${signSettings()}
        <div class="rp-intro"><p>${esc(page.sign.tip)}</p></div>
        <div class="rp-illustration" data-turn></div>
        <div class="rp-footer"><p>${esc(page.sign.goal)}</p>${pagerMarkup()}</div>`;
      paint();
      if(drawer)drawMenu();
      book.scrollTop=0;
      $('[data-rp=nextPage]').focus({preventScroll:true});
      return;
    }
    tune=target.seed;
    fresh('guided');
    if(backwards)pages.showBar(study.bars.length-1);
  }
  function turnPage(delta){
    if(player.playing||editing||leaving||book.inert||!['play','sign','result'].includes(view))return false;
    if(pages?.turn(delta))return true;
    if(view==='result'&&delta>0)return continueReading();
    if(!page||study?.barOffset!=null)return false;
    const target=adjacentPage(course,page,delta);
    if(!target)return false;
    openPage(target,delta<0);
    return true;
  }
  function turn(delta){
    if(turnPage(delta)&&turnHint&&page){
      turnHint=false;
      try{localStorage.setItem(hintKey,'1');}catch { /* In-memory only. */ }
      $('.rp-hint')?.remove();
    }
  }
  bindPageTurns(book,delta=>{if(!busy)turn(delta);});
  function markDraft(){
    draft=true;
    if(source==='touch'&&!canTouch(study))source='manual';
  }
  // Browsing, changing settings and listening do not replace a saved take.
  // Commit on Play or when a new independent assessment is exposed.
  async function commitStudy(){
    if(!draft)return true;
    if(current?.readingResume){
      const state=current.readingResume, path=current.readingPath;
      const previous=state.seed<0?courseStudy(state.seed):generateStudy(path.level,state.seed,{variant:path.variant});
      if(previous.fingerprint!==study.fingerprint || path.level!==level){
        archive(current,{discarded:true,phase:state.phase},[previous]);
      }
    }
    const config={...pin(),bpm,...studySettings(study)};
    if(!current) {
      current=await begin(config);
      if(!current){close('session');return false;}
    } else {
      current.bpm=bpm;current.readingPath=pin();
      current.hand=config.hand;current.target=config.target;
    }
    draft=false;
    // A keyboard can connect while the first block is being saved.
    if(preferMidi())playScreen();
    startReading();
    checkpoint();
    return true;
  }
  function fresh(phase,continuing=false,tempo=bpm){
    if(!continuing){
      evals=[];pieces=[];
      preferMidi();
    }
    const seen=new Set([...attempts().flatMap(a=>a.fingerprints||[a.fingerprint]),...previewed]);
    const named=phase!=='independent' && tune!=null;
    if(phase==='independent'){
      tune=null;
      for(const item of course[level-1])if(!item.sign)seen.add(courseStudy(item.seed).fingerprint);
    }
    if(!named&&page){
      const next=view==='result'&&result.destination.target?.level===level&&result.destination.target;
      bookmark={page:next||page,anchor:next?0:pages?.anchor,bpm};
    }
    bpm=tempo;
    page=named?course[level-1].find(item=>item.seed===tune):null;
    const pick=named ? {study:courseStudy(tune),fresh:true} : pickStudy(level,variant,seen,randomSeed(),phase==='independent');
    study=pick.study;stage=phase;beat=0;result=null;answers=[];
    previewed.add(study.fingerprint);
    guide=phase==='guided'?practiceAid():phase==='reduced'?'start':'none';
    if(guide==='start')stage='reduced';
    assisted=phase!=='independent'||!pick.fresh;
    interrupted=pick.fresh?'':'freshUnavailable';
    editing=false;
    markDraft();
    if(continuing){draft=false;checkpoint();}
    playScreen(true);
  }
  function drawLog(){
    const log=$('.rp-log');
    log.innerHTML=trail.length?`<details><summary>${esc(t.earlier)} · ${trail.length}</summary>
      ${trail.map(({label,msg,detail},index)=>`<details data-past="${index}"><summary>${esc(label)} · ${esc(msg)}</summary>
      <p>${esc(detail)}</p><div class="rp-sample"></div></details>`).join('')}</details>`:'';
    for(const entry of log.querySelectorAll('[data-past]'))entry.ontoggle=()=>{
      const sample=entry.querySelector('.rp-sample');
      if(entry.open)renderScore(sample,trail[entry.dataset.past].study,{size:10,lang,noteName});
      else sample.replaceChildren();
    };
  }
  function prepareButton(){
    const gear=$('[data-rp=prepare]');
    gear.hidden=false;
    gear.disabled=false;
    gear.setAttribute('aria-expanded',String(editing));
    book.classList.toggle('is-editing',editing);
    book.classList.toggle('is-running',player.playing);
  }
  function pageHeading(name,meta){
    return `<header class="rp-page-head" aria-live="polite">
      <div><h2>${esc(name)}</h2>${meta}</div>
      ${page?`<span class="rp-folio">${esc(t.page)} ${page.index+1} / ${page.count}</span>`:''}
    </header>`;
  }
  function pagerMarkup(){
    return `<div class="rp-pager" role="group" aria-label="${esc(t.pages)}">
      ${button('previousPage','‹','',`aria-label="${esc(t.previousPage)}"`)}
      <output></output>
      ${button('nextPage','›','',`aria-label="${esc(t.nextPage)}"`)}
    </div>`;
  }
  function pageInstruction(){
    if(stage==='independent'&&!assisted)return t.test;
    if(stage==='reduced')return t.reduce;
    if(page?.intro)return page.intro.tip;
    if(page&&study.barOffset==null){
      const example=tuneGuidance(page.seed,lang);
      if(example)return example;
    }
    if(study.position)return positionLabel(study);
    if(guide!=='none'&&study.barOffset==null){
      const shift=study.moves[0];
      if(shift&&!shift.unmarked){
        const bar=study.bars.findIndex(b=>b.events.some(e=>e.move));
        if(bar>=0)return t.landing.replace('{bar}',bar+1).replace('{note}',noteName(shift.note)).replace('{finger}',shift.finger);
      }
      if(level<=2){
        const notes=study.bars[0].events.map(e=>e.notes[0]);
        const repeated=notes.find((p,i)=>i>0&&p&&p===notes[i-1]);
        if(repeated)return t.repeatNote.replace('{note}',noteName(repeated));
      }
    }
    return cueFor(variant,lang)||info().goal;
  }
  function playScreen(reset=false){
    scoreView?.clear();
    // Let the audio device wake up while the player reads the score.
    if(source==='midi' && connectedDevices().length)void preloadMetronome().catch(()=>{});
    view='play';panel.dataset.screen=view;
    output.replaceChildren();
    heading();
    prepareButton();
    const independent=stage==='independent'&&!assisted;
    const caption=interrupted?t[interrupted]:readyMessage();
    const name=study.barOffset!=null?t.drill:page?.title||variantTitle(level,lang,variant);
    const instruction=pageInstruction();
    const prompt=page?.intro&&stage==='guided'&&study.barOffset==null&&examplePrompt(level,lang);
    const bars=study.bars.length;
    const meta=`<span class="rp-exercise-info">${bars} ${esc((bars===1?t.bar:t.bars).toLowerCase())} · <span data-speed>${bpm} bpm</span></span>`;
    cell.innerHTML=`${pageHeading(name,meta)}
      ${editing?setup():`<div class="rp-intro"><div><p>${esc(instruction)}</p>${prompt?`<p class="rp-prompt">${esc(prompt)}</p>`:""}</div>${keyDiagram()}</div>`}
      <div class="rp-frame">
        <div class="rp-score">
          <div data-turn class="rp-paper"><div data-paper class="rp-sheet"></div></div>
          <div class="rp-strip" ${!player.playing&&!interrupted&&source!=='midi'?'hidden':''}>
            <strong class="rp-beat" aria-live="off">${study.meter}</strong>
            <div class="rp-cue" ${interrupted==='audioError'?'role="alert"':''}>${cue(independent?t.check:t.tip,caption)}</div>
          </div>
        </div>
        ${source==='touch'&&!editing?keyboard(study,lang,!independent&&guide==='names'):''}
        <div class="rp-footer">
          <div class="rp-controls">
            <button type="button" class="rp-primary" data-rp="play"><span aria-hidden="true"></span><b></b></button>
            ${!independent?button('listen',t.listen,'rp-listen'):''}
          </div>
          ${turnHint&&page?`<small class="rp-hint">${esc(t.turnHint)}</small>`:''}
          ${pagerMarkup()}
        </div>
      </div>`;
    updateMidi(connectedDevices());
    updateButtons();
    paint();
    if(reset) {
      book.scrollTop=0;
      if(!book.inert)$('[data-rp=play]').focus({preventScroll:true});
    }
  }
  function updateButtons(){
    const active=player.playing;
    const listen=$('[data-rp=listen]');
    if(listen){
      listen.disabled=active&&!player.listening;
      listen.textContent=player.listening?t.stop:t.listen;
      listen.setAttribute('aria-pressed',String(player.listening));
    }
    $('[data-rp=play]').disabled=player.listening;
    const running=active&&!player.listening;
    $('[data-rp=play] b').textContent=running?t.pause:interrupted && interrupted!=='freshUnavailable'?t.restart:t.startReading;
    $('[data-rp=play]').classList.toggle('is-playing',running);
    $('[data-rp=prepare]').disabled=active||evals.length>0;
    $('.rp-strip').hidden=!active&&!interrupted&&source!=='midi';
    $('.rp-pager').inert=active;
    book.classList.toggle('is-running',active);
    if(drawer)drawMenu();
  }


  function endListen(reason){
    if (!panel.open || view!=='play') return;
    scoreView.clear();scoreView.showBar(0);
    $('.rp-beat').textContent=study.meter;
    $('.rp-cue').innerHTML=reason?cue(t.listen,t.listenError):cue(t.tip,interrupted?t[interrupted]:readyMessage());
    updateButtons();
    if(reason)$('.rp-strip').hidden=false;
    paint();
  }
  let cancelVoiceLoad=null;
  async function listen(){
    if (player.listening) { player.stop();return endListen(); }
    if (player.playing || (stage==='independent'&&!assisted)) return;
    if(editing){editing=false;playScreen();}
    listenBeat=0;focusFrame();
    startReading();
    scoreView.clear();scoreView.showBar(0);
    const button=$('[data-rp=listen]');
    button.disabled=true;
    button.textContent='…';
    // Keep Finish and the timer available while the piano samples load.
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
    const text=detail||t.keepPlaying;
    if(node.textContent!==text)node.textContent=text;
  }
  function onBeat(pos,count,c){
    if(!panel.open||view!=='play')return;
    const independent=stage==='independent'&&!assisted;
    if(pos<0){
      if(!independent)scoreView.highlight(pos,c.quarterMs);
      const counter=$('.rp-beat'), text=count?String(count):'…';
      if(counter.textContent===text)return;
      counter.textContent=text;
      const first=guidedPitch(0);
      const detail=t.countWait.replace('{n}',c.count)+(first?' '+t.startNote+' · '+noteName(first):'');
      if($('.rp-cue span').textContent!==detail)$('.rp-cue span').textContent=detail;
      return;
    }
    if(player.listening) { listenBeat=pos;scoreView.highlight(pos,c.quarterMs);return; }
    if (!timing) {
      timing=true;
      $('.rp-cue b').textContent=t.keepPlaying;
    }
    if(beat===0 || Math.floor(pos*2)!==Math.floor(beat*2)){
      showCue(pos);
      const counter=$('.rp-beat');
      const text=independent?study.meter:String(1+Math.floor(pos/c.unit+c.pickup)%c.perBar);
      if(pos<study.beats && counter.textContent!==text)counter.textContent=text;
    }
    beat=Math.min(pos,study.beats);
    if(current?.readingResume)current.readingResume.beat=beat;
    if(independent)scoreView.follow(beat);
    else scoreView.highlight(beat,c.quarterMs);
  }
  async function run(firstKey, timestamp){
    if(player.playing)return interrupt('paused',true);
    if(preferMidi()||editing){editing=false;playScreen();}
    if(source==='midi'&&!connectedDevices().length){
      try{await initMidi();}catch { /* The input selector remains available. */ }
      if(!connectedDevices().length){editing=true;interrupted='disconnected';return playScreen();}
    }
    // A direct first key is already sounding. Start moving before the first
    // notebook write and let the audio clock maintain alignment from there.
    beat=0;scoreView.clear();scoreView.showBar(0);timing=false;
    if(firstKey!=null && (assisted||stage!=='independent'))scoreView.highlight(0,clock().quarterMs);
    if(draft && !await commitStudy())return;
    if(!panel.open || document.hidden || leaving)return;
    if(source==='midi'&&!connectedDevices().length)return interrupt('disconnected');
    startReading();
    focusFrame();
    if(interrupted && interrupted!=='freshUnavailable')interrupted='';
    lastInput='';
    $('.rp-cue').removeAttribute('role');
    $('.rp-cue').innerHTML=cue(t.countInPlay,t.countWait.replace('{n}',clock().count));
    checkpoint(true);
    player.play(study,bpm,source,metronome,firstKey,timestamp);
    updateButtons();
    // The controls may change the page height. Keep the existing engraving
    // and its running guide when the first MIDI note starts the clock.
    if(player.playing){
      fitPages($('[data-paper]'),0);
      focusFrame();
    }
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
    const performance=evaluatePerformance(study,{bpm,events,completed:true,click:metronome,includeCue:true});
    const scores=combinePerformances([...evals,performance]);
    if(eligible&&!scores.sufficient&&evals.length<7){
      evals.push(performance);pieces.push(study);
      showOutput('more',`<article><h2>${t.remaining}</h2><p>${t.notes} · ${scores.total} / 16</p>${button('more',t.continue,'rp-primary')}</article>`);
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
    showOutput('questions',`<h2>${esc(t.manualResult)}</h2><span class="rp-eyebrow">${esc(title())} · ${bpm} bpm</span>
      ${tip(t.goal,info().goal)}
      ${prompts.map((q,j)=>`<article><h3>${esc(q)}</h3><div class="rp-choices">${['yes','sometimes','notYet'].map(o=>choice('answer:'+j+':'+o,t[o],answers[j]===o)).join('')}</div></article>`).join('')}
      ${button('grade',t.save,'rp-primary',prompts.every((_,i)=>answers[i])?'':'disabled')}`);
  }
  function finish(ok){
    const eligible=result.eligible, scores=result.scores;
    const passed=eligible&&ok;
    const event=archive(current,{passed,eligible,...(scores?{scores:compactScores(scores)}:{}),
      ...(source==='manual'&&answers.length?{answers:answers.slice(0,3)}:{})});
    result={...result,passed,event};
    const confirmed=passed&&stats().confirmed;
    const advance=confirmed&&(source!=='touch'||level===course.length||canTouch(sample(level+1)));
    const msg=eligible?(passed?confirmed?t.levelPassed:t.readPassed:t.retry):t.practiceOnly;
    const destination=afterReading(course,{page,level,bookmark,confirmed:advance,drill:study.barOffset!=null});
    result.destination=destination;
    const bar=scores?.focusBar;
    const focusStudy=pieces[scores?.focusStudy]||study;
    const {unit,pickup}=clockFor(focusStudy,bpm);
    const first=focusStudy.firstBarNumber??(pickup?0:1);
    trail.push({study:focusStudy,label:title()+' · '+t[stage]+' · '+bpm+' bpm',msg,detail:scores? scores.correct+'/'+scores.total+' '+t.notes+' · '+scores.onTime+'/'+scores.groups+' '+t.timing:info().goal});
    example=focusStudy;
    if(bar!=null){study=focusStudy;beat=0;}
    // Keep the music and its page turns. The level meter and the rules live
    // only in Levels. A normal practice needs no separate success screen.
    const {target,back}=destination;
    const next=back?t.backToBook:target&&target.level!==level?t.level+' '+target.level:t.nextPage;
    const status=stage==='independent'?msg:!target?t.endBook:'';
    const metrics=scores?[
      [scores.correct+'/'+scores.total,t.notes],[scores.onTime+'/'+scores.groups,t.timing],
      ...(scores.targets?[[scores.targetsHit+'/'+scores.targets,t.targets]]:[]),
      ...(scores.extras?[[scores.extras,scores.extras===1?t.extraOne:t.extra]]:[]),
      ...(!scores.continuous?[[t.no,t.continuity]]:[]),
    ]:[];
    const issue=scores?.focusIssue;
    const pulse=issue?.at==null?null:1+issue.at/unit+(bar===0?pickup:0);
    const location=bar==null?'':t.reviewBar.replace('{n}',bar+first)+
      (Number.isInteger(pulse)?' · '+t.reviewBeat.replace('{n}',pulse):'');
    const detail=issue?t[issue.reason].replace('{note}',issue.note?noteName(issue.note):''):'';
    showOutput('result',`<div class="rp-page-result">
      ${status?`<strong role="status">${passed?'✓ ':''}${esc(status)}</strong>`:''}
      ${metrics.length?`<div class="rp-metrics">${metrics.map(([v,k])=>`<span><b>${esc(v)}</b> ${esc(k)}</span>`).join('')}</div>`:''}
      ${location?`<span><strong>${esc(location)}</strong> · ${esc(detail)}</span>`:''}
      <div class="rp-result-actions">
        ${bar!=null?button('drill',t.drill):''}
        ${page&&study.barOffset==null?button('next:'+stage,t.repeat,target?'':'rp-primary'):''}
        ${target?button('continuePage',next+' ›','rp-primary'):''}
      </div></div>`);
    evals=[];pieces=[];
  }
  function continueReading(){
    const {target,back,anchor}=result.destination;
    if(!target)return false;
    if(back&&target===bookmark?.page)bpm=bookmark.bpm;
    openPage(target);
    if(anchor)pages?.showBar(anchor);
    return true;
  }
  function pauseReading(){
    if(player.playing&&!player.listening)return interrupt('paused',true);
    if(player.listening || cancelVoiceLoad){
      cancelVoiceLoad?.();
      player.stop();
      endListen();
    }
    pausedByUser=true;
    syncPractice();
  }
  function askToLeave(){
    if(leaving)return;
    if(!current){cancelVoiceLoad?.();return close();}
    const wasPaused=pausedByUser;
    leaving=true;
    pauseReading();
    const {blocks,blockIndex}=data().active;
    const multiple=blocks.length>1;
    const next=blocks[blockIndex+1];
    const pending=view==='questions'||view==='more';
    const hint=pending?t.unfinished:multiple?'':t.leaveHint;
    const prompt=document.createElement('dialog');
    prompt.className='rp-leave';
    prompt.setAttribute('aria-labelledby','rp-leave-title');
    if(hint)prompt.setAttribute('aria-describedby','rp-leave-hint');
    prompt.innerHTML=`<div class="rp-leave-heading"><h2 id="rp-leave-title">${esc(t.leaveTitle)}</h2>
      <button type="button" data-rp="stay" aria-label="${esc(t.stay)}" title="${esc(t.stay)}">${icon('close')}</button></div>
      ${hint?`<p id="rp-leave-hint">${esc(hint)}</p>`:''}
      ${multiple?button('session',t.goSession):button('later',t.later)}
      ${next?button('nextBlock',t.nextBlock.replace('{name}',ACTIVITIES[next.type]),'rp-primary'):button('finish',t.finish,'rp-primary')}`;
    prompt.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();stay();});
    panel.append(prompt);
    prompt.showModal();
    function stay(){
      prompt.close();
      prompt.remove();
      leaving=false;
      if(!wasPaused)startReading();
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
    stopClock();
    scoreView?.clear();
    $('.rp-leave')?.close();
    cancelAnimationFrame(resizeFrame);
    wide.removeEventListener('change',resizeDrawer);
    panel.close();panel.remove();observer.disconnect();stopMidiStatus();stopKeys();stopPedal();player.destroy();document.removeEventListener('visibilitychange',hidden);
    return exit(dest);
  }
  // Count visible study time before the first exercise without creating an empty session.
  let pendingMs=0, pendingSince=null, pausedByUser=false;
  const timer=$('[data-rp=timer]');
  function readClock(){
    // Use the same elapsed block time as Session, including earlier visits.
    const preparation=pendingMs+(pendingSince==null?0:Math.max(0,Math.round(performance.now())-pendingSince));
    const elapsedMs=current ? (elapsed?.() ?? data().active.blockElapsedMs ?? 0) : preparation;
    const running=current ? data().active.runningSince!=null : pendingSince!=null;
    return {elapsedMs,time:formatTime(elapsedMs),running};
  }
  function showClock(info){
    updateScoreTimer(timer,info);
    timer.querySelector('.pdf-time').id='rp-elapsed';
  }
  const stopClock=watchPracticeClock(readClock,showClock);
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
    showClock(readClock());
  }
  const hidden=()=>{
    syncPractice();
    if(!document.hidden||!player.playing)return;
    if(player.listening){player.stop();endListen();}
    else interrupt('backgrounded');
  };
  function changeTempo(value){
    const next=number(value,30,160);
    if(bpm!==next){bpm=next;markDraft();}
    $('[data-tempo]').value=bpm;
    $('[data-speed]').textContent=bpm+' bpm';
    if(drawer)drawMenu();
  }
  async function checkLevel(){
    const s=stats();
    variant=s.nextVariant;
    if(!wide.matches)setDrawer(false);
    fresh('independent',false,s.evidenceBpm||bpm);
    // Keep an exposed check across a restart, even before its first note.
    await commitStudy();
  }
  async function action(value) {
    const [key,id,val]=value.split(':');
    switch(key){
      case 'exit':return askToLeave();
      case 'timer':return pausedByUser?startReading():pauseReading();
      case 'later':case 'session':case 'nextBlock':case 'finish':return close(key);
      case 'map':return setDrawer(!drawer,true);
      case 'closeMenu':return setDrawer(false,true);
      case 'chapter':browseChapter=+id;drawMenu();return $(`[data-rp="${value}"]`).focus({preventScroll:true});
      case 'level':return visit(+id);
      case 'conceptPage':return openPage(course[concept.level-1].find(p=>(p.sign||p.intro)?.id===concept.id));
      case 'continuePage':return continueReading();
      case 'resume':if(!wide.matches)setDrawer(false);return restore();
      case 'signHelp':
        showSigns=!showSigns;
        $('[data-rp=signHelp]').textContent=showSigns?t.hide:t.show;
        return paint();
      case 'done':case 'prepare':
        editing=!editing;
        if(view==='sign'){
          prepareButton();
          $('.rp-sign-settings').hidden=!editing;
          return;
        }
        playScreen();
        if(editing){book.scrollTop=0;$('.rp-setup select')?.focus({preventScroll:true});}
        else {book.scrollTop=cell.offsetTop; $('[data-rp=prepare]').focus({preventScroll:true});}
        return;
      case 'locate':probe=0;return placement();
      case 'found':probe++;return placement();
      case 'working':placementLevel=testLevels[probe];placementStudy=null;return drawPlacement();
      case 'hint':help=!help;return drawConcept();
      case 'size':case 'wide':
        settings[key]=key==='wide'?id==='1':+id;
        try{localStorage.setItem(layoutKey(),JSON.stringify(settings));}catch { /* Use session-only preferences. */ }
        playScreen();
        return $(`[data-rp="${value}"]`).focus({preventScroll:true});
      case 'plus':case 'minus':return changeTempo(bpm+(key==='plus'?4:-4));
      case 'source':
        sourceChosen=true;
        if(source!==id){source=id;markDraft();}
        if(id==='midi')try{await initMidi();}catch { /* Manual tracking stays available. */ }
        playScreen();
        return $(`[data-rp="${value}"]`)?.focus({preventScroll:true});
      case 'play':return run();
      case 'listen':return listen();
      case 'metro':metronome=!metronome;return $('[data-rp=metro]').setAttribute('aria-pressed',String(metronome));
      case 'help':editing=false;assisted=true;guide=preferredAid==='none'?guideFor(level):practiceAid();checkpoint(player.playing);return playScreen();
      case 'previousPage':case 'nextPage':return turn(key==='nextPage'?1:-1);
      case 'more':return fresh(stage,true);
      case 'answer':{
        answers[Number(id)]=val;
        for(const btn of output.querySelectorAll(`[data-rp^="answer:${id}:"]`))btn.setAttribute('aria-pressed',String(btn.dataset.rp===value));
        $('[data-rp=grade]').disabled=output.querySelectorAll('article').length!==answers.filter(Boolean).length;
        return;
      }
      case 'grade':return finish(source==='manual'?gradeManual(answers.slice(0,3))&&answers.every(v=>v==='yes'):result.scores.passed&&answers.every(v=>v==='yes'));
      case 'next':return fresh(id);
      case 'checkLevel':return checkLevel();
      case 'drill':{
        const focus=example;
        if(!focus)return;
        const {drillStudy}=await import('./drill.js');
        study=drillStudy(focus,result.scores.focusBar);
        guide=practiceAid();stage=guide==='start'?'reduced':'guided';assisted=true;beat=0;interrupted='';
        playScreen(true);scoreView.showBar(study.targetBar);return;
      }
    }
  }
  // Subscribe after the player so the starting key is recorded exactly once.
  function midiAction(key,timestamp){
    if(source!=='midi'||busy||leaving||player.playing||document.hidden||!panel.open||
       !connectedDevices().length||performance.now()<acceptAfter||book.inert||editing)return;
    if(view==='play'){
      if(key!=null&&!startsOnBeat())return;
      busy=true;
      const cancelStart=player.prepareMidiStart(key,timestamp);
      void run(key,timestamp).catch(reportError).finally(()=>{
        cancelStart();
        if(!player.playing)scoreView?.clear();
        busy=false;
      });
    }else if(['result','more'].includes(view)){
      acceptAfter=performance.now()+350;
      output.querySelector('.rp-primary')?.click();
    }
  }


  const stopKeys=onMidi('note',e=>midiAction(e.midi,e.timestamp));
  let pedalDown=false;
  const stopPedal=onMidi('control',e=>{
    if(e.controller!==64)return;
    const pressed=e.value>=64;
    const rising=pressed&&!pedalDown;
    pedalDown=pressed;
    if(rising)midiAction();
  });
  function reportError(error){
    console.error(error);
    const msg=document.createElement('div');
    msg.setAttribute('role','alert');msg.textContent=t.saveError;panel.prepend(msg);
  }
  panel.addEventListener('click',async e=>{
    if(e.target.matches('[data-dismiss]'))return setDrawer(false,true);
    const button=e.target.closest('button[data-rp]');
    if(!button)return;
    if(busy && button.dataset.rp==='exit' && cancelVoiceLoad)return askToLeave();
    if(busy && button===timer && cancelVoiceLoad)return pauseReading();
    if(busy)return;
    busy=true;
    try{await action(button.dataset.rp);}
    catch(error){reportError(error);}
    finally{
      busy=false;
      // Device events received during an action must also reach the ready screen.
      if(panel.open&&!leaving&&view==='play'&&preferMidi())playScreen();
    }
  });
  panel.addEventListener('change',e=>{
    if(e.target.matches('[data-page]'))return openPage(course[level-1][Number(e.target.value)]);
    if(e.target.matches('[data-concept]')){help=true;return drawConcept();}
    if(e.target.matches('[data-variant]')){select(level,e.target.value);fresh('guided');}
    if(e.target.matches('[data-tune]')){
      if(e.target.value==='current')return;
      const selected=course[level-1].find(t=>String(t.seed)===e.target.value);
      tune=selected?.seed??null;
      if(selected)variant=selected.variant;
      fresh('guided');
    }
    if(e.target.matches('[data-tempo]'))changeTempo(e.target.value);
    if(e.target.matches('[data-aid]')){
      if(!aids.includes(e.target.value))return;
      preferredAid=guide=e.target.value;
      try{localStorage.setItem(aidKey,guide);}catch { /* Keep the in-memory preference. */ }
      if(stage!=='independent')stage=guide==='start'?'reduced':'guided';
      assisted=true;checkpoint(player.playing);
      playScreen();
      $('[data-aid]').focus({preventScroll:true});
    }
  });
  panel.addEventListener('pointerdown',e=>{
    const key=e.target.closest('[data-pitch]');
    if(key){e.preventDefault();key.setPointerCapture(e.pointerId);player.press(key,e.pointerId,e.timeStamp);}
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(name,e=>player.release(e.pointerId,e.timeStamp));
  panel.addEventListener('cancel',e=>{
    e.preventDefault();
    if(leaving)return;
    if(drawer&&!wide.matches)return setDrawer(false,true);
    if(editing)return action('prepare');
    askToLeave();
  });
  document.addEventListener('visibilitychange',hidden);
  panel.showModal();
  observer.observe(book);
  function restore(){
    const state=current?.readingResume;
    if(!state)return startGuided();
    draft=false;editing=false;evals=[];pieces=[];
    select(current.readingPath.level,current.readingPath.variant);
    if(!sourceChosen)source=connectedDevices().length?'midi':current.readingPath.source;
    if(source==='touch'&&!canTouch(state.seed<0?courseStudy(state.seed):sample(level,variant)))source='manual';
    if(current.readingPath.source!==source){current.readingPath.source=source;save();}
    bpm=current.bpm;
    bookmark=null;
    page=course[level-1].find(t=>t.seed===state.seed&&t.variant===variant);
    tune=page?.seed??null;
    study=tune==null?generateStudy(level,state.seed,{variant}):courseStudy(tune);
    stage=state.phase;guide=state.aid;
    beat=state.beat;assisted=tune!=null||state.assisted||state.started;interrupted=state.started?'paused':'';
    previewed.add(study.fingerprint);
    playScreen(true);
  }
  if(current&&!current.readingResume&&stats().confirmed&&recommendation.level>level){
    select(recommendation.level,recommendation.variant);
  }
  startReading();
  if(current?.readingResume)restore();
  else startGuided();
  setDrawer(drawer);
  void refreshMidi().catch(()=>{}); // Discovery may complete after the screen opens.
}
