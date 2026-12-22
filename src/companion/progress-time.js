import {progressType,progressTypeLabel} from './practice-area.js';
import {localDate, weekOf, addDays, daysUntil, ACTIVITIES} from './model.js';
import {shareablePractice, socialEntryCopy} from './social-share-model.js';
import {ui, getAppLanguage} from './locale.js';
import {formatProgressDuration as durationLabel} from './progress-duration.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateLabel = (date, options={day:'numeric',month:'short'}) => new Intl.DateTimeFormat(getAppLanguage(),options).format(new Date(date+'T12:00:00'));
const dateRange = (start,end) => `${dateLabel(start,{day:'numeric',month:'short',year:'numeric'})} – ${dateLabel(end,{day:'numeric',month:'short',year:'numeric'})}`;
export const TIME_RANGES = ['7d','1m','3m','6m','ytd','1y'];

// Calendar months are clamped before shifting so month-end dates never overflow.
function monthsBefore(date, count) {
  const d=new Date(date+'T12:00:00'),day=d.getDate();
  d.setDate(1); d.setMonth(d.getMonth()-count);
  const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  d.setDate(Math.min(day,last));return localDate(d);
}
export function practiceTime(data,{range='3m',type='',workId='',today=localDate(),overview=false}={}) {
  if(!TIME_RANGES.includes(range))range='3m';
  const start=overview?addDays(weekOf(today),-77):range==='7d'?addDays(today,-6):range==='ytd'?today.slice(0,4)+'-01-01':addDays(monthsBefore(today,{'1m':1,'3m':3,'6m':6,'1y':12}[range]),1);
  const length=daysUntil(today,start)+1,previousStart=addDays(start,-length),previousEnd=addDays(start,-1);
  const daily=!overview&&['7d','1m'].includes(range),buckets=[];
  for(let cursor=daily?start:weekOf(start);cursor<=today;cursor=addDays(cursor,daily?1:7)) {
    buckets.push({start:cursor<start?start:cursor,end:daily?cursor:[addDays(cursor,6),today].sort()[0],ms:0});
  }
  let totalMs=0,previousMs=0,weekMs=0;
  const sessions=[],week=weekOf(today),byDate=new Map();
  for(const session of data.sessions) {
    if(!shareablePractice(session, today))continue;
    // Only explicitly timed blocks may be assigned to a type or a piece.
    // Session-wide work tags cannot divide a mixed practice's time reliably.
    const ms=!type&&!workId?session.elapsedMs:(session.results||[]).reduce((sum,r)=>sum+((!type||progressType(r.block)===type)&&(!workId||r.block.workId===workId)?Math.max(0,r.elapsedMs):0),0);
    if(!(ms>0))continue;
    if(session.date>=week)weekMs+=ms;
    if(session.date>=previousStart&&session.date<=previousEnd)previousMs+=ms;
    if(session.date<start)continue;
    totalMs+=ms;sessions.push(session);byDate.set(session.date,(byDate.get(session.date)||0)+ms);
  }
  for(const bucket of buckets)for(let date=bucket.start;date<=bucket.end;date=addDays(date,1))bucket.ms+=byDate.get(date)||0;
  return {start,end:today,previousStart,previousEnd,totalMs,previousMs,weekMs,sessions,days:byDate.size,byDate,buckets,daily};
}

export function timeChartMarkup(metrics, {selectable=false, selectedWeek=metrics.buckets.at(-1)?.start, selectionAction='progress-time-week'}={}) {
  const {buckets}=metrics,w=420,h=230,left=10,top=18,bottom=42;
  const peak=Math.max(1,...buckets.map(b=>b.ms/60000)),step=peak<=30?10:peak<=90?30:peak<=180?60:peak<=360?120:Math.ceil(peak/180)*60,max=Math.ceil(peak/step)*step;
  const tickLabels=[0,.5,1].map(f=>durationLabel(max*f*60000));
  const right=Math.max(58,...tickLabels.map(label=>label.length*8+16)),plotW=w-left-right,plotH=h-top-bottom;
  const x=i=>left+i*plotW/Math.max(1,buckets.length-1),y=ms=>top+plotH*(1-ms/60000/max);
  const path=buckets.map((b,i)=>`${i?'L':'M'}${x(i).toFixed(2)},${y(b.ms).toFixed(2)}`).join(' '),last=buckets.length-1;
  const ticks=[0,.5,1].map((f,i)=>{const py=top+plotH*(1-f);return `<line x1="${left}" y1="${py}" x2="${w-right}" y2="${py}" class="cp-time-grid"/><text x="${w-right+12}" y="${py+4}">${tickLabels[i]}</text>`;}).join('');
  const labels=[...new Set([0,Math.round(last/3),Math.round(last*2/3),last])].map(i=>`<text x="${x(i)}" y="${h-12}" text-anchor="${i===0?'start':i===last?'end':'middle'}">${esc(dateLabel(buckets[i].start,metrics.daily?{day:'numeric',month:'short'}:{month:'short',day:'numeric'}))}</text>`).join('');
  const selectedIndex=buckets.findIndex(b=>b.start===selectedWeek),hitWidth=Math.min(44,plotW/Math.max(1,last));
  const points=buckets.map((b,i)=>{
    const selected=selectable?i===selectedIndex:i===last;
    const label=`${dateRange(b.start,b.end)}: ${durationLabel(b.ms)}`;
    const point=`${selected?`<circle cx="${x(i)}" cy="${y(b.ms)}" r="12" fill="currentColor" opacity=".16" aria-hidden="true"/>`:''}<circle cx="${x(i)}" cy="${y(b.ms)}" r="${selected?6:3.5}" class="cp-time-point"><title>${esc(label)}</title></circle>`;
    return selectable?`<g class="cp-time-week" role="button" tabindex="0" aria-label="${esc(label)}" aria-pressed="${selected}" data-action="${esc(selectionAction)}" data-id="${b.start}"><title>${esc(label)}</title>${point}<rect x="${Math.max(0,x(i)-hitWidth/2)}" y="${y(b.ms)-22}" width="${hitWidth}" height="44" class="cp-time-hit"/></g>`:point;
  }).join('');
  return `<figure class="cp-time-chart"><svg viewBox="0 0 ${w} ${h}" role="${selectable?'group':'img'}" aria-label="${esc(ui('Recorded practice time','Tiempo de práctica registrado'))}"><defs><linearGradient id="practice-time-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity=".32"/><stop offset="100%" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>${ticks}<path d="${path} L${x(last)},${top+plotH} L${left},${top+plotH} Z" fill="url(#practice-time-fill)"/><path d="${path}" class="cp-time-line"/>${points}${labels}</svg><figcaption class="muted">${metrics.daily?ui('Daily practice','Práctica diaria'):ui('Weekly practice · current week in progress','Práctica semanal · semana actual en curso')}</figcaption></figure>${!metrics.totalMs?`<p class="cp-time-empty muted" role="status">${ui('No saved practice in this period.','No hay práctica guardada en este periodo.')}</p>`:''}`;
}

export function practiceTimeOverviewMarkup(data, selectedWeek='') {
  const today = localDate();
  if (!data.sessions.some(session => shareablePractice(session, today))) {
    return `<section class="cp-card cp-time-overview"><h2>${ui('Practice time','Tiempo de práctica')}</h2><p class="muted">${ui('Your progress will appear after your first practice.','Tu progreso aparecerá después de tu primera práctica.')}</p><button type="button" data-action="practice">${ui('Practice','Practicar')}</button></section>`;
  }
  const m=practiceTime(data,{overview:true,today});
  const selected=m.buckets.find(b=>b.start===selectedWeek)||m.buckets.at(-1),current=selected===m.buckets.at(-1);
  const title=current?ui('This week','Esta semana'):dateRange(selected.start,selected.end);
  return `<section class="cp-card cp-time-overview"><div class="cp-time-summary" aria-live="polite" aria-atomic="true"><h2>${esc(title)}</h2><div class="cp-time-stats"><div><strong>${durationLabel(selected.ms)}</strong><span>${ui('Practice time','Tiempo de práctica')}</span></div>${data.preferences.weeklyMinutes>0?`<div><strong>${durationLabel(data.preferences.weeklyMinutes*60000)}</strong><span>${current?ui('Weekly goal','Objetivo semanal'):ui('Current weekly goal','Objetivo semanal actual')}</span></div>`:''}</div></div><p class="cp-time-caption muted">${ui('Past 12 weeks','Últimas 12 semanas')}</p>${timeChartMarkup(m,{selectable:true,selectedWeek:selected.start})}<div class="cp-time-actions"><button type="button" class="cp-time-more" data-action="progress-time">${ui('More details','Más detalles')} <span aria-hidden="true">→</span></button>${selected.ms > 0 ? `<button type="button" class="cp-time-more" data-action="share-week" data-id="${selected.start}">${socialEntryCopy().shareWeek}</button>` : ''}</div></section>`;
}

export function practiceTimeDetailMarkup(data,filters={}) {
  const m=practiceTime(data,filters),type=filters.type||'',workId=filters.workId||'',range=filters.range||'3m';
  const selected=m.buckets.find(b=>b.start===filters.selectedPeriod);
  const selectedLabel=selected?(selected.start===selected.end?dateLabel(selected.start,{day:'numeric',month:'short',year:'numeric'}):dateRange(selected.start,selected.end)):'';
  const available=new Set(data.sessions.flatMap(s=>(s.results||[]).map(r=>progressType(r.block))));
  const types=[...Object.keys(ACTIVITIES),'quick'].filter(id=>!['theory','quick'].includes(id)||available.has(id)||id===type)
    .map(id=>[id,progressTypeLabel(id)]);
  const recorded=new Set(data.sessions.flatMap(s=>(s.results||[]).map(r=>r.block.workId).filter(Boolean)));
  const works=new Map(data.works.filter(w=>!w.trashedAt||recorded.has(w.id)).map(w=>[w.id,w.title]));
  for(const id of recorded)if(!works.has(id))works.set(id,ui('Unavailable piece','Obra no disponible'));
  const options=(entries,value)=>entries.map(([id,label])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`).join('');
  const percentage=m.previousMs>0?Math.round((m.totalMs-m.previousMs)/m.previousMs*100):null;
  const rangeLabels=[ui('7D','7D'),ui('1M','1M'),ui('3M','3M'),ui('6M','6M'),ui('YTD','Año'),ui('1Y','1A')];
  const rangeNames=[ui('7 days','7 días'),ui('1 month','1 mes'),ui('3 months','3 meses'),ui('6 months','6 meses'),ui('Year to date','Año actual'),ui('1 year','1 año')];
  return `<div class="cp-time-filters"><label>${ui('Practice type','Tipo de práctica')}<select id="progress-time-type" data-time-filter="type">${options([['',ui('All practice','Toda la práctica')],...types],type)}</select></label><label class="cp-time-work-filter">${ui('Repertoire piece','Pieza del repertorio')}<span class="cp-time-work-control"><span aria-hidden="true">${esc(works.get(workId) || ui('All pieces','Todas las piezas'))}</span><select id="progress-time-work" data-time-filter="workId">${options([['',ui('All pieces','Todas las piezas')],...works],workId)}</select></span></label></div><section class="cp-card cp-time-detail"><h2>${selected?esc(selectedLabel):ui('Total practice time','Tiempo total de práctica')}</h2><div class="cp-time-total" aria-live="polite" aria-atomic="true"><strong>${durationLabel(selected?selected.ms:m.totalMs)}</strong><span class="muted">${selected?ui('Practice time','Tiempo de práctica'):esc(dateRange(m.start,m.end))}</span></div>${(selected ? selected.ms : m.totalMs) > 0 ? `<button type="button" class="cp-time-share" data-action="share-progress">${socialEntryCopy().shareProgress}</button>` : ''}<p class="cp-time-comparison muted">${selected?`<button type="button" class="cp-time-reset" data-action="progress-time-clear">${ui('Total practice time','Tiempo total de práctica')}</button><span>${esc(dateRange(m.start,m.end))}</span>`:`${percentage===null?ui('No practice in the previous period','Sin práctica en el periodo anterior'):`${percentage>0?'+':''}${percentage}% ${ui('vs. previous period','frente al periodo anterior')}`}<span>${esc(dateRange(m.previousStart,m.previousEnd))}</span>`}</p>${timeChartMarkup(m,{selectable:true,selectedWeek:selected?.start||'',selectionAction:'progress-time-point'})}<nav class="cp-time-ranges" aria-label="${ui('Date range','Rango de fechas')}">${TIME_RANGES.map((id,i)=>`<button type="button" data-action="progress-time-range" data-id="${id}" aria-label="${rangeNames[i]}" aria-pressed="${id===range}">${rangeLabels[i]}</button>`).join('')}</nav><p class="cp-time-scope muted">${ui('Filters count only time recorded for matching blocks.','Los filtros cuentan solo el tiempo registrado en los bloques que coinciden.')}</p>${timeChartValues(m)}</section>`;
}
function timeChartValues(m) {
  return `<details class="cp-time-values"><summary>${ui('View chart values','Ver valores de la gráfica')}</summary><table><thead><tr><th>${ui('Period','Periodo')}</th><th>${ui('Practice time','Tiempo de práctica')}</th></tr></thead><tbody>${m.buckets.map(b=>`<tr><td>${esc(b.start===b.end?dateLabel(b.start):dateRange(b.start,b.end))}</td><td>${durationLabel(b.ms)}</td></tr>`).join('')}</tbody></table></details>`;
}
