import { updateClockDisplay } from './clock-display.js';
import { midiIndicatorMarkup } from '../midi-indicator.js';
import { MARK_COLORS } from './pdf-annotations.js';
import { NOTE_DURATIONS, noteIcon } from './pdf-note.js';
import { ui } from './locale.js';

const paths = {
  done: '<path d="m5 12 4 4L19 6"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6z"/><circle cx="17" cy="11" r=".7"/>',
  read: '<path d="M6 12V7a2 2 0 0 1 4 0v4-7a2 2 0 0 1 4 0v7-5a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v5c0 5-3 7-7 7h-1c-3 0-5-2-7-5l-4-5a2 2 0 0 1 3-2l3 3"/>',
  pen: '<path d="m4 20 1-6L16 3l5 5L10 19zM13 6l5 5M4 20l6-1"/>',
  highlight: '<path d="m6 14 9-11 6 5-9 11zM6 14l-3 5 5 3 4-3M2 22h17"/>',
  underline: '<path d="M6 3v8a6 6 0 0 0 12 0V3M4 22h16"/>',
  text: '<path d="M4 5V3h16v2M12 3v18M8 21h8"/>',
  line: '<path d="m4 20 16-16"/><circle cx="4" cy="20" r="1"/><circle cx="20" cy="4" r="1"/>',
  arrow: '<path d="m4 20 16-16M9 4h11v11"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
  rectangle: '<rect x="3" y="5" width="18" height="14" rx="1"/>',
  erase: '<path d="m4 16 10-12 8 7-10 12H9zM8 11l9 7M12 23h10"/>',
  select: '<path d="m5 3 14 11-7 1-3 7z"/>',
  fingering: '<path d="M2 12l2-2v9M9 7a2.5 2.5 0 0 1 5 0c0 2-5 5-5 7h5M18 10h2a2.25 2.25 0 0 1 0 4.5h-1 1a2.25 2.25 0 0 1 0 4.5h-2"/>',
  note: '<path d="M9 18V5l12-3v13"/><path d="M9 9l12-3V2L9 5z" fill="currentColor"/><g fill="currentColor" stroke="none"><ellipse cx="5.6" cy="18.5" rx="4.3" ry="3.1" transform="rotate(-20 5.6 18.5)"/><ellipse cx="17.6" cy="15.5" rx="4.3" ry="3.1" transform="rotate(-20 17.6 15.5)"/></g>',
  view: '<path d="M6 2v16h16M2 6h16v16"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  finish: '<rect x="5" y="5" width="14" height="14" rx="1" fill="currentColor"/>',
  record: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="currentColor"/>',
  play: '<path d="m8 4 12 8-12 8z" fill="currentColor"/>',
  close: '<path d="m14 5-7 7 7 7"/>',
  prev: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  drag: '<path d="M7 4v16M17 4v16" stroke-dasharray="1 5" stroke-width="3"/>',
  tools: '<path d="m4 20 1-6L16 3l5 5L10 19zM13 6l5 5"/>',
  undo: '<path d="M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12"/>',
  redo: '<path d="m16 4 5 5-5 5M21 9H10a6 6 0 0 0 0 12"/>',
  fullscreen: '<path d="M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6M4 4l6 6m4 4 6 6m0-16-6 6m-4 4-6 6"/>',
  'exit-fullscreen': '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6M3 3l6 6m6 6 6 6m0-18-6 6M9 15l-6 6"/>',
  'reset-view': '<path d="M3 5v6h6M3.3 11a9 9 0 1 1 2.4 7"/>',
  'save-view': '<path d="M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6"/>',
  split: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M2 12h20" stroke-dasharray="3 3"/>',
  fit: '<rect x="8" y="6" width="8" height="12" rx="1"/><path d="M7 3H3v4M17 3h4v4M3 17v4h4M17 21h4v-4"/>',
};
export const scoreIcon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
export const printActionButton = (action,id,escape,title = '') => {
  const label = ui('Print score','Imprimir partitura') + (title ? ': ' + title : '');
  return `<button type="button" class="score-print-icon quiet" data-action="${action}" data-id="${escape(id)}" title="${escape(label)}" aria-label="${escape(label)}">${scoreIcon('print')}</button>`;
};
export const scoreButton = (action, label, content = scoreIcon(action), extra = '') => `<button type="button" data-pdf="${action}" aria-label="${label}" title="${label}" ${extra}>${content}</button>`;
const toolButton = (id, label) => `<button type="button" data-tool="${id}" aria-label="${label}" title="${label}" aria-pressed="false">${scoreIcon(id)}<span>${label}</span></button>`;

export function updateScoreTimer(button, info) {
  const running = !!info.running;
  const editing = !!info.editing;
  if (!button.querySelector('.pdf-time') || button.dataset.running !== String(running) || button.dataset.editing !== String(editing)) {
    button.innerHTML = `<span class="score-timer-state">${running ? ui('Practice', 'Práctica') : ui('Paused', 'En pausa')}</span><span class="pdf-time"></span>${scoreIcon(editing ? 'done' : running ? 'pause' : 'play')}`;
  }
  button.classList.add('score-timer');
  button.dataset.running = String(running);
  button.dataset.editing = String(editing);
  const time = button.querySelector('.pdf-time');
  updateClockDisplay(time, info.time, info.elapsedMs, running);
  const label = editing ? ui('Finish editing and stay paused', 'Finalizar edición y seguir en pausa') : running ? ui('Pause practice', 'Pausar práctica') : ui('Resume practice', 'Continuar práctica');
  button.setAttribute('aria-label', label);
  button.title = label;
}

export function enableScoreWidgetMinimize(widget, handle, onResize = () => {}) {
  let press = null, lastTap = null, suppressClick = false;
  const modal = widget.parentElement;
  // Resizing on pointerup can retarget the resulting click to a newly exposed control.
  modal.addEventListener('pointerdown', () => { suppressClick = false; }, true);
  modal.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false; event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  const label = () => {
    const minimized = widget.classList.contains('score-widget-minimized');
    handle.setAttribute('aria-expanded', String(!minimized));
    handle.title = handle.ariaLabel = minimized
      ? ui('Move controls. Double-tap to expand.', 'Mover controles. Toca dos veces para desplegar.')
      : ui('Move controls. Double-tap to minimize.', 'Mover controles. Toca dos veces para minimizar.');
  };
  const toggle = () => {
    const before = widget.getBoundingClientRect();
    widget.classList.toggle('score-widget-minimized');
    // A dragged widget keeps its bottom anchor as its width and height change.
    if (widget.style.left) {
      const parent = widget.parentElement;
      widget.style.left = `${Math.max(8, Math.min(before.left, parent.clientWidth - widget.offsetWidth - 8))}px`;
      widget.style.top = `${Math.max(36, Math.min(before.bottom, parent.clientHeight - 8) - widget.offsetHeight)}px`;
    }
    label(); onResize();
  };
  handle.addEventListener('pointerdown', event => {
    if (event.button > 0 || !event.isPrimary) { press = lastTap = null; return; }
    press = {id:event.pointerId, x:event.clientX, y:event.clientY, time:performance.now(), moved:false};
  });
  handle.addEventListener('pointermove', event => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 7) press.moved = true;
  });
  handle.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId) return;
    const current = press, now = performance.now(); press = null;
    if (current.moved || now - current.time > 500) { lastTap = null; return; }
    if (lastTap && now - lastTap.time <= 350 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) <= 24) {
      lastTap = null; suppressClick = true; toggle();
    } else lastTap = {time:now, x:event.clientX, y:event.clientY};
  });
  handle.addEventListener('pointercancel', () => { press = lastTap = null; });
  handle.addEventListener('lostpointercapture', () => { if (press) press = lastTap = null; });
  // Keyboard and assistive activation provide the same action without a timed gesture.
  handle.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    if (!event.repeat) { lastTap = null; toggle(); }
  });
  handle.addEventListener('click', event => { if (event.detail === 0) { lastTap = null; toggle(); } });
  label();
  return () => { if (widget.classList.contains('score-widget-minimized')) toggle(); };
}

function annotationTools() {
  const tools = [
    ['read', ui('Pan', 'Mover')], ['select', ui('Select', 'Seleccionar')],
    ['pen', ui('Pen', 'Boli')], ['highlight', ui('Highlight', 'Resaltar')], ['erase', ui('Erase', 'Borrar')],
    ['fingering', ui('Fingers', 'Dedos')], ['note', ui('Musical notes', 'Notas')],
    ['text', ui('Text', 'Texto')], ['underline', ui('Underline', 'Subrayar')],
    ['line', ui('Line', 'Línea')], ['arrow', ui('Arrow', 'Flecha')], ['ellipse', ui('Circle', 'Círculo')], ['rectangle', ui('Frame', 'Marco')],
  ];
  const durations = {
    whole: ui('Whole note', 'Redonda'), half: ui('Half note', 'Blanca'), quarter: ui('Quarter note', 'Negra'),
    eighth: ui('Eighth note', 'Corchea'), sixteenth: ui('Sixteenth note', 'Semicorchea'),
    thirtySecond: ui('Thirty-second note', 'Fusa'), sixtyFourth: ui('Sixty-fourth note', 'Semifusa'),
  };
  const colors = [ui('Red', 'Rojo'), ui('Blue', 'Azul'), ui('Ochre', 'Ocre'), ui('Green', 'Verde'), ui('Ink', 'Tinta')];
  const sizeControl = (key, label, min = 1, max = 10, step = .5) => `<label hidden>
    <span>${key === 'fontSize' ? ui('Size', 'Tamaño') : label}</span><output data-mark-output="${key}"></output>
    <input data-mark-setting="${key}" type="range" min="${min}" max="${max}" step="${step}" aria-label="${label}">
  </label>`;
  return `<div class="pdf-annotation-panel">
    <div class="pdf-tools" role="group" aria-label="${ui('Annotation tools', 'Herramientas de anotación')}">${tools.map(([id,label]) => toolButton(id,label)).join('')}</div>
    <div class="pdf-tool-options">
      <div class="pdf-palette" role="group" aria-label="${ui('Color', 'Color')}">${MARK_COLORS.map((color, i) => `<button type="button" data-color="${color}" style="--swatch:${color}" aria-label="${colors[i]}" title="${colors[i]}" aria-pressed="false"><span></span></button>`).join('')}</div>
      <div class="pdf-options-content" hidden>
        <div class="pdf-fingers" role="group" aria-label="${ui('Fingering', 'Digitación')}" hidden>${[1, 2, 3, 4, 5].map(n => `<button type="button" data-finger="${n}" aria-label="${ui(`Finger ${n}`, `Dedo ${n}`)}" aria-pressed="false">${n}</button>`).join('')}</div>
        <div class="pdf-durations" role="group" aria-label="${ui('Musical notes', 'Notas')}" hidden>${NOTE_DURATIONS.map(key => `<button type="button" data-duration="${key}" title="${durations[key]}" aria-label="${durations[key]}" aria-pressed="false">${noteIcon(key)}</button>`).join('')}</div>
      </div>
      <span class="pdf-tool-hint" hidden></span>
      <div class="pdf-mark-settings">
        <button type="button" class="pdf-font-sample" data-pdf="font" aria-haspopup="dialog" aria-label="${ui('Text font', 'Tipo de letra')}" title="${ui('Text font', 'Tipo de letra')}" hidden>Aa</button>
        <span class="pdf-note-preview" aria-hidden="true" hidden></span>
        ${sizeControl('noteSize', ui('Note size', 'Tamaño de nota'))}
        ${sizeControl('fontSize', ui('Number / text size', 'Tamaño de número / texto'))}
        ${sizeControl('width', ui('Line thickness', 'Grosor de línea'), .02, 2, .02)}
      </div>
    </div>
  </div>`;
}

function framingTools() {
  const save = ui('Save frame', 'Guardar encuadre');
  const split = ui('Split page', 'Dividir página');
  return `<div class="pdf-view-panel" hidden>
    <div class="pdf-framing-controls">
      <div class="pdf-zoom" role="group" aria-label="${ui('Zoom', 'Zoom')}">
        ${scoreButton('out', ui('Zoom out', 'Reducir zoom'), '−')}
        <output class="pdf-zoom-value">100 %</output>
        ${scoreButton('in', ui('Zoom in', 'Ampliar zoom'), '+')}
      </div>
      <div class="pdf-page-tools" role="group" aria-label="${ui('Page', 'Página')}">
        ${scoreButton('fit', ui('Fit whole page', 'Ver página completa'))}
        ${scoreButton('fullscreen', ui('Full screen', 'Pantalla completa'))}
        ${scoreButton('reset-view', ui('Reset frame', 'Restablecer encuadre'))}
      </div>
      <div class="pdf-view-actions">
        ${scoreButton('save-view', save, scoreIcon('save-view') + save)}
        ${scoreButton('split', split, scoreIcon('split') + '<span>' + split + '</span>', 'aria-pressed="false"')}
        ${scoreButton('split-clear', ui('Remove the parts of this page', 'Quitar las partes de esta página'), ui('Clear page', 'Vaciar página'), 'hidden')}
      </div>
    </div>
    <p class="pdf-view-status" role="status"></p>
    <p class="pdf-split-hint"></p>
  </div>`;
}

export function scoreControlsMarkup(session) {
  const tab = (key, label, icon) => scoreButton(key, label, `${scoreIcon(icon)}<span>${label}</span>`);
  return `<aside class="pdf-widget pdf-editor" aria-label="${ui('Score controls', 'Controles de la partitura')}">
    <div class="pdf-panel" id="pdf-panel" hidden>
      <div class="pdf-panel-heading">
        <div class="pdf-tabs" role="group" aria-label="${ui('Options', 'Opciones')}">${tab('annotations', ui('Annotate', 'Anotar'), 'pen')}${tab('view', ui('Framing', 'Encuadre'), 'view')}</div>
        <span class="pdf-title"></span>
        <button type="button" data-action="midi-settings" aria-label="${ui('MIDI instrument','Instrumento MIDI')}">${midiIndicatorMarkup()}</button>
        ${scoreButton('print', ui('Print score','Imprimir partitura'))}
        ${scoreButton('undo', ui('Undo', 'Deshacer'))}${scoreButton('redo', ui('Redo', 'Rehacer'))}
      </div>
      ${annotationTools()}
      ${framingTools()}
      <div class="pdf-state-row"><p class="pdf-save-state" role="status">${ui('Opening score…', 'Abriendo partitura…')}</p>${scoreButton('retry',ui('Retry saving', 'Reintentar guardado'),ui('Save', 'Guardar'))}</div>
      ${session ? scoreButton('close',ui('Return to session','Volver a la sesión'),ui('Return to session','Volver a la sesión')) : ''}
    </div>
    <div class="pdf-widget-bar">${scoreButton('drag',ui('Move controls', 'Mover controles'))}${session ? scoreButton('timer',ui('Resume practice', 'Continuar práctica'),`${scoreIcon('play')}<span class="pdf-time">0:00</span>`) : '<span class="pdf-time"></span>'}${session?.record ? scoreButton('record',ui('Record practice','Grabar práctica'),scoreIcon('record')) : ''}${session?.finish ? scoreButton('finish',ui('Finish practice', 'Terminar práctica'),scoreIcon('finish'),'class="pdf-finish"') : ''}${scoreButton('tools',ui('Edit score', 'Editar partitura'),scoreIcon('tools'),'aria-controls="pdf-panel" aria-expanded="false"')}${scoreButton('split-done',ui('Done editing', 'Salir de edición'),ui('Done editing', 'Salir de edición'),'class="pdf-split-done" hidden')}<span class="pdf-pagination">${scoreButton('prev',ui('Previous page', 'Página anterior'))}<span class="pdf-page-count" aria-live="polite">— / —</span>${scoreButton('next',ui('Next page', 'Página siguiente'))}</span>${!session ? scoreButton('close',ui('Close score','Cerrar partitura'),ui('Close','Cerrar')) : ''}</div>
  </aside>`;
}
