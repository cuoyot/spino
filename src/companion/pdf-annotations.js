import { NOTE_DURATIONS } from './pdf-note.js';

export const MARK_TYPES = ['text', 'fingering', 'note', 'line', 'arrow', 'ellipse', 'rectangle', 'pen', 'underline', 'highlight'];
export const MARK_COLORS = ['#d64545', '#2878c8', '#ad7900', '#22845a', '#292b30'];
export const TEXT_FONTS = ['system', 'serif', 'garamond', 'caveat', 'pirata', 'bold'];
const fail = () => { throw new Error('Las anotaciones de esta partitura no son válidas o superan el límite.'); };

// Positions and sizes are fractions of the displayed PDF page, independent of screen size.
export function validateAnnotations(value) {
  if (value == null) return { version: 1, marks: [] };
  if (value.version !== 1 || !Array.isArray(value.marks) || value.marks.length > 2000) fail();
  const ids = new Set();
  let pointCount = 0;
  const marks = value.marks.map(mark => {
    if (!mark || typeof mark.id !== 'string' || !mark.id || mark.id.length > 100 || ids.has(mark.id) ||
      !Number.isInteger(mark.page) || mark.page < 1 || mark.page > 100000 || !MARK_TYPES.includes(mark.type) ||
      !MARK_COLORS.includes(mark.color) || !Number.isFinite(mark.width) || mark.width < .0002 || mark.width > .02 ||
      !Array.isArray(mark.points) || !mark.points.length || mark.points.length > 4000) fail();
    const singlePoint = ['text', 'fingering', 'note'].includes(mark.type);
    if (mark.type !== 'pen' && mark.points.length !== (singlePoint ? 1 : 2)) fail();
    pointCount += mark.points.length;
    if (pointCount > 100000) fail();
    const points = mark.points.map(point => {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) fail();
      return { x: point.x, y: point.y };
    });
    ids.add(mark.id);
    const result = { id: mark.id, page: mark.page, type: mark.type, color: mark.color, width: mark.width, points };
    if (singlePoint && mark.fontSize != null) {
      if (!Number.isFinite(mark.fontSize) || mark.fontSize < .01 || mark.fontSize > .1) fail();
      result.fontSize = mark.fontSize;
    }
    if (mark.font != null) {
      if (mark.type !== 'text' || !TEXT_FONTS.includes(mark.font)) fail();
      if (mark.font !== 'system') result.font = mark.font;
    }
    if (mark.type === 'note') {
      if (!NOTE_DURATIONS.includes(mark.duration)) fail();
      result.duration = mark.duration;
    } else if (singlePoint) {
      if (typeof mark.text !== 'string' || !mark.text.trim() || mark.text.length > 500) fail();
      if (mark.type === 'fingering' && !/^[1-5]$/.test(mark.text)) fail();
      result.text = mark.text;
    }
    return result;
  });
  return { version: 1, marks };
}

export function moveMark(mark, dx, dy) {
  const xs = mark.points.map(p => p.x), ys = mark.points.map(p => p.y);
  dx = Math.max(-Math.min(...xs), Math.min(1 - Math.max(...xs), dx));
  dy = Math.max(-Math.min(...ys), Math.min(1 - Math.max(...ys), dy));
  return { ...mark, points: mark.points.map(p => ({ x: p.x + dx, y: p.y + dy })) };
}

export function pagePoint(clientX, clientY, rect) {
  const clamp = n => Math.max(0, Math.min(1, n));
  return { x: clamp((clientX - rect.left) / rect.width), y: clamp((clientY - rect.top) / rect.height) };
}

export { marginTurn, turnEdge } from './score-gestures.js';
