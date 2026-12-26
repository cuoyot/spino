import { createMetronome } from '../metronome.js';
import { getAppLanguage, ui } from './locale.js';
import { scoreIcon } from './score-controls.js';
import { readPulsePages } from './pdf-pulse-reader.js';
import { mapPulsePage, frameBeats, moveBeat } from './pdf-pulse-map.js';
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

export function pdfPulses({ modal, paper, getPDF, current, frames, navigate, startTiming, edits = [], saveEdits }) {
  const [scanning, empty, failed, hint, repeat, meter, sound, clicks, hide, bar, assumed, unavailable] = labels[getAppLanguage()];
  const [all, edit, beatLabel, leftLabel, rightLabel, resetLabel, saveFailed] = correctionLabels[getAppLanguage()];
  const options = '<option value="">Auto</option>' + pulseMeters.map(m => '<option>' + m + '</option>').join('');
  const name = ui('Metronome', 'Metrónomo');
  const layer = document.createElementNS(svgNS, 'svg');
  layer.classList.add('pdf-pulses');
  layer.setAttribute('viewBox', '0 0 10000 10000');
  layer.setAttribute('preserveAspectRatio', 'none');
  layer.setAttribute('aria-hidden', 'true');
  paper.querySelector('canvas').after(layer);
  const controls = document.createElement('aside');
  controls.className = 'pdf-metronome';
  controls.setAttribute('aria-label', name);
  controls.innerHTML = `
    <div class="pulse-bar">
      <button type="button" data-pulse="toggle" aria-expanded="false" aria-label="${name}" title="${name}">${icon}<span></span></button>
      <button type="button" data-pulse="play" hidden></button>
    </div>
    <div class="pulse-panel" hidden>
      <div class="pulse-summary"><strong>${name}</strong><output></output></div>
      <div class="pulse-tempo">
        <button type="button" data-pulse="slower" aria-label="${ui('Slower','Más lento')}">−</button>
        <label><input type="number" inputmode="numeric" min="30" max="240" value="60" aria-label="BPM"> BPM</label>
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
  const toggle = find('toggle'), play = find('play'), panel = controls.querySelector('.pulse-panel');
  const bpm = controls.querySelector('input[type=number]'), status = controls.querySelector('p');
  const scans = [], pages = [];
  const editor = controls.querySelector('details');
  function dockEditor() {
    if (!editor.open || editor.hidden || panel.hidden || !activeRect) return;
    panel.classList.toggle('pulse-dock-bottom', activeRect.getBoundingClientRect().top < innerHeight / 2);
  }
  editor.ontoggle = dockEditor;
  const resize = new ResizeObserver(dockEditor);
  resize.observe(paper);
  controls.addEventListener('keydown', event => event.stopPropagation());
  let saving = false;
  let enabled = false, cancel, error = '', track, visible = [], selected, activeRect, tempo = 60;

  function update() {
    const start = ui('Start metronome', 'Iniciar metrónomo'), pause = ui('Stop metronome', 'Detener metrónomo');
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    toggle.querySelector('span').textContent = enabled ? tempo + ' BPM' : '';
    play.hidden = !enabled;
    play.disabled = !selected || saving;
    play.title = play.ariaLabel = track ? pause : start;
    play.innerHTML = scoreIcon(track ? 'pause' : 'play');
    controls.dataset.playing = String(!!track);
    if (!enabled) return;
    status.textContent = error || (!pages[current().page - 1] ? scanning + ' ' + pages.length + ' / ' + getPDF().numPages : selected ? hint : empty);
    identify();
  }
  function identify() {
    const label = selected ? bar + ' ' + selected.number + ' · ' + (selected.estimated ? assumed + ' ' : '') + selected.signature : '';
    const output = controls.querySelector('output');
    if (output.textContent !== label) output.textContent = label;
    editor.hidden = !selected || !!track || !pages[current().page - 1]?.beats.includes(selected);
    if (editor.hidden) return;
    const page = current().page;
    const local = edits.find(e => e.page === page && e.bar === selected.index);
    editor.querySelector('summary span').textContent = selected.number;
    editor.querySelector('.pulse-nudge span').textContent = beatLabel + ' ' + (selected.beat + 1);
    find('local-meter').disabled = saving;
    find('local-meter').value = local?.meter || '';
    find('reset').disabled = !local || saving;
    find('left').disabled = saving || !moved(-1);
    find('right').disabled = saving || !moved(1);
    dockEditor();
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
    const page = current().page, bar = selected.index;
    const next = edits.filter(e => e.page !== page || e.bar !== bar);
    if (meter || positions) next.push({ page, bar, meter, positions });
    if (!await saveEdits(next)) { error = saveFailed; update(); return; }
    edits = next;
    error = '';
    const i = page - 1;
    pages[i] = mapped(i);
    if (page !== current().page || !enabled) return;
    selected = pages[i].beats.find(p => p.index === selected?.index && p.beat === selected?.beat)
      || pages[i].beats.find(p => p.index === bar);
    draw();
  }
  function select(point) {
    selected = point;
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
    track?.clock.stop();
    track = null;
    layer.classList.remove('is-playing');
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
    cancel = readPulsePages(getPDF(), scans.length + 1, (page, result) => {
      scans.push(result);
      pages.push(mapped(page - 1));
      if (page === current().page) draw();
      else if (!selected) update();
      if (track?.frames.length) {
        const from = track.queue.length;
        extendQueue(track.queue, track.frames);
        track.clock.appendBeats(track.queue.slice(from).map(entry => entry.point.beat));
      }
    }, () => {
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
  function start() {
    if (!selected) return;
    editor.open = false;
    pause();
    const loop = find('loop').checked;
    const frame = current();
    const position = visible.indexOf(selected);
    const points = visible.slice(position);
    if (loop) points.push(...visible.slice(0, position));
    const queue = points.filter(p => !loop || p.number === selected.number).map(point => ({ point, frame }));
    const list = loop ? [] : frames();
    const following = list.slice(list.findIndex(f => sameFrame(f, frame)) + 1).reverse();
    extendQueue(queue, following);
    error = '';
    try {
      const clock = createMetronome(({ index, ended }) => {
        if (ended) { pause(); select(visible[0]); return; }
        const entry = queue[index % queue.length];
        if (!sameFrame(current(), entry.frame)) {
          navigate(entry.frame);
          draw();
        }
        select(entry.point);
      }, soundError);
      track = { clock, queue, frames: following };
      clock.configure({ pattern: queue.map(entry => entry.point.beat), loop, ...settings(), startNow: true, origin: 0 });
      startTiming();
      layer.classList.add('is-playing');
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
    panel.hidden = true;
    cancel?.();
    cancel = null;
    pause();
    draw();
  }
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    if (!enabled) {
      enabled = true;
      error = '';
      draw();
      scan();
    } else update();
  };
  find('off').onclick = off;
  play.onclick = () => {
    if (track) pause();
    else { panel.hidden = true; start(); }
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
  const suspend = () => { if (document.hidden && track) pause(); };
  document.addEventListener('visibilitychange', suspend);

  return {
    sync(ready, editing, pending) {
      saving = pending;
      play.disabled = !selected || saving;
      if (enabled) identify();
      controls.hidden = editing;
      toggle.disabled = !ready && !enabled;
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
      if (!target) { panel.hidden = true; update(); return false; }
      select(target);
      if (track) start();
      return true;
    },
    pause,
    destroy() {
      resize.disconnect();
      document.removeEventListener('visibilitychange', suspend);
      cancel?.();
      track?.clock.stop();
    },
  };
}
