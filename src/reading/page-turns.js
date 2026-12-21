import { marginTurn, swipeTurn } from '../companion/score-gestures.js';

// Include the empty gutters beside the score. A gesture on a key, a control,
// the instructions or the index must never replace the current page.
export function bindPageTurns(book, turn) {
  let start;
  const pointers = new Set();
  book.addEventListener('pointerdown', e => {
    pointers.add(e.pointerId);
    start = null;
    if (e.button !== 0 || !e.isPrimary || pointers.size !== 1) return;
    const paper = book.querySelector('[data-turn]');
    if (!paper) return;
    const rect = paper.getBoundingClientRect();
    if (e.clientY < rect.top || e.clientY > rect.bottom || e.target.closest('button,input,select')) return;
    const sheet = paper.querySelector('[data-paper]') || paper;
    start = { paper, sheet, id:e.pointerId, x:e.clientX, y:e.clientY, time:e.timeStamp, distance:0,
      scroll:book.scrollTop, left:sheet.scrollLeft };
  });
  const move = e => {
    if (start?.id === e.pointerId) start.distance = Math.max(start.distance, Math.hypot(e.clientX-start.x, e.clientY-start.y));
  };
  book.addEventListener('pointermove', move);
  for (const name of ['pointercancel','pointerleave']) book.addEventListener(name, e => {
    pointers.delete(e.pointerId);
    start = null;
  });
  book.addEventListener('pointerup', e => {
    pointers.delete(e.pointerId);
    if (start?.id !== e.pointerId) return;
    move(e);
    const {paper, sheet, x, y, time, distance, scroll, left} = start;
    start = null;
    if (!paper.isConnected || Math.abs(sheet.scrollLeft-left)>2 || Math.abs(book.scrollTop-scroll)>2) return;
    const rect = book.getBoundingClientRect();
    const common = {duration:e.timeStamp-time, distance, tool:'read'};
    const delta = swipeTurn({...common, dx:e.clientX-x, dy:e.clientY-y}) ||
      marginTurn({...common, x:e.clientX-rect.left, width:rect.width, zoom:1});
    if (delta) turn(delta);
  });
  book.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('input,select,textarea,[data-pitch]')) return;
    const delta = {ArrowLeft:-1, PageUp:-1, ArrowRight:1, PageDown:1}[e.key];
    if (delta) { e.preventDefault(); turn(delta); }
  });
}
