import assert from 'node:assert/strict';

// The standalone reader uses one scrolling staff on phones. Managed practice
// also supports a fixed page and both hands on small screens.
export function alignmentCases(width, height) {
  const phone = Math.min(width, height) < 600;
  const cases = [];
  for (const mode of phone ? ['scroll'] : ['page', 'scroll']) {
    for (const clef of phone ? ['treble', 'bass'] : ['treble', 'bass', 'grand']) {
      for (const duration of ['w', 'q']) cases.push({ mode, clef, duration });
    }
  }
  return cases;
}

// Runs inside #reader. Seeking on a stopped sheet exercises the real marker
// and light without triggering a clock, grading notes or saving preferences.
export async function measureScoreGuides({ mode, clef, duration }) {
  Object.assign(window.__sr.settings, {
    layoutMode: mode, pianoMode: clef === 'grand', clef: clef === 'bass' ? 'bass' : 'treble',
    mode: 'melody', hands: 'together', input: 'names', level: 0, maxAcc: 0, zoom: 1,
    soundMode: 'off', metronome: false, fingering: false, timeSig: '4/4', rhythm: null, dotted: false,
    figures: { w: duration === 'w', h: false, q: duration === 'q', e: false, s: false },
  });
  document.querySelector('#new-key').click();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const staff = document.querySelector('#staff');
  const rect = element => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    return { left, top, right, bottom, width, height, cx: left + width / 2, cy: top + height / 2 };
  };
  const bounds = rect(staff);
  const visible = box => box.width > 0 && box.height > 0 &&
    box.left >= Math.max(0, bounds.left) - 1 && box.right <= Math.min(innerWidth, bounds.right) + 1 &&
    box.top >= Math.max(0, bounds.top) - 1 && box.bottom <= Math.min(innerHeight, bounds.bottom) + 1;
  const { line } = window.__sr;
  const starts = window.__sr.layout.rows?.map(row => row.sysStart) ?? [0];
  const highlights = [];
  const rows = starts.map((beat, rowIndex) => {
    const first = line.onsets.indexOf(beat);
    if (rowIndex) {
      const note = window.__sr.layout.elementOf(first).querySelector('rect');
      const box = rect(note);
      for (const type of ['pointerdown', 'pointerup']) {
        note.dispatchEvent(new PointerEvent(type, {
          bubbles: true, isPrimary: true, pointerId: 1, clientX: box.cx, clientY: box.cy,
        }));
      }
    }
    const { layout } = window.__sr;
    const score = staff.querySelectorAll('.page-row, .score-strip')[rowIndex];
    const staves = [...score.querySelectorAll('.vf-stave')].map(rect);
    const top = staves[0].top, bottom = staves.at(-1).bottom;
    const active = staff.querySelector('.beat-highlight:not([hidden])');
    const marker = rect(active);
    highlights.push(marker);
    const light = rect(document.querySelector('#read-window'));
    const cell = rect(staff.querySelectorAll('.beat-track:not([hidden]) .beat-cell')[beat]);
    const heads = [];
    for (let i = first; line.onsets[i] === beat; i++) {
      const x = rect(layout.elementOf(i).querySelector('.vf-notehead text')).cx;
      heads.push({ duration: line.notes[i].dur, error: Math.abs(x - marker.cx) });
    }
    return {
      staves: staves.length, heads, inView: visible(marker) && visible(cell) && +getComputedStyle(active).opacity > 0 &&
        top >= Math.max(bounds.top, 0) - 1 && bottom <= Math.min(bounds.bottom, innerHeight) + 1,
      lightError: Math.max(Math.abs(light.cy - (top + bottom) / 2), light.left - marker.cx, marker.cx - light.right),
      cellError: Math.max(Math.abs(marker.cx - cell.cx), Math.abs(marker.cy - cell.cy), Math.abs(marker.width - cell.width)),
      rectangular: marker.width > 5 && marker.height > cell.height && cell.height > 0,
    };
  });

  // SVG text boxes include the music font's full ascender and descender.
  // VexFlow's note hit rectangles instead follow the actual heads and stems.
  const notes = [...staff.querySelectorAll('.vf-stavenote > rect')].map(rect);
  const cells = [...staff.querySelectorAll('.beat-track .beat-cell')].map(rect);
  const overlap = [...cells, ...highlights].some(cell => notes.some(note =>
    cell.left < note.right && cell.right > note.left && cell.top < note.bottom && cell.bottom > note.top));
  return { page: !!window.__sr.layout.page, rows, overlap, notes: notes.length, cells: cells.length, visible: cells.filter(visible).length };
}

export function assertScoreGuides({ mode, clef, duration }, result) {
  const label = `${mode} ${clef} ${duration}`;
  assert.equal(result.page, mode === 'page', label);
  assert.ok(result.notes > 0 && result.visible >= result.rows.length, label + ' missing notation or beats');
  if (result.page) assert.equal(result.visible, result.cells, label + ' clipped cells');
  assert.equal(result.overlap, false, label + ' pulse overlaps notes');
  const hands = clef === 'grand' ? 2 : 1;
  for (const [i, row] of result.rows.entries()) {
    const context = label + ' system ' + (i + 1) + ' ' + JSON.stringify(row);
    assert.equal(row.staves, hands, context);
    assert.ok(row.rectangular && row.inView && row.lightError < 1 && row.cellError < 1, context);
    assert.equal(row.heads.length, hands, context);
    for (const head of row.heads) assert.ok(head.duration === duration && head.error < 1.2, context);
  }
}
