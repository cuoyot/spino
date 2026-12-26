import { sheetText as t, sheetNote as pitch } from './performance-sheet-copy.js';
import './performance-sheet.css';

const symbols = { correct: '✓', early: '←', late: '→', wrong: '×', missing: '○', extra: '+', uncertain: '?' };
const status = event => event.kind === 'correct' && ['early', 'late'].includes(event.timing) ? event.timing : event.kind;
const delta = event => {
  if (!Number.isFinite(event.delta)) return '—';
  const ms = Math.round(event.delta);
  return (ms > 0 ? '+' : '') + ms + ' ms';
};
const stamp = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
const key = (measure, visit) => measure + '/' + visit;

function route({ order, events }, labels) {
  const count = new Map(), bars = new Map(), issues = [], visits = [];
  for (const measure of order) {
    const visit = (count.get(measure) || 0) + 1;
    count.set(measure, visit);
    const bar = { index: visits.length, measure, visit, entries: [] };
    visits.push(bar);
    bars.set(key(measure, visit), bar);
  }
  for (const bar of visits) {
    const { measure, visit } = bar;
    bar.label = t('bar') + ' ' + (labels[measure] || String(measure + 1));
    if (count.get(measure) > 1) bar.pass = visit + '/' + count.get(measure);
  }
  events.forEach((event, index) => {
    const bar = bars.get(key(event.measure, event.visit));
    if (bar) bar.entries.push({ index, event, bar, type: status(event) });
  });
  for (const bar of visits) {
    for (const item of bar.entries) {
      if (item.type !== 'correct') {
        item.issue = issues.length;
        issues.push(item);
      }
    }
  }
  return { visits, issues };
}

// OSMD timestamps are fractions of a whole note. Match the written staff and
// onset first, then resolve chord members by pitch, never by SVG draw order.
function noteHeads(display) {
  const targets = new Map();
  for (const staff of display.GraphicSheet.MeasureList[0] || []) {
    for (const entry of staff?.staffEntries || []) {
      for (const voice of entry.graphicalVoiceEntries) {
        for (const note of voice.notes) {
          const source = note.sourceNote, part = source?.ParentStaff?.ParentInstrument;
          if (!part || source.isRest() || source.IsGraceNote || !note.getSVGGElement?.()) continue;
          const head = note.getNoteheadSVGs()[note.vfnoteIndex];
          if (!head) continue;
          const at = atKey(part.IdString, part.Staves.indexOf(source.ParentStaff) + 1,
            source.ParentVoiceEntry.Timestamp.RealValue * 4);
          if (!targets.has(at)) targets.set(at, []);
          targets.get(at).push({ head, pitch: source.halfTone + 12, voice: source.ParentVoiceEntry.ParentVoice.VoiceId });
        }
      }
    }
  }
  return targets;
}
const atKey = (part, staff, onset) => JSON.stringify([part, staff, Math.round(onset * 10000)]);

function findHead(targets, event) {
  const matches = targets.get(atKey(event.part, event.staff, event.onset)) || [];
  const notes = matches.filter(n => n.pitch === event.pitch || event.pitch === null);
  return (notes.find(n => String(n.voice) === event.voice) || notes[0])?.head;
}

// Scroll just this strip, never the outer dialog or the underlying notebook.
function reveal(strip, node) {
  if (!node) return;
  const outer = strip.getBoundingClientRect(), inner = node.getBoundingClientRect();
  if (inner.left < outer.left + 5 || inner.right > outer.right - 5) {
    strip.scrollLeft += inner.left - outer.left + (inner.width - outer.width) / 2;
  }
}

function describe(item) {
  const { event } = item;
  return [t(event.kind), t('score') + ' ' + pitch(event.pitch, event), t('played') + ' ' + pitch(event.played, event),
    event.timing ? t(event.timing) : '', Number.isFinite(event.delta) ? delta(event) : ''].filter(Boolean).join(' · ');
}

export function mountPerformanceSheet(host, { xml, partIds, start, end, result, listen, labels = [] }) {
  const { visits, issues } = route(result, labels);
  const root = document.createElement('section');
  root.dataset.performanceSheet = '';
  host.replaceChildren(root);
  if (!visits.length || visits.some(b => b.measure < start || b.measure > end)) {
    root.textContent = t('unavailable');
    return () => root.remove();
  }
  const nav = (action, name, arrow) =>
    `<button type="button" data-sheet-${action} aria-label="${t(name)}">${arrow}</button>`;
  root.innerHTML = `
    <div class="ps-nav">
      ${nav('prev', 'previous', '‹')}
      <select data-sheet-bar aria-label="${t('bar')}"></select>
      ${nav('next', 'next', '›')}
    </div>
    <div class="ps-scroll"><div data-sheet-score></div></div>
    <div class="ps-warning" role="status"></div>
    <div class="ps-legend"></div>
    <div class="ps-strip"></div>
    <div data-sheet-detail aria-live="polite"></div>
    <div class="ps-nav ps-issues"${issues.length ? '' : ' hidden'}>
      ${nav('prev-issue', 'back', '‹')}
      <span></span>
      ${nav('next-issue', 'forward', '›')}
    </div>`;
  const el = selector => root.querySelector(selector);
  const barSelect = el('[data-sheet-bar]'), strip = el('.ps-strip'), detail = el('[data-sheet-detail]');
  const viewport = el('.ps-scroll'), paper = el('[data-sheet-score]'), warning = el('.ps-warning');
  const legend = el('.ps-legend');
  const options = document.createDocumentFragment();
  for (const bar of visits) {
    const option = new Option(bar.label + (bar.pass ? ' · ' + bar.pass : ''), String(bar.index));
    if (bar.pass) option.setAttribute('aria-label', bar.label + ' · ' + t('pass') + ' ' + bar.pass);
    options.append(option);
  }
  barSelect.append(options);
  let current, active, display, generation = 0, closed = false, drawingWidth = 0;
  let previousChip, previousMark;

  function highlight() {
    previousChip?.setAttribute('aria-pressed', 'false');
    previousMark?.setAttribute('aria-pressed', 'false');
    previousChip = active && el(`[data-sheet-event="${active.index}"]`);
    previousMark = active && el(`[data-sheet-mark="${active.index}"]`);
    for (const node of [previousChip, previousMark]) node?.setAttribute('aria-pressed', 'true');
    reveal(strip, previousChip);
    reveal(viewport, previousMark);
  }

  function button(item, attr) {
    const node = document.createElement('button');
    node.type = 'button';
    node.dataset[attr] = item.index;
    node.dataset.kind = item.event.kind;
    node.dataset.timing = item.event.timing || '';
    node.dataset.status = item.type;
    node.setAttribute('aria-pressed', 'false');
    node.setAttribute('aria-label', describe(item));
    return node;
  }

  function annotate() {
    const targets = noteHeads(display);
    const origin = paper.getBoundingClientRect();
    const marks = document.createDocumentFragment();
    let unmapped = false;
    for (const item of current.entries) {
      const head = findHead(targets, item.event), box = head?.getBoundingClientRect();
      if (!box?.width || !box.height) {
        unmapped = true;
        continue;
      }
      const mark = button(item, 'sheetMark');
      // Identical full-sized controls in the note strip provide keyboard access.
      mark.tabIndex = -1;
      mark.style.left = (box.left + box.width / 2 - origin.left) + 'px';
      mark.style.top = (box.top + box.height / 2 - origin.top) + 'px';
      if (item.event.pitch === null) mark.classList.add('ps-added');
      else {
        mark.style.width = Math.ceil(box.width + 5) + 'px';
        mark.style.height = Math.ceil(box.height + 5) + 'px';
        if (item.type !== 'correct') head.dataset.status = item.type;
      }
      if (item.type !== 'correct') {
        // Put badges outside the chord to avoid covering another written note.
        // For inner notes the ring and matching chip still identify the issue.
        const {part, staff, onset, pitch} = item.event;
        const chord = targets.get(atKey(part, staff, onset));
        const higher = pitch !== null && chord.some(n => n.pitch > pitch);
        const lower = pitch !== null && chord.some(n => n.pitch < pitch);
        if (!higher || !lower) mark.dataset.symbol = symbols[item.type];
        if (higher) mark.classList.add('ps-below');
      }
      marks.append(mark);
    }
    warning.textContent = unmapped ? t('unmapped') : '';
    paper.append(marks);
    highlight();
  }

  async function draw() {
    const version = ++generation;
    display?.clear();
    display = null;
    paper.replaceChildren();
    paper.setAttribute('aria-busy', 'true');
    warning.textContent = '';
    viewport.scrollLeft = 0;
    drawingWidth = viewport.clientWidth;
    const density = new Set(current.entries.map(e => e.event.onset)).size;
    const width = Math.max(240, drawingWidth, Math.min(3000, 130 + density * 28));
    paper.style.width = width + 'px';
    const target = document.createElement('div');
    target.className = 'ps-engraving';
    target.setAttribute('aria-hidden', 'true');
    paper.append(target);
    try {
      const [osmd, { excerptXML }] = await Promise.all([
        import('opensheetmusicdisplay'), import('./musicxml-segments.js'),
      ]);
      if (version !== generation) return;
      const source = excerptXML(xml, partIds, current.measure, current.measure + 1);
      const OpenSheetMusicDisplay = osmd.OpenSheetMusicDisplay || osmd.default.OpenSheetMusicDisplay;
      const sheet = new OpenSheetMusicDisplay(target, {
        backend: 'svg', pageFormat: 'Endless', autoResize: false, drawingParameters: 'compacttight',
        drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawPartNames: false,
        drawPartAbbreviations: false, drawMeasureNumbers: false, drawFingerings: false, drawLyrics: false,
      });
      display = sheet;
      await sheet.load(source.trimStart().startsWith('<?xml') ? source : '<?xml version="1.0"?>' + source);
      if (version !== generation) return;
      sheet.Zoom = width < 365 ? .86 : 1;
      sheet.EngravingRules.StretchLastSystemLine = true;
      sheet.render();
      if (!target.querySelector('svg')) throw new Error('Empty score');
      annotate();
    } catch {
      if (version !== generation) return;
      paper.replaceChildren();
      warning.textContent = t('unavailable');
    } finally {
      if (version === generation) paper.setAttribute('aria-busy', 'false');
    }
  }

  function selectEvent(item) {
    active = item;
    highlight();
    const number = item?.issue === undefined ? '' : (item.issue + 1) + ' / ';
    el('.ps-issues span').textContent = t('review') + ' · ' + number + issues.length;
    for (const arrow of ['prev', 'next']) {
      el(`[data-sheet-${arrow}-issue]`).disabled = issues.length === 1 && item === issues[0];
    }
    if (!item) {
      detail.textContent = t('noNotes');
      return;
    }
    const e = item.event;
    const field = (label, value) => `<div><small>${t(label)}</small><strong>${value}</strong></div>`;
    const statusText = t(item.type);
    let nearby = Number.isFinite(e.time) ? e.time : current.entries
      .filter(n => Number.isFinite(n.event.time))
      .sort((a, b) => Math.abs(a.event.onset - e.onset) - Math.abs(b.event.onset - e.onset))[0]?.event.time;
    // Entirely missed bars have no timestamp. Let the pianist hear the
    // transition using the nearest attack on either side of the gap.
    if (!Number.isFinite(nearby)) {
      for (let distance = 1; distance < result.events.length; distance++) {
        const before = result.events[item.index - distance]?.time;
        nearby = Number.isFinite(before) ? before : result.events[item.index + distance]?.time;
        if (Number.isFinite(nearby)) break;
      }
    }
    detail.innerHTML = `
      <div class="ps-result">
        <b data-status="${item.type}"><i>${symbols[item.type]}</i>${statusText}</b>
        ${Number.isFinite(nearby) && listen ? `<button type="button" data-sheet-listen>▶ ${t('listen')} · ${stamp(nearby)}</button>` : ''}
      </div>
      <div class="ps-fields">${field('score', pitch(e.pitch, e))}${field('played', pitch(e.played, e))}${field(e.timing || 'offset', delta(e))}</div>`;
    const play = el('[data-sheet-listen]');
    if (play) play.onclick = async () => {
      try { await listen(nearby); }
      catch { if (!closed && item === active) warning.textContent = t('audioError'); }
    };
  }

  function selectBar(bar, selected) {
    if (!bar) return;
    current = bar;
    barSelect.value = String(bar.index);
    root.dataset.measure = bar.measure;
    root.dataset.visit = bar.visit;
    el('[data-sheet-prev]').disabled = !bar.index;
    el('[data-sheet-next]').disabled = bar.index === visits.length - 1;
    strip.replaceChildren();
    strip.scrollLeft = 0;
    const types = new Set();
    for (const item of bar.entries) {
      const chip = button(item, 'sheetEvent');
      chip.innerHTML = `<i>${symbols[item.type]}</i>${pitch(item.event.pitch ?? item.event.played, item.event)}`;
      strip.append(chip);
      if (item.type !== 'correct') types.add(item.type);
    }
    legend.innerHTML = [...types].map(type =>
      `<span data-status="${type}"><i>${symbols[type]}</i>${t(type)}</span>`).join('');
    draw();
    selectEvent(selected || bar.entries.find(e => e.issue !== undefined) || bar.entries[0]);
  }

  function jump(direction) {
    const here = active?.index;
    const match = item => item.bar === current
      ? (item.index - here) * direction > 0
      : (item.bar.index - current.index) * direction > 0;
    const item = direction > 0 ? issues.find(match) || issues[0] : issues.findLast(match) || issues.at(-1);
    if (!item) return;
    if (item.bar === current) selectEvent(item);
    else selectBar(item.bar, item);
  }

  barSelect.onchange = () => selectBar(visits[barSelect.selectedIndex]);
  el('[data-sheet-prev]').onclick = () => selectBar(visits[current.index - 1]);
  el('[data-sheet-next]').onclick = () => selectBar(visits[current.index + 1]);
  el('[data-sheet-prev-issue]').onclick = () => jump(-1);
  el('[data-sheet-next-issue]').onclick = () => jump(1);
  root.onclick = event => {
    const node = event.target.closest('[data-sheet-event],[data-sheet-mark]');
    if (!node) return;
    const index = Number(node.dataset.sheetEvent ?? node.dataset.sheetMark);
    const item = current.entries.find(entry => entry.index === index);
    if (item) selectEvent(item);
  };
  selectBar(issues[0]?.bar || visits[0], issues[0]);
  const resize = new ResizeObserver(() => {
    if (!closed && viewport.clientWidth && drawingWidth !== viewport.clientWidth) draw();
  });
  resize.observe(viewport);
  return () => {
    closed = true;
    generation++;
    resize.disconnect();
    display?.clear();
    root.remove();
  };
}
