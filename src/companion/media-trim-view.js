import {ui} from './locale.js';
import {trimRange,trimRecording,trimmedRecording} from './media-trim.js';

const MIN_SEGMENT_MS=200;
const clock=ms=>{
  const tenths=Math.round(ms/100);
  return `${Math.floor(tenths/600)}:${(tenths%600/10).toFixed(1).padStart(4,'0')}`;
};

export function createTrimEditor({panel,record,store,changed,setBusy,onSaved,trim=trimRecording,justRecorded=false,canSave=()=>true,onDone}) {
  const player=panel.querySelector('audio,video');
  const editor=document.createElement('section');
  editor.className='cp-media-trim';
  editor.innerHTML=`
    <div class="cp-trim-timeline" role="group" aria-label="${ui('Trim range','Intervalo de recorte')}">
      <div class="cp-trim-rail" aria-hidden="true">
        <span class="cp-trim-selection"></span><span class="cp-trim-playhead"></span>
        <span class="cp-trim-handle" data-trim-handle="start"></span>
        <span class="cp-trim-handle" data-trim-handle="end"></span>
      </div>
      <input type="range" min="0" step="1" data-trim-bound="start" aria-label="${ui('Start','Inicio')}" />
      <input type="range" min="0" step="1" data-trim-bound="end" aria-label="${ui('End','Final')}" />
    </div>
    <div class="cp-trim-marks">
      <div><button type="button" class="quiet" data-trim-set="start" aria-label="${ui('Set start at playhead','Fijar inicio en la posición actual')}" title="${ui('Set start at playhead','Fijar inicio en la posición actual')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 4v16m0-8h13"/></svg></button><output data-trim-time="start"></output></div>
      <output data-trim-time="current" aria-label="${ui('Current position','Posición actual')}"></output>
      <div><output data-trim-time="end"></output><button type="button" class="quiet" data-trim-set="end" aria-label="${ui('Set end at playhead','Fijar final en la posición actual')}" title="${ui('Set end at playhead','Fijar final en la posición actual')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 4v16m0-8H5"/></svg></button></div>
    </div>
  `;
  const timeline=editor.querySelector('.cp-trim-timeline');
  const rail=editor.querySelector('.cp-trim-rail');
  const currentTime=editor.querySelector('[data-trim-time=current]');
  const total=record.durationMs;
  const hidden=justRecorded?[]:[...panel.querySelectorAll('.cp-media-title,.cp-media-viewer-actions')];
  const displays=hidden.map(el=>el.style.display);
  hidden.forEach(el=>el.style.display='none');
  player.pause();

  let startMs=0,endMs=total,controller=null,frame=null,destroyed=false,drag=null;
  const duration=document.createElement('p'),status=document.createElement('p'),progress=document.createElement('progress'),actions=document.createElement('div');
  status.setAttribute('role','status');
  progress.max=100;
  progress.hidden=true;
  actions.className='cp-actions';
  const done=document.createElement('button');
  const doneLabel=ui('Done','Listo');
  done.type='button';
  done.className='primary';
  done.textContent=doneLabel;
  actions.append(done);
  editor.append(duration,progress,status,actions);
  panel.append(editor);

  const percent=ms=>`${total?100*ms/total:0}%`;
  const playhead=()=>Math.min(total,Math.max(0,Math.round(player.currentTime*1000)));
  const controls={};
  for(const bound of ['start','end']){
    const input=editor.querySelector(`[data-trim-bound=${bound}]`);
    const value=editor.querySelector(`[data-trim-time=${bound}]`);
    const set=editor.querySelector(`[data-trim-set=${bound}]`);
    input.max=total;
    controls[bound]={input,value,set};
    input.addEventListener('input',()=>adjust(bound,Number(input.value)));
    input.addEventListener('keydown',event=>{
      const delta={ArrowLeft:-100,ArrowDown:-100,ArrowRight:100,ArrowUp:100}[event.key];
      if(!delta)return;
      event.preventDefault();
      adjust(bound,Number(input.value)+delta);
    });
    set.addEventListener('click',()=>adjust(bound,playhead(),false));
  }
  const hasSelection=()=>startMs!==0||endMs!==total;
  function refreshSave(){done.disabled=!controller&&!canSave();}
  function syncPlayhead() {
    const current=playhead();
    rail.style.setProperty('--trim-now',percent(current));
    currentTime.textContent=clock(current);
    controls.start.set.disabled=!!controller||current>endMs-MIN_SEGMENT_MS;
    controls.end.set.disabled=!!controller||current<startMs+MIN_SEGMENT_MS;
  }
  function refresh() {
    rail.style.setProperty('--trim-start',percent(startMs));
    rail.style.setProperty('--trim-end',percent(endMs));
    for(const [key,ms] of [['start',startMs],['end',endMs]]){
      const {input,value}=controls[key];
      input.value=ms;
      input.setAttribute('aria-valuetext',clock(ms));
      value.textContent=clock(ms);
    }
    duration.textContent=ui('Selected duration','Duración seleccionada')+': '+clock(endMs-startMs);
    syncPlayhead();
    refreshSave();
  }
  function cancelPreviewFrame(){cancelAnimationFrame(frame);frame=null;}
  function stopPreview(){cancelPreviewFrame();player.pause();}
  function seek(ms){player.currentTime=Math.max(0,Math.min(total,ms))/1000;syncPlayhead();}
  function adjust(bound,ms,movePlayhead=true) {
    if(controller)return;
    stopPreview();
    if(bound==='start')startMs=Math.max(0,Math.min(endMs-MIN_SEGMENT_MS,ms));
    else endMs=Math.min(total,Math.max(startMs+MIN_SEGMENT_MS,ms));
    if(movePlayhead)seek(bound==='start'?startMs:endMs);
    refresh();
  }
  const pointerTime=event=>{
    const rect=rail.getBoundingClientRect();
    return Math.round((event.clientX-rect.left)*total/rect.width);
  };
  function dragTo(event) {
    const position=pointerTime(event);
    if(drag.bound)adjust(drag.bound,position-drag.offset);
    else seek(position);
  }
  timeline.addEventListener('pointerdown',event=>{
    if(controller||!event.isPrimary||event.button!==0)return;
    event.preventDefault();
    stopPreview();
    const bound=event.target.closest('[data-trim-handle]')?.dataset.trimHandle;
    const edge=bound==='start'?startMs:endMs;
    drag={id:event.pointerId,bound,offset:pointerTime(event)-edge};
    timeline.setPointerCapture(event.pointerId);
    if(bound)controls[bound].input.focus({preventScroll:true});
    else dragTo(event);
  });
  timeline.addEventListener('pointermove',event=>{if(drag?.id===event.pointerId)dragTo(event);});
  timeline.addEventListener('pointerup',event=>{if(drag?.id===event.pointerId){dragTo(event);drag=null;}});
  timeline.addEventListener('lostpointercapture',event=>{if(drag?.id===event.pointerId)drag=null;});
  const playheadEvents=['timeupdate','seeking','loadedmetadata'];
  playheadEvents.forEach(event=>player.addEventListener(event,syncPlayhead));
  player.addEventListener('play',playSelection);
  player.addEventListener('pause',cancelPreviewFrame);

  function playSelection() {
    cancelPreviewFrame();
    if(!hasSelection())return;
    if(playhead()<startMs||playhead()>=endMs)seek(startMs);
    const tick=()=>{
      if(destroyed||player.paused)return;
      if(playhead()>=endMs){stopPreview();seek(endMs);return;}
      syncPlayhead();
      frame=requestAnimationFrame(tick);
    };
    tick();
  }

  function dispose() {
    if(destroyed)return;
    destroyed=true;
    controller?.abort();
    stopPreview();
    player.controls=true;
    playheadEvents.forEach(event=>player.removeEventListener(event,syncPlayhead));
    player.removeEventListener('play',playSelection);
    player.removeEventListener('pause',cancelPreviewFrame);
    hidden.forEach((el,i)=>el.style.display=displays[i]);
    editor.remove();
    panel.querySelector('[data-media=trim]')?.focus();
  }
  async function complete(share=false) {
    if(controller){controller.abort();return;}
    if(done.disabled)return;
    if(!hasSelection()){
      if(onDone)onDone();else dispose();
      return;
    }
    stopPreview();
    drag=null;
    controller=new AbortController();
    setBusy(true);
    player.controls=false;
    editor.querySelectorAll('input,button').forEach(el=>el.disabled=el!==done);
    progress.hidden=false;
    progress.value=0;
    status.textContent=ui('Trimming recording…','Recortando grabación…');
    done.textContent=ui('Cancel trim','Cancelar recorte');
    let copy;
    try{
      const range=trimRange(total,startMs,endMs);
      const blob=await trim(record,startMs,endMs,{signal:controller.signal,onProgress:value=>progress.value=value});
      if(controller.signal.aborted)throw new DOMException('Cancelled','AbortError');
      const candidate=trimmedRecording(record,blob,range,record.title);
      await store.replaceTrim(candidate,record.mediaTakeId||record.id);
      copy=candidate;
    }catch(error){status.textContent=error.name==='AbortError'?ui('Trim cancelled.','Recorte cancelado.'):ui('Could not save the trim. The original recording is kept.','No se ha podido guardar el recorte. Se conserva la grabación original.');}
    finally{
      controller=null;
      setBusy(false);
      player.controls=true;
      progress.hidden=true;
      editor.querySelectorAll('input,button').forEach(el=>el.disabled=false);
      done.textContent=doneLabel;
      refresh();
    }
    if(copy){dispose();await onSaved(copy,{share});await changed();}
  }
  done.addEventListener('click',()=>void complete());
  refresh();
  controls.start.input.focus({preventScroll:true});
  return {dispose,refreshSave,hasSelection,saveForShare:()=>complete(true),get active(){return !destroyed;},cancel:()=>controller?.abort()};
}
