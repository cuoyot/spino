// Keep page turns separate from deliberate framing and annotation gestures.
export const TAP_SLOP = 14;
export const PAN_SLOP = 20;
export const SWIPE_DURATION = 350;

export const turnEdge = width => Math.min(width / 3, Math.max(64, Math.min(220, width * .24)));

export function marginTurn({ x, width, duration, distance, scrollDistance = 0, pointers = 1, tool, zoom, allowZoom = false }) {
  if (tool !== 'read' || (!allowZoom && zoom > 1.01) || pointers !== 1 || duration > 300 || distance > TAP_SLOP || scrollDistance > 2 || width <= 0 || x < 0 || x > width) return 0;
  const edge = turnEdge(width);
  return x <= edge ? -1 : x >= width - edge ? 1 : 0;
}

export function swipeTurn({ dx, dy, duration, distance = Math.hypot(dx, dy), pointers = 1, tool, panning = false }) {
  if (tool !== 'read' || pointers !== 1 || panning || duration <= 0 || duration > SWIPE_DURATION || Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.8 || Math.abs(dx) / duration < .35 || distance > Math.abs(dx) * 1.3) return 0;
  return dx < 0 ? 1 : -1;
}

export function canPan({ dx, dy, duration }) {
  // Wait out horizontal flicks; crossing the dead zone starts a drag without a jump.
  return Math.hypot(dx, dy) > PAN_SLOP && (duration > SWIPE_DURATION || Math.abs(dy) > Math.abs(dx));
}
