import { digest } from './library.js';
import { loadPDF, readableError } from './pdf-document.js';
export { inspectPDF } from './pdf-document.js';
import { validateAnnotations, MARK_COLORS, pagePoint, moveMark } from './pdf-annotations.js';
import { inlineTextEditor } from './pdf-inline-text.js';
import { applyTextFont, fontCSS, fontPicker } from './pdf-fonts.js';
import { DEFAULT_NOTE_SIZE, noteIcon } from './pdf-note.js';
import { marginTurn, turnEdge, swipeTurn, canPan, TAP_SLOP } from './score-gestures.js';
import { onPedalTurn } from './pedals.js';
import { validateScoreView, fittedFrame, sortSections, sectionLayout, snapSectionPoint } from './score-view.js';
import { scoreControlsMarkup, scoreIcon, updateScoreTimer, enableScoreWidgetMinimize } from './score-controls.js';
import { scoreFullscreen } from './platform.js';
import { ui, localizeMessage } from './locale.js';
import { watchPracticeClock, practiceTotalMarkup, updatePracticeTotal } from './practice-clock.js';
import { standardizePracticeWidget, practiceWidgetLeft } from './practice-widget.js';
import './pdf-viewer.css';
import './pdf-editor.css';
import { scoreFormats } from './pdf-viewer-formats.js';
import { pdfPulses } from './pdf-pulses.js';
import { printScore } from './score-print.js';
import { pdfPrintPages, markNode as printableMarkNode } from './pdf-print.js';

const NS = 'http://www.w3.org/2000/svg';
const element = (name, attributes = {}) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
};
export async function openScore({ asset, title, tempoMark, formats, loadStudy, studyBlockId, loopStudy, save, saveView = async () => {}, session, onClose = () => {} }) {
  let annotations = validateAnnotations(asset.annotations);
  let views = validateScoreView(asset.scoreView), viewSaving = null, tempoSaving = null;
  let pdf, page = 1, pageWidth = 595, pageHeight = 842, fit = 1, zoom = 1, tool = 'read', color = MARK_COLORS[0];
  let rendering = null, renderVersion = 0, ready = false, closed = false, closing = false, resizeTimer, textEdit;
  let draft = null, gesture = null, pinch = null, dirty = false, saving = null, editVersion = 0;
  let undo = [], redo = [];
  let finger = '1', expanded = false, panel = 'annotations', wasRunning = null, orientation, dock = null, widgetDrag = null;
  let duration = 'quarter', noteSize = DEFAULT_NOTE_SIZE;
  let fontSize = .025, strokeWidth = .0035, selectedId = null;
  let textFont = 'system', lastTextTap = null, picker = null;
  const pointers = new Map();
  // Page sections: free crops of a page that landscape reading shows one at a time, padded with white.
  let sections = views.sections || [], sectionIndex = 0, splitting = false, splitDraft = null;
  const previousFocus = document.activeElement;
  const fullscreen = await scoreFullscreen();
  const modal = document.createElement('dialog');
  modal.className = 'pdf-viewer'; modal.setAttribute('aria-label', ui('Score and annotations', 'Partitura y anotaciones'));
  modal.innerHTML = `<div class="pdf-viewport" tabindex="0" aria-label="${ui('Score. Use arrow keys or page edges to turn pages.', 'Partitura. Usa las flechas del teclado o los bordes para pasar página.')}"><div class="pdf-stage"><div class="pdf-paper" aria-busy="true"><canvas></canvas><svg class="pdf-marks"></svg><svg class="pdf-sections" style="display:none"></svg></div></div></div><div class="pdf-turn-zone" data-side="prev" aria-hidden="true"></div><div class="pdf-turn-zone" data-side="next" aria-hidden="true"></div>${scoreControlsMarkup(session)}${session ? practiceTotalMarkup() : ''}`;
  const $ = selector => modal.querySelector(selector);
  const viewport = $('.pdf-viewport'), stage = $('.pdf-stage'), paper = $('.pdf-paper'), canvas = $('canvas'), svg = $('.pdf-marks'), widget = $('.pdf-widget'), sectionLayer = $('.pdf-sections');
  if (session) standardizePracticeWidget(widget,{drag:$('[data-pdf=drag]'),timer:$('[data-pdf=timer]'),finish:$('[data-pdf=finish]'),options:$('[data-pdf=tools]'),alternateOptions:[$('[data-pdf=split-done]')].filter(Boolean)});
  const notePreview = $('.pdf-note-preview');
  const fontSample = $('.pdf-font-sample'), textTool = $('button[data-tool=text]');
  const fontStyle = document.createElement('style');
  fontStyle.textContent = fontCSS();
  modal.append(fontStyle);
  textTool.setAttribute('aria-haspopup', 'dialog');
  textTool.title += ' · ' + ui('Double-tap to choose a font', 'Toca dos veces para elegir el tipo de letra');
  const settings = [...widget.querySelectorAll('[data-mark-setting]')];
  $('.pdf-title').textContent = title || asset.name;
  if (formats) {
    $('.pdf-title').title = title || asset.name;
    $('.pdf-title').textContent = 'PDF';
    $('.pdf-view-panel').append(scoreFormats({ ...formats, current: 'pdf' }));
  }
  const fullScreenTool = $('[data-pdf=fullscreen]');
  function syncFullscreen() {
    fullScreenTool.disabled = !fullscreen.supported;
    fullScreenTool.setAttribute('aria-pressed', String(fullscreen.active));
    fullScreenTool.innerHTML = scoreIcon(fullscreen.active ? 'exit-fullscreen' : 'fullscreen');
  }
  document.addEventListener('fullscreenchange', syncFullscreen);
  syncFullscreen();
  document.body.append(modal); modal.showModal();
  const task = loadPDF(asset.base64);
  let editingRequested=false;
  const running = () => !!session?.read().running;
  const editing = () => !running() && (editingRequested || splitting || tool !== 'read');
  async function leaveEditing({ resume = true } = {}) {
    if (!finishText()) return;
    if (dirty && !await persistMarks()) return;
    if (viewSaving && !await viewSaving) return;
    await setSplitting(false);
    selectTool('read'); expanded = false; editingRequested=false;
    if (resume && session && ready && !running()) await session.toggle();
    updateTimer(); controls();
  }
  const currentOrientation = () => viewport.clientWidth > viewport.clientHeight ? 'landscape' : 'portrait';
  orientation = currentOrientation();
  const pageSections = p => sortSections(sections.filter(section => section.page === p));
  // Studio needs the entire page, including bars outside saved practice crops.
  // Keep the crops in views so that editing and ordinary practice still use them.
  let loopingBlock = false;
  const useSections = () => !studyBlockId && !loopingBlock && orientation === 'landscape' && !splitting;
  const activeSection = () => useSections() ? pageSections(page)[sectionIndex] || null : null;
  // Reading positions in order: each section of a split page, or the whole page otherwise.
  function frames() {
    const list = [];
    for (let p = 1; p <= (pdf?.numPages || 0); p++) {
      const count = useSections() ? pageSections(p).length : 0;
      if (count) for (let i = 0; i < count; i++) list.push([p, i]); else list.push([p, 0]);
    }
    return list;
  }
  const framePosition = list => list.findIndex(([p, i]) => p === page && i === (activeSection() ? sectionIndex : 0));
  let scoreHash, prepared;
  const pulses = pdfPulses({
    modal, paper, preparePage, getPDF: () => pdf,
    getHash: () => scoreHash ??= digest(Uint8Array.from(atob(asset.base64), c => c.charCodeAt(0))),
    edits: views.pulseEdits, savedTempo: views.pulseTempo, tempoMark, savePulses: saveViewChange,
    current: () => ({ page, section: activeSection() }),
    frames: () => frames().map(([p, i]) => ({ page: p, index: i,
      section: useSections() ? pageSections(p)[i] : null })),
    setBlockMode(active) {
      if (active) expandWidget?.();
      const section = activeSection();
      loopingBlock = active;
      if (section !== activeSection()) {
        sectionIndex = 0;
        void renderPage(fittedFrame());
      }
    },
    navigate(target, focus) {
      const frame = { ...captureFrame() };
      if (focus) {
        frame.centerX = focus.x;
        frame.centerY = focus.y;
        if (page === target.page && sectionIndex === target.index) {
          applyFrame(frame);
          return;
        }
      }
      page = target.page; sectionIndex = target.index;
      void renderPage(frame);
    },
    startTiming() {
      if (session && !running()) { session.toggle(); updateTimer(); }
    },
  });

  function state(message, error = false) {
    $('.pdf-save-state').textContent = localizeMessage(message); $('.pdf-save-state').classList.toggle('error', error);
    $('.pdf-save-state').dataset.short = dirty ? ui('Saving', 'Guardando') : ready ? ui('Local', 'Local') : ui('Opening', 'Abriendo');
    if (error) { if (running()) session.toggle(); expanded = true; updateTimer(); controls(); }
  }
  let study;
  function controls() {
    study?.update(page, activeSection(), ready && !editing() && !expanded);
    const list = frames(), at = framePosition(list), section = activeSection();
    $('[data-pdf=prev]').disabled = !ready || at <= 0;
    $('[data-pdf=next]').disabled = !ready || at < 0 || at >= list.length - 1;
    $('.pdf-pagination').hidden = !!pdf && list.length === 1;
    $('[data-pdf=undo]').disabled = !undo.length;
    $('[data-pdf=redo]').disabled = !redo.length;
    $('[data-pdf=out]').disabled = !ready || zoom <= 1 || !!section;
    $('[data-pdf=in]').disabled = !ready || zoom >= 3 || !!section;
    $('[data-pdf=fit]').disabled = !ready || !!section;
    $('[data-pdf=retry]').hidden = !dirty;
    $('[data-pdf=timer]')?.toggleAttribute('disabled', !ready && !running());
    if (session) updateScoreTimer($('[data-pdf=timer]'), { ...session.read(), editing: editing() });
    $('[data-pdf=save-view]').disabled = !ready || !!viewSaving || !!section;
    const split = $('[data-pdf=split]');
    const label = splitting ? ui('Done', 'Hecho') : ui('Split page', 'Dividir página');
    split.querySelector('span').textContent = label;
    split.title = label;
    split.setAttribute('aria-label', label);
    split.setAttribute('aria-pressed', String(splitting));
    split.disabled = !ready;
    $('[data-pdf=split-done]').hidden = !editing();
    $('[data-pdf=split-done]').innerHTML = scoreIcon('done');
    $('[data-pdf=split-done]').setAttribute('aria-label', ui('Done editing', 'Salir de edición'));
    $('[data-pdf=timer]')?.toggleAttribute('hidden', !session);
    $('[data-pdf=split-clear]').hidden = !splitting; $('[data-pdf=split-clear]').disabled = !pageSections(page).length;
    $('.pdf-split-hint').textContent = splitting
      ? ui('Drag over the score to mark each part, such as one or two bars. Tap × to remove a part.', 'Arrastra sobre la partitura para marcar cada parte, por ejemplo uno o dos compases. Toca × para quitar una parte.')
      : orientation === 'portrait' && pageSections(page).length
        ? ui('Turn your device sideways to read one section at a time.', 'Gira el dispositivo para leer por tramos en horizontal.') : '';
    $('[data-pdf=reset-view]').disabled = !ready || !!viewSaving;
    modal.dataset.running = String(running());
    pulses.sync(ready, editing(), !!viewSaving && viewSaving !== tempoSaving);
    $('[data-pdf=close]').hidden = !!session && (running() || editing()); $('[data-pdf=tools]').hidden = editing();
    $('[data-pdf=finish]')?.toggleAttribute('hidden', false);
    $('.pdf-panel').hidden = running() || !expanded;
    $('[data-pdf=tools]').setAttribute('aria-expanded', String(expanded && !running()));
    $('.pdf-annotation-panel').hidden = panel !== 'annotations'; $('.pdf-view-panel').hidden = panel !== 'view';
    for (const name of ['annotations', 'view']) $(`[data-pdf=${name}]`).setAttribute('aria-pressed', String(panel === name));
    $('.pdf-zoom-value').textContent = `${Math.round(zoom * 100)} %`;
    paper.dataset.tool = tool;
    updateAnnotationControls();
    clampWidget();
  }

  function showSize(input) {
    const key = input.dataset.markSetting;
    const label = `${input.value}%`;
    $(`[data-mark-output="${key}"]`).textContent = label;
    input.setAttribute('aria-valuetext', label);
    if (key === 'noteSize') {
      // Fixed preview scale keeps the slider and the toolbar still at any zoom.
      notePreview.style.color = color;
      notePreview.style.setProperty('--note-height', `${Number(input.value) * 4.2}px`);
      if (notePreview.dataset.noteValue !== duration) {
        notePreview.innerHTML = noteIcon(duration);
        notePreview.dataset.noteValue = duration;
      }
    }
  }

  function updateAnnotationControls() {
    const selected = selectedId && annotations.marks.find(mark => mark.id === selectedId);
    if (selected) {
      color = selected.color;
      if (selected.type === 'note') {
        duration = selected.duration;
        noteSize = selected.fontSize ?? DEFAULT_NOTE_SIZE;
      } else if (['text', 'fingering'].includes(selected.type)) {
        fontSize = selected.fontSize ?? .025;
        if (selected.type === 'fingering') finger = selected.text;
      } else strokeWidth = selected.width;
    } else selectedId = null;

    const type = selected?.type || tool;
    fontSample.hidden = type !== 'text';
    if (type === 'text') applyTextFont(fontSample, selected ? selected.font : textFont);
    const active = { tool, color, finger: type === 'fingering' ? finger : null, duration };
    for (const [key, value] of Object.entries(active)) {
      for (const button of widget.querySelectorAll(`button[data-${key}]`)) {
        button.setAttribute('aria-pressed', String(button.dataset[key] === value));
      }
    }
    const note = type === 'note';
    $('.pdf-fingers').hidden = type !== 'fingering';
    $('.pdf-durations').hidden = !note;
    $('.pdf-options-content').hidden = !note && type !== 'fingering';
    const hints = {
      read: ui('Use two fingers to zoom or pan.', 'Usa dos dedos para ampliar o mover.'),
      select: ui('Tap a mark to edit it.', 'Toca una anotación para editarla.'),
      erase: ui('Tap a mark to erase it.', 'Toca una anotación para borrarla.'),
    };
    const hint = $('.pdf-tool-hint');
    hint.hidden = !hints[type];
    hint.textContent = hints[type] || '';
    const key = hints[type] ? null : note ? 'noteSize' : ['text', 'fingering'].includes(type) ? 'fontSize' : 'width';
    const values = { noteSize, fontSize, width: strokeWidth };
    notePreview.hidden = !note;
    $('.pdf-mark-settings').hidden = !key;
    for (const input of settings) {
      input.closest('label').hidden = input.dataset.markSetting !== key;
      if (input.dataset.markSetting !== key) continue;
      input.value = (values[key] * 100).toFixed(2);
      if (note) input.closest('label').querySelector('span').textContent = $(`[data-duration="${duration}"]`).title;
      showSize(input);
    }
  }

  function editSelection(patch) {
    const selected = selectedId && annotations.marks.find(mark => mark.id === selectedId);
    if (selected && Object.keys(patch).some(key => selected[key] !== patch[key])) {
      changed(annotations.marks.map(mark => mark === selected ? { ...mark, ...patch } : mark));
    } else updateAnnotationControls();
  }

  async function persistMarks() {
    if (saving) return saving;
    saving = (async () => {
      while (dirty) {
        const version = editVersion, snapshot = structuredClone(annotations);
        state(ui('Saving annotations…', 'Guardando anotaciones…'));
        try { await save(snapshot); }
        catch { state(ui('Could not save. Free up space and select Save before leaving.', 'No se pudo guardar. Libera espacio y pulsa Guardar antes de salir.'), true); controls(); return false; }
        if (version === editVersion) dirty = false;
      }
      state(ui('Annotations saved on this device.', 'Anotaciones guardadas en el dispositivo.')); controls(); return true;
    })();
    try { return await saving; } finally { saving = null; }
  }
  function changed(marks, history = true) {
    const next = validateAnnotations({ version: 1, marks });
    if (history) { undo.push(annotations); if (undo.length > 40) undo.shift(); redo = []; }
    annotations = next; editVersion++; dirty = true;
    paint(); controls(); void persistMarks();
  }

  function markNode(mark, dimensions = { width: pageWidth, height: pageHeight }) { return printableMarkNode(mark, dimensions); }
  function paint() {
    svg.setAttribute('viewBox', `0 0 ${pageWidth} ${pageHeight}`);
    const marks = annotations.marks.filter(m => m.page === page);
    // Transparent highlighting stays below handwriting and text.
    marks.sort((a, b) => Number(b.type === 'highlight') - Number(a.type === 'highlight'));
    svg.replaceChildren(...marks.filter(m => m.id !== draft?.id && m.id !== textEdit?.mark.id).map(mark => markNode(mark)));
    if (draft) svg.append(markNode(draft));
    const selected = draft?.id === selectedId ? draft : marks.find(m => m.id === selectedId);
    if (selected && tool === 'select' && !running()) {
      const node = svg.querySelector(`[data-mark-id="${CSS.escape(selected.id)}"]`), bounds = node.getBBox();
      svg.append(element('rect', {x:bounds.x,y:bounds.y,width:Math.max(1,bounds.width),height:Math.max(1,bounds.height),fill:'none',stroke:'#4f8cff','stroke-width':1,'vector-effect':'non-scaling-stroke','pointer-events':'none'}));
      if (selected.points.length === 2) selected.points.forEach((p,i) => svg.append(element('circle',{cx:p.x*pageWidth,cy:p.y*pageHeight,r:22*pageWidth/Math.max(1,paper.getBoundingClientRect().width),fill:'#4f8cff','fill-opacity':.3,stroke:'#fff','stroke-width':2,'vector-effect':'non-scaling-stroke','data-resize':i,tabindex:0,role:'button','aria-label':ui(`Resize endpoint ${i+1}`,`Redimensionar extremo ${i+1}`)})));
    }
  }
  function paintSections() {
    if (!splitting) { sectionLayer.style.display = 'none'; return; }
    sectionLayer.style.display = ''; sectionLayer.setAttribute('viewBox', `0 0 ${pageWidth} ${pageHeight}`);
    const radius = pageWidth * .022, nodes = [];
    pageSections(page).forEach((part, i) => {
      const x = part.x * pageWidth, y = part.y * pageHeight, w = part.w * pageWidth, h = part.h * pageHeight;
      const group = element('g', { 'data-section-id': part.id });
      group.append(element('rect', { class: 'pdf-part', x, y, width: w, height: h, 'vector-effect': 'non-scaling-stroke' }));
      const label = element('text', { class: 'pdf-part-label', x: x + radius * .5, y: y + radius * 1.4, 'font-size': radius * 1.3 }); label.textContent = String(i + 1); group.append(label);
      const remove = element('g', { 'data-section-delete': part.id, role: 'button', 'aria-label': ui(`Remove part ${i + 1}`, `Quitar parte ${i + 1}`) });
      remove.append(element('circle', { cx: x + w, cy: y, r: radius }), element('path', { d: `M${x + w - radius * .4} ${y - radius * .4}L${x + w + radius * .4} ${y + radius * .4}M${x + w + radius * .4} ${y - radius * .4}L${x + w - radius * .4} ${y + radius * .4}`, 'vector-effect': 'non-scaling-stroke' }));
      group.append(remove); nodes.push(group);
    });
    if (splitDraft) {
      const d = splitDraft;
      nodes.push(element('rect', { class: 'pdf-part pdf-part-draft', x: Math.min(d.x, d.x2) * pageWidth, y: Math.min(d.y, d.y2) * pageHeight, width: Math.abs(d.x2 - d.x) * pageWidth, height: Math.abs(d.y2 - d.y) * pageHeight, 'vector-effect': 'non-scaling-stroke' }));
    }
    sectionLayer.replaceChildren(...nodes);
  }
  // Merge against the last successful write. A tempo change can arrive while a
  // correction or frame is still being saved, including just before closing.
  async function saveViewChange(change) {
    const previous = viewSaving;
    const saving = (async () => {
      await previous;
      try {
        const next = validateScoreView({ ...views, ...change });
        await saveView(next);
        views = next;
        return true;
      } catch { return false; }
    })();
    // A background tempo write must not interrupt Play or disable the bar controls.
    if (change.pulseTempo != null && previous === tempoSaving) tempoSaving = saving;
    viewSaving = saving; controls();
    try { return await saving; }
    finally {
      if (tempoSaving === saving) tempoSaving = null;
      if (viewSaving === saving) viewSaving = null;
      controls();
    }
  }
  async function saveSections(next) {
    sections = validateScoreView({ version: 1, sections: next }).sections || [];
    paintSections();
    const saved = await saveViewChange({ sections });
    $('.pdf-view-status').textContent = saved ? ui('Page parts saved.', 'Partes de la página guardadas.')
      : ui('Could not save the page parts. Try again.', 'No se han podido guardar las partes. Vuelve a intentarlo.');
    return saved;
  }
  function addSection(d) {
    const x = Math.max(0, Math.min(d.x, d.x2)), y = Math.max(0, Math.min(d.y, d.y2));
    const w = Math.min(1, Math.max(d.x, d.x2)) - x, h = Math.min(1, Math.max(d.y, d.y2)) - y;
    if (w < .02 || h < .02) return;
    void saveSections([...sections, { id: crypto.randomUUID(), page, x, y, w, h }]);
  }
  async function setSplitting(next) {
    if (splitting === next) return;
    const frame = captureFrame(); splitting = next; splitDraft = null; sectionIndex = 0;
    // Drawing needs the whole page, so the panel folds away; the bar keeps a Done button.
    if (next) { selectTool('read'); expanded = false; }
    await renderPage(frame);
  }
  function paintDraft() {
    if (!draft) return;
    const previous = svg.querySelector(`[data-mark-id="${draft.id}"]`), node = markNode(draft);
    if (previous) previous.replaceWith(node); else svg.append(node);
  }

  function measure() {
    fit = Math.max(.01, Math.min(viewport.clientWidth / pageWidth, viewport.clientHeight / pageHeight));
    const section = activeSection();
    viewport.classList.toggle('pdf-sectioned', !!section);
    if (section) {
      const layout = sectionLayout(section, pageWidth, pageHeight, viewport.clientWidth, viewport.clientHeight), c = layout.clip;
      stage.style.width = `${viewport.clientWidth}px`; stage.style.height = `${viewport.clientHeight}px`;
      paper.style.width = `${layout.width}px`; paper.style.height = `${layout.height}px`;
      paper.style.left = `${layout.left}px`; paper.style.top = `${layout.top}px`;
      paper.style.clipPath = `inset(${c.top}px ${c.right}px ${c.bottom}px ${c.left}px)`;
      Object.assign(canvas.style, { position: 'absolute', left: `${c.left}px`, top: `${c.top}px`, width: `${layout.width - c.left - c.right}px`, height: `${layout.height - c.top - c.bottom}px` });
      viewport.scrollLeft = 0; viewport.scrollTop = 0;
      return layout.scale;
    }
    paper.style.clipPath = ''; canvas.removeAttribute('style');
    const width = pageWidth * fit * zoom, height = pageHeight * fit * zoom;
    const areaWidth = Math.max(viewport.clientWidth, width), areaHeight = Math.max(viewport.clientHeight, height);
    stage.style.width = `${areaWidth}px`; stage.style.height = `${areaHeight}px`;
    paper.style.width = `${width}px`; paper.style.height = `${height}px`;
    paper.style.left = `${(areaWidth - width) / 2}px`; paper.style.top = `${(areaHeight - height) / 2}px`;
    return fit * zoom;
  }
  function captureFrame() {
    if (activeSection()) return views[orientation] || fittedFrame();
    const r = viewport.getBoundingClientRect(), point = pagePoint(r.left + viewport.clientWidth / 2, r.top + viewport.clientHeight / 2, paper.getBoundingClientRect());
    return { zoom, centerX: point.x, centerY: point.y };
  }
  function applyFrame(frame) {
    zoom = frame.zoom; measure();
    if (activeSection()) return;
    viewport.scrollLeft = paper.offsetLeft + paper.offsetWidth * frame.centerX - viewport.clientWidth / 2;
    viewport.scrollTop = paper.offsetTop + paper.offsetHeight * frame.centerY - viewport.clientHeight / 2;
  }
  function pageBuffer(pdfPage, section, scale) {
    const base = pdfPage.getViewport({ scale: 1 });
    const area = section ? section.w * section.h : 1;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8000000 / (base.width * base.height * area * scale * scale)));
    const full = pdfPage.getViewport({ scale: scale * ratio });
    // Sections render only their crop so short excerpts stay sharp when enlarged.
    const view = section ? pdfPage.getViewport({ scale: scale * ratio, offsetX: -section.x * full.width, offsetY: -section.y * full.height }) : full;
    const buffer = document.createElement('canvas');
    buffer.width = Math.ceil(section ? section.w * full.width : view.width);
    buffer.height = Math.ceil(section ? section.h * full.height : view.height);
    const task = pdfPage.render({ canvasContext: buffer.getContext('2d'), viewport: view });
    return { task, buffer };
  }
  // Only pre-render the paper. Annotations, focus, crops and player controls
  // must still reflect the live state at the instant of the page turn.
  async function preparePage(target) {
    if (prepared && target && prepared.page === target.page && prepared.section === target.section) return;
    prepared?.task?.cancel();
    prepared = null;
    if (!target || closed || !pdf) return;
    const entry = prepared = { page:target.page, section:target.section };
    try {
      const pdfPage = await pdf.getPage(target.page);
      if (entry !== prepared || closed) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const w = viewport.clientWidth, h = viewport.clientHeight;
      const scale = target.section ? sectionLayout(target.section, base.width, base.height, w, h).scale
        : Math.max(.01, Math.min(w / base.width, h / base.height)) * zoom;
      const {task, buffer} = pageBuffer(pdfPage, target.section, scale);
      entry.task = task;
      await task.promise;
      Object.assign(entry, { task:null, pdfPage, buffer, scale, pixelRatio:window.devicePixelRatio });
    } catch {
      // A cancelled or failed preload falls back to the normal page renderer.
      if (entry === prepared) prepared = null;
    }
  }
  async function renderPage(frame = captureFrame()) {
    if (!pdf || closed) return;
    const version = ++renderVersion;
    ready = false; paper.setAttribute('aria-busy', 'true'); controls();
    rendering?.cancel();
    try {
      const cached = prepared?.page === page && prepared.section === activeSection() && prepared.buffer ? prepared : null;
      preparePage(null);
      const pdfPage = cached?.pdfPage ?? await pdf.getPage(page);
      if (version !== renderVersion || closed) return;
      const base = pdfPage.getViewport({ scale: 1 }); pageWidth = base.width; pageHeight = base.height;
      applyFrame(frame); paint(); paintSections(); textEdit?.layout();
      const section = activeSection(), scale = measure();
      let buffer = cached?.scale === scale && cached.pixelRatio === window.devicePixelRatio ? cached.buffer : null;
      if (!buffer) {
        const job = pageBuffer(pdfPage, section, scale);
        rendering = job.task;
        await rendering.promise;
        buffer = job.buffer;
      }
      if (version !== renderVersion || closed) return;
      canvas.width = buffer.width; canvas.height = buffer.height; canvas.getContext('2d').drawImage(buffer, 0, 0);
      ready = true; paper.setAttribute('aria-busy', 'false'); $('.pdf-page-count').textContent = `${page} / ${pdf.numPages}` + (section ? ` · ${sectionIndex + 1}/${pageSections(page).length}` : '');
      controls();
    } catch (error) {
      if (error.name !== 'RenderingCancelledException' && version === renderVersion && !closed) state(ui('Could not display this page. Reopen the score.', 'No se ha podido dibujar esta página. Vuelve a abrir la partitura.'), true);
    }
  }
  // Shade the tap margins for a few seconds after opening and after each page turn.
  let zoneTimer = 0;
  function showTurnZones() {
    const screen = viewport.getBoundingClientRect(), left = screen.left, right = screen.right;
    const edge = turnEdge(right - left), list = frames(), at = framePosition(list), base = modal.getBoundingClientRect();
    for (const zone of modal.querySelectorAll('.pdf-turn-zone')) {
      const prev = zone.dataset.side === 'prev';
      zone.style.left = `${(prev ? left : right - edge) - base.left}px`; zone.style.width = `${edge}px`;
      zone.style.top = `${screen.top - base.top}px`; zone.style.height = `${screen.height}px`;
      zone.hidden = prev ? at <= 0 : at < 0 || at >= list.length - 1;
      zone.classList.add('visible');
    }
    clearTimeout(zoneTimer);
    zoneTimer = setTimeout(() => modal.querySelectorAll('.pdf-turn-zone').forEach(zone => zone.classList.remove('visible')), 2500);
  }
  function turn(delta) {
    if (!ready || study?.open || textEdit || picker?.open) return;
    const list = frames(), at = framePosition(list), target = Math.max(0, Math.min(list.length - 1, at + delta));
    if (at < 0 || target === at) return;
    const frame = captureFrame(); draft = null; gesture = null; splitDraft = null; selectedId = null; [page, sectionIndex] = list[target];
    pulses.changeFrame();
    void renderPage(frame).then(() => { if (!closed) showTurnZones(); });
  }
  function setZoom(value) {
    if (!pdf || closed || activeSection()) return;
    zoom = Math.max(1, Math.min(3, value)); measure(); controls();
  }

  function clampWidget() {
    if (!dock) return;
    // Keep the preferred bottom anchor when the tools temporarily change the widget size.
    const x = Math.max(8, Math.min(dock.x, modal.clientWidth - widget.offsetWidth - 8));
    const raised = widget.querySelector('.score-timer:not([hidden])');
    const topInset = raised ? Math.max(8, 8 - parseFloat(getComputedStyle(raised).marginTop)) : 8;
    const y = Math.max(topInset, Math.min(dock.y, modal.clientHeight - 8) - widget.offsetHeight);
    if(widget.classList.contains('practice-widget')){
      widget.style.left=practiceWidgetLeft(x);widget.style.top='auto';widget.style.right='auto';
      widget.style.bottom=`clamp(8px, calc(100dvh - ${dock.y}px), calc(100dvh - ${widget.offsetHeight}px - ${topInset}px))`;
    }else{widget.style.left=`${x}px`;widget.style.top=`${y}px`;widget.style.right='auto';widget.style.bottom='auto';}
  }
  const handle = $('[data-pdf=drag]');
  handle.addEventListener('pointerdown', event => {
    if (event.button > 0) return;
    event.preventDefault(); handle.setPointerCapture(event.pointerId);
    const r = widget.getBoundingClientRect(); widgetDrag = { id: event.pointerId, x: event.clientX - r.left, y: event.clientY - r.bottom };
  });
  handle.addEventListener('pointermove', event => {
    if (widgetDrag?.id !== event.pointerId) return;
    dock = { x: event.clientX - widgetDrag.x, y: event.clientY - widgetDrag.y }; clampWidget();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(event, () => { widgetDrag = null; });
  handle.addEventListener('keydown', event => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const r = widget.getBoundingClientRect(); dock = { x: r.left, y: r.bottom };
    if (event.key === 'ArrowUp') dock.y -= 24; if (event.key === 'ArrowDown') dock.y += 24;
    if (event.key === 'ArrowLeft') dock.x -= 24; if (event.key === 'ArrowRight') dock.x += 24;
    clampWidget();
  });
  const expandWidget = session && enableScoreWidgetMinimize(widget, handle, clampWidget);
  const widgetResize = new ResizeObserver(clampWidget);
  widgetResize.observe(widget);

  function selectTool(next) {
    if (running()) return;
    tool = next; selectedId = null; draft = null; gesture = null; paint(); controls();
  }

  function chooseFont(anchor, targetId) {
    if (picker?.open) return;
    const target = annotations.marks.find(m => m.id === targetId && m.type === 'text');
    const current = target ? target.font ?? 'system' : textFont;
    picker = fontPicker(modal, anchor, current, font => {
      if (target && font !== current) {
        changed(annotations.marks.map(m => m.id === target.id ? { ...m, font } : m));
      }
      if (!target || tool === 'text') textFont = font;
      updateAnnotationControls();
    });
  }

  async function storeFrame(reset = false) {
    if (!ready || running() || viewSaving) return;
    $('.pdf-view-status').textContent = ui('Saving frame…', 'Guardando encuadre…');
    const saved = await saveViewChange({ [orientation]: reset ? fittedFrame() : captureFrame() });
    if (saved && reset) await renderPage(fittedFrame());
    $('.pdf-view-status').textContent = saved
      ? ui(`Frame saved · ${orientation}.`, `Encuadre guardado · ${orientation === 'portrait' ? 'retrato' : 'apaisado'}.`)
      : ui('Could not save the frame. Try again.', 'No se ha podido guardar el encuadre. Vuelve a intentarlo.');
  }

  function hitMark(x, y, textOnly = false) {
    const candidates = [...svg.querySelectorAll('[data-mark-id]')].reverse();
    return candidates.map(node => ({ node, mark: annotations.marks.find(m => m.id === node.dataset.markId) }))
      .find(({ node, mark }) => { const r = node.getBoundingClientRect(); return (!textOnly || mark.type === 'text') && x >= r.left - 7 && x <= r.right + 7 && y >= r.top - 7 && y <= r.bottom + 7; })?.mark;
  }
  function finishText(cancel = false, next = null) {
    if (!textEdit) return true;
    const editor = textEdit;
    const { mark, input } = editor;
    const text = input.value;
    try {
      if (!cancel && text.trim() && text !== mark.text) {
        const updated = { ...mark, text };
        changed(mark.text ? annotations.marks.map(m => m.id === mark.id ? updated : m) : [...annotations.marks, updated]);
      }
    } catch (error) {
      state(error.message, true);
      input.focus({ preventScroll: true });
      return false;
    }
    if (next) editor.show(next);
    else { textEdit = null; editor.remove(); }
    paint();
    return true;
  }
  function addText(point, existing) {
    if (running()) return;
    const mark = existing || { id: crypto.randomUUID(), page, type: 'text', color, width: strokeWidth, fontSize, font: textFont, points: [point], text: '' };
    textEdit = inlineTextEditor({ paper, viewport, mark, finish: finishText });
    paint();
    // Focus synchronously inside the touch gesture so iPadOS opens the keyboard.
    textEdit.input.focus({ preventScroll: true });
  }

  // A compatibility mouse event after touchend must not steal focus from the caret.
  viewport.addEventListener('mousedown', event => {
    if (textEdit && event.target !== textEdit.input) event.preventDefault();
  });
  viewport.addEventListener('pointerdown', event => {
    lastTextTap = null;
    if (!ready || event.button > 0 || event.target === textEdit?.input) return;
    if (textEdit) event.preventDefault();
    updateTimer();
    viewport.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size > 1) {
      finishText();
      draft = null; paint(); if (gesture) gesture.pointers = pointers.size;
      if (splitDraft) { splitDraft = null; paintSections(); }
      if (activeSection()) return;
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.hypot(b.x - a.x, b.y - a.y), zoom, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return;
    }
    const rect = paper.getBoundingClientRect();
    gesture = { studyLink: event.target.closest('.pdf-study-links button'), x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, time: performance.now(),
      scrollX: viewport.scrollLeft, scrollY: viewport.scrollTop, distance: 0, pointers: 1, inPage: paper.contains(event.target), editingText: !!textEdit, rect };
    // A tap on × removes a part; a drag that starts there still draws a new one next to it.
    if (splitting && gesture.inPage) { const p = snapSectionPoint(pagePoint(event.clientX, event.clientY, rect), pageSections(page), rect); splitDraft = { x: p.x, y: p.y, x2: p.x, y2: p.y, removal: event.target.closest?.('[data-section-delete]')?.dataset.sectionDelete }; paintSections(); return; }
    if (tool === 'select' && gesture.inPage && !running()) {
      const handle = event.target.closest?.('[data-resize]');
      const mark = handle ? annotations.marks.find(m => m.id === selectedId) : hitMark(event.clientX,event.clientY);
      selectedId = mark?.id || null;
      if (mark) {
        gesture.edit = { original: mark, point: pagePoint(event.clientX, event.clientY, rect), endpoint: handle ? Number(handle.dataset.resize) : null };
        draft = structuredClone(mark);
      }
      paint();controls();return;
    }
    if (!gesture.inPage || ['read', 'text', 'fingering', 'erase'].includes(tool) || running()) return;
    const point = pagePoint(event.clientX, event.clientY, rect);
    draft = { id: crypto.randomUUID(), page, type: tool, color, width: strokeWidth, points: [point] };
    if (tool === 'note') Object.assign(draft, { duration, fontSize: noteSize });
    else if (tool !== 'pen') draft.points.push(point);
    paint();
  });
  viewport.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size > 1) {
      const [a, b] = [...pointers.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      const oldRect = paper.getBoundingClientRect(), anchor = pagePoint(pinch.x, pinch.y, oldRect);
      setZoom(pinch.zoom * Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, pinch.distance));
      const rect = paper.getBoundingClientRect();
      viewport.scrollLeft += rect.left + anchor.x * rect.width - x;
      viewport.scrollTop += rect.top + anchor.y * rect.height - y;
      pinch.x = x; pinch.y = y; return;
    }
    if (!gesture || gesture.pointers > 1) return;
    gesture.distance = Math.max(gesture.distance, Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y));
    if (splitDraft) {
      const rect = paper.getBoundingClientRect();
      const p = snapSectionPoint(pagePoint(event.clientX, event.clientY, rect), pageSections(page), rect, splitDraft);
      splitDraft.x2 = Math.max(0, Math.min(1, p.x)); splitDraft.y2 = Math.max(0, Math.min(1, p.y)); paintSections();
    } else if (gesture.edit && draft) {
      const point=pagePoint(event.clientX,event.clientY,paper.getBoundingClientRect()), edit=gesture.edit;
      if(edit.endpoint!=null){draft=structuredClone(edit.original);draft.points[edit.endpoint]=point;}
      else draft=moveMark(edit.original,point.x-edit.point.x,point.y-edit.point.y);
      paint();
    } else if (draft) {
      const point = pagePoint(event.clientX, event.clientY, paper.getBoundingClientRect());
      if (tool === 'pen') { if (draft.points.length < 4000) draft.points.push(point); }
      else if (tool === 'note') draft.points[0] = point;
      else draft.points[1] = point;
      paintDraft();
    } else if (tool === 'read' && !activeSection()) {
      if (gesture.panning) {
        viewport.scrollLeft -= event.clientX - gesture.lastX; viewport.scrollTop -= event.clientY - gesture.lastY;
      } else if (canPan({ dx: event.clientX - gesture.x, dy: event.clientY - gesture.y, duration: performance.now() - gesture.time })) gesture.panning = true;
    }
    gesture.lastX = event.clientX; gesture.lastY = event.clientY;
  });
  function endPointer(event, cancelled = false) {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (pointers.size) return;
    const g = gesture; gesture = null;
    if (pinch) { pinch = null; draft = null; paint(); void renderPage(); return; }
    if (!g) return;
    if (splitDraft) {
      const part = splitDraft; splitDraft = null;
      if (!cancelled && part.removal && g.distance <= 7) void saveSections(sections.filter(item => item.id !== part.removal));
      else if (!cancelled) addSection(part);
      paintSections(); return;
    }
    const mark = draft; draft = null;
    if (cancelled) { paint(); return; }
    const readTool = running() ? 'read' : tool;
    const dx = event.clientX - g.x, dy = event.clientY - g.y, distance = Math.max(g.distance, Math.hypot(dx, dy));
    if (g.editingText) {
      if (distance <= 7 && g.pointers === 1) {
        // Hit-test before dismissing the keyboard can move the page.
        const next = g.inPage && hitMark(event.clientX, event.clientY, true);
        finishText(false, next);
      }
      return;
    }
    const swipe = swipeTurn({ dx, dy, distance, duration: performance.now() - g.time, pointers: g.pointers, tool: readTool, panning: g.panning });
    if (!mark && swipe) { turn(swipe); return; }
    try {
      if (mark) {
        if (running()) { paint(); return; }
        if (g.edit) {if(g.distance>3)changed(annotations.marks.map(m=>m.id===mark.id?mark:m));else paint();}
        else if (mark.type === 'pen' || mark.type === 'note' || g.distance > 3) changed([...annotations.marks, mark]); else paint();
      } else if ((g.inPage || activeSection() || readTool === 'read') && g.pointers === 1 && distance <= (readTool === 'read' ? TAP_SLOP : 7)) {
        const point = pagePoint(event.clientX, event.clientY, g.rect);
        if (readTool === 'read' && g.inPage && study?.place(page,point)) return;
        if (g.studyLink?.isConnected && readTool === 'read') { g.studyLink.click(); return; }
        if (readTool === 'read' && g.inPage && pulses.seek(point, g.rect)) return;
        if (tool === 'text' && g.inPage && !running()) addText(point, hitMark(event.clientX, event.clientY, true));
        else if (tool === 'fingering' && g.inPage && !running()) {
          const hit = hitMark(event.clientX, event.clientY), existing = hit?.type === 'fingering' ? hit : null;
          const digit = existing ? { ...existing, text: finger, color, fontSize } : { id: crypto.randomUUID(), page, type: 'fingering', text: finger, color, width: strokeWidth, fontSize, points: [point] };
          changed([...annotations.marks.filter(m => m.id !== digit.id), digit]);
        }
        else if (tool === 'erase' && !running()) { const hit = hitMark(event.clientX, event.clientY); if (hit) changed(annotations.marks.filter(m => m.id !== hit.id)); }
        else {
          // Include the blank gutters so the screen edges always turn pages.
          const screen = viewport.getBoundingClientRect();
          const delta = marginTurn({ x: event.clientX - screen.left, width: screen.width, duration: performance.now() - g.time,
            distance, pointers: g.pointers, tool: readTool, zoom, allowZoom: true,
            scrollDistance: Math.hypot(viewport.scrollLeft - g.scrollX, viewport.scrollTop - g.scrollY) });
          if (delta) turn(delta);
        }
      }
    } catch (error) { paint(); state(error.message, true); }
  }
  viewport.addEventListener('pointerup', event => endPointer(event));
  viewport.addEventListener('pointercancel', event => endPointer(event, true));
  viewport.addEventListener('lostpointercapture', event => endPointer(event, true));

  async function close() {
    if (closed || closing) return;
    if (study?.close()) return;
    if (picker?.open) { picker.close(); return; }
    pulses.pause();
    // Back during practice pauses first; leaving the score is a separate paused action.
    if (running()) { await session.toggle(); updateTimer(); if (!session.returnOnStop) return; }
    closing = true;
    void pulses.flushTempo();
    if (study) await study.flush();
    if (!finishText()) { closing = false; return; }
    if (dirty && !await persistMarks()) { closing = false; return; }
    if (viewSaving && !await viewSaving) { closing = false; return; }
    closed = true; renderVersion++; clearTimeout(resizeTimer); clearTimeout(zoneTimer); stopPedals(); stopClock(); observer.disconnect(); widgetResize.disconnect(); rendering?.cancel();
    pulses.destroy();
    await task.destroy().catch(() => {});
    document.removeEventListener('fullscreenchange', syncFullscreen);
    await fullscreen.exit().catch(() => {});
    modal.close(); modal.remove(); previousFocus?.focus(); onClose();
    return true;
  }
  modal.addEventListener('cancel', event => {
    event.preventDefault();
    if (pulses.dismiss()) return;
    if (textEdit) finishText();
    else if (!running() && (expanded || editing())) void leaveEditing();
    else void close();
  });
  modal.addEventListener('click', async event => {
    const toolButton = event.target.closest('button[data-tool]'), digitButton = event.target.closest('[data-finger]'), colorButton = event.target.closest('[data-color]');
    const durationButton = event.target.closest('button[data-duration]');
    const action = event.target.closest('[data-pdf]')?.dataset.pdf;
    if (widget.contains(event.target) && !finishText()) return;
    try {
      if (!running()) {
        if (toolButton === textTool) {
          const now = performance.now();
          if (lastTextTap && now - lastTextTap.time <= 450) {
            chooseFont(textTool, lastTextTap.id);
            lastTextTap = null;
          } else {
            lastTextTap = { time: now, id: selectedId };
            selectTool('text');
          }
          return;
        }
        lastTextTap = null;
        if (action === 'font') { chooseFont(fontSample, selectedId); return; }
        if (toolButton) { selectTool(toolButton.dataset.tool); return; }
        if (digitButton) {
          finger = digitButton.dataset.finger;
          if (selectedId) editSelection({ text: finger });
          else selectTool('fingering');
          return;
        }
        if (durationButton) {
          duration = durationButton.dataset.duration;
          editSelection({ duration });
          return;
        }
        if (colorButton) { color = colorButton.dataset.color; editSelection({ color }); return; }
      }
      if (session && editing() && action === 'close') return;
      if (editing() && action === 'timer') { await leaveEditing({ resume: false }); return; }
      if (action === 'record') { session?.record?.(); return; }
      if (action === 'finish' && session?.finish) {
        pulses.pause();
        if (running()) { await session.toggle(); updateTimer(); }
        if (await session.beforeFinish?.() === false) return;
        if (await close()) await session.finish();
        return;
      }
      if (action === 'close') await close();
      if (action === 'prev') turn(-1); if (action === 'next') turn(1);
      if (action === 'timer') {
        if (!running() && dirty && !await persistMarks()) return;
        await session.toggle(); updateTimer(); if(session.returnOnStop && !running()) await close(); return;
      }
      if (action === 'tools') {
        study?.cancelPlacement();
        if (running()) { await session.toggle(); updateTimer(); }
        expanded = true; editingRequested = true; controls(); return;
      }
      if (running()) return;
      if (action === 'print' && ready) {
        const button=$('[data-pdf=print]');button.disabled=true;button.textContent='…';button.setAttribute('aria-busy','true');
        try {
          await printScore(await pdfPrintPages({...asset,annotations:structuredClone(annotations)}),title);
        } finally { button.disabled=false;button.innerHTML=scoreIcon('print');button.removeAttribute('aria-busy'); }
      }
      if (action === 'annotations' || action === 'view') { panel = action; editingRequested=true; if(action==='view')selectTool('read'); expanded=true;if (action === 'annotations') await setSplitting(false); controls(); }
      if (action === 'split') await setSplitting(!splitting);
      if (action === 'split-done') await leaveEditing();
      if (action === 'split-clear' && splitting) await saveSections(sections.filter(part => part.page !== page));
      if (action === 'in' || action === 'out' || action === 'fit') {
        const frame = captureFrame();
        frame.zoom = action === 'fit' ? 1 : Math.max(1, Math.min(3, zoom + (action === 'in' ? .25 : -.25)));
        await renderPage(action === 'fit' ? fittedFrame() : frame);
      }
      if (action === 'save-view' || action === 'reset-view') await storeFrame(action === 'reset-view');
      if (action === 'fullscreen') {
        fullScreenTool.disabled = true;
        try {
          await fullscreen.toggle();
          $('.pdf-view-status').textContent = '';
        } catch {
          $('.pdf-view-status').textContent = ui('Full screen is unavailable.', 'La pantalla completa no está disponible.');
        } finally { syncFullscreen(); }
      }
      if (action === 'undo' && undo.length) { const previous = undo.pop(); redo.push(annotations); changed(previous.marks, false); }
      if (action === 'redo' && redo.length) { const next = redo.pop(); undo.push(annotations); changed(next.marks, false); }
      if (action === 'retry') await persistMarks();
    } catch (error) { state(error.message, true); }
  });
  modal.addEventListener('keydown', event => {
    if (study?.open || event.target.closest('select, input, textarea') || textEdit) return;
    if(tool==='select' && selectedId && !running() && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();const dx=event.key==='ArrowLeft'?-.005:event.key==='ArrowRight'?.005:0,dy=event.key==='ArrowUp'?-.005:event.key==='ArrowDown'?.005:0,endpoint=event.target.dataset.resize;
      changed(annotations.marks.map(m=>{if(m.id!==selectedId)return m;if(endpoint!=null)return{...m,points:m.points.map((p,i)=>i===Number(endpoint)?{x:Math.max(0,Math.min(1,p.x+dx)),y:Math.max(0,Math.min(1,p.y+dy))}:p)};return moveMark(m,dx,dy);}));return;
    }
    if (['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(event.key)) { event.preventDefault(); turn(['ArrowRight', 'PageDown'].includes(event.key) ? 1 : -1); }
  });
  modal.addEventListener('input', ({ target }) => {
    if (target.dataset.markSetting && !running()) showSize(target);
  });
  modal.addEventListener('change', ({ target }) => {
    const key = target.dataset.markSetting;
    if (!key || running() || !target.validity.valid) return;
    const value = Number(target.value) / 100;
    if (key === 'noteSize') noteSize = value;
    else if (key === 'fontSize') fontSize = value;
    else if (key === 'width') strokeWidth = value;
    else return;
    editSelection(key === 'width' ? { width: value } : { fontSize: value });
  });
  function updateTimer() {
    if (closed) return;
    const info = session?.read() || { running: false, time: '' };
    if (session) {
      updatePracticeTotal(modal, info);
      updateScoreTimer($('[data-pdf=timer]'), { ...info, editing: editing() });
    }
    if (wasRunning !== !!info.running) {
      if (wasRunning && !info.running) pulses.pause();
      if (info.running) { finishText(); editingRequested=false; tool = 'read'; selectedId = null; draft = null; gesture = null; paint(); expanded = false; if (splitting) void setSplitting(false); }
      wasRunning = !!info.running; controls();
    }
  }
  const stopPedals = onPedalTurn(delta => { if (!closed) turn(delta); });
  const stopClock = watchPracticeClock(() => session?.read(), updateTimer);
  const observer = new ResizeObserver(() => {
    if (pointers.size || !pdf || closed) return;
    // A soft keyboard can shorten the viewport without rotating the score.
    if (textEdit && viewport.clientWidth === textEdit.initialWidth) { textEdit.layout(); return; }
    const nextOrientation = currentOrientation();
    const frame = nextOrientation !== orientation ? (!studyBlockId && !loopingBlock && views[nextOrientation]) || fittedFrame() : captureFrame();
    const switched = nextOrientation !== orientation;
    if (switched) sectionIndex = 0;
    orientation = nextOrientation;
    if (switched && !loopingBlock && sections.length) pulses.changeFrame();
    clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { clampWidget(); void renderPage(frame); }, 100);
  });
  observer.observe(viewport); controls(); updateTimer();
  try {
    pdf = await task.promise;
    if (!closed) { await renderPage((!studyBlockId && views[orientation]) || fittedFrame()); if (ready) showTurnZones(); if (ready) state(ui('Local annotations · the original PDF is preserved.', 'Anotaciones locales · el PDF original se conserva.')); }
  } catch (error) { if (!closed) state(readableError(error).message, true); }
  function goToStart(point) {
    if (!point || !pdf || closed || point.page > pdf.numPages) return;
    page = point.page;
    sectionIndex = 0;
    pulses.changeFrame();
    void renderPage({...fittedFrame(),centerX:point.x,centerY:point.y}).then(() => { if (!closed) showTurnZones(); });
  }
  if (loadStudy && !closed && pdf) {
    // The score remains usable if the optional local study cannot be read.
    import('./studio/practice-links.js').then(({practiceLinks}) => practiceLinks(modal, paper, loadStudy, asset, studyBlockId, goToStart, pulses, loopStudy))
      .then(links => { if (!closed) { study = links; controls(); } })
      .catch(() => { if (!closed) state(ui('Study unavailable.', 'Estudio no disponible.')); });
  }
  return { close };
}
