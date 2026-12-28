import { animateBeats, syncBeatOrigin } from '../beat-guide.js';

const sameFrame = (a, b) => a.page === b.page && a.section?.id === b.section?.id;

// Animate one small layer over the static SVG. The PDF viewer sets the full
// paper dimensions in pixels, including when a section is clipped for practice.
export function createPulseHighlight(paper) {
  const marker = paper.ownerDocument.createElement('div');
  marker.className = 'pdf-pulse-highlight';
  marker.setAttribute('aria-hidden', 'true');
  marker.hidden = true;
  paper.append(marker);
  let run;

  function stop() {
    run?.motion.cancel();
    run = null;
    if (!marker.hidden) marker.hidden = true;
    return false;
  }

  function sync({ queue, index, periodMs, elapsedMs, loop }) {
    const position = loop ? index % queue.length : index;
    const entry = queue[position];
    if (!entry || !marker.animate || !(periodMs > 0) || !Number.isFinite(elapsedMs)) return stop();
    // Reading inline styles avoids a forced layout on every audio-clock sample.
    const width = parseFloat(paper.style.width), height = parseFloat(paper.style.height);
    if (!(width > 0 && height > 0)) return stop();
    const now = performance.now();
    try {
      if (!run || run.queue !== queue || run.loop !== loop || run.periodMs !== periodMs ||
          run.width !== width || run.height !== height || position < run.first || position >= run.end ||
          (loop && run.length !== queue.length) ||
          (run.end === run.length && queue.length > run.end && sameFrame(entry.frame, queue[run.end].frame))) {
        stop();
        let first = position, end = position + 1;
        while (first && sameFrame(entry.frame, queue[first - 1].frame)) first--;
        while (end < queue.length && sameFrame(entry.frame, queue[end].frame)) end++;
        const count = end - first;
        const repeat = loop && count === queue.length;
        const points = queue.slice(first,end).map(({point}, at) => ({
          at, end:at+1, x:(point.left + point.w/2) * width, y:point.y * height,
          width:point.w * width, height:point.h * height,
        }));
        marker.hidden = false;
        const motion = animateBeats(marker, points, periodMs, {repeat});
        run = { motion, queue, length: queue.length, first, end, periodMs, loop, repeat, width, height };
      }

      const elapsed = ((run.repeat ? index : position) - run.first) * periodMs + elapsedMs;
      syncBeatOrigin(run, now - elapsed, periodMs);
      return true;
    } catch {
      return stop();
    }
  }

  return { sync, stop, destroy() { stop(); marker.remove(); } };
}
