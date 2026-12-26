import {catalogueRecords} from './library.js';
import {escapeHTML as esc} from './activity-calendar.js';
import {performanceText as t} from './performance-copy.js';
import {savePerformance} from './performance-history.js';
import {getAppLanguage} from './locale.js';
import './performance-review.css';

const fmt=n=>Number.isFinite(n)?n.toLocaleString(getAppLanguage(),{maximumFractionDigits:1}):'—';
const button=(key,attr)=>`<button type="button" ${attr}>${t(key)}</button>`;

async function references({store,works,library},record) {
  const local=(await store.assetIndex()).filter(a=>!a.remoteOnly&&['musicxml','mxl'].includes(a.format));
  const titles=new Map(catalogueRecords(library,{includeDisabled:true}).map(r=>[r.piece_id,r.display_title]));
  const editions=new Map(Object.entries(library.executions).filter(([,e])=>e.assetId).map(([id,e])=>[e.assetId,{id,selection:e.selection}]));
  return local.map(asset=>{
    const edition=editions.get(asset.id);
    const matches=works.filter(w=>edition?.id&&w.libraryId===edition.id||w.assetId===asset.id);
    const linked=matches.find(w=>w.id===record.workId);
    const work=linked||matches[0];
    const title=work?.title||titles.get(edition?.id)||asset.name||asset.id;
    const label=asset.name&&asset.name!==title?title+' · '+asset.name:title;
    return {assetId:asset.id,scoreTitle:title,label,workId:work?.id||'',workTitle:work?.title||'',
      selection:edition?.selection,linked:!!linked};
  }).sort((a,b)=>Number(b.linked)-Number(a.linked)||a.label.localeCompare(b.label,getAppLanguage()));
}

export function mountComparison(host,{record,bpm,attacks,scores,back,stop,listen}) {
  const dialog=host.closest('dialog');
  const get=selector=>host.querySelector(selector);
  let worker,available=[],reference,score,request=0,unmount,closed=false,preview=0;
  host.innerHTML=`<div class="pr-top">${button('back','data-pr-back')}<b>${t('title')}</b>${button('edit','data-pr-edit hidden')}</div>
    <div data-pr-setup>
      <label data-pr-select hidden>${t('choose')}<select data-pr-asset></select></label>
      <input hidden type="file" data-pr-file accept=".musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml">
      ${button('file','data-pr-open')}
      <p class="ta-help" data-pr-hint>${t('local')}</p>
      <form data-pr-form hidden>
        <b data-pr-title></b>
        <fieldset data-pr-parts></fieldset>
        <div class="pr-grid">
          <label>${t('first')}<input data-pr-first type="number" min="1" inputmode="numeric" required></label>
          <label>${t('last')}<input data-pr-last type="number" min="1" inputmode="numeric" required></label>
        </div>
        <small data-pr-count></small>
        <label class="pr-check"><input type="checkbox" checked data-pr-repeats>${t('route')}</label>
        <small data-pr-linear hidden>${t('linear')}</small>
        <label>${t('tempo')}<input type="number" data-pr-tempo min="30" max="240" step="any" inputmode="decimal" placeholder="${t('auto')}" value="${bpm??''}"></label>
        <small>${t('pulse')}</small>
        <button type="submit" class="pr-cta" data-pr-compare>${t('run')}</button>
      </form>
    </div>
    <div role="status" data-pr-status></div><div role="alert" data-pr-error></div>
    <div data-pr-result hidden></div>`;
  const setup=get('[data-pr-setup]'),form=get('form'),asset=get('select'),file=get('[data-pr-file]');
  const first=get('[data-pr-first]'),last=get('[data-pr-last]'),tempo=get('[data-pr-tempo]');
  const repeats=get('[data-pr-repeats]'),out=get('[data-pr-result]'),submit=get('[data-pr-compare]');
  const status=get('[data-pr-status]'),error=get('[data-pr-error]');
  function notice(message='',failure='') {
    status.textContent=message;
    error.textContent=failure;
  }
  function clearResult(){
    stop(); preview++;
    unmount?.(); unmount=null;
    out.hidden=true; out.replaceChildren();
    get('[data-pr-edit]').hidden=true;
    get('.pr-top b').hidden=false;
    setup.hidden=false;
    notice();
    dialog.scrollTop=0;
  }
  function release(){
    worker?.terminate();
    worker=null;
    score=null;
    reference=null;
    form.hidden=true;
    form.inert=false;
    get('[data-pr-hint]').hidden=false;
    submit.disabled=false;
  }
  function fail(code) {
    submit.disabled=false;
    if (code==='reference') {
      release();
      asset.value='';
    }
    notice('',t(code));
  }
  function selectedParts(){
    return Array.from(get('[data-pr-parts]').querySelectorAll('input:checked'),el=>score.parts[+el.value]);
  }
  function updateRange() {
    const parts=selectedParts();
    const length=parts.length?Math.min(...parts.map(p=>p.labels.length)):0;
    first.max=last.max=String(length);
    first.value='1';
    last.value=String(length);
    submit.disabled=!length;
    get('[data-pr-count]').textContent=length?'1 – '+length+' · '+t('positions'):t('range');
  }
  function configure(data) {
    score=data;
    reference.assetHash=data.hash;
    reference.assetId||='file-'+data.hash;
    const preset=data.parts.filter(p=>reference.selection?.includes(p.id));
    const piano=data.parts.filter(p=>p.piano);
    const parts=preset.length?preset:piano.length?piano:[data.parts[0]];
    const choices=get('[data-pr-parts]');
    choices.innerHTML=`<legend>${t('parts')}</legend>`+data.parts.map((p,i)=>
      `<label class="pr-check"><input type="checkbox" value="${i}" ${parts.includes(p)?'checked':''}>${esc(p.name||p.id)} · ${esc(p.id)}</label>`).join('');
    choices.hidden=data.parts.length<2;
    choices.onchange=updateRange;
    get('[data-pr-title]').textContent=reference.label;
    get('[data-pr-hint]').hidden=true;
    updateRange();
    form.hidden=false;
    notice();
  }
  async function load(item,external) {
    const id=++request;
    release();notice();
    if(!item)return;
    reference={...item};
    notice(t('load'));
    try {
      if(external?.size>25000000)throw Error();
      const payload=external?{buffer:await external.arrayBuffer(),format:/\.mxl$/i.test(external.name)?'mxl':'musicxml'}:await scores.store.asset(item.assetId);
      if (closed||id!==request) return;
      if(!payload?.buffer&&!payload?.base64)throw Error();
      worker=new Worker(new URL('./performance-worker.js',import.meta.url),{type:'module'});
      worker.onerror=()=>{if(!closed&&id===request)fail('reference');};
      worker.onmessage=({data})=>{
        if(closed||id!==request)return;
        if(data.error)return fail(data.error);
        configure(data);
      };
      const {buffer,base64,format,sha256}=payload;
      worker.postMessage({reference:{buffer,base64,format,sha256}},buffer?[buffer]:[]);
    } catch { if(!closed&&id===request)fail('reference'); }
  }
  async function show(result,options) {
    const id=++preview;
    submit.disabled=false;
    notice();setup.hidden=true;out.hidden=false;
    const {start,end,partIds}=options;
    const labels=score.parts.find(p=>p.id===partIds[0]).labels;
    const stat=(key,value)=>`<div><span>${t(key)}</span><strong>${value}</strong></div>`;
    const scored=Number.isFinite(result.score);
    const path=result.order.map(index=>labels[index]||String(index+1));
    get('[data-pr-edit]').hidden=false;
    get('.pr-top b').hidden=true;
    out.innerHTML=`<div class="pr-title"><strong data-pr-name></strong></div>
      <div class="ta-stats">
        ${stat('precision',scored?result.score+'<small> / 100</small>':'—')}
        ${stat('notes',result.correct+' / '+(result.evaluated??result.expected))}
        ${stat('onTime',result.onTime+' / '+result.paired)}
      </div>
      <div class="pr-facts">${['wrong','missing','extra','early','late','uncertain'].map(key=>`<span>${t(key)} <b>${result[key]||0}</b></span>`).join('')}</div>
      ${!scored?`<p data-pr-ungraded>${t(result.reason==='short'?'short':'confidence')}</p>`:''}
      ${record.kind==='audio'?`<p class="ta-help">${t('audio')}</p>`:''}
      <details class="pr-order"><summary>${t('path')} · ${path.length}</summary><p data-pr-order></p></details>
      <div data-pr-sheet></div>
      <details><summary>${t('method')} · ${fmt(result.bpm)} BPM</summary>
        <p>${t('rule')} ±${fmt(result.toleranceMs)} ms.</p></details>
      ${scored?button('save','class="pr-cta" data-pr-save'):''}
      <div data-pr-message role="status"></div>`;
    get('[data-pr-name]').textContent=reference.scoreTitle+' · '+(start+1)+'–'+(end+1);
    get('[data-pr-order]').textContent=path.join(' → ');
    const msg=get('[data-pr-message]');
    get('[data-pr-edit]').onclick=clearResult;
    const save=get('[data-pr-save]');
    if(save)save.onclick=async()=>{
      save.disabled=true;
      msg.textContent=t('saving');
      try {
        await savePerformance({record,...reference,...options,result});
        msg.textContent=t('saved');
        save.hidden=true;
      } catch {
        msg.textContent=t('saveError');
        save.disabled=false;
      }
    };
    dialog.scrollTop=0;
    try {
      const {mountPerformanceSheet}=await import('./performance-sheet.js');
      if(closed||id!==preview)return;
      unmount=mountPerformanceSheet(get('[data-pr-sheet]'),{xml:score.xml,labels,partIds,start,end,result,listen});
    } catch { if(!closed&&id===preview)msg.textContent=t('analysis'); }
  }
  form.onsubmit=event=>{
    event.preventDefault();
    if(!worker||!score||submit.disabled)return;
    const options={start:first.valueAsNumber-1,end:last.valueAsNumber-1,
      repeats:repeats.checked,bpm:tempo.valueAsNumber||null,source:record.kind,
      partIds:selectedParts().map(p=>p.id)};
    if(!options.partIds.length||options.end<options.start)return fail('range');
    submit.disabled=true;
    form.inert=true;
    notice(t('wait'));
    const id=request;
    worker.onmessage=({data})=>{
      if(closed||id!==request)return;
      form.inert=false;
      if(data.error)return fail(data.error);
      void show(data.result,options);
    };
    worker.postMessage({attacks,options});
  };
  repeats.onchange=()=>{get('[data-pr-linear]').hidden=repeats.checked;};
  get('[data-pr-back]').onclick=back;
  get('[data-pr-open]').onclick=()=>file.click();
  file.onchange=()=>{
    const f=file.files[0];if(!f)return;
    file.value='';asset.value='';
    void load({scoreTitle:f.name,label:f.name,workId:record.workId||'',workTitle:record.workTitle||''},f);
  };
  asset.onchange=()=>void load(available.find(item=>item.assetId===asset.value));
  void references(scores,record).then(rows=>{
    if(closed)return;
    available=rows;
    if(!rows.length)return;
    asset.replaceChildren(new Option(t('choose'),''),...rows.map(r=>new Option(r.label,r.assetId)));
    get('[data-pr-select]').hidden=false;
    if(!request&&rows[0].linked){asset.value=rows[0].assetId;void load(rows[0]);}
  }).catch(()=>{if(!closed&&!request)notice('',t('reference'));});
  return ()=>{closed=true;stop();unmount?.();release();};
}
