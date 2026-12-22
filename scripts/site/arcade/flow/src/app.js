// SPDX-License-Identifier: GPL-3.0-only
import {createMidi} from './midi.js';
import {instruments,chooseInstrument,instrumentIntermission} from './instruments.js';
import {Game,difficulty} from './engine.js';
import {FlowGame,flowDifficulty} from './flow.js';
import {lightKeys} from './flow-stage.js';
import {setupFlowUI,renderFlowUI,finishFlowUI} from './flow-ui.js';
import {initializeCarDisplay} from './car-display.js';
initializeCarDisplay();
import {t,language,setLanguage,applyLanguage} from './locale.js';
import {ac,playNote,loadPiano,pianoReady,noteDuration,loadInstrument,setInstrument} from './audio.js';
const $=id=>document.getElementById(id);
const flow=(new URLSearchParams(location.search).get('flow') ?? document.documentElement.dataset.flow)==='1';
const Run=flow?FlowGame:Game;
const bestKey=flow?'spino-flow-best':'spino-game-best';
const difficultyKey=flow?'spino-flow-difficulty':'spino-game-difficulty';
let endTimer=null;let game,paused=false,origin=0,elapsed=0,frame,best=0,effects=[];
try{best=Number(localStorage.getItem(bestKey))||0;}catch{}
let instrumentId='piano',instrumentBoundary=null,intermissionCount=0;
let names;let keyboardClef='treble',keyboardStart=60,shownClefChange=null;
function keyboard(){names=language()!=='en'?['Do','Do♯','Re','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si','Do']:['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B','C'];
}
const shortcuts={a:60,w:61,s:62,e:63,d:64,f:65,t:66,g:67,y:68,h:69,u:70,j:71,k:72};
const white=[60,62,64,65,67,69,71,72];
$('best').textContent=`${t("Personal best","Récord personal")} · ${best} ${t("points","puntos")}`;
function pitchName(midi,octave=false){return names[midi%12]+(octave?Math.floor(midi/12)-1:'');}
function drawKeyboard(){keyboard();const pitches=Array.from({length:13},(_,i)=>keyboardStart+i);const whiteKeys=pitches.filter(m=>[0,2,4,5,7,9,11].includes(m%12)),blackKeys=pitches.filter(m=>![0,2,4,5,7,9,11].includes(m%12));Object.keys(shortcuts).forEach(k=>delete shortcuts[k]);['a','s','d','f','g','h','j','k'].forEach((key,i)=>shortcuts[key]=whiteKeys[i]);['w','e','t','y','u'].forEach((key,i)=>shortcuts[key]=blackKeys[i]);$('piano').dataset.start=String(keyboardStart);
 $('piano').innerHTML=whiteKeys.map((m,i)=>`<button class="key white" data-midi="${m}" style="left:${i*12.5}%;width:12.5%" aria-label="${pitchName(m,true)}"><b>${pitchName(m,flow&&m%12===keyboardStart%12)}</b><small>${Object.keys(shortcuts).find(k=>shortcuts[k]===m).toUpperCase()}</small></button>`).join('')+blackKeys.map(m=>`<button class="key black" data-midi="${m}" style="left:${whiteKeys.filter(p=>p<m).length*12.5-4}%" aria-label="${pitchName(m,true)}"><b>${pitchName(m,flow&&m%12===keyboardStart%12)}</b><small>${Object.keys(shortcuts).find(k=>shortcuts[k]===m).toUpperCase()}</small></button>`).join('');
 const isBlack=m=>[1,3,6,8,10].includes(m%12);if(isBlack(keyboardStart+13))$('piano').insertAdjacentHTML('beforeend','<span class="key black edge-key" aria-hidden="true" style="left:96%"></span>');if(isBlack(keyboardStart-1))$('piano').insertAdjacentHTML('beforeend','<span class="key black edge-key" aria-hidden="true" style="left:-4%"></span>');
}
function clock(){return paused?elapsed:performance.now()-origin;}
function feedback(message,bad=false){$('feedback').textContent=message;$('feedback').className=bad?'bad':'good';}
function start(){clearTimeout(endTimer);endTimer=null;document.getAnimations().forEach(a=>{if(!flow||a.animationName!=='drift')a.cancel();});cancelAnimationFrame(frame);$('pause-menu').close();document.body.classList.add('playing');if(!history.state?.gameGuard)history.pushState({gameGuard:true},'');$('result').close();instrumentId=setInstrument('piano');instrumentBoundary=null;intermissionCount=0;game=new Run(Math.random,Number($('difficulty').value));effects=[];paused=false;elapsed=0;origin=performance.now();$('home').hidden=true;$('game').hidden=false;$('pause').innerHTML='<i class="pause-symbol" aria-hidden="true"></i><span>'+t('Pause','Pausar')+'</span>';ac();feedback(t("Get ready · first note in 3.5 seconds","Prepárate · primera nota en 3,5 segundos"));render();frame=requestAnimationFrame(tick);}
function finish(){cancelAnimationFrame(frame);$('pause-menu').close();const record=game.score>best;if(record){best=game.score;try{localStorage.setItem(bestKey,String(best));}catch{}}$('final-score').textContent=`${game.score} ${t("points","puntos")}`;$('stats').textContent=`${game.correct} ${t("correct notes · Level","notas correctas · Nivel")} ${game.level}`;$('record').textContent=record?t("New personal best!","¡Nuevo récord personal!"):`${t("Personal best","Récord personal")}: ${best}`;if(flow)finishFlowUI(game,language());$('result').showModal();}
function tick(){if(!paused&&!game.over){const events=game.advance(clock());if(events.length){feedback(protectionFeedback(events.at(-1),t('Missed','Nota perdida')),true);events.forEach(e=>animateAnswer(e));}render();if(game.over)scheduleFinish();}else if(game.over&&!$('result').open){game.time=clock();render();scheduleFinish();}if(!$('result').open)frame=requestAnimationFrame(tick);}

const yFor=(m,clef=keyboardClef)=>{const steps=[0,0,1,2,2,3,3,4,5,5,6,6];const position=Math.floor(m/12)*7+steps[m%12];const reference=clef==='bass'?28:35;return (clef==='bass'?160:220)-(position-reference)*12;};
function animateAnswer(result){
  if(!result.note)return;
  const hit=['perfect','good','corrected'].includes(result.type);
  if(flow && hit){
    lightKeys(result);
    return;
  }
  effects.push({x:Math.max(145,Math.min(950,190+(result.note.at-game.time)/1000*145)),y:yFor(result.note.midi,result.note.clef),hit,perfect:result.type==='perfect',points:result.points,born:performance.now()});
  if(result.streakBonus||result.recharged)flyReward(result);
  if(flow||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const wrap=document.querySelector('.staff-wrap');
  if(result.type==='perfect')wrap.animate([{filter:'brightness(1)'},{filter:'brightness(1.35)',offset:.2},{filter:'brightness(1)'}],{duration:650});
  wrap.animate(hit?[{boxShadow:'inset 0 0 0 2px #5bf5d0, 0 0 28px #5bf5d055'},{boxShadow:'inset 0 0 0 0 transparent, 0 0 0 transparent'}]:[{transform:'translateX(0)',boxShadow:'inset 0 0 60px #ff5ca855'},{transform:'translateX(-6px)',offset:.2},{transform:'translateX(6px)',offset:.4},{transform:'translateX(-3px)',offset:.6},{transform:'translateX(0)',boxShadow:'inset 0 0 0 transparent'}],{duration:hit?460:380});
  $(hit?'score':'lives').animate([{transform:'scale(1)',color:hit?'#5bf5d0':'#ff5ca8'},{transform:'scale(1.2)',offset:.35},{transform:'scale(1)'}],{duration:400});
  $('feedback').animate([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220});
}
function render(){const clef=game.clefAt();const start=game.keyboardStartAt();if(keyboardClef!==clef||keyboardStart!==start){keyboardClef=clef;keyboardStart=start;drawKeyboard();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('piano').animate([{transform:'translateX(18px)',opacity:.4},{transform:'translateX(0)',opacity:1}],{duration:650});}const upcoming=game.notes[0];const d=upcoming?{...difficulty(game.level),bpm:upcoming.bpm,beats:upcoming.beats}:difficulty(game.level);$('score').textContent=game.score;$('protection').hidden=game.mistakeLimit()===1;$('protection').textContent=(game.mistakeLimit()-game.mistakes)+' '+t('mistakes / ♥','fallos / ♥');$('level').textContent=game.level;$('lives').innerHTML=Array.from({length:3},(_,i)=>`<span class="${game.lives>i&&game.lives<i+1?'half-heart':''}">${i<Math.min(3,game.lives)?'♥':'♡'}</span>`).join(' ')+(game.goldHealth?` <span class="gold-hearts">${Array.from({length:Math.ceil(game.goldHealth/2)},(_,i)=>`<span class="${i===Math.ceil(game.goldHealth/2)-1&&game.goldHealth%2?'cracked':''}" title="${t('Gold heart','Corazón dorado')}">♥</span>`).join(' ')}</span>`:'');$('lives').setAttribute('aria-label',`${game.lives} ${t("lives","vidas")}`);
  if(flow){
    const incoming=upcoming?.transition && game.notes.find(n=>n.phrase)?.bpm;
    $('pace').textContent=incoming && incoming!==d.bpm ? `${d.bpm} → ${incoming} BPM` : `${d.bpm} BPM`;
  }else{
    $('pace').textContent=`${d.bpm} BPM · ${d.beats===4?t("Whole","Redondas"):d.beats===2?t("Half","Blancas"):t("Quarter","Negras")} ${t('notes','notas')}`;
    $('window').textContent=`${t('Early','Anticipación')} ${upcoming?.earlyWindow||Math.round(d.window*1.25)} · ${t('Late','Retraso')} ${upcoming?.lateWindow||Math.round(d.window*.65)} ms`;
  }
  $('combo').innerHTML=`<span class="streak-count"><b>⚡ ${game.combo}</b> ${t("STREAK","RACHA")}</span><span class="streak-goal">${20-game.combo%20} → ♥</span><span class="recharge-track" role="progressbar" aria-label="Life recharge" aria-valuemin="0" aria-valuemax="20" aria-valuenow="${game.combo%20}"><i style="width:${game.combo%20*5}%"></i></span>`;
  const rest=game.restAt();$('clef-change').hidden=!rest?.positionTo;
  const countdown=rest && Math.ceil(((flow && upcoming ? upcoming.at : rest.end)-game.time)/1000);
  if(rest?.positionTo){$('clef-glyph').textContent=rest.changeTo?(rest.changeTo==='bass'?'𝄢':'𝄞'):'↔';$('clef-change-title').textContent=rest.changeTo?(rest.changeTo==='bass'?t('Bass clef','Clave de fa'):t('Treble clef','Clave de sol')):t('New keyboard position','Nueva posición del teclado');$('clef-change-range').textContent=pitchName(rest.positionTo,true)+' → '+pitchName(rest.positionTo+12,true);$('clef-change-countdown').textContent=t('Get ready','Prepárate')+' · '+countdown+' s';if(shownClefChange!==rest.start){shownClefChange=rest.start;effects=[];if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('clef-glyph').animate([{transform:'scale(.4) rotate(-15deg)',opacity:0},{transform:'scale(1.2)',opacity:1,offset:.6},{transform:'scale(1)',opacity:1}],{duration:700});}}
  const phrase=upcoming?.phrase;const transition=upcoming?.transition;
  const boundary=rest?.start;
  if(rest&&boundary!==instrumentBoundary){instrumentBoundary=boundary;intermissionCount++;if(instrumentIntermission(rest,intermissionCount)){instrumentId=setInstrument(chooseInstrument(game.keyboardStartAt(),instrumentId));const badge=$('instrument-badge');if(!matchMedia('(prefers-reduced-motion: reduce)').matches)badge.animate([{transform:'scale(.85)',opacity:.3},{transform:'scale(1.08)',opacity:1},{transform:'scale(1)',opacity:1}],{duration:650});}}
  const instrument=instruments.find(i=>i.id===instrumentId);$('instrument-badge').innerHTML=`<span aria-hidden="true">${instrument.icon}</span><span>${instrument.names[language()==='es'?1:language()==='ca'?2:0]}</span>`;
  $('phrase-banner').textContent=rest?`${t('Take a breath · resumes in','Respira · continuamos en')} ${countdown} s`:transition?`♫ ${t('Linking to','Enlace hacia')} ${phraseTitle(transition.title)}`:phrase?`♫ ${phraseTitle(phrase.title)}`:t('Read the notes · a familiar tune is coming','Lee las notas · pronto llegará una melodía conocida');
  $('phrase-banner').classList.toggle('is-phrase',!!phrase||!!transition);
  $('staff').setAttribute('viewBox',innerWidth<600?'0 30 600 260':'0 0 1000 280');
  const speed=145;const target=190;const next=game.notes[0];const earlyBand=(next?.earlyWindow||d.window*1.25)/1000*speed;const lateBand=(next?.lateWindow||d.window*.65)/1000*speed;
  let svg=`<defs><filter id="ink"><feTurbulence baseFrequency=".65" numOctaves="2" seed="8" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale=".3"/></filter></defs><rect x="${target-lateBand}" y="63" width="${earlyBand+lateBand}" height="177" rx="14" class="timing-zone" fill="#d8715212" stroke="#d87152" stroke-width="3" stroke-dasharray="8 6"/><path d="${[100,124,148,172,196].map(y=>`M40 ${y}H980`).join(' ')}" stroke="#262434" stroke-width="1.6"/>${clef==='bass'?'<g class="bass-clef" fill="#191824"><circle cx="58" cy="124" r="6"/><path d="M57 124C48 99 83 98 83 123C83 151 57 170 44 178" fill="none" stroke="#191824" stroke-width="7" stroke-linecap="round"/><circle cx="97" cy="112" r="4"/><circle cx="97" cy="136" r="4"/></g>':'<text x="48" y="188" font-size="105" fill="#191824" font-family="serif">𝄞</text>'}<path d="M${target} 66V239" stroke="#bb512b" stroke-width="5" stroke-linecap="round"/><path d="M${target-9} 54L${target} 66L${target+9} 54" fill="#bb512b"/><text x="${target}" y="${flow?276:264}" text-anchor="middle" fill="#bb512b" font-size="16" font-weight="800">${t('PLAY HERE','TOCA AQUÍ')}</text>`;
  for(const n of game.notes){if(n.clef!==clef)continue;const x=target+(n.at-game.time)/1000*speed;if(x>1000||x<0)continue;const y=yFor(n.midi,n.clef);const color='#191824';if(y>=220)for(let ledger=220;ledger<=y;ledger+=24)svg+=`<path d="M${x-23} ${ledger}H${x+23}" stroke="#191824" stroke-width="2"/>`;if(y<=76)for(let ledger=76;ledger>=y;ledger-=24)svg+=`<path d="M${x-23} ${ledger}H${x+23}" stroke="#191824" stroke-width="2"/>`;svg+=`<g class="notation" filter="url(#ink)"><ellipse cx="${x}" cy="${y}" rx="15" ry="10" transform="rotate(-16 ${x} ${y})" fill="${n.beats===1?color:'#fffefa'}" stroke="${color}" stroke-width="3"/>${n.beats<4?`<path d="M${x+13} ${y}V${y-62}" stroke="${color}" stroke-width="3"/>`:''}${[1,3,6,8,10].includes(n.midi%12)?`<text x="${x-40}" y="${y+9}" fill="${color}" font-size="30">${[3,8,10].includes(n.midi%12)?'♭':'♯'}</text>`:''}${n.showName?`<text x="${x}" y="${y+37}" text-anchor="middle" fill="${color}" font-size="17">${pitchName(n.midi,flow&&n.midi%12===n.keyboardStart%12)}</text>`:''}</g>`;}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  effects=effects.filter(e=>performance.now()-e.born<950);
  for(const e of effects){const p=(performance.now()-e.born)/950;const r=reduced?24:20+p*85;const color=e.perfect?'#a55b00':e.hit?'#087f68':'#cf3455';svg+=`<g class="answer-effect" opacity="${1-p}"><circle cx="${e.x}" cy="${e.y}" r="${r}" fill="none" stroke="${color}" stroke-width="${4*(1-p)+1}"/>`;if(e.hit&&!reduced){for(let i=0;i<(e.perfect?16:8);i++){const a=i*Math.PI/(e.perfect?8:4);svg+=`<circle cx="${e.x+Math.cos(a)*r}" cy="${e.y+Math.sin(a)*r}" r="3" fill="${color}"/>`;}}if(e.perfect)svg+=`<circle cx="${e.x}" cy="${e.y}" r="${r*.65}" fill="none" stroke="#fff0b5" stroke-width="2"/>`;svg+=`<text x="${e.x}" y="${e.y-25-(reduced?0:p*35)}" text-anchor="middle" fill="${color}" font-size="32" font-weight="900">${e.perfect?t("PERFECT","PERFECTO"):e.hit?'✓':'×'}</text>${e.hit?`<text x="${e.x}" y="${e.y+35-(reduced?0:p*25)}" text-anchor="middle" fill="${color}" font-size="28" font-weight="900">+${e.points}</text>`:''}</g>`;}
  $('staff').innerHTML=svg;
  if(flow)renderFlowUI(game,language());
}
function input(midi){if(!game||paused||game.over||$('result').open||$('game').hidden)return;if(game.restAt(clock())){feedback(t("Take a breath · no notes to play","Respira · no hay notas que tocar"));return;}const targetNote=game.notes[0];playNote(midi,targetNote?.midi===midi?noteDuration(targetNote):.35);const key=document.querySelector(`[data-midi="${midi}"]`);key?.classList.add('pressed');setTimeout(()=>key?.classList.remove('pressed'),160);const result=game.play(midi,clock());if(!game.over){clearTimeout(endTimer);endTimer=null;}const labels={ignored:t('Missed','Nota perdida'),corrected:t('Corrected! · half the penalty recovered','¡Corregido! · recuperas la mitad de la penalización'),retry:t('Try again before the note leaves','Repite antes de que salga la nota'),perfect:t("Perfect!","¡Perfecto!"),good:t("Good!","¡Bien!"),wrong:t("Wrong note · heart hit","Nota incorrecta · corazón golpeado"),early:t("Too early · heart hit","Demasiado pronto · corazón golpeado"),late:t("Too late · heart hit","Demasiado tarde · corazón golpeado"),over:t("Game over","Fin de la partida")};feedback(result.levelUp?`${t("Level","Nivel")} ${game.level} · ${t("keep the flow!","sigue el ritmo!")}`:result.type==='perfect'?`${t("Perfect!","¡Perfecto!")} +${result.points} ${t("points","puntos")}`:labels[result.type]||'',!['perfect','good'].includes(result.type)&&!(flow&&result.type==='corrected'));if(result.streakBonus||result.recharged){feedback(`${result.recharged?t('♥ Heart recharged! · ','♥ ¡Corazón recargado! · '):''}${game.combo} ${t("note streak!","¡notas seguidas!")} +${result.streakBonus} ${t("bonus","de bonificación")}`);if(!flow&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('combo').animate([{transform:'scale(1)',color:'#ffd36f'},{transform:'scale(1.12)',offset:.4},{transform:'scale(1)'}],{duration:550});}
if(['wrong','early','late'].includes(result.type))feedback(protectionFeedback(result,labels[result.type].split(' · ')[0]),true);
result.expired?.forEach(e=>animateAnswer(e));animateAnswer(result);render();if(game.over)scheduleFinish();}
$('piano').addEventListener('pointerdown',e=>{const key=e.target.closest('[data-midi]');if(key){e.preventDefault();input(Number(key.dataset.midi));}});
document.addEventListener('keydown',e=>{if(e.target.closest('select,input,textarea')||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;if(e.code==='Space'&&game&&!game.over&&!$('game').hidden&&!$('result').open){e.preventDefault();togglePause();}else if(shortcuts[e.key.toLowerCase()]){e.preventDefault();input(shortcuts[e.key.toLowerCase()]);}});
function togglePause(){if(!game||game.over)return;if(paused){origin=performance.now()-elapsed;paused=false;feedback(t("Keep the rhythm","Sigue el ritmo"));}else{elapsed=clock();paused=true;feedback(t("Paused · press Resume","En pausa · pulsa Continuar"));}if(paused){if(!$('pause-menu').open)$('pause-menu').showModal();}else $('pause-menu').close();}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game&&!game.over&&!paused)togglePause();});
$('start').onclick=start;$('retry').onclick=start;$('pause').onclick=togglePause;$('quit').onclick=()=>{game.over=true;finish();};$('resume').onclick=togglePause;
$('result').addEventListener('cancel',e=>e.preventDefault());$('home-button').onclick=()=>{$('result').close();$('game').hidden=true;$('home').hidden=false;document.body.classList.remove('playing');$('best').textContent=`${t("Personal best","Récord personal")} · ${best} ${t("points","puntos")}`;};

function updateOptions(){
  applyLanguage();drawKeyboard();updateDifficultyPicker();$('pause').innerHTML='<i class="pause-symbol" aria-hidden="true"></i><span>'+t('Pause','Pausar')+'</span>';updateFlag();$('sound-status').textContent=pianoReady()?t('Sampled grand piano','Piano de cola con muestras'):t('Loading piano samples…','Cargando muestras de piano…');$('language').value=language();
  const level=Number($('difficulty').value);
  const d=difficulty(level);
  const rhythm=d.beats===4?t('whole notes','redondas'):d.beats===2?t('half notes','blancas'):t('quarter notes','negras');
  $('difficulty-description').textContent=`${d.bpm} BPM · ${rhythm} · ${d.pitches.length} ${t('pitches','notas')}`;
  if(flow)setupFlowUI({language:language(),difficulty:flowDifficulty(level),level});
  $('best').textContent=`${t('Personal best','Récord personal')} · ${best} ${t('points','puntos')}`;
}
if(flow)$('difficulty').value='3';
try{const saved=localStorage.getItem(difficultyKey);if(['1','3','5','6'].includes(saved))$('difficulty').value=saved;}catch{}
$('difficulty').onchange=()=>{try{localStorage.setItem(difficultyKey,$('difficulty').value);}catch{}updateOptions();};
$('language').onchange=()=>{setLanguage($('language').value);updateOptions();};
updateOptions();

loadPiano().then(ready=>{document.querySelector('#sound-status').textContent=ready?t('Sampled grand piano','Piano de cola con muestras'):t('Piano loading unavailable · synth fallback','Muestras no disponibles · sonido de respaldo');});

function phraseTitle(title){const ca={'Mary Had a Little Lamb':'La Mary tenia un xai','Ode to Joy':'Oda a l’alegria','Twinkle, Twinkle, Little Star':'Estrelleta','London Bridge':'El pont de Londres','Happy Birthday':'Aniversari feliç','Tarantella-style dance':'Dansa estil tarantel·la'};return language()==='ca'?(ca[title[0]]||title[0]):title[language()==='es'?1:0];}
$('pause-menu').addEventListener('cancel',event=>{event.preventDefault();togglePause();});
function backToPause(){if(game&&!game.over&&!$('game').hidden){if(!paused)togglePause();return true;}return false;}
window.addEventListener('popstate',()=>{if(backToPause())history.pushState({gameGuard:true},'');});
document.addEventListener('backbutton',event=>{if(backToPause())event.preventDefault();});
function flyReward(result){
 const origin=$('staff').getBoundingClientRect(),destination=$('lives').getBoundingClientRect();
 const point=$('staff').createSVGPoint();point.x=190+(result.note.at-game.time)/1000*145;point.y=yFor(result.note.midi,result.note.clef);
 const screen=point.matrixTransform($('staff').getScreenCTM());
 const x=screen.x,y=screen.y;
 document.querySelectorAll('.flying-reward').forEach(el=>el.remove());
 const el=document.createElement('div');el.className='flying-reward';el.textContent=result.recharged?'♥ '+t('+1 HEART','+1 CORAZÓN'):'⚡ '+t('STREAK BONUS','BONUS DE RACHA')+' +250';
 el.style.left=x+'px';el.style.top=y+'px';el.style.maxWidth=Math.min(240,origin.width-12)+'px';$('reward-layer').append(el);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const motion=reduced?[{transform:'translate(-50%,-100%)',opacity:1},{transform:'translate(-50%,-50%)',opacity:0}]:[{transform:'translate(-50%,-100%) scale(.6)',opacity:0},{transform:'translate(-50%,-100%) scale(1)',opacity:1,offset:.2},{transform:'translate(-50%,-100%) scale(1)',opacity:1,offset:.6},{transform:`translate(calc(-50% + ${destination.left+destination.width/2-x}px),calc(-100% + ${destination.top+destination.height/2-y}px)) scale(.4)`,opacity:0}];
 el.animate(motion,{duration:1600,easing:'ease-in-out'}).finished.catch(()=>{}).then(()=>{el.remove();$('lives').animate([{transform:'scale(1)'},{transform:'scale(1.3)',offset:.5},{transform:'scale(1)'}],{duration:reduced?0:350});});
}

function updateFlag(){const lang=language();$('selected-flag').className='flag flag-'+lang;$('language-toggle').setAttribute('aria-label',t('Language','Idioma')+': '+({en:'English',es:'Español',ca:'Català'}[lang]));document.querySelectorAll('[data-language]').forEach(b=>b.hidden=b.dataset.language===lang);}
$('language-toggle').onclick=()=>{const open=$('language-menu').hidden;$('language-menu').hidden=!open;$('language-toggle').setAttribute('aria-expanded',String(open));};
document.querySelectorAll('[data-language]').forEach(button=>button.onclick=()=>{setLanguage(button.dataset.language);updateOptions();$('language-menu').hidden=true;$('language-toggle').setAttribute('aria-expanded','false');$('language-toggle').focus();});
document.addEventListener('click',event=>{if(!event.target.closest('.language-picker')){$('language-menu').hidden=true;$('language-toggle').setAttribute('aria-expanded','false');}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('language-menu').hidden){$('language-menu').hidden=true;$('language-toggle').setAttribute('aria-expanded','false');$('language-toggle').focus();}});

$('about-open').onclick=()=>{$('about-dialog').showModal();};$('about-close').onclick=()=>{$('about-dialog').close();};window.handleAndroidBack=()=>{if($('midi-dialog').open){$('midi-dialog').close();return true;}if(!$('difficulty-menu').hidden){closeDifficulty();return true;}if(!$('language-menu').hidden){$('language-menu').hidden=true;$('language-toggle').setAttribute('aria-expanded','false');return true;}if($('about-dialog').open){$('about-dialog').close();return true;}return backToPause();};

function updateDifficultyPicker(){const select=$('difficulty');$('difficulty-current').textContent=select.selectedOptions[0].textContent;document.querySelectorAll('[data-difficulty]').forEach(button=>{button.textContent=select.querySelector('option[value="'+button.dataset.difficulty+'"]').textContent;button.setAttribute('aria-selected',String(button.dataset.difficulty===select.value));});}
function closeDifficulty(){ $('difficulty-menu').hidden=true;$('difficulty-toggle').setAttribute('aria-expanded','false');document.querySelector('.difficulty-picker').classList.remove('is-open');}
function openDifficulty(){ $('difficulty-menu').hidden=false;$('difficulty-toggle').setAttribute('aria-expanded','true');document.querySelector('.difficulty-picker').classList.add('is-open');document.querySelector('[data-difficulty="'+$('difficulty').value+'"]').focus();}
$('difficulty-toggle').onclick=()=>{$('difficulty-menu').hidden?openDifficulty():closeDifficulty();};
document.querySelectorAll('[data-difficulty]').forEach(button=>button.onclick=()=>{$('difficulty').value=button.dataset.difficulty;$('difficulty').dispatchEvent(new Event('change'));closeDifficulty();$('difficulty-toggle').focus();});
document.querySelector('.difficulty-picker').addEventListener('keydown',event=>{const buttons=[...document.querySelectorAll('[data-difficulty]')];if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();if($('difficulty-menu').hidden){openDifficulty();return;}const index=buttons.indexOf(document.activeElement);buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length].focus();}else if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-difficulty]')){event.preventDefault();event.target.click();}else if(event.key==='Escape'){event.preventDefault();closeDifficulty();$('difficulty-toggle').focus();}});
document.addEventListener('click',event=>{if(!event.target.closest('.difficulty-picker'))closeDifficulty();});
document.querySelector('.difficulty-picker').addEventListener('focusout',event=>{if(!event.currentTarget.contains(event.relatedTarget))closeDifficulty();});

function protectionFeedback(result,label){return label+' · '+(result.lifeLost?t('heart hit','corazón golpeado'):t('protected','protegido')+' · '+result.mistakes+'/'+result.limit);}

// The opening phrase always uses piano. Prioritize it, then load one bank at a
// time for later intermissions so the menu avoids fetching all 259 samples.
$('start').addEventListener('click', async () => {
  await loadPiano();
  for (const {id} of instruments) {
    if (id !== 'piano') await loadInstrument(id);
  }
}, {once:true});

const midi=createMidi(note=>{if($('midi-dialog').open){$('midi-test-note').textContent=t('Note received','Nota recibida')+': '+pitchName(note,true);return;}if(document.querySelector('[data-midi="'+note+'"]'))input(note);},(enabled,count,devices=[],selected)=>{
 $('midi-toggle').setAttribute('aria-pressed',String(enabled));$('midi-toggle').classList.toggle('connected',enabled);
 $('midi-dialog-status').textContent=enabled?t('MIDI connected · play a note to test','MIDI conectado · toca una nota para probar'):count?t('Choose your keyboard','Elige tu teclado'):t('No MIDI keyboards detected','No se detectan teclados MIDI');
 $('midi-devices').replaceChildren();for(const device of devices){const button=document.createElement('button');button.textContent=(device.id===selected?'✓ ':'')+device.name;button.setAttribute('aria-pressed',String(device.id===selected));button.onclick=()=>midi.select(device.id).catch(midiError);$('midi-devices').append(button);}
});
function midiError(error){$('midi-dialog-status').textContent=error.message==='unsupported'?t('MIDI is unavailable on this device','MIDI no está disponible en este dispositivo'):t('Connection failed · check permissions and try again','No se pudo conectar · revisa los permisos y vuelve a intentarlo');$('midi-help').open=true;}
function midiLabels(){const ca=language()==='ca',es=language()==='es';$('midi-bluetooth').hidden=!window.Capacitor?.Plugins?.ArcadeMidi;$('midi-bluetooth').textContent=ca?'Cerca teclat Bluetooth':es?'Buscar teclado Bluetooth':'Find Bluetooth keyboard';$('midi-title').textContent=ca?'Connecta MIDI':es?'Conectar MIDI':'Connect MIDI';$('midi-refresh').textContent=ca?'Actualitza dispositius':es?'Actualizar dispositivos':'Refresh devices';$('midi-disconnect').textContent=ca?'Desconnecta':es?'Desconectar':'Disconnect';$('midi-close').textContent=ca?'Fet':es?'Listo':'Done';$('midi-help').querySelector('summary').textContent=ca?'Ajuda de connexió':es?'Ayuda de conexión':'Connection help';$('midi-help-copy').textContent=ca?'Android incorpora MIDI: normalment no cal instal·lar controladors. Prova un cable USB de dades i un adaptador USB OTG, encén el teclat i selecciona el mode USB MIDI. Si el teclat necessita un controlador propi, consulta el fabricant per a compatibilitat amb Android o una interfície USB MIDI compatible. Aquesta connexió nativa admet USB i dispositius MIDI ja disponibles al sistema; cerca Bluetooth amb el botó Cerca teclat Bluetooth. Si el dispositiu no admet MIDI, pots continuar amb el teclat de pantalla.':es?'Android incorpora MIDI: normalmente no necesitas instalar controladores. Prueba un cable USB de datos y un adaptador USB OTG, enciende el teclado y selecciona su modo USB MIDI. Si requiere un controlador propio, consulta al fabricante sobre compatibilidad con Android o una interfaz USB MIDI compatible. Esta conexión nativa admite USB y dispositivos MIDI ya disponibles en el sistema; busca Bluetooth desde el botón Buscar teclado Bluetooth. Si el dispositivo no admite MIDI, puedes seguir con el teclado en pantalla.':'Android includes MIDI support; a separate driver is normally unnecessary. Try a USB data cable and USB OTG adapter, power on the keyboard and select its USB MIDI mode. If it requires a proprietary driver, check Android compatibility with the manufacturer or use a compatible USB MIDI interface. Native connection supports USB and MIDI devices already available in the system; use Find Bluetooth keyboard to scan. If MIDI is unsupported, continue using the on-screen keyboard.';}
$('midi-toggle').onclick=()=>{midiLabels();$('midi-dialog').showModal();$('midi-test-note').textContent='';midi.refresh().catch(midiError);};$('midi-refresh').onclick=()=>midi.refresh().catch(midiError);$('midi-disconnect').onclick=()=>midi.disconnect().catch(midiError);$('midi-close').onclick=()=>$('midi-dialog').close();

$('midi-bluetooth').onclick=()=>{midi.scanBluetooth().catch(midiError);};

function scheduleFinish(){if(endTimer)return;const a=ac(),time=a.currentTime;[60,55,48].forEach((note,i)=>playNote(note,.45,time+i*.22,.2));endTimer=setTimeout(()=>{endTimer=null;if(game.over)finish();},2500);}
