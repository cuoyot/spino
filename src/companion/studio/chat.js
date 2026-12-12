import {difference,differenceMarkup} from './differences.js';
import {rememberRequest} from './incoming.js';
import {getAppLanguage} from '../locale.js';
import {native, Native} from '../platform.js';
import {locateBars} from './systems.js';
import {acceptResponse, makeRequest, maxResponse, prompt, reviewResponse} from './exchange.js';

export async function saveFile(name,blob) {
  if (native) {
    const mime=blob.type.split(';')[0];
    if (mime!=='application/pdf') return Native.exportFile({name,mime,text:await blob.text()});
    const bytes=new Uint8Array(await blob.arrayBuffer());
    let binary='';
    for (let i=0;i<bytes.length;i+=32768) binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
    return Native.exportFile({name,mime,text:btoa(binary)});
  }
  const a=document.createElement('a');
  a.download=name;
  a.href=URL.createObjectURL(blob);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

export function exportAnalysis({map,selected,t,esc,showDialog,dialog,score,...context}) {
  const choices=map.blocks.map((b,i)=>`<option value="b${i+1}" ${b.id===selected?'selected':''}>${esc(b.name)} · ${b.start}–${b.end}</option>`).join('');
  showDialog(t.analyze,`<div class="st-chat">
    <label>${t.scope}<select name="scope">${choices ? choices+'<option value="all">'+t.whole+'</option>' : '<option value="structure">'+t.fromPdf+'</option>'}</select></label>
    <p>${native?t.shareHint:t.instructions}</p>
    ${native?`<label class="check" data-include><input type="checkbox" name="includePdf">${t.withPdf}</label>
      <button type="button" class="primary" data-file="share">${t.share}</button>`:''}
    <textarea readonly rows="8" aria-label="Prompt"></textarea>
    <div class="st-files"><button type="button" class="primary" data-file="clipboard">${t.clipboard}</button>
      <button type="button" data-file="prompt">${t.prompt}</button></div>
    ${context.sourceHash?'<button type="button" data-file="score"></button>':''}<p data-manual>${t.manual}</p>
    <p>${t.returnHere}</p></div>`);
  const el=dialog.querySelector('.st-chat');
  const select=el.querySelector('select'), area=el.querySelector('textarea');
  const button=key=>el.querySelector('[data-file='+key+']');
  async function update() {
    const scope=select.value;
    for (const b of el.querySelectorAll('button')) b.disabled=true;
    const request=await makeRequest({map,...context},scope);
    if (select.value!==scope) return;
    rememberRequest(request.token,context.studyKey[2]);
    area.value=prompt(request,getAppLanguage());
    button('clipboard').textContent=t.clipboard;
    const whole=scope==='all'||scope==='structure';
    const canShare=!!context.sourceHash && (whole||!!map.score);
    el.querySelector('[data-manual]').hidden=canShare;
    if (native) {
      el.querySelector('[data-include]').hidden=!canShare;
      el.querySelector('[name=includePdf]').checked=false;
    }
    if (button('score')) {
      button('score').hidden=!canShare;
      button('score').textContent=whole?t.full:t.extract;
    }
    for (const b of el.querySelectorAll('button')) b.disabled=false;
  }
  select.onchange=update;
  button('clipboard').onclick=async()=>{
    try { await navigator.clipboard.writeText(area.value); button('clipboard').textContent=t.copied; }
    catch { area.focus(); area.select(); if (document.execCommand('copy')) button('clipboard').textContent=t.copied; }
  };
  button('prompt').onclick=()=>saveFile('spino-prompt.txt',new Blob([area.value],{type:'text/plain;charset=utf-8'}))
    .catch(()=>{if(el.isConnected) dialog.querySelector('#cp-form-error').textContent=t.failed;});
  if (native) button('share').onclick=async()=>{
    button('share').disabled=select.disabled=true;
    const scope=select.value;
    try {
      let pdf='';
      if (!el.querySelector('[data-include]').hidden && el.querySelector('[name=includePdf]').checked) {
        if (scope==='all'||scope==='structure') pdf=(await score.localAsset(context.sourceHash)).base64;
        else {
          const block=map.blocks[Number(scope.slice(1))-1];
          const blob=await score.excerpt(map.score,block);
          const bytes=new Uint8Array(await blob.arrayBuffer());
          let binary='';
          for (let i=0;i<bytes.length;i+=32768) binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
          pdf=btoa(binary);
        }
        if (!pdf) throw new Error();
      }
      if (el.isConnected && dialog.open) await Native.shareAnalysis({prompt:area.value,pdf});
    } catch { if (el.isConnected) dialog.querySelector('#cp-form-error').textContent=t.unavailable; }
    finally {button('share').disabled=select.disabled=false;}
  };
  if (button('score')) button('score').onclick=async()=>{
    const scope=select.value;
    const control=button('score');
    control.disabled=select.disabled=true;
    try {
      if (scope==='all'||scope==='structure') {
        const source=await score.localAsset(context.sourceHash);
        await saveFile('spino.pdf',new Blob([Uint8Array.from(atob(source.base64),c=>c.charCodeAt(0))],{type:'application/pdf'}));
      } else {
        const b=map.blocks[Number(scope.slice(1))-1];
        const blob=await score.excerpt(map.score,b);
        if (el.isConnected && dialog.open) await saveFile('spino-'+b.start+'-'+b.end+'.pdf',blob);
      }
    } catch { if (el.isConnected) dialog.querySelector('#cp-form-error').textContent=t.unavailable; }
    finally {control.disabled=select.disabled=false;}
  };
  return update();
}

export function importAnalysis({map,t,esc,showDialog,dialog,formEnd,score,commit,shared,workTitle,...context}) {
  if (shared) return reviewJson(shared.raw);
  showDialog(t.importAnalysis,`<form><label>${t.paste}
    <textarea rows="8" name="json" maxlength="${maxResponse}" required placeholder="{ … }"></textarea></label>
    <input type="file" accept=".json,application/json" aria-label="JSON">
    ${formEnd(t.review)}</form>`,data=>reviewJson(data.get('json')));
  async function reviewJson(raw) {
    let review;
    try {review=await reviewResponse(raw,{map,...context});}
    catch (e) {throw new Error(e.message==='stale'?t.stale:t.badReply);}
    const {proposals,targets,limitations}=review;
    const initial=review.scope==='structure';
    const blocks=[...new Set(proposals.map(p=>targets.get(p.target)))];
    let geometry=map.score;
    if (initial && blocks.length && context.sourceHash && !geometry) {
      const source=await score.localAsset(context.sourceHash);
      geometry=await locateBars(source.base64,context.sourceHash,()=>shared ? shared.active() && !dialog.open : dialog.open).catch(()=>null);
    }
    if (shared && (dialog.open || !shared.active())) return;
    const previewMap=initial?{...map,blocks,score:geometry}:map;
    const changes=initial?[]:proposals.map(p=>difference(map.blocks,targets,p));
    const selectable=initial?proposals.length:changes.filter(c=>c.state==='added').length;
    const cards=proposals.map((p,i)=>{
      const b=targets.get(p.target);
      const start=p.start??b.start, end=p.end??b.end;
      const title=initial?t.movement+' '+b.movement+(b.group?' · '+esc(b.group):''):esc(b.name);
      const content=initial?`<strong>${esc(p.name)}</strong>${esc(p.reason)}
        <br>${t.cue} · ${esc(b.cue)}${b.link?`<br>${t[b.relation]} · ${esc(targets.get(b.link).name)}`:''}`
        :differenceMarkup(changes[i],p,t,esc)+`<span class="muted">${esc(p.reason)}</span>`;
      return `<label class="st-proposal check"><input type="checkbox" name="accept" value="${i}" ${initial||changes[i].state==='added'?'':'disabled'}>
        <span><small>${title} · ${t[p.type]} · ${start===end?start:start+'–'+end}</small>${content}</span></label>
        ${initial && geometry?`<details><summary>${t.expand} · ${b.start}–${b.end}</summary>${score.markup(previewMap,b,true)}</details>`:''}`;
    }).join('');
    const preview=blocks.length===1?score.markup(map,blocks[0],true):'';
    showDialog(t.review,`<form class="st-proposals">${workTitle?`<strong>${esc(workTitle)}</strong>`:''}<p>${selectable?t.choose:t.noChanges}</p>
      ${initial && proposals.length ? `<p class="muted">${geometry?t.estimate:t.unmapped}</p>` : ''}
      ${limitations.map(s=>`<p class="muted">${esc(s)}</p>`).join('')}
      ${preview?`<details><summary>${t.expand}</summary>${preview}</details>`:''}
      ${selectable?`<label class="check"><input type="checkbox" data-select-all>${t.selectAll}</label>`:''}
      ${cards}${selectable?formEnd(t.apply):''}</form>`,async selection=>{
      const indices=selection.getAll('accept').map(Number);
      if (!indices.length) throw new Error(t.choose);
      const target=targets.get(proposals[indices[0]].target);
      await commit(()=>acceptResponse(geometry?{...map,score:geometry}:map,review,indices),initial?undefined:target.id);
      dialog.close();
    });
    const all=dialog.querySelector('.st-proposals [data-select-all]');
    if (all) {
      const options=[...all.form.querySelectorAll('[name=accept]:enabled')];
      all.onchange=()=>{ for (const option of options) option.checked=all.checked; };
      for (const option of options) option.onchange=()=>{
        const count=options.filter(item=>item.checked).length;
        all.checked=count===options.length;
        all.indeterminate=count>0 && !all.checked;
      };
    }
    for (const details of dialog.querySelectorAll('.st-proposals details')) {
      details.name='study-preview';
      details.ontoggle=()=>{if (details.open) score.paint(details,previewMap);};
    }
  }
  const input=dialog.querySelector('input[type=file]');
  const area=dialog.querySelector('textarea');
  input.onchange=async()=>{
    const file=input.files[0];
    if (!file) return;
    area.value='';
    try {
      if (file.size>maxResponse) throw new Error();
      area.value=await file.text();
      dialog.querySelector('#cp-form-error').textContent='';
    } catch {dialog.querySelector('#cp-form-error').textContent=t.badReply;}
  };
}
