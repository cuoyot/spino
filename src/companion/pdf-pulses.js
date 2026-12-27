import { ac } from '../audio.js';
import { createPdfPulseClock } from './pdf-pulse-clock.js';
import { createPulseHighlight } from './pdf-pulse-highlight.js';
import { getAppLanguage, ui } from './locale.js';
import { scoreIcon } from './score-controls.js';
import { readScorePages } from './pdf-bar-reader.js';
import { beatUnit, mapPulsePage, frameBeats, moveBeat } from './pdf-pulse-map.js';
import { pulseMeters } from './score-view.js';
import './pdf-pulses.css';

const labels = {
  en: ['Scanning pages', 'No beats found in this view.', 'Could not scan this page.', 'Tap a beat to start there.', 'Repeat bar', 'Meter', 'Sound', 'Clicks per beat', 'Hide beats', 'Bar', 'Assumed', 'Audio unavailable.'],
  es: ['Analizando páginas', 'No se detectaron pulsos en esta vista.', 'No se pudo analizar esta página.', 'Toca un pulso para empezar ahí.', 'Repetir compás', 'Compás', 'Sonido', 'Clics por pulso', 'Ocultar pulsos', 'Compás', 'Estimado', 'Audio no disponible.'],
  ca: ['Analitzant pàgines', 'No s’han detectat pulsacions en aquesta vista.', 'No s’ha pogut analitzar aquesta pàgina.', 'Toca una pulsació per començar aquí.', 'Repeteix el compàs', 'Compàs', 'So', 'Clics per pulsació', 'Amaga les pulsacions', 'Compàs', 'Estimat', 'Àudio no disponible.'],
  de: ['Seiten werden analysiert', 'Keine Schläge in dieser Ansicht erkannt.', 'Diese Seite konnte nicht analysiert werden.', 'Zum Starten auf einen Schlag tippen.', 'Takt wiederholen', 'Taktart', 'Ton', 'Klicks pro Schlag', 'Schläge ausblenden', 'Takt', 'Geschätzt', 'Audio nicht verfügbar.'],
  hu: ['Oldalak elemzése', 'Ebben a nézetben nem találhatók ütések.', 'Az oldal elemzése sikertelen.', 'Koppints a kezdő ütésre.', 'Ütem ismétlése', 'Ütemmutató', 'Hang', 'Kattintás ütésenként', 'Ütések elrejtése', 'Ütem', 'Becsült', 'A hang nem érhető el.'],
};
const correctionLabels = {
  en: ['All bars', 'Adjust bar', 'Beat', 'Move beat left', 'Move beat right', 'Reset bar', 'Could not save this correction. Try again.'],
  es: ['Todos los compases', 'Ajustar compás', 'Pulso', 'Mover pulso a la izquierda', 'Mover pulso a la derecha', 'Restablecer compás', 'No se pudo guardar el ajuste. Vuelve a intentarlo.'],
  ca: ['Tots els compassos', 'Ajusta el compàs', 'Pulsació', 'Mou a l’esquerra', 'Mou a la dreta', 'Restableix el compàs', 'No s’ha pogut desar l’ajust. Torna-ho a provar.'],
  de: ['Alle Takte', 'Takt anpassen', 'Schlag', 'Nach links verschieben', 'Nach rechts verschieben', 'Takt zurücksetzen', 'Korrektur konnte nicht gespeichert werden. Erneut versuchen.'],
  hu: ['Minden ütem', 'Ütem javítása', 'Ütés', 'Mozgatás balra', 'Mozgatás jobbra', 'Ütem visszaállítása', 'A javítás mentése sikertelen. Próbáld újra.'],
};
const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21 8.5 3h6L20 21ZM5 16h13M10 16 21 4M16 6l3 3"/></svg>';
const svgNS = 'http://www.w3.org/2000/svg';
const sameFrame = (a, b) => a.page === b.page && a.section?.id === b.section?.id;
const countInBeats = 4;
const dottedQuarter = {
  en: 'Dotted quarter note', es: 'Negra con puntillo', ca: 'Negra amb puntet',
  de: 'Punktierte Viertelnote', hu: 'Pontozott negyedhang',
};

// Keep the stem, open head and augmentation dot legible in the small toolbar.
function tempoNote(unit) {
  const eighth = unit === 'eighth', dotted = unit === 'dotted-quarter';
  const flag = 'M9 1C9 6 18 7 13 16L12 15.5C14.6 9 10 8.5 8 7Z';
  const opening = 'M-3.4 0a3.4 1.25 0 1 0 6.8 0a3.4 1.25 0 1 0-6.8 0Z';
  return `<svg aria-hidden="true" data-unit="${unit}" viewBox="0 0 ${eighth || dotted ? 16 : 10} 24" fill="currentColor">
    <path d="M7.4 1H9V19H7.4Z${eighth ? flag : ''}"/>
    <path transform="translate(5 19.5) rotate(-27)" fill-rule="evenodd"
      d="M-4.3 0a4.3 3 0 1 0 8.6 0a4.3 3 0 1 0-8.6 0Z${unit === 'half' ? opening : ''}"/>
    ${dotted ? '<circle cx="13" cy="19" r="1.8"/>' : ''}
  </svg>`;
}

const restartHint = {
  en: 'Hold Play to start from the beginning.',
  es: 'Mantén pulsado ▶ para empezar desde el principio.',
  ca: 'Mantén premut ▶ per començar des del principi.',
  de: 'Halte ▶ gedrückt, um von vorne zu beginnen.',
  hu: 'Tartsd nyomva a ▶ gombot az elejétől való indításhoz.',
};

export function pdfPulses({ modal, paper, getPDF, getHash, current, frames, navigate, startTiming, edits = [], saveEdits }) {
  const [scanning, empty, failed, hint, repeat, meter, sound, clicks, hide, bar, assumed, unavailable] = labels[getAppLanguage()];
  const [all, edit, beatLabel, leftLabel, rightLabel, resetLabel, saveFailed] = correctionLabels[getAppLanguage()];
  const options = '<option value="">Auto</option>' + pulseMeters.map(m => '<option>' + m + '</option>').join('');
  const name = ui('Metronome', 'Metrónomo');
  const noteNames = {
    half: ui('Half note', 'Blanca'), quarter: ui('Quarter note', 'Negra'),
    eighth: ui('Eighth note', 'Corchea'), 'dotted-quarter': dottedQuarter[getAppLanguage()],
  };
  const layer = document.createElementNS(svgNS, 'svg');
  layer.classList.add('pdf-pulses');
  layer.setAttribute('viewBox', '0 0 10000 10000');
  layer.setAttribute('preserveAspectRatio', 'none');
  layer.setAttribute('aria-hidden', 'true');
  paper.querySelector('canvas').after(layer);
  const highlight = createPulseHighlight(paper);
  const widget = modal.querySelector('.pdf-widget');
  const secondary = widget.querySelector('.practice-widget-secondary');
  const buttons = document.createElement('div');
  buttons.className = 'pulse-bar';
  buttons.setAttribute('role', 'group');
  buttons.setAttribute('aria-label', name);
  buttons.innerHTML = `
    <button type="button" data-pulse="toggle" aria-expanded="false" aria-controls="pdf-pulse-panel" aria-label="${name}" title="${name}">${icon}<span class="pulse-mark" aria-hidden="true" hidden></span></button>
    <button type="button" data-pulse="play" hidden></button>`;
  // Practice has a fixed four-slot clock row. Its score actions share the same floating surface.
  if (secondary) secondary.prepend(buttons);
  else widget.querySelector('[data-pdf=tools]').after(buttons);
  const [toggle, play] = buttons.children;
  const holdHint = restartHint[getAppLanguage()];
  play.setAttribute('aria-description', holdHint);
  play.setAttribute('aria-keyshortcuts', 'Shift+Enter');
  const controls = document.createElement('aside');
  controls.className = 'pdf-metronome';
  controls.setAttribute('aria-label', name);
  controls.innerHTML = `
    <div class="pulse-panel" id="pdf-pulse-panel" hidden>
      <div class="pulse-summary"><strong>${name}</strong><output></output></div>
      <div class="pulse-tempo">
        <button type="button" data-pulse="slower" aria-label="${ui('Slower','Más lento')}">−</button>
        <label><span class="pulse-mark" aria-hidden="true"></span><input type="number" inputmode="numeric" min="30" max="240" value="60"></label>
        <button type="button" data-pulse="faster" aria-label="${ui('Faster','Más rápido')}">+</button>
      </div>
      <div class="pulse-settings">
        <label>${all}<select data-pulse="meter" aria-label="${meter} · ${all}">${options}</select></label>
        <label>${clicks}<select data-pulse="subdivision"><option>1</option><option>2</option><option>3</option><option>4</option><option>8</option></select></label>
        <label><input type="checkbox" data-pulse="loop">${repeat}</label>
        <label><input type="checkbox" data-pulse="sound" checked>${sound}</label>
      </div>
      <details class="pulse-edit">
        <summary>${edit} <span></span></summary>
        <div class="pulse-settings">
          <label>${meter}<select data-pulse="local-meter">${options}</select></label>
          <div class="pulse-nudge">
            <span></span>
            <button type="button" data-pulse="left" aria-label="${leftLabel}">←</button>
            <button type="button" data-pulse="right" aria-label="${rightLabel}">→</button>
          </div>
        </div>
        <button type="button" data-pulse="reset">${resetLabel}</button>
      </details>
      <p role="status"></p><button type="button" data-pulse="off">${hide}</button>
    </div>`;
  modal.append(controls);
  const find = key => controls.querySelector('[data-pulse="' + key + '"]');
  const panel = controls.querySelector('.pulse-panel');
  const bpm = controls.querySelector('input[type=number]'), status = controls.querySelector('p');
  const compactMark = toggle.querySelector('.pulse-mark'), panelMark = panel.querySelector('.pulse-mark');
  const scans = [], pages = [];
  const editor = controls.querySelector('details');
  controls.addEventListener('keydown', event => event.stopPropagation());
  let saving = false;
  let enabled = false, cancel, error = '', track, visible = [], selected, activeRect, tempo = 60;

  function dismiss() {
    if (panel.hidden) return false;
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (controls.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    return true;
  }
  function positionPanel() {
    if (panel.hidden) return;
    if (widget.classList.contains('score-widget-minimized')) { dismiss(); return; }
    const bounds = controls.getBoundingClientRect(), box = widget.getBoundingClientRect();
    const dial = widget.querySelector('.score-timer')?.getBoundingClientRect();
    const top = Math.min(box.top, dial?.top ?? box.top) - bounds.top;
    const bottom = box.bottom - bounds.top;
    const gap = 8, width = panel.offsetWidth;
    const above = top - gap, below = bounds.height - bottom - gap;
    const left = box.left - bounds.left - gap - width, right = box.right - bounds.left + gap;
    const clamp = (n, limit) => Math.max(0, Math.min(n, limit));
    // Align the outer edges so a toolbar at the side of the score opens into the margin.
    const edge = box.left + box.right > bounds.left + bounds.right ? box.right - width : box.left;
    let x = clamp(edge - bounds.left, bounds.width - width);
    // On short screens, use the space alongside the controls before resorting to scrolling.
    const beside = Math.max(above, below) < panel.scrollHeight && (left >= 0 || right + width <= bounds.width);
    if (beside) x = left >= 0 ? left : right;
    let start = beside || above >= below ? 0 : bottom + gap;
    let end = beside || below > above ? bounds.height : above;
    if (editor.open && !editor.hidden && activeRect) {
      const beat = activeRect.getBoundingClientRect();
      if (beat.left < bounds.left + x + width && beat.right > bounds.left + x) {
        // Keep both the beat and the toolbar reachable throughout a correction.
        const before = beat.top - bounds.top - gap, after = beat.bottom - bounds.top + gap;
        if (before - start > end - after) end = Math.min(end, before);
        else start = Math.max(start, after);
      }
    }
    panel.style.maxHeight = Math.max(0, end - start) + 'px';
    const ideal = beside ? bottom - panel.offsetHeight : above >= below ? end - panel.offsetHeight : start;
    panel.style.left = x + 'px';
    panel.style.top = Math.max(start, Math.min(ideal, end - panel.offsetHeight)) + 'px';
  }
  const resize = new ResizeObserver(positionPanel);
  for (const target of [controls, widget, panel, paper]) resize.observe(target);
  const movement = new MutationObserver(positionPanel);
  movement.observe(widget, { attributes: true, attributeFilter: ['class', 'style'] });
  editor.ontoggle = positionPanel;
  const viewport = modal.querySelector('.pdf-viewport');
  viewport.addEventListener('scroll', positionPanel);

  function updatePlay() {
    const remaining = track?.countIn;
    const action = track ? ui('Stop metronome', 'Detener metrónomo') : ui('Start metronome', 'Iniciar metrónomo');
    play.ariaLabel = remaining ? action + ' · ' + remaining : action;
    play.title = action + ' · ' + holdHint;
    if (remaining) play.textContent = remaining;
    else play.innerHTML = scoreIcon(track ? 'pause' : 'play');
    buttons.dataset.playing = String(!!track);
  }
  function updateTempoMark() {
    const unit = beatUnit(selected?.signature || find('meter').value || '4/4');
    const label = noteNames[unit];
    if (bpm.dataset.unit !== unit) {
      bpm.dataset.unit = unit;
      bpm.ariaLabel = ui('Tempo', 'Tempo') + ' · ' + label;
      panelMark.innerHTML = tempoNote(unit) + '=';
    }
    const title = enabled ? name + ' · ' + label + ' = ' + tempo : name;
    if (toggle.title === title) return;
    toggle.title = toggle.ariaLabel = title;
    compactMark.hidden = !enabled;
    compactMark.innerHTML = enabled ? tempoNote(unit) + '=' + tempo : '';
  }
  function update() {
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    updateTempoMark();
    play.hidden = !enabled;
    play.disabled = !selected || saving;
    updatePlay();
    if (!enabled) return;
    status.textContent = error || (!pages[current().page - 1] ? scanning + ' ' + pages.length + ' / ' + getPDF().numPages : selected ? hint + ' ' + holdHint : empty);
    identify();
  }
  function identify() {
    const label = selected ? bar + ' ' + selected.number + ' · ' + (selected.estimated ? assumed + ' ' : '') + selected.signature : '';
    const output = controls.querySelector('output');
    if (output.textContent !== label) output.textContent = label;
    editor.hidden = !selected || !!track || !pages[current().page - 1]?.beats.includes(selected);
    if (editor.hidden) return;
    const page = current().page;
    const local = edits.find(e => e.page === page && e.bar === selected.editIndex);
    editor.querySelector('summary span').textContent = selected.number;
    editor.querySelector('.pulse-nudge span').textContent = beatLabel + ' ' + (selected.beat + 1);
    find('local-meter').disabled = saving;
    find('local-meter').value = local?.meter || '';
    find('reset').disabled = !local || saving;
    find('left').disabled = saving || !moved(-1);
    find('right').disabled = saving || !moved(1);
    if (editor.open) positionPanel();
  }
  function mapped(i) {
    return mapPulsePage(scans[i], pages[i - 1], find('meter').value, edits.filter(e => e.page === i + 1));
  }
  function moved(direction) {
    const i = current().page - 1;
    return moveBeat(scans[i], pages[i].beats, selected, direction);
  }
  async function correct(meter, positions) {
    if (!selected || track || saving) return;
    const page = current().page, bar = selected.editIndex;
    const next = edits.filter(e => e.page !== page || e.bar !== bar);
    if (meter || positions) next.push({ page, bar, meter, positions });
    if (!await saveEdits(next)) { error = saveFailed; update(); return; }
    edits = next;
    error = '';
    const i = page - 1;
    pages[i] = mapped(i);
    if (page !== current().page || !enabled) return;
    selected = pages[i].beats.find(p => p.index === selected?.index && p.beat === selected?.beat)
      || pages[i].beats.find(p => p.editIndex === bar);
    draw();
  }
  function select(point) {
    selected = point;
    updateTempoMark();
    activeRect?.classList.remove('is-current');
    activeRect = layer.children[visible.indexOf(point)];
    activeRect?.classList.add('is-current');
    identify();
  }
  function draw() {
    const frame = current(), page = pages[frame.page - 1];
    visible = enabled && page ? frameBeats(page.beats, frame.section) : [];
    layer.replaceChildren();
    for (const point of visible) {
      const rect = document.createElementNS(svgNS, 'rect');
      const { left, y, w, h, number, beat } = point;
      for (const [key, value] of Object.entries({ x: left, y: y - h / 2, width: w, height: h, rx: Math.min(h * .3, w * .12), ry: h * .22 })) {
        rect.setAttribute(key, value * 10000);
      }
      rect.dataset.bar = number;
      rect.dataset.beat = beat + 1;
      layer.append(rect);
    }
    select(visible.includes(selected) ? selected : visible[0]);
    update();
  }
  function pause() {
    cancelPress();
    stopPlayback();
  }
  function stopPlayback() {
    track?.clock.stop();
    highlight.stop();
    track = null;
    layer.classList.remove('is-playing', 'has-highlight');
    update();
  }

  // Append the next scanned pages to the audio clock without restarting it.
  function extendQueue(queue, frames) {
    while (frames.length && frames.at(-1).page <= pages.length) {
      const frame = frames.pop();
      for (const point of frameBeats(pages[frame.page - 1].beats, frame.section)) queue.push({ point, frame });
    }
  }
  function scan() {
    if (scans.length >= getPDF().numPages || cancel) return;
    const controller = new AbortController();
    cancel = () => controller.abort();
    async function appendPages() {
      const pdf = getPDF(), hash = await getHash();
      const options = { signal: controller.signal, page: scans.length + 1, start: (pages.at(-1)?.number ?? 0) + 1 };
      for await (const result of readScorePages(pdf, hash, options)) {
        if (controller.signal.aborted) return;
        scans.push(result);
        pages.push(mapped(result.page - 1));
        if (result.page === current().page) draw();
        else if (!selected) update();
        if (track?.frames.length) {
          const from = track.queue.length;
          extendQueue(track.queue, track.frames);
          track.clock.appendBeats(track.queue.slice(from).map(entry => entry.point.beat));
        }
      }
    }
    appendPages().catch(() => {
      if (controller.signal.aborted) return;
      cancel = null;
      error = failed;
      update();
    });
  }
  function soundError() {
    error = unavailable;
    panel.hidden = false;
    pause();
  }
  const settings = () => ({ bpm: tempo, subdivision: Number(find('subdivision').value),
    volume: find('sound').checked ? 1 : 0 });
  function onTick({ index, ended, countIn }) {
    if (countIn) {
      track.countIn = countIn;
      updatePlay();
      return;
    }
    if (ended) { stopPlayback(); select(visible[0]); return; }
    if (track.countIn) {
      track.countIn = 0;
      updatePlay();
      layer.classList.add('is-playing');
      startTiming();
    }
    const entry = track.queue[index % track.queue.length];
    if (!sameFrame(current(), entry.frame)) {
      navigate(entry.frame);
      draw();
    }
    select(entry.point);
  }
  function onFrame(index, periodMs, elapsedMs, loop) {
    const active = highlight.sync({ queue: track.queue, index, periodMs, elapsedMs, loop });
    layer.classList.toggle('has-highlight', active);
  }
  function start(countIn = 0) {
    if (!selected) return;
    editor.open = false;
    const loop = find('loop').checked;
    const frame = current();
    const position = visible.indexOf(selected);
    const points = visible.slice(position);
    if (loop) points.push(...visible.slice(0, position));
    const queue = points.filter(p => !loop || p.number === selected.number).map(point => ({ point, frame }));
    const list = loop ? [] : frames();
    const following = list.slice(list.findIndex(f => sameFrame(f, frame)) + 1).reverse();
    extendQueue(queue, following);
    const pattern = queue.map(entry => entry.point.beat);
    // Change the target on the next beat without disrupting the audio grid.
    if (!countIn && track) {
      track.queue = queue;
      track.frames = following;
      track.clock.adjust({ ...settings(), pattern, loop });
      return;
    }
    pause();
    error = '';
    try {
      const clock = createPdfPulseClock(ac(), onTick, onFrame);
      track = { clock, queue, frames: following, countIn };
      clock.configure({ pattern, loop, countIn, ...settings() });
      if (!countIn) layer.classList.add('is-playing');
      update();
    } catch { soundError(); }
  }

  function adjust(value) {
    tempo = Math.min(240, Math.max(30, Math.round(value) || tempo));
    bpm.value = tempo;
    track?.clock.adjust(settings());
    update();
  }
  function off() {
    enabled = false;
    dismiss();
    cancel?.();
    cancel = null;
    pause();
    draw();
  }
  toggle.onclick = () => {
    if (dismiss()) return;
    panel.hidden = false;
    if (!enabled) {
      enabled = true;
      error = '';
      draw();
      scan();
    } else update();
    positionPanel();
  };
  find('off').onclick = off;
  function fromBeginning() {
    // Follow reading order, skipping covers and empty landscape sections.
    for (const frame of frames()) {
      const page = pages[frame.page - 1];
      if (!page) break;
      const first = frameBeats(page.beats, frame.section)[0];
      if (!first) continue;
      dismiss();
      navigate(frame, first);
      selected = first;
      draw();
      start(countInBeats);
      break;
    }
  }
  let press, suppressClick = false;
  function cancelPress() {
    clearTimeout(press?.timer);
    press = null;
  }
  play.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || play.disabled) return;
    cancelPress();
    suppressClick = false;
    play.setPointerCapture(event.pointerId);
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    press.timer = setTimeout(() => {
      suppressClick = true;
      cancelPress();
      if (!play.disabled) fromBeginning();
    }, 550);
  };
  play.onpointermove = event => {
    if (press?.id !== event.pointerId || Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 10) return;
    suppressClick = true;
    cancelPress();
  };
  play.onpointerup = event => {
    if (press?.id === event.pointerId) cancelPress();
    // Touch browsers can require the release gesture to resume audio after a hold.
    if (suppressClick && track?.countIn) ac();
  };
  play.onpointercancel = play.onlostpointercapture = cancelPress;
  play.oncontextmenu = event => event.preventDefault();
  play.onkeydown = event => {
    if (event.key !== 'Enter' || !event.shiftKey) return;
    event.preventDefault();
    if (!event.repeat) fromBeginning();
  };
  play.onclick = event => {
    if (suppressClick && event.detail !== 0) return;
    if (track) pause();
    else { dismiss(); start(countInBeats); }
  };
  find('slower').onclick = () => adjust(tempo - 1);
  find('faster').onclick = () => adjust(tempo + 1);
  bpm.onchange = () => adjust(bpm.valueAsNumber);
  for (const key of ['sound', 'subdivision']) find(key).onchange = () => track?.clock.adjust(settings());
  find('loop').onchange = () => { if (track) start(); };
  find('local-meter').onchange = event => correct(event.target.value);
  find('reset').onclick = () => correct('');
  find('left').onclick = () => correct(find('local-meter').value, moved(-1));
  find('right').onclick = () => correct(find('local-meter').value, moved(1));
  find('meter').onchange = () => {
    const number = selected?.number;
    pause();
    for (const i of scans.keys()) pages[i] = mapped(i);
    draw();
    select(visible.find(p => p.number === number) ?? visible[0]);
  };
  const suspend = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', suspend);

  return {
    dismiss,
    sync(ready, editing, pending) {
      saving = pending;
      play.disabled = !selected || saving;
      if (enabled) identify();
      buttons.hidden = editing && !secondary;
      toggle.disabled = editing || (!ready && !enabled);
      if (editing && enabled) off();
    },
    changeFrame() {
      if (!enabled) return;
      pause();
      draw();
    },
    seek({ x, y }, rect) {
      if (!enabled || !visible.length) return false;
      let target, best = Infinity;
      for (const p of visible) {
        const dx = Math.max(0, p.left - x, x - p.left - p.w) * rect.width, dy = Math.abs(p.y - y) * rect.height;
        if (dx > 6 || dy > Math.max(8, p.h * rect.height * 1.5)) continue;
        if (dx + dy < best) { best = dx + dy; target = p; }
      }
      if (!target) { dismiss(); return false; }
      select(target);
      if (track) start();
      return true;
    },
    pause,
    destroy() {
      cancelPress();
      highlight.destroy();
      movement.disconnect();
      resize.disconnect();
      viewport.removeEventListener('scroll', positionPanel);
      document.removeEventListener('visibilitychange', suspend);
      cancel?.();
      track?.clock.stop();
    },
  };
}
