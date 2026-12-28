import { suggestedBlocks } from '../christmas-studies.js';
import {entryCopy} from './copy.js';
import {groupRuns, emptyMap, maxCopyBytes, parseCopy, readMap, changeBlock, removeBlock} from './map.js';
import {blockRestControl} from './rest-control.js';
import {blockEditor} from './edit.js';
import {studyScore} from './score.js';
import {locateBars} from './systems.js';
import {blockTones} from './tones.js';
import {exportAnalysis,importAnalysis,saveFile} from './chat.js';
import {ui} from '../locale.js';
import {icon} from '../icons.js';
import './studio.css';

export {entryCopy};
export {matchAnalysis} from './incoming.js';
const remembered = new Map();
const btn = (key, text, css = '', extra = '') =>
  `<button type="button" class="${css}" data-study="${key}" ${extra}>${text}</button>`;
const bars = b => b.start === b.end ? b.start : `${b.start}–${b.end}`;
const glyph = (path) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const rewind = glyph('M9 5l-6 6 6 6M3 11h11a6 6 0 0 1 6 6v2');
const pin = glyph('M9 18h6M10 21h4M9 15c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8z');
const arrow = glyph('M10 6l-6 6 6 6M4 12h16');
const chain = glyph('M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2');

export async function mount(root, options) {
  const {store, work, showDialog, formEnd, dialog, esc, toast, back} = options;
  const t = entryCopy();
  const suggested = suggestedBlocks(work.catalogId);
  const score = studyScore(options,t);
  const leave = btn('back',arrow,'quiet',`aria-label="${ui('Back','Volver')}"`);
  let local, map, revision;
  try {
    local = await store.localStudy(work);
    map = local.snapshot ? readMap(local.snapshot.map) : emptyMap();
    revision = local.snapshot?.revision ?? 0;
  } catch {
    root.innerHTML = leave + `<p role="alert">${t.failed}</p>`;
    root.querySelector('button').onclick = back;
    return;
  }
  if (!root.isConnected) return;
  let selected = remembered.get(work.id), comparing = false, saving = false;
  let locating = false, locationMessage = '';
  const expanded = new Set();
  const past = [], future = [], folded = new Set();
  let pendingRest = Promise.resolve();
  const find = id => map.blocks.find(b => b.id === id);
  const current = () => find(selected) || map.blocks[0];
  const movement = b => b.movement !== 1 || map.blocks.some(other => other.movement !== 1) ? `${t.movement} ${b.movement} · ` : '';
  const reference = b => `${esc(b.name)} · ${t.movement} ${b.movement} · ${t.bars} ${bars(b)}`;
  const secondary = (key,text, disabled) => btn(key, text, 'quiet',disabled ? 'disabled' : '');

  function details(b) {
    return `<div class="st-caption"><span class="st-kind" data-kind="${b.kind}">${t[b.kind]}</span> · ${movement(b)}${t.bars} ${bars(b)}</div>
      <h3>${esc(b.name)}</h3>
      ${b.lastTempo ? `<div class="st-tempo">${t.lastTempo} <b>${b.lastTempo} BPM</b></div>` : ''}
      ${options.openStudy ? `<div class="st-score-actions" role="group" aria-label="${reference(b)}">
        ${btn('pdf',icon('reading') + t.viewStudy,'primary st-open-pdf',`data-id="${b.id}"`)}
        ${btn('loop',icon('loop') + t.loopBlock,'',`data-id="${b.id}"`)}
      </div>` : ''}
      ${score.markup(map,b)}
      ${b.cue ? `<section class="st-cue"><strong>${pin}${t.cue}</strong><p>${esc(b.cue)}</p></section>` : ''}
      ${b.note ? `<section class="st-note"><strong>${t.note}</strong><p>${esc(b.note)}</p></section>` : ''}
      ${!b.cue && !b.note ? `<p class="muted">${t.missing}</p>` : ''}`;
  }
  function panel(b) {
    const target = find(b.link);
    const compare = target ? btn('compare',chain+t.compare) : '';
    return `<aside class="st-info">
      ${details(b)}
      ${target ? `<div class="st-relation"><strong>${t[b.relation]}</strong>
        ${btn('pick',glyph('M5 4v12h14m-5-5 5 5-5 5')+reference(target),'quiet',`data-id="${target.id}"`)}</div>` : ''}
      ${compare}
      <div class="st-actions">${btn('edit',icon('edit') + t.edit)}
      ${b.kind === 'section' ? btn('phrase',t.addPhrase,'quiet') : ''}
      ${btn('remove',glyph('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'),'quiet danger',`title="${t.remove}" aria-label="${t.remove}"`)}</div>
    </aside>`;
  }
  function comparison(b) {
    const pair = [b,find(b.link)].sort((a,c) => map.blocks.indexOf(a) - map.blocks.indexOf(c));
    return `<div class="st-compare-head"><strong>${chain}${t[b.relation]}</strong>
      ${btn('compare',icon('close')+t.closeCompare,'quiet')}</div>
      <div class="st-layout st-pair">${pair.map(item => `<article class="st-info">${details(item)}</article>`).join('')}</div>`;
  }
  function connector(sections) {
    const b = current();
    const a = sections.indexOf(b), c = sections.indexOf(find(b.link));
    if (a < 0 || c < 0 || sections.length > 3) return '';
    const unit = 100 / sections.length;
    return `<div class="st-connector" style="margin-left:${(Math.min(a,c)+.5)*unit}%;width:${Math.abs(a-c)*unit}%">
      <span>${t[b.relation]}</span></div>`;
  }
  function diagram() {
    const tones = blockTones(map.blocks);
    const items = map.blocks.filter(b=>!b.parent);
    const movementIds = [...new Set(items.map(b=>b.movement))];
    return movementIds.map(m => {
      const row = items.filter(b=>b.movement===m);
      const sections = row.filter(b=>b.kind==='section');
      const node = (b, mode) => {
        const active = b.id === selected;
        const attrs = `data-id="${b.id}" data-tone="${tones.get(b.id)}" aria-pressed="${active}"`;
        return btn('pick',`<b>${esc(b.name)}</b><small>${mode==='track'?'':t.bars+' '}${bars(b)}</small>`, 'st-'+mode, attrs);
      };
      const runs = groupRuns(sections,t.part);
      const grouped = runs.some(run=>run.name);
      const track = items => `<div class="st-track">${items.map(b=>node(b,'track')).join('')}</div>`;
      const overview = runs.map(({name,items})=>{
        if (!name) return track(items);
        const first=items[0], last=items.at(-1);
        return `<details class="st-part" data-first="${first.id}" ${expanded.has(first.id)?'open':''}>
          <summary><b>${esc(name)}</b> · ${bars({start:first.start,end:last.end})} <small>${t.blocks} (${items.length})</small></summary>
          ${track(items)}</details>`;
      }).join('');
      return `<section class="st-movement">
        ${movementIds.length>1 || m!==1 ? `<h3>${t.movement} ${m}</h3>` : ''}
        ${sections.length ? (grouped?'':connector(sections))+overview : ''}
        <div class="st-list">${row.filter(b=>!grouped || b.kind!=='section' || runs.some(r=>r.items.includes(b) && (!r.name || expanded.has(r.items[0].id)))).map(b=>{
          const children = map.blocks.filter(c=>c.parent===b.id);
          const fold = children.length ? btn('fold',glyph('M6 9l6 6 6-6'),'quiet st-fold',`data-id="${b.id}" aria-expanded="${!folded.has(b.id)}" aria-label="${esc(b.name)}"`) : '';
          return `<div class="st-group" data-tone="${tones.get(b.id)}">
            <div class="st-row">${node(b,'node')}${fold}</div>
            ${!folded.has(b.id) ? children.map(c=>node(c,'child')).join('') : ''}
          </div>`;
        }).join('')}</div>
      </section>`;
    }).join('');
  }
  function draw(focus) {
    const b = current();
    selected = b?.id;
    remembered.set(work.id,selected);
    root.innerHTML = `<div class="st-head">${leave}<div><h2>${esc(work.title)}</h2>
      ${work.composer?`<span>${esc(work.composer)}</span>`:''}</div>
      ${b?`<div class="st-ai">${btn('analyze',icon('note')+t.analyze,'primary')}${btn('import',t.importAnalysis)}</div>`:''}</div>
      <div class="st-tools"><h2>${t.map}</h2>
        ${btn('undo',rewind,'quiet',`aria-label="${t.undo}" title="${t.undo}" ${past.length?'':'disabled'}`)}
        ${btn('redo',rewind,'quiet st-redo',`aria-label="${t.redo}" title="${t.redo}" ${future.length?'':'disabled'}`)}
        ${map.blocks.some(item=>item.kind==='section') ? secondary('groups',t.groups) : ''}
        ${b ? btn('add',icon('plus')+t.new,'primary') : ''}
      </div>
      ${comparing ? comparison(b) : b ? `<div class="st-layout"><div>${diagram()}</div>${panel(b)}</div>` :
        `<div class="st-empty">${suggested ? btn('suggested','Use suggested study · 10 min','primary') : icon('technique')}<p>${t.begin}</p>
        <div class="st-files">${btn('analyze',t.structure,'primary')}${btn('import',t.importAnalysis)}</div>
        ${btn('add',icon('plus')+t.first,'quiet')}</div>`}
      ${options.openStudy && b && !map.score?.systems.some(s => s.movement !== 1) ? `<div class="st-locate">
        ${btn('locate',locating ? t.locating : t.locate,'',locating ? 'disabled' : '')}
        <p role="status">${esc(locationMessage)}</p></div>` : ''}
      ${map.score && b ? `<p class="muted">${t.estimate}</p>` : ''}
      <footer><span>${t.notebook}</span><div>${secondary('copy',t.copy,!b)}${secondary('restore',t.restore,false)}</div></footer>`;
    for (const part of root.querySelectorAll('.st-part')) {
      part.ontoggle = () => {
        const key = part.dataset.first;
        if (!part.isConnected || part.open === expanded.has(key)) return;
        if (part.open) expanded.add(key); else expanded.delete(key);
        draw(`[data-first="${key}"] summary`);
      };
    }
    for (const actions of root.querySelectorAll('.st-score-actions')) {
      const {id} = actions.querySelector('[data-study=loop]').dataset;
      actions.before(blockRestControl(find(id), t, restSeconds => {
        const save = pendingRest.then(() => commit(
          () => changeBlock(map, {...find(id), restSeconds}), selected, 'rest'));
        pendingRest = save.catch(() => {});
        return save;
      }));
    }
    score.paint(root,map);
    if (focus) root.querySelector(focus)?.focus({preventScroll:true});
  }
  async function commit(change, nextId, direction = 'edit') {
    if (saving) throw new Error(t.failed);
    saving = true;
    try {
      const next = change();
      await local.save(next,revision);
      revision++;
      if (direction === 'undo') past.pop();
      if (direction === 'redo') future.pop();
      if (direction === 'edit' || direction === 'rest') future.length = 0;
      const stack = direction === 'undo' ? future : past;
      stack.push({map,selected});
      if (stack.length > 40) stack.shift();
      map = next;
      // Keep the focused stepper and the comparison layout intact between taps.
      if (direction === 'rest') {
        root.querySelector('[data-study=undo]').disabled = false;
        root.querySelector('[data-study=redo]').disabled = true;
        return;
      }
      selected = nextId;
      comparing = false;
      folded.delete(current()?.parent);
      draw(current() ? '[data-study=pick][aria-pressed=true]' : '[data-study=add]');
    } catch (error) {
      throw new Error(Object.hasOwn(t,error.message) ? t[error.message] : t.failed);
    } finally { saving = false; }
  }
  function restore() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > maxCopyBytes) throw new Error();
        const incoming = parseCopy(await file.text());
        if (!root.isConnected) return;
        showDialog(t.restore,`<form><p>${t.replace}</p><p>${esc(work.title)} · ${t.blocks} (${incoming.blocks.length})</p>
          <ol>${incoming.blocks.map(b=>`<li>${reference(b)}</li>`).join('')}</ol>${formEnd(t.restore)}</form>`,async()=>{
          await commit(()=>incoming);
          dialog.close();
        });
      } catch { toast(t.invalid); }
    };
    input.click();
  }
  root.onclick = async event => {
    const control = event.target.closest('[data-study]');
    if (!control) return;
    await pendingRest;
    if (saving || !control.isConnected) return;
    const {study,id} = control.dataset;
    const b = current();
    try {
      switch (study) {
        case 'suggested':
          if (suggested && !map.blocks.length) {
            await commit(() => readMap({...map, blocks: suggested}), suggested[0].id);
          }
          break;
        case 'groups': {
          const sections=map.blocks.filter(item=>item.kind==='section');
          const movements=[...new Set(sections.map(item=>item.movement))];
          const fields=movements.flatMap(m=>groupRuns(sections.filter(item=>item.movement===m),t.part))
            .map(({name,items})=>items.map(item=>`<label>${movement(item)}${bars(item)} · ${esc(item.name)}
              <input name="part-${item.id}" maxlength="80" value="${esc(name)}"></label>`).join('')).join('');
          showDialog(t.groups,`<form class="studio-editor"><p>${t.grouping}</p>
            <button type="button" class="quiet" data-clear>${ui('Clear all','Vaciar todo')}</button>
            ${fields}${formEnd(ui('Save','Guardar'))}</form>`,async data=>{
            await commit(()=>readMap({...map,blocks:map.blocks.map(item=>item.kind==='section'
              ? {...item,group:data.get('part-'+item.id)} : item)}),selected);
            dialog.close();
          });
          dialog.querySelector('[data-clear]').onclick=()=>{
            for (const input of dialog.querySelectorAll('input[name^="part-"]')) input.value='';
          };
          break;
        }
        case 'back': back(); break;
        case 'pdf': case 'loop':
          if (find(id)) {
            locating = false;
            remembered.set(work.id,id);
            control.disabled = true;
            control.setAttribute('aria-busy','true');
            try { await options.openStudy(id, study === 'loop'); }
            finally {
              control.disabled = false;
              control.removeAttribute('aria-busy');
            }
          }
          break;
        case 'locate': {
          if (locating) break;
          locating = true;
          locationMessage = '';
          control.disabled = true;
          control.textContent = t.locating;
          root.querySelector('.st-locate p').textContent = '';
          try {
            const source=await score.localAsset();
            const initialMap = map;
            const active=()=>locating && root.isConnected && map === initialMap;
            const found=await locateBars(source.base64,source.hash,active, page => {
              locationMessage = (page ? t.scanFailed + ' ' + page + '.' : t.scanLimit) + ' ' + t.manualHint;
            });
            if (found && active()) {
              await commit(()=>readMap({...map,score:found}),selected);
              root.querySelector('.st-open-pdf')?.scrollIntoView({block:'nearest'});
            }
          } finally {
            locating = false;
            const button=root.querySelector('[data-study=locate]');
            if (button) {
              button.disabled=false;
              button.textContent=t.locate;
              root.querySelector('.st-locate p').textContent=locationMessage;
            }
          }
          break;
        }
        case 'analyze': case 'import': {
          const open = study==='analyze' ? exportAnalysis : importAnalysis;
          const source=await score.localAsset(map.score?.sha256).catch(()=>null);
          if (!root.isConnected) return;
          await open({map,selected,t,esc,showDialog,dialog,formEnd,score,commit,revision,studyKey:local.studyKey,sourceHash:source?.hash});
          break;
        }
        case 'pick': {
          selected = id;
          comparing = false;
          folded.delete(find(id)?.parent);
          draw(`button[data-id="${id}"].${control.classList.contains('st-track')?'st-track':find(id).parent?'st-child':'st-node'}`);
          if (matchMedia('(max-width: 700px)').matches) root.querySelector('.st-info').scrollIntoView({block:'nearest'});
          break;
        }
        case 'fold':
          if (folded.has(id)) folded.delete(id); else folded.add(id);
          draw(`[data-study=fold][data-id="${id}"]`);
          break;
        case 'compare':
          comparing = !comparing;
          draw('[data-study=compare]');
          root.querySelector('.st-compare-head, .st-info').scrollIntoView({block:'nearest'});
          break;
        case 'add': case 'edit': case 'phrase':
          blockEditor({...options,t,map,commit,original:study==='edit'?b:null,parent:study==='phrase'?b:null,selected:b});
          break;
        case 'remove':
          showDialog(t.remove,`<form><p>${reference(b)}</p>${formEnd(t.remove)}</form>`,async()=>{
            await commit(()=>removeBlock(map,b.id), b.parent);
            dialog.close();
          });
          break;
        case 'undo': case 'redo': {
          const snapshot = (study==='undo'?past:future).at(-1);
          if (snapshot) await commit(()=>snapshot.map,snapshot.selected,study);
          break;
        }
        case 'copy': await saveFile('spino-studio.json',new Blob([JSON.stringify(map,null,2)],{type:'application/json'})); break;
        case 'restore': restore(); break;
      }
    } catch (error) { toast(error.message); }
  };
  draw();
  if (options.shared) {
    const source=await score.localAsset(map.score?.sha256).catch(()=>null);
    if (!root.isConnected || dialog.open) return;
    try {
      await importAnalysis({map,t,esc,showDialog,dialog,formEnd,score,commit,revision,
        studyKey:local.studyKey,sourceHash:source?.hash,workTitle:work.title,
        shared:{raw:options.shared,active:()=>root.isConnected}});
    } catch (error) { toast(error.message); }
  }
}
