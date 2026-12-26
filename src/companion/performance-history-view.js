import {getAppLanguage} from './locale.js';
import {escapeHTML as esc} from './views.js';
import {currentPerformances} from './performance-history.js';

const labels = {
  title:['Performance','Rendimiento','Rendiment','Spielentwicklung','Teljesítmény'],
  help:[
    'Weekly medians by recording date. Only saved takes of the same score, passage, parts, input and tempo group are compared.',
    'Medianas semanales por fecha de grabación. Se comparan tomas guardadas de la misma partitura, pasaje, partes, tipo de entrada y grupo de tempo.',
    'Medianes setmanals per data de gravació. Es comparen preses desades de la mateixa partitura, passatge, parts, tipus d’entrada i grup de tempo.',
    'Wochenmediane nach Aufnahmedatum. Verglichen werden gespeicherte Aufnahmen mit derselben Partitur, Passage, Stimmenauswahl, Eingabeart und Tempogruppe.',
    'Heti mediánok a felvétel dátuma szerint. Csak azonos kotta, szakasz, szólamok, bemenet és tempócsoport esetén hasonlítjuk össze a mentett felvételeket.',
  ],
  estimated:['Audio estimate','Estimación de audio','Estimació d’àudio','Audioschätzung','Hangbecslés'],
  score:['Score','Puntuación','Puntuació','Punktzahl','Pontszám'],
  scoreTitle:['Sheet music','Partitura','Partitura','Noten','Kotta'],
  bars:['Bars','Compases','Compassos','Takte','Ütemek'],
  parts:['Parts','Partes','Parts','Stimmen','Szólamok'],
  repeats:['With repeats','Con repeticiones','Amb repeticions','Mit Wiederholungen','Ismétléssel'],
  once:['No repeats','Sin repeticiones','Sense repeticions','Ohne Wiederholungen','Ismétlés nélkül'],
  auto:['Automatic','Automático','Automàtic','Automatisch','Automatikus'],
  fixed:['Fixed','Fijo','Fix','Fest','Rögzített'],
  noTempo:['No tempo','Sin tempo','Sense tempo','Ohne Tempo','Tempó nélkül'],
  week:['Week of','Semana del','Setmana del','Woche ab','Hét kezdete'],
  takes:['Takes','Tomas','Preses','Aufnahmen','Felvételek'],
  notes:['Notes','Notas','Notes','Töne','Hangok'],
  timing:['On time','A tiempo','A temps','Im Takt','Pontos belépés'],
  listen:['Listen','Escuchar','Escolta','Anhören','Meghallgatás'],
  download:['Download','Descargar','Descarrega','Herunterladen','Letöltés'],
  review:[
    'Bars to review · affected takes',
    'Compases para repasar · tomas con incidencias',
    'Compassos per repassar · preses amb incidències',
    'Takte zum Üben · betroffene Aufnahmen',
    'Gyakorlandó ütemek · érintett felvételek',
  ],
};

function renderSeries(group,{t,number,date,time,works,open}) {
  const {reference:r,weeks,recurring,band} = group;
  const title = works.get(r.workId) || r.workTitle || r.scoreTitle || t('scoreTitle');
  const subtitle = r.scoreTitle && r.scoreTitle !== title ? r.scoreTitle : '';
  const measures = r.start === r.end ? r.start+1 : `${r.start+1}–${r.end+1}`;
  const tempo = band === null ? t('noTempo') : r.manual === null
    ? `${t('auto')} · ${band}–${band+4} BPM` : `${t('fixed')} · ${number.format(band)} BPM`;
  const pct = n => n === null ? '—' : number.format(Math.round(n)) + '%';
  const score = n => `<strong data-performance-score><span class="sr-only">${t('score')} </span>${number.format(n)}<small>/100</small></strong>`;
  const takeRow = row => `<button type="button" class="ph-play" data-action="media-play" data-id="${esc(row.recordId)}">
    <span><b>${row.remoteOnly?t('download'):t('listen')} · ${esc(row.title||title)}</b>
    <small>${esc(time.format(new Date(row.date)))}${row.bpm ? ' · '+number.format(row.bpm)+' BPM' : ''}</small>
    <small>${t('notes')} ${pct(row.notes)} · ${t('timing')} ${pct(row.timing)}</small></span>${score(row.score)}
  </button>`;
  const weekRow = w => `<details class="ph-week" data-performance-week="${w.monday}">
    <summary>
      <span class="ph-stats"><span>${t('week')} <time datetime="${w.monday}">${esc(date.format(new Date(w.monday+'T12:00:00')))}</time></span>
        <span class="ph-count">${t('takes')} ${w.takes.length}</span></span>
      <span class="ph-meter"><span aria-hidden="true"><i style="width:${w.score}%"></i></span>${score(w.score)}</span>
      <span class="ph-detail">${t('notes')} <b>${pct(w.notes)}</b> · ${t('timing')} <b>${pct(w.timing)}</b></span>
    </summary>
    <div class="ph-takes">${w.takes.map(takeRow).join('')}</div>
  </details>`;
  return `<details class="ph-series" data-performance-series${open?' open':''}>
    <summary>
      <strong>${esc(title)}</strong>
      ${subtitle ? `<span class="ph-detail">${esc(subtitle)}</span>` : ''}
      <span class="ph-detail">${t('bars')} ${measures}${r.parts.length ? ' · '+t('parts')+' '+esc(r.parts.join(', ')) : ''} · ${t(r.repeats?'repeats':'once')}</span>
      <span class="ph-detail">${r.source==='midi'?'MIDI':t('estimated')} · ${tempo}</span>
    </summary>
    ${recurring.length ? `<div class="ph-review" data-performance-bars><span>${t('review')}</span>${recurring.map(([bar,n])=>
      `<span><b>${bar+1}</b> · ${n}/${group.count}</span>`).join('')}</div>` : ''}
    ${weeks.map(weekRow).join('')}
  </details>`;
}

export function performanceHistoryMarkup(data, series=currentPerformances()) {
  if (!series.length) return '';
  const lang = getAppLanguage(), index = ['en','es','ca','de','hu'].indexOf(lang);
  const t = key => labels[key][index] ?? labels[key][0];
  const format = {
    t, number:new Intl.NumberFormat(lang,{maximumFractionDigits:1}),
    date:new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',year:'numeric'}),
    time:new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),
    works:new Map(data.works.filter(w=>!w.trashedAt).map(w=>[w.id,w.title])),
  };
  return `<section class="ph-history" data-performance-history>
    <h2>${t('title')}</h2><p>${t('help')}</p>
    ${series.map((s,i)=>renderSeries(s,{...format,open:i===0})).join('')}
  </section>`;
}
