import { midiIndicatorMarkup } from '../midi-indicator.js';
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { readMusicXML, bytesFromBase64 } from './musicxml-document.js';
import { excerptXML } from './musicxml-segments.js';
import { scoreFullscreen } from './platform.js';
import { scoreIcon, updateScoreTimer, enableScoreWidgetMinimize } from './score-controls.js';
import { digest } from './library.js';
import { ui, localizeMessage } from './locale.js';
import { watchPracticeClock, practiceTotalMarkup, updatePracticeTotal } from './practice-clock.js';
import { standardizePracticeWidget } from './practice-widget.js';
import { marginTurn, turnEdge, swipeTurn } from './score-gestures.js';
import { MARK_COLORS } from './pdf-annotations.js';
import { onPedalTurn } from './pedals.js';
import * as midi from '../midi.js';
import { createFollower, readFollowPreference, saveFollowPreference } from './musicxml-follow.js';
import './pdf-viewer.css';
import './pdf-editor.css';
import './musicxml-editor.css';
import { scoreFormats } from './pdf-viewer-formats.js';
import { fitMusicXMLLabels, musicXMLPages } from './musicxml-pdf.js';
import { musicXMLPrintPages } from './musicxml-print.js';
import { printScore } from './score-print.js';

export async function openMusicScore({ asset, formats, selection, start = 0, end, session = null, saveMarks = async () => {}, onRendered = async () => {}, onClose = () => {} }) {
  const bytes = bytesFromBase64(asset.base64);
  if (await digest(bytes) !== asset.sha256) throw new Error(ui('The local score hash has changed. Revalidate it before viewing.', 'El archivo local de la partitura ha cambiado. Valídalo de nuevo antes de abrirlo.'));
  const validated = readMusicXML(bytes, asset.format);
  const preferenceKey = `spino.musicxml-view.${asset.sha256}`;
  let savedView = {};
  try { savedView = JSON.parse(localStorage.getItem(preferenceKey)) || {}; } catch {}
  const view = { names: savedView.names === true, heading: savedView.heading !== false, fingering: savedView.fingering !== false, marks: savedView.marks !== false };
  const saveView = () => { try { localStorage.setItem(preferenceKey, JSON.stringify({ ...view, zoom })); } catch {} };
  const xml = excerptXML(validated.xml, selection, start, end);
  const fullscreen = await scoreFullscreen(), modal = document.createElement('dialog');
  modal.className = 'pdf-viewer xml-score-viewer'; modal.setAttribute('aria-label', session ? ui('MusicXML practice', 'Práctica con MusicXML') : ui('MusicXML review preview', 'Vista previa de MusicXML'));
  modal.innerHTML = `<div class="xml-score-scroll" style="position:absolute;inset:0;overflow:hidden;background:#fff;touch-action:none"><div class="xml-score" style="min-width:320px;color:#111"></div></div><div class="xml-page-mask" aria-hidden="true"></div><div class="pdf-turn-zone" data-side="prev" aria-hidden="true"></div><div class="pdf-turn-zone" data-side="next" aria-hidden="true"></div><aside class="pdf-widget"><div class="pdf-widget-bar"><button type="button" data-action="midi-settings" aria-label="${ui('MIDI instrument','Instrumento MIDI')}">${midiIndicatorMarkup()}</button><button data-xml="drag" aria-label="${ui('Move controls', 'Mover controles')}">${scoreIcon('drag')}</button><span class="xml-time"></span><button data-xml="pause" aria-label="${ui('Pause practice', 'Pausar práctica')}">${scoreIcon('pause')}</button>${session ? `<button data-xml="follow" class="xml-follow-toggle" aria-pressed="false" title="${ui('Follow with MIDI', 'Seguir con MIDI')}">${ui('Follow', 'Seguir')}</button><select data-xml-hands style="width:auto;min-height:36px;padding:4px 8px;font-size:13px" aria-label="${ui('Hands to follow', 'Manos a seguir')}" hidden><option value="both">${ui('Both hands', 'Ambas manos')}</option><option value="right">${ui('Right hand', 'Mano derecha')}</option><option value="left">${ui('Left hand', 'Mano izquierda')}</option></select>` : ''}<button data-xml="out" aria-label="${ui('Zoom out', 'Reducir zoom')}">−</button><button data-xml="in" aria-label="${ui('Zoom in', 'Ampliar zoom')}">+</button><button data-xml="prev" aria-label="${ui('Previous page', 'Página anterior')}">${scoreIcon('prev')}</button><span class="xml-page-count" aria-live="polite"></span><button data-xml="next" aria-label="${ui('Next page', 'Página siguiente')}">${scoreIcon('next')}</button>${session?.record ? `<button data-xml="record" aria-label="${ui('Record practice','Grabar práctica')}">${scoreIcon('record')}</button>` : ''}${session?.finish ? `<button data-xml="finish" class="pdf-finish">${ui('Finish practice', 'Terminar práctica')}</button>` : ''}<button data-xml="close" aria-label="${ui('Back', 'Volver')}">${scoreIcon('close')}</button></div><p class="xml-status" style="margin:4px 8px;font-size:12px">${ui('Loading score…', 'Cargando partitura…')}</p><p class="xml-follow" role="status" style="margin:4px 8px;font-size:12px" hidden></p></aside>${session ? practiceTotalMarkup() : ''}`;
  document.body.append(modal); modal.showModal();
  const scroll = modal.querySelector('.xml-score-scroll'), target = modal.querySelector('.xml-score'), widget = modal.querySelector('.pdf-widget');
  const bar = widget.querySelector('.pdf-widget-bar');
  const options = document.createElement('div'); options.className = 'pdf-panel'; options.hidden = true;
  const optionToggle = document.createElement('button'); optionToggle.dataset.xml = 'options';
  optionToggle.setAttribute('aria-label', ui('Edit score', 'Editar partitura')); optionToggle.innerHTML = scoreIcon('tools');
  const done = document.createElement('button'); done.dataset.xml = 'done'; done.textContent = ui('Done', 'Hecho'); done.hidden = true;
  const zoomLabel = document.createElement('label'); zoomLabel.textContent = ui('Zoom (%)', 'Zoom (%)');
  const zoomField = document.createElement('input'); zoomField.type = 'number'; zoomField.min = '20'; zoomField.max = '300'; zoomField.step = '10'; zoomField.value = '100'; zoomField.dataset.xmlZoom = ''; zoomField.setAttribute('aria-label',ui('Zoom percentage','Porcentaje de zoom')); zoomLabel.append(zoomField);
  for (const node of [widget.querySelector('[data-action=midi-settings]'), modal.querySelector('[data-xml=follow]'), modal.querySelector('[data-xml-hands]'), modal.querySelector('[data-xml=out]'), zoomLabel, modal.querySelector('[data-xml=in]'), modal.querySelector('[data-xml=close]'), modal.querySelector('.xml-status')]) if (node) options.append(node);
  const closeButton=options.querySelector('[data-xml=close]');closeButton.textContent=session?ui('Return to session','Volver a la sesión'):ui('Close score','Cerrar partitura');closeButton.setAttribute('aria-label',closeButton.textContent);
  modal.querySelector('.xml-time').remove();
  const finish=modal.querySelector('[data-xml=finish]');if(finish){finish.innerHTML=scoreIcon('finish');finish.setAttribute('aria-label',ui('Finish practice','Terminar práctica'));}
  const pauseButton=modal.querySelector('[data-xml=pause]');
  if(finish)bar.insertBefore(finish,pauseButton.nextSibling);
  bar.insertBefore(optionToggle,(finish||pauseButton).nextSibling);bar.insertBefore(done,optionToggle.nextSibling);
  const pageCount=modal.querySelector('.xml-page-count');pageCount.classList.add('pdf-page-count');
  widget.prepend(options);
  const midiGroup=document.createElement('section');midiGroup.className='xml-options-section';
  const midiHeading=document.createElement('h3');midiHeading.textContent=ui('MIDI follow','Seguimiento MIDI');midiGroup.append(midiHeading);
  const midiRow=document.createElement('div');midiRow.className='xml-option-row';
  for(const selector of ['[data-action=midi-settings]','[data-xml=follow]','[data-xml-hands]']){const node=modal.querySelector(selector);if(node)midiRow.append(node);}
  midiGroup.append(midiRow,modal.querySelector('.xml-follow'));
  const zoomGroup=document.createElement('section');zoomGroup.className='xml-options-section';
  const zoomHeading=document.createElement('h3');zoomHeading.textContent='Zoom · 20–300 %';zoomGroup.append(zoomHeading);
  const zoomRow=document.createElement('div');zoomRow.className='xml-option-row xml-zoom-row';
  zoomLabel.firstChild.remove();
  zoomRow.append(modal.querySelector('[data-xml=out]'),zoomLabel,modal.querySelector('[data-xml=in]'));zoomGroup.append(zoomRow);
  const status=modal.querySelector('.xml-status');
  midiGroup.hidden=!session;
  const appearanceGroup=document.createElement('section');appearanceGroup.className='xml-options-section';
  appearanceGroup.innerHTML=`<h3>${ui('Show in score','Mostrar en la partitura')}</h3>${[
    ['names',ui('Instrument names','Nombres de instrumentos')],
    ['heading',ui('Title and credits','Título y créditos')],
    ['fingering',ui('Printed fingering','Digitación impresa')],
    ['marks',ui('My fingering','Mi digitación')],
  ].map(([key,label])=>`<label class="xml-visibility"><input type="checkbox" data-xml-show="${key}" ${view[key]?'checked':''}>${label}</label>`).join('')}`;
  appearanceGroup.addEventListener('change',event=>{
    const key=event.target.dataset.xmlShow;if(!key || running())return;
    view[key]=event.target.checked;display.setOptions(appearanceOptions());renderView();saveView();
  });
  options.replaceChildren(zoomGroup,appearanceGroup,midiGroup,status);
  const printButton=document.createElement('button');printButton.dataset.xml='print';printButton.innerHTML=scoreIcon('print');printButton.className='score-print-icon';printButton.title=ui('Print score','Imprimir partitura');printButton.setAttribute('aria-label',printButton.title);options.append(printButton);
  const marksGroup=document.createElement('section');marksGroup.className='xml-options-section';
  marksGroup.innerHTML=`<h3>${ui('Fingering','Digitación')}</h3><div class="pdf-fingers" role="group" aria-label="${ui('Finger','Dedo')}">${[1,2,3,4,5].map(n=>`<button data-xml-digit="${n}" aria-label="${ui('Finger','Dedo')} ${n}" aria-pressed="false">${n}</button>`).join('')}</div><div class="pdf-palette" role="group" aria-label="${ui('Color','Color')}">${MARK_COLORS.map((color,i)=>`<button data-xml-color="${color}" style="--swatch:${color}" aria-label="${[ui('Red','Rojo'),ui('Blue','Azul'),ui('Ochre','Ocre'),ui('Green','Verde'),ui('Ink','Tinta')][i]}" aria-pressed="false"><span></span></button>`).join('')}</div><div class="xml-option-row"><button data-xml-mark="read">${ui('Read','Leer')}</button><button data-xml-mark="erase">${ui('Remove fingering','Borrar digitación')}</button></div>`;
  marksGroup.insertAdjacentHTML('beforeend',`<div class="pdf-mark-settings"><label>${ui('Number / text size','Tamaño de número / texto')}<input data-xml-size type="range" min="1" max="10" step="0.5" value="2.5"><output>2.5%</output></label></div>`);
  // Keep the PDF editor action positions when the score reflows.
  widget.classList.add('pdf-editor');
  widget.setAttribute('aria-label',ui('Score controls','Controles de la partitura'));
  const heading=document.createElement('div');
  heading.className='pdf-panel-heading';
  const tabs=document.createElement('div');
  tabs.className='pdf-tabs';
  const title=document.createElement('strong');
  title.className='pdf-title';
  title.textContent='MusicXML';
  title.title=validated.title || asset.name;
  heading.append(tabs,title,printButton);
  let tab='annotations';
  const buttons={};
  function button(parent,key,label,icon,listener,showLabel=false) {
    const node=document.createElement('button');
    node.type='button';
    node.dataset.xmlAction=key;
    node.title=label;
    node.setAttribute('aria-label',label);
    node.innerHTML=scoreIcon(icon);
    if(showLabel){
      const text=document.createElement('span');
      text.textContent=label;
      node.append(text);
    }
    node.onclick=listener;
    buttons[key]=node;
    parent.append(node);
  }
  function showTab(next) {
    if(next!=='annotations') annotationTool='read';
    tab=next;
    updateDigitControls();
    controls();
  }
  button(tabs,'annotations',ui('Annotate','Anotar'),'pen',()=>showTab('annotations'),true);
  button(tabs,'view',ui('Framing','Encuadre'),'view',()=>showTab('view'),true);
  if(session) button(tabs,'midi','MIDI','fingering',()=>showTab('midi'),true);
  const undo=[], redo=[];
  button(heading,'undo',ui('Undo','Deshacer'),'undo',()=>restore(undo,redo));
  button(heading,'redo',ui('Redo','Rehacer'),'redo',()=>restore(redo,undo));
  const alert=document.createElement('div');
  alert.className='xml-review-alert';
  alert.hidden=true;
  alert.setAttribute('role','alert');
  alert.textContent=ui('Could not save annotations.', 'No se pudieron guardar las anotaciones.');
  const retry=document.createElement('button');
  retry.textContent=ui('Retry','Reintentar');
  retry.onclick=()=>persist();
  alert.append(retry);
  const viewPanel=document.createElement('section');
  viewPanel.className='xml-view-controls';
  viewPanel.append(zoomGroup,appearanceGroup);
  if (formats) {
    const choices = scoreFormats({
      ...formats, current: 'musicxml',
      snapshot: () => ({
        xml: validated.xml, selection: [...selection], zoom, view: { ...view },
        width: scroll.clientWidth, height: scroll.clientHeight, marks: structuredClone(noteMarks),
      }),
      onConvert: async snapshot => {
        await markSaving;
        if (!target.querySelector('svg') || closed) throw new Error(ui('Could not display the score', 'No se ha podido mostrar la partitura'));
        await formats.onConvert(snapshot);
      },
    });
    viewPanel.append(choices);
  }
  options.replaceChildren(heading,marksGroup,viewPanel,midiGroup,status,alert);
  marksGroup.className='pdf-annotation-panel xml-fingering-tools';
  const fingers=marksGroup.querySelector('.pdf-fingers');
  const palette=marksGroup.querySelector('.pdf-palette');
  const actions=marksGroup.querySelector('.xml-option-row');
  const size=marksGroup.querySelector('.pdf-mark-settings');
  size.querySelector('label').append(size.querySelector('input'));
  size.querySelector('label').firstChild.replaceWith(Object.assign(document.createElement('span'),{textContent:ui('Size','Tamaño')}));
  for(const color of palette.children) color.dataset.color=color.dataset.xmlColor;
  for(const node of actions.children) {
    node.title=node.textContent;
    node.setAttribute('aria-label',node.textContent);
    node.innerHTML=scoreIcon(node.dataset.xmlMark);
  }
  marksGroup.replaceChildren(actions,fingers,palette,size);
  done.classList.add('pdf-split-done');done.innerHTML=scoreIcon('done');done.setAttribute('aria-label',ui('Done editing','Salir de edición'));done.title=ui('Done editing','Salir de edición');
  let annotationTool='read',annotationDigit='1',annotationColor=MARK_COLORS[0],annotationSize=.025;
  marksGroup.querySelector('[data-xml-size]').addEventListener('input',event=>{annotationSize=Number(event.target.value)/100;marksGroup.querySelector('output').textContent=`${event.target.value}%`;});
  function updateDigitControls(){
    for(const button of marksGroup.querySelectorAll('[data-xml-digit]'))button.setAttribute('aria-pressed',String(annotationTool==='finger'&&button.dataset.xmlDigit===annotationDigit));
    for(const button of marksGroup.querySelectorAll('[data-xml-color]'))button.setAttribute('aria-pressed',String(button.dataset.xmlColor===annotationColor));
    for(const button of marksGroup.querySelectorAll('[data-xml-mark]'))button.setAttribute('aria-pressed',String(button.dataset.xmlMark===annotationTool));
  }
  marksGroup.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.xmlDigit){annotationDigit=button.dataset.xmlDigit;annotationTool='finger';view.marks=true;appearanceGroup.querySelector('[data-xml-show=marks]').checked=true;paintNoteMarks();saveView();}
    if(button.dataset.xmlColor)annotationColor=button.dataset.xmlColor;
    if(button.dataset.xmlMark)annotationTool=button.dataset.xmlMark;
    updateDigitControls();controls();
  });updateDigitControls();
  let noteMarks=structuredClone(asset.musicxmlMarks||[]), markSaving=Promise.resolve();
  function persist(){
    const snapshot=structuredClone(noteMarks);
    retry.disabled=true;
    const pending=markSaving.catch(()=>{}).then(()=>saveMarks(snapshot));
    markSaving=pending;
    pending.then(()=>{
      if(markSaving===pending)alert.hidden=true;
    },()=>{
      if(markSaving!==pending)return;
      retry.disabled=false;
      alert.hidden=false;
      expanded=true;
      controls();
      options.scrollTop=options.scrollHeight;
    });
  }
  function restore(from,to){
    if(!from.length)return;
    to.push(noteMarks);
    noteMarks=from.pop();
    paintNoteMarks();
    controls();
    persist();
  }
  const markLayer=document.createElement('div');markLayer.style.cssText='position:absolute;inset:0;pointer-events:none';target.style.position='relative';target.append(markLayer);
  const noteTargets=()=>{
    const notes=[];
    for(const [m,staves] of (display.GraphicSheet?.MeasureList||[]).entries())for(const [s,measure] of staves.entries())for(const [e,entry] of (measure?.staffEntries||[]).entries())for(const [v,voice] of entry.graphicalVoiceEntries.entries())for(const [n,note] of voice.notes.entries()){
      if(note.sourceNote?.isRest?.())continue;
      const element=note.getSVGGElement?.();if(element){element.dataset.xmlNote='true';const heads=note.getNoteheadSVGs();const head=heads[note.vfnoteIndex] || element;notes.push({head,key:`${selection.join(',')}:${m+start}:${s}:${e}:${v}:${n}`,element});}
    }
    return notes;
  };
  function paintNoteMarks(){
    if(!markLayer.isConnected)target.append(markLayer);
    markLayer.replaceChildren();const base=target.getBoundingClientRect();
    if(!view.marks)return;
    const byKey=new Map(noteMarks.filter(m=>m.type==='finger').map(m=>[m.key,m]));
    const chords=new Map();
    for(const {key,element,head} of noteTargets()){
      const mark=byKey.get(key);
      if(!mark)continue;
      if(!chords.has(element))chords.set(element,[]);
      chords.get(element).push({mark,head});
    }
    for(const [element,entries] of chords){
      const r=element.getBoundingClientRect();
      let y=r.top-base.top-4*zoom;
      for(const {mark,head} of entries.sort((a,b)=>b.head.getBoundingClientRect().top-a.head.getBoundingClientRect().top)){
        const rect=head.getBoundingClientRect();
        const size=720*(mark.fontSize??.025)*zoom;
        y-=size;
        const node=document.createElement('span');
        node.textContent=mark.digit;
        node.style.cssText=`position:absolute;left:${rect.left-base.left+rect.width/2}px;transform:translateX(-50%);top:${y}px;font:bold ${size}px/1 system-ui`;
        node.style.color = mark.color;
        markLayer.append(node);
      }
    }
  }
  scroll.addEventListener('click',event=>{
    const type=annotationTool;if(running()||type==='read')return;
    const hit=noteTargets().map(note=>{const r=note.head.getBoundingClientRect();return{...note,d:Math.hypot(event.clientX-(r.left+r.width/2),event.clientY-(r.top+r.height/2))};}).sort((a,b)=>a.d-b.d)[0];
    if(!hit||hit.d>Math.min(40,Math.max(14,22*zoom)))return;
    if(type==='erase'&&!noteMarks.some(m=>m.key===hit.key&&m.type==='finger'))return;
    undo.push(noteMarks);
    if(undo.length>40)undo.shift();
    redo.length=0;
    noteMarks=noteMarks.filter(m=>m.key!==hit.key||m.type!=='finger');
    if(type!=='erase')noteMarks.push({key:hit.key,type:'finger',digit:annotationDigit,color:annotationColor,fontSize:annotationSize});
    paintNoteMarks();
    controls();
    persist();
  });
  if(session) widget.append(closeButton);
  else {
    closeButton.textContent=ui('Close','Cerrar');
    bar.append(closeButton);
  }
  if (session) standardizePracticeWidget(widget,{drag:modal.querySelector('[data-xml=drag]'),timer:pauseButton,finish,options:optionToggle,alternateOptions:[done]});
  let closed = false, stopClock, zoom = Number.isFinite(savedView.zoom) && savedView.zoom >= .2 && savedView.zoom <= 3 ? savedView.zoom : 1, drag = null, expanded = false;
  const running = () => !!session?.read().running;
  const controls = () => {
    const editing=expanded||annotationTool!=='read';
    const info = session?.read(); modal.dataset.running = String(running());
    const pause = modal.querySelector('[data-xml=pause]');
    if (session) { updateScoreTimer(pause, { ...info, editing }); updatePracticeTotal(modal, info); }
    for (const action of ['out', 'in']) modal.querySelector(`[data-xml=${action}]`).hidden = running();
    closeButton.hidden=!!session&&(running()||editing);
    modal.querySelector('[data-xml=drag]').hidden=false;
    modal.querySelector('[data-xml=finish]')?.toggleAttribute('hidden', false);
    pause.hidden=!session;pause.disabled=false;
    options.hidden = !expanded || running();optionToggle.hidden=editing;done.hidden=!editing||running();
    marksGroup.hidden=tab!=='annotations';
    viewPanel.hidden=tab!=='view';
    midiGroup.hidden=tab!=='midi';
    for(const node of tabs.children)node.setAttribute('aria-pressed',String(node.dataset.xmlAction===tab));
    buttons.undo.disabled=!undo.length;
    buttons.redo.disabled=!redo.length;
    optionToggle.setAttribute('aria-expanded',String(expanded));
    if(document.activeElement!==zoomField)zoomField.value=String(Math.round(zoom*100));
    status.hidden = !status.dataset.error;
  };
  const display = new OpenSheetMusicDisplay(target, { backend: 'svg', autoResize: true, drawingParameters: 'default', ...appearanceOptions(), pageFormat: 'Endless', cursorsOptions: [{ type: 0, color: '#2f6fe0', alpha: 0.35, follow: false }] });
  function appearanceOptions() {
    return { drawPartNames: view.names, drawPartAbbreviations: view.names, drawTitle: view.heading, drawSubtitle: view.heading, drawComposer: view.heading, drawLyricist: view.heading, drawFingerings: view.fingering };
  }
  function renderView() {
    display.Zoom=zoom;display.render();paginate();
    if(follower){display.cursor.update();showCursorPage();}controls();
  }
  function setZoom(value) {
    if(running()||!Number.isFinite(value)||value<.2||value>3){zoomField.value=String(Math.round(zoom*100));return;}
    zoom=value;renderView();saveView();
  }
  zoomField.addEventListener('change',()=>setZoom(Number(zoomField.value)/100));

  // Optional MIDI follow mode (practice only): the cursor waits for the right keys and the page follows the cursor.
  const followPreference = readFollowPreference();
  let follower = null, stopNotes = null;
  function followStatus(state = follower?.state) {
    const line = modal.querySelector('.xml-follow'), toggle = modal.querySelector('[data-xml=follow]'), hands = modal.querySelector('[data-xml-hands]');
    if (toggle) toggle.setAttribute('aria-pressed', String(!!follower));
    if (hands) { hands.hidden = !follower; hands.value = followPreference.hands; }
    line.hidden = !follower; if (!follower || !state) { delete modal.dataset.followPending; return; }
    modal.dataset.followPending = state.pending.join(' '); // the keys the cursor waits for, also read by tests
    const score = ui(`${state.correct} correct · ${state.wrong} wrong`, `${state.correct} aciertos · ${state.wrong} errores`);
    line.textContent = state.finished ? `${ui('End of the score', 'Fin de la partitura')} · ${score}` : !midi.connectedDevices().length ? ui('Connect a MIDI keyboard','Conecta un teclado MIDI') : score;
  }
  function showCursorPage() {
    const cursor = display.cursor?.cursorElement; if (!cursor || !pages.length) return;
    const box = cursor.getBoundingClientRect(), y = box.top + box.height / 2 - scroll.getBoundingClientRect().top + scroll.scrollTop;
    const index = pages.findIndex(page => y >= page.top && y < page.bottom);
    if (index >= 0 && index !== pageIndex) { pageIndex = index; showPage(); }
  }
  function startFollow() {
    if (follower || !display.cursor) return;
    display.cursor.show(); display.cursor.reset();
    const initial = session?.measurement?.();
    follower = createFollower(display.cursor, { hands: followPreference.hands, correct: initial?.correct || 0, wrong: initial?.wrong || 0,
      onMove: () => showCursorPage(), onChange: state => { followStatus(state); session?.measure?.({ correct: state.correct, wrong: state.wrong }); } });
    stopNotes = midi.on('note', ({ midi: key }) => { if (running()) follower?.press(key); });
    follower.start();
  }
  function stopFollow() { stopNotes?.(); stopNotes = null; follower = null; display.cursor?.hide(); followStatus(); }
  modal.querySelector('[data-xml-hands]')?.addEventListener('change', event => { followPreference.hands = event.target.value; saveFollowPreference(followPreference); follower?.setHands(followPreference.hands); });

  // Screen-sized pages: each ends after the last whole system that fits, so turning never cuts a line.
  let pages = [], pageIndex = 0, zoneTimer = 0, resizeTimer = 0;
  function paginate() {
    const anchor = pages[pageIndex]?.top ?? 0;
    const svg = target.querySelector('svg');
    if (svg) fitMusicXMLLabels(svg, scroll.clientWidth, zoom);
    const offset = svg ? svg.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop : 0;
    pages = musicXMLPages(display, scroll.clientHeight, offset);
    if (!pages.length) pages = [{ top: 0, bottom: scroll.scrollHeight }];
    pageIndex = Math.max(0, pages.findLastIndex(page => page.top <= anchor + 1));
    showPage();
  }
  function showPage() {
    const page = pages[pageIndex]; if (!page) return;
    scroll.scrollTop = page.top;
    const mask = modal.querySelector('.xml-page-mask');
    mask.style.top = `${Math.min(scroll.clientHeight, page.bottom - page.top)}px`;
    if (!session) {
      for (const control of bar.querySelectorAll('[data-xml=prev], [data-xml=next], .xml-page-count')) control.hidden = pages.length === 1;
    }
    modal.querySelector('.xml-page-count').textContent = `${pageIndex + 1} / ${pages.length}`;
    modal.querySelector('[data-xml=prev]').disabled = pageIndex <= 0;
    modal.querySelector('[data-xml=next]').disabled = pageIndex >= pages.length - 1;
    showTurnZones();
    paintNoteMarks();
  }
  function turn(delta) {
    const next = Math.max(0, Math.min(pages.length - 1, pageIndex + delta));
    if (next === pageIndex) return;
    pageIndex = next; showPage();
  }
  function showTurnZones() {
    const edge = turnEdge(scroll.clientWidth);
    for (const zone of modal.querySelectorAll('.pdf-turn-zone')) {
      const prev = zone.dataset.side === 'prev';
      Object.assign(zone.style, { left: `${prev ? 0 : scroll.clientWidth - edge}px`, width: `${edge}px`, top: '0px', height: `${scroll.clientHeight}px` });
      zone.hidden = prev ? pageIndex <= 0 : pageIndex >= pages.length - 1;
      zone.classList.add('visible');
    }
    clearTimeout(zoneTimer);
    zoneTimer = setTimeout(() => modal.querySelectorAll('.pdf-turn-zone').forEach(zone => zone.classList.remove('visible')), 2500);
  }
  // Use the same margins and quick horizontal swipes as PDF reading.
  let tap = null;
  const pagePointers = new Set();
  scroll.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    scroll.setPointerCapture(e.pointerId);
    pagePointers.add(e.pointerId);
    if (tap) { tap.pointers = Math.max(tap.pointers, pagePointers.size); return; }
    tap = { x: e.clientX, y: e.clientY, t: performance.now(), pointers: pagePointers.size, distance: 0 };
  });
  scroll.addEventListener('pointermove', e => {
    if (tap && pagePointers.has(e.pointerId)) tap.distance = Math.max(tap.distance, Math.hypot(e.clientX - tap.x, e.clientY - tap.y));
  });
  const endPagePointer = (e, cancelled = false) => {
    if (!pagePointers.delete(e.pointerId)) return;
    if (cancelled && tap) tap.cancelled = true;
    if (pagePointers.size) return;
    const start = tap; tap = null; if (!start || start.cancelled) return;
    const r = scroll.getBoundingClientRect();
    const dx = e.clientX - start.x, dy = e.clientY - start.y, duration = performance.now() - start.t, distance = Math.max(start.distance, Math.hypot(dx, dy));
    const tool = !running() && annotationTool !== 'read' ? annotationTool : 'read';
    const delta = swipeTurn({ dx, dy, duration, distance, pointers: start.pointers, tool }) || marginTurn({ x: e.clientX - r.left, width: r.width, duration, distance, pointers: start.pointers, tool, zoom: 1 });
    if (delta) turn(delta);
  };
  scroll.addEventListener('pointerup', e => endPagePointer(e));
  scroll.addEventListener('pointercancel', e => endPagePointer(e, true));
  scroll.addEventListener('lostpointercapture', e => endPagePointer(e, true));
  scroll.addEventListener('wheel', e => { e.preventDefault(); if (Math.abs(e.deltaY) > 20 && !scroll.dataset.wheel) { turn(e.deltaY > 0 ? 1 : -1); scroll.dataset.wheel = '1'; setTimeout(() => delete scroll.dataset.wheel, 350); } }, { passive: false });
  modal.addEventListener('keydown', e => { if (!e.target.closest('input,select,textarea,button') && ['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(['ArrowRight', 'PageDown'].includes(e.key) ? 1 : -1); } });
  const stopPedals = onPedalTurn(turn);
  const resized = new ResizeObserver(() => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!closed && target.querySelector('svg')) { paginate(); if (follower) { display.cursor.update(); showCursorPage(); } } }, 400); });
  resized.observe(scroll);
  const confine=new ResizeObserver(()=>{
    if(!widget.style.left||closed)return;
    widget.style.left=Math.max(8,Math.min(parseFloat(widget.style.left),modal.clientWidth-widget.offsetWidth-8))+'px';
    widget.style.top=Math.max(session?36:8,Math.min(parseFloat(widget.style.top),modal.clientHeight-widget.offsetHeight-8))+'px';
  });
  confine.observe(scroll);
  confine.observe(widget);
  async function close() {
    if (closed) return;
    if (running()) { await session.toggle(); controls(); if (!session.returnOnStop) return; }
    try{await markSaving;}catch{return false;}
    closed = true; stopFollow(); stopClock?.(); clearTimeout(zoneTimer); clearTimeout(resizeTimer); resized.disconnect();confine.disconnect(); stopPedals(); display.AutoResizeEnabled = false; display.clear(); await fullscreen.exit(); modal.close(); modal.remove(); onClose(); return true;
  }
  async function leaveEditing({ resume = true } = {}) {
    try { await markSaving; } catch { return; }
    expanded=false; annotationTool='read'; updateDigitControls();
    if(resume && session && !running()) await session.toggle();
    controls();
  }
  modal.addEventListener('cancel', event => { event.preventDefault(); if(!running() && (expanded || annotationTool!=='read')) void leaveEditing(); else void close(); });
  modal.addEventListener('click', async event => {
    const action = event.target.closest('[data-xml]')?.dataset.xml;
    if(action==='options'){
      if(!session && expanded) { expanded=false; controls(); return; }
      if(running()) await session.toggle();
      tab='annotations';expanded=true;controls();return;
    }
    if(action==='done'){await leaveEditing();return;}
    if(action==='print'&&!running()){
      printButton.disabled=true;printButton.textContent='…';printButton.setAttribute('aria-busy','true');
      try { await printScore(await musicXMLPrintPages(validated.xml,structuredClone(noteMarks)),validated.title || 'Score'); }
      catch (error) { status.dataset.error='true';status.textContent=ui('Could not print. Try again.','No se ha podido imprimir. Inténtalo de nuevo.')+': '+localizeMessage(error.message);controls(); }
      finally { printButton.disabled=false;printButton.innerHTML=scoreIcon('print');printButton.removeAttribute('aria-busy'); }
    }
    if (action === 'record') { session?.record?.(); return; }
    if (action === 'finish' && session?.finish) { if(running()) { await session.toggle(); controls(); } if (await session.beforeFinish?.() === false) return; if (await close()) await session.finish(); return; }
    if (action === 'close') await close();
    if (action === 'pause') { if (!running() && (expanded || annotationTool!=='read')) await leaveEditing({ resume: false }); else { await session.toggle(); controls(); if(session.returnOnStop && !running()) await close(); } }
    if (action === 'next' || action === 'prev') turn(action === 'next' ? 1 : -1);
    if (action === 'follow') { followPreference.enabled = !follower; saveFollowPreference(followPreference); if (follower) stopFollow(); else startFollow(); }
    if (!running() && ['in', 'out'].includes(action)) setZoom(Math.max(.2,Math.min(3,Math.round((zoom+(action==='in'?.1:-.1))*100)/100)));
  });
  const handle = modal.querySelector('[data-xml=drag]'); handle.style.touchAction = 'none';
  handle.onpointerdown = e => { e.preventDefault(); handle.setPointerCapture(e.pointerId); const r = widget.getBoundingClientRect(); drag = { x: e.clientX - r.x, y: e.clientY - r.y }; };
  handle.onpointermove = e => { if (!drag) return; widget.style.right = 'auto'; widget.style.bottom = 'auto'; widget.style.left = `${Math.max(8, Math.min(modal.clientWidth - widget.offsetWidth - 8, e.clientX - drag.x))}px`; widget.style.top = `${Math.max(pauseButton.hidden ? 8 : 36, Math.min(modal.clientHeight - widget.offsetHeight - 8, e.clientY - drag.y))}px`; };
  handle.onpointerup = handle.onpointercancel = () => { drag = null; };
  if (session) enableScoreWidgetMinimize(widget, handle);
  controls(); stopClock = watchPracticeClock(() => session?.read(), controls);
  try {
    await display.load(xml.trimStart().startsWith('<?xml')?xml:'<?xml version="1.0"?>'+xml); if (closed) return { close };
    display.Zoom=zoom;display.render();
    if (!target.querySelector('svg')) throw new Error(ui('The renderer did not produce a score.', 'No se ha podido dibujar la partitura.'));
    paginate();
    if (session && followPreference.enabled) startFollow();
    await onRendered();
    modal.querySelector('.xml-status').textContent = session ? ui('Written score · manual tracking, or “Follow” to play along with a MIDI keyboard', 'Partitura escrita · registro manual, o “Seguir” para tocar con un teclado MIDI') : ui('Written score · manual practice · no automatic note evaluation', 'Partitura escrita · práctica manual · sin evaluación automática de notas');
  } catch (error) { if (running()) await session.toggle(); status.dataset.error='true';expanded=true;controls(); status.textContent = `${ui('Could not display the score', 'No se ha podido mostrar la partitura')}: ${localizeMessage(error.message)}`; }
  return { close };
}
