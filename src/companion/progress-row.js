import {getAppLanguage,ui} from './locale.js';
import {formatSessionDuration as duration} from './progress-duration.js';
import {escapeHTML as esc} from './views.js';

export const symbol = path => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
export const arrow = symbol('m9 6 6 6-6 6');

function chart({id,title:labelText,weeks,timeAction}) {
  const peak = Math.max(1,...weeks);
  const current = duration(weeks.at(-1));
  const label = ui('This week','Esta semana');
  const title = ui('Practice time','Tiempo de práctica')+' · '+ui('3 months','3 meses');
  return `<button type="button" class="cp-piece-trend" data-action="${timeAction}" data-id="${esc(id)}"
      aria-label="${esc(title+' · '+labelText+' · '+label+' '+current)}" title="${esc(title)}">
    <span class="cp-piece-bars" aria-hidden="true">${weeks.map(ms => `<span${ms ? ` style="height:${(100*ms/peak).toFixed(2)}%"` : ' class="empty"'}></span>`).join('')}</span>
    <span class="cp-piece-week">${label} <b>${current}</b></span>
  </button>`;
}

export function progressRow({count,totalMs,last,weeks},{id,title,badge,action,history,timeAction,extra=''}) {
  const practices = count === 1 ? ui('practice','práctica') : ui('practices','prácticas');
  return `<article class="cp-piece-row">
    <h2><button type="button" data-action="${action}" data-id="${esc(id)}" title="${esc(history)}">
      <span class="cp-piece-name">${esc(title)}</span>${badge ? `<span class="cp-piece-stage">${esc(badge)}</span>` : ''}<span class="sr-only">${esc(history)}</span>${arrow}
    </button></h2>
    <div class="cp-piece-stats${totalMs ? '' : ' full'}">
      ${count ? `<div><strong>${duration(totalMs)}</strong><span>${count} ${practices}</span></div>
      <span>${ui('Last practice:','Última práctica:')} ${esc(new Intl.DateTimeFormat(getAppLanguage(),{day:'numeric',month:'short',year:'numeric'}).format(new Date(last+'T12:00:00')))}</span>` : ui('No saved practice yet.','Todavía no hay prácticas guardadas.')}
    </div>
    ${totalMs ? chart({id,title,weeks,timeAction}) : ''}
    ${extra}
  </article>`;
}
