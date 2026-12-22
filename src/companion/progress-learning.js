import {moreInfo} from './more-info.js';
import {ui,getAppLanguage} from './locale.js';
import {progressRow} from './progress-row.js';
import {practiceTime} from './progress-time.js';
import {shareablePractice} from './social-share-model.js';
import {progressType,progressTypeLabel} from './practice-area.js';
import {readingMilestone} from '../reading/progress.js';
import {readingCopy} from '../reading/copy.js';
import {lessons} from '../reading/lessons-copy.js';
import {quickRecords} from './quick-score.js';
import {localDate} from './model.js';
export {repertoireProgressMarkup} from './repertoire-progress.js';
import {targetById} from './curriculum.js';
import {escapeHTML as esc} from './views.js';

export function techniqueComparisons(sessions,today=localDate()) {
 const groups=new Map();
 for(const s of sessions.filter(s=>shareablePractice(s,today)).sort((a,b)=>a.date.localeCompare(b.date)||(a.startedAt||'').localeCompare(b.startedAt||'')))for(const r of s.results){
  const b=r.block,m=r.measurement;
  if(b.quickPractice||b.readingPath||!['reading','technique'].includes(b.type)||!m||!(m.correct+m.wrong>0))continue;
  const settings=[b.type,b.target,b.hand,b.level??0,b.figures,r.context,m.source,m.timing||b.timing||'timed',m.bpm??b.bpm,m.guide??'unknown',b.input,b.passage||''];
  const key=JSON.stringify(settings);
  if(!groups.has(key))groups.set(key,{block:b,context:r.context,source:m.source,timing:settings[7],bpm:settings[8],guide:settings[9],samples:[]});
  groups.get(key).samples.push({date:s.date,correct:m.correct,wrong:m.wrong});
 }
 return [...groups.values()].map(g=>{
  const rate=items=>Math.round(100*items.reduce((n,r)=>n+r.correct,0)/items.reduce((n,r)=>n+r.correct+r.wrong,0));
  return {...g,before:g.samples.length>=6?rate(g.samples.slice(-6,-3)):null,after:g.samples.length>=6?rate(g.samples.slice(-3)):null};
 });
}

const areas = ['reading','technique','quick'];
const newest = (a,b) => b.date.localeCompare(a.date) || (b.startedAt||'').localeCompare(a.startedAt||'');

export function areaSessions(data, type, today=localDate(), target='') {
  return data.sessions.filter(s=>shareablePractice(s,today) && s.results.some(({block})=>
    progressType(block)===type && (!target || (!block.readingPath && block.target===target))
  )).sort(newest);
}

export function techniqueProgress(data,today=localDate()) {
  return areas.map(type=>{
    const sessions=areaSessions(data,type,today);
    let totalMs=0;
    for(const session of sessions) for(const result of session.results) {
      if(progressType(result.block)===type) totalMs+=Math.max(0,result.elapsedMs||0);
    }
    const {buckets}=practiceTime({sessions},{type,today,range:'3m'});
    return {type,sessions,count:sessions.length,last:sessions[0]?.date,totalMs,weeks:buckets.map(b=>b.ms)};
  });
}

function comparisonMarkup(groups) {
  if(!groups.length)return '';
  const hands={right:ui('Right hand','Mano derecha'),left:ui('Left hand','Mano izquierda'),both:ui('Both hands','Ambas manos')};
  const items=groups.map(g=>{
    const b=g.block;
    const label=targetById(b.target).label;
    const settings=[hands[b.hand]||b.hand,g.bpm+' BPM',g.source==='midi'?'MIDI':ui('Screen','Pantalla'),
      g.timing==='wait'?ui('No tempo','Sin tempo'):ui('With tempo','Con tempo'),
      ui('Level','Nivel')+' '+(b.level??0),ui('Rhythm','Ritmo')+' '+b.figures,
      ui('Guide','Ayuda')+' · '+(g.guide==='unknown'?ui('Not recorded','Sin registrar'):g.guide==='off'?ui('Off','Desactivada'):ui('On','Activada'))];
    const change=g.before===null ? g.samples.length+'/6' : g.before+'% → '+g.after+'%';
    return `<button type="button" class="cp-area-comparison" data-action="${b.type}-target-history" data-id="${esc(b.target)}" title="${ui('Practice history','Historial de práctica')}">
      <span><b>${esc(label)}</b><small>${esc(settings.join(' · '))}</small></span><strong>${change}</strong>
    </button>`;
  }).join('');
  const explanation=groups.some(g=>g.before!==null)
    ? ui('Response accuracy: previous 3 vs latest 3 blocks.','Aciertos: 3 bloques anteriores frente a los 3 últimos.')
    : ui('Need 6 comparable blocks to compare two groups of 3.','Se necesitan 6 bloques comparables para comparar dos grupos de 3.');
  return `<details class="cp-area-comparisons"><summary>${ui('Compare accuracy','Comparar aciertos')}</summary>
    <p>${explanation}</p>${items}</details>`;
}

function areaHighlights(row,today) {
  const {type,sessions}=row;
  const lang=getAppLanguage();
  if(type==='reading'){
    const milestone=readingMilestone({sessions},today);
    if(!milestone)return {};
    const {level,bpm,meter}=milestone,t=readingCopy(lang);
    return {badge:t.level+' '+level,detail:[lessons[lang][level-1][0],(meter.evidenceBpm||bpm)+' bpm',t.progress+' '+meter.successes+'/3'].join(' · ')};
  }
  if(type==='quick'){
    const best=quickRecords(sessions)[0]?.quickScore;
    const score=sessions[0]?.quickScore;
    const points=n=>n.toLocaleString(lang)+' '+ui('points','puntos');
    const attempts=score && score.correct+score.wrong;
    return {
      badge:best ? ui('Personal best','Récord')+' · '+points(best.points) : '',
      detail:attempts ? ui('Last score','Última puntuación')+' · '+points(score.points)+' · '+ui('Accuracy','Aciertos')+' '+Math.round(100*score.correct/attempts)+'%' : '',
    };
  }
  const last=sessions[0]?.results.findLast(r=>progressType(r.block)===type);
  if(!last)return {};
  const {block,measurement:m}=last;
  const total=m && m.correct+m.wrong;
  const tempo=(m?.timing||block.timing)==='wait'?ui('No tempo','Sin tempo'):(m?.bpm||block.bpm)+' bpm';
  return {badge:total?ui('Accuracy','Aciertos')+' '+Math.round(100*m.correct/total)+'%':'',
    detail:[ui('Latest exercise','Último ejercicio'),targetById(block.target).label,tempo].join(' · ')};
}

export function techniqueProgressMarkup(data,today=localDate()) {
  const comparisons=techniqueComparisons(data.sessions,today);
  const help=ui('Each bar shows one week over the last three months. Select the title for saved practices or the chart for times. Quick practice is counted separately from reading.',
    'Cada barra muestra una semana de los últimos tres meses. Toca el título para ver las prácticas guardadas o la gráfica para consultar los tiempos. La práctica rápida se cuenta por separado de la lectura.');
  const rows=techniqueProgress(data,today).map(row=>{
    const {type,count}=row;
    const {badge,detail}=areaHighlights(row,today);
    const groups=comparisons.filter(g=>g.block.type===type);
    const start=type==='quick'?'quick-practice':'prepare';
    return progressRow(row,{
      id:type,title:progressTypeLabel(type),badge:count?badge:ui('Practice','Practicar'),
      action:count?'area-history':start,history:count?ui('Practice history','Historial de práctica'):ui('Practice','Practicar'),
      timeAction:'progress-area-time',
      extra:(detail?`<div class="cp-piece-step">${esc(detail)}</div>`:'')+comparisonMarkup(groups),
    });
  });
  return `<section class="cp-piece-progress cp-area-progress">${moreInfo(`<p>${help}</p>`)}${rows.join('')}</section>`;
}
