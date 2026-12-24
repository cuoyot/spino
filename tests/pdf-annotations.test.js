import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAnnotations, pagePoint, marginTurn, moveMark } from '../src/companion/pdf-annotations.js';
import { NOTE_DURATIONS, noteIcon, notePath } from '../src/companion/pdf-note.js';
import { emptyData, validateBackup } from '../src/companion/model.js';
import { scorePDF } from './pdf-fixture.js';
import { validateScoreView } from '../src/companion/score-view.js';

const mark = { id: 'a', page: 1, type: 'pen', color: '#d64545', width: .0035, points: [{ x: .2, y: .4 }] };

test('text fonts round-trip in backups and legacy text retains its original shape', () => {
  const label = { ...mark, type: 'text', text: 'Més suau' };
  const fonts = ['serif', 'garamond', 'caveat', 'pirata', 'bold'];
  const marks = [label, ...fonts.map(font => ({ ...label, id: font, font }))];
  const asset = { id: 'pdf', name: 'Score.pdf', type: 'application/pdf', base64: scorePDF(), annotations: { version: 1, marks } };
  const backup = { format: 'cuaderno-piano', version: 1, data: emptyData(), assets: [asset] };
  assert.deepEqual(validateBackup(JSON.stringify(backup)).assets[0].annotations, asset.annotations);
  assert.deepEqual(validateAnnotations({ version: 1, marks: [{ ...label, font: 'system' }] }).marks, [label]);
  for (const invalid of [{ ...label, font: 'unknown' }, { ...mark, font: 'garamond' }]) {
    assert.throws(() => validateAnnotations({ version: 1, marks: [invalid] }), /anotaciones/);
  }
});

test('note annotations preserve duration, scale, identity and head position in notebook backups', () => {
  const notes = NOTE_DURATIONS.map(duration => ({ ...mark, id: duration, type: 'note', duration, fontSize: .045 }));
  const asset = { id: 'pdf', name: 'Score.pdf', type: 'application/pdf', base64: scorePDF(), annotations: { version: 1, marks: [mark, ...notes] } };
  const backup = { format: 'cuaderno-piano', version: 1, data: emptyData(), assets: [asset] };
  const restored = validateBackup(JSON.stringify(backup)).assets[0];
  assert.deepEqual(restored.annotations, asset.annotations);
  assert.deepEqual(moveMark(notes[0], -.2, -.4), { ...notes[0], points: [{ x: 0, y: 0 }] });
  for (const invalid of [{ duration: 'invalid' }, { duration: undefined }, { points: [...mark.points, ...mark.points] }, { fontSize: .009 }, { fontSize: .11 }]) {
    assert.throws(() => validateAnnotations({ version: 1, marks: [{ ...notes[0], ...invalid }] }), /anotaciones/);
  }
});

test('note previews use the same seven distinct vector shapes as PDF marks', () => {
  assert.equal(new Set(NOTE_DURATIONS.map(notePath)).size, 7);
  for (const duration of NOTE_DURATIONS) {
    const icon = noteIcon(duration);
    assert.ok(icon.includes(`d="${notePath(duration)}"`));
    assert.match(icon, /fill="currentColor"/);
  }
});

test('optional text size preserves old annotations and bounds whole-mark movement',()=>{
  const sized={...mark,type:'fingering',text:'3',fontSize:.05};
  assert.equal(validateAnnotations({version:1,marks:[sized]}).marks[0].fontSize,.05);
  assert.throws(()=>validateAnnotations({version:1,marks:[{...sized,fontSize:1}]}));
  const moved=moveMark({...mark,points:[{x:.2,y:.3},{x:.8,y:.6}]},1,-1);
  assert.deepEqual(moved.points,[{x:.39999999999999997,y:0},{x:1,y:.3}]);
  assert.equal(moved.id,mark.id);
});
test('annotations round-trip through backups while older unannotated PDFs remain valid', () => {
  const backup = { format: 'cuaderno-piano', version: 1, data: emptyData(), assets: [{ id: 'pdf', name: 'Score.pdf', type: 'application/pdf', base64: scorePDF() }] };
  assert.equal(validateBackup(JSON.stringify(backup)).assets[0].annotations, undefined);
  backup.assets[0].annotations = { version: 1, marks: [mark] };
  assert.deepEqual(validateBackup(JSON.stringify(backup)).assets[0].annotations.marks, [mark]);
  for (const invalid of [{ page: 0 }, { type: 'script' }, { width: -1 }, { color: 'url(x)' }, { points: [{ x: 2, y: .3 }] }]) {
    backup.assets[0].annotations.marks = [{ ...mark, ...invalid }];
    assert.throws(() => validateBackup(JSON.stringify(backup)), /anotaciones/);
  }
  assert.throws(() => validateAnnotations({ version: 1, marks: [mark, mark] }));
  assert.throws(() => validateAnnotations({ version: 1, marks: [{ ...mark, points: [{ x: NaN, y: .3 }] }] }));
  assert.throws(() => validateAnnotations({ version: 1, marks: [{ ...mark, type: 'text', text: 'x'.repeat(501) }] }));
});

test('normalized annotation coordinates are stable across screen sizes and zoom', () => {
  assert.deepEqual(pagePoint(70, 100, { left: 10, top: 20, width: 300, height: 400 }), { x: .2, y: .2 });
  assert.deepEqual(pagePoint(160, 210, { left: 40, top: 50, width: 600, height: 800 }), { x: .2, y: .2 });
  assert.deepEqual(pagePoint(-10, 1000, { left: 0, top: 0, width: 300, height: 400 }), { x: 0, y: 1 });
});

test('fingering and orientation-specific framing survive validated notebook backups', () => {
  const scoreView = { version: 1, portrait: { zoom: 1.5, centerX: .5, centerY: .6 }, landscape: { zoom: 2, centerX: .4, centerY: .5 } };
  const fingers = ['1', '2', '3', '4', '5'].map(text => ({ ...mark, id: text, type: 'fingering', text }));
  const backup = { format: 'cuaderno-piano', version: 1, data: emptyData(), assets: [{ id: 'pdf', name: 'Score.pdf', type: 'application/pdf', base64: scorePDF(), annotations: { version: 1, marks: fingers }, scoreView }] };
  const restored = validateBackup(JSON.stringify(backup)).assets[0];
  assert.deepEqual(restored.annotations.marks, fingers); assert.deepEqual(restored.scoreView, scoreView);
  assert.throws(() => validateAnnotations({ version: 1, marks: [{ ...fingers[0], text: '6' }] }));
  for (const frame of [{ zoom: 4, centerX: .5, centerY: .5 }, { zoom: 1, centerX: -1, centerY: .5 }, { zoom: 1, centerX: .5, centerY: Infinity }]) assert.throws(() => validateScoreView({ version: 1, portrait: frame }));
});

test('page turning uses wide margins and rejects pointing, holds, drags, annotation and pinch gestures', () => {
  for (const width of [160, 300, 768, 1400]) {
    const tap = { width, x: width - 2, duration: 100, distance: 0, tool: 'read', zoom: 1 };
    assert.equal(marginTurn(tap), 1); assert.equal(marginTurn({ ...tap, x: 2 }), -1);
    assert.equal(marginTurn({ ...tap, zoom: 2, allowZoom: true }), 1, 'PDF reading can turn at the visible edge of a saved zoom');
    // At least 64px where space allows, at most 220px or a third of the screen.
    for (const x of [30, Math.min(width / 3, 64) - 1]) { assert.equal(marginTurn({ ...tap, x }), -1); assert.equal(marginTurn({ ...tap, x: width - x }), 1); }
    for (const x of [width / 2, Math.min(width / 3, 220) + 2]) { assert.equal(marginTurn({ ...tap, x }), 0); assert.equal(marginTurn({ ...tap, x: width - x }), 0); }
    assert.equal(marginTurn({ ...tap, distance: 12 }), 1, 'A little finger drift still counts as a tap');
    for (const change of [{ tool: 'pen' }, { tool: 'text' }, { tool: 'erase' }, { duration: 301 }, { distance: 15 }, { pointers: 2 }, { zoom: 1.25 }, { scrollDistance: 3 }]) {
      assert.equal(marginTurn({ ...tap, ...change }), 0, JSON.stringify(change));
    }
  }
});
