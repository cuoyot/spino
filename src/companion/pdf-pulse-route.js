import { frameBeats } from './pdf-pulse-map.js';

// Keep one set of rectangles for the printed score. Only the clock's
// itinerary revisits them. A return copies written beats once, never other
// returns, even if an opening sign is missing or pages arrive mid-playback.
export function pulseRoute(frames, selected, resumeReturn = false) {
  const queue = [], section = [];
  let next = 0, started = false;
  function visit(entry, replay = false) {
    if (entry.point === selected && replay === resumeReturn) started = true;
    if (started) queue.push(replay ? { ...entry, replay } : entry);
  }
  function extend(pages) {
    while (next < frames.length && frames[next].page <= pages.length) {
      const frame = frames[next++];
      for (const point of frameBeats(pages[frame.page - 1].beats, frame.section)) {
        const entry = { point, frame };
        if (point.repeatStart) section.length = 0;
        visit(entry);
        // After the second ending, an implicit repeat begins with the
        // next measure. The first ending belongs only to the first pass.
        if (!point.ending) section.push(entry);
        if (point.repeatEnd) {
          for (const prior of section) visit(prior, true);
          section.length = 0;
        }
      }
    }
  }
  return { queue, extend };
}

export function loopBar(frame, visible, selected) {
  const points = visible.filter(p => p.index === selected.index);
  const pivot = points.indexOf(selected);
  return points.slice(pivot).concat(points.slice(0, pivot)).map(point => ({ point, frame }));
}
