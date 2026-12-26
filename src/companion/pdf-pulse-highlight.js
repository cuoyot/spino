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
        const baseWidth = Math.max(1, Math.round(entry.point.w * width));
        const baseHeight = Math.max(1, Math.round(entry.point.h * height * 1.55));
        const frames = [];
        for (let i = first; i < end; i++) {
          const { left, y, w, h } = queue[i].point;
          const size = h * height * 1.55;
          const transform = `translate3d(${left * width}px,${y * height - size / 2}px,0) scale(${w * width / baseWidth},${size / baseHeight})`;
          // Easing belongs to each beat, so even unequal strips jump in place.
          frames.push({ offset: (i - first) / count, transform, easing: 'step-end' });
        }
        frames.push({ offset: 1, transform: frames.at(-1).transform });
        marker.style.width = baseWidth + 'px';
        marker.style.height = baseHeight + 'px';
        marker.hidden = false;
        const motion = marker.animate(frames, { duration: count * periodMs, iterations: repeat ? Infinity : 1, fill: 'both' });
        run = { motion, queue, length: queue.length, first, end, periodMs, loop, repeat, width, height };
      }

      // The audio clock sets the origin. Ignore frame noise, ease small latency
      // changes and re-anchor immediately after seeking or resuming playback.
      const target = now - (((run.repeat ? index : position) - run.first) * periodMs + elapsedMs);
      const delta = target - run.origin;
      if (run.origin == null || Math.abs(delta) > periodMs / 2) run.origin = run.motion.startTime = target;
      else if (Math.abs(delta) > 20) {
        run.origin += Math.sign(delta) * 3;
        run.motion.startTime = run.origin;
      }
      return true;
    } catch {
      return stop();
    }
  }

  return { sync, stop, destroy() { stop(); marker.remove(); } };
}
