// One compositor layer changes cells exactly on the audio grid. A missed
// animation frame must never queue a glide through the intervening beats.
export function animateBeats(marker, points, periodMs, { start = points[0].at, repeat = false, countIn = false } = {}) {
  const duration = points.at(-1).end - start;
  const width = Math.max(1, Math.round(points[0].width));
  const height = Math.max(1, Math.round(points[0].height * 1.55));
  const frames = points.map(({at, x, y, width:w, height:h}) => {
    const size = h * 1.55;
    const transform = `translate3d(${x-w/2}px,${y-size/2}px,0) scale(${w/width},${size/height})`;
    return { offset:Math.max(0,at-start) / duration, transform, easing:'step-end', opacity:1 };
  });
  frames.push({ offset:1, transform:frames.at(-1).transform, opacity:1 });
  marker.style.width = width + 'px';
  marker.style.height = height + 'px';
  return marker.animate(frames, {
    duration:duration * periodMs, iterations:repeat ? Infinity : 1, fill:countIn ? 'forwards' : 'both',
  });
}

// Ignore frame noise, ease small output latency changes and re-anchor on seek.
export function syncBeatOrigin(run, target, periodMs) {
  const delta = target - run.origin;
  if (run.origin == null || Math.abs(delta) > periodMs / 2) run.origin = run.motion.startTime = target;
  else if (Math.abs(delta) > 20) {
    run.origin += Math.sign(delta) * 3;
    run.motion.startTime = run.origin;
  }
}

// The track is attached to the music, so turns, zoom and scrolling carry
// every rectangle with its notes. Repeat visits share a single printed cell.
export function createBeatGuide(parent, points, {className = ''} = {}) {
  const track = document.createElement('div');
  track.className = 'beat-track';
  track.setAttribute('aria-hidden','true');
  track.hidden = true;
  const printed = new Set();
  for (const {x, y, width, height, downbeat} of points) {
    const key = x + ',' + y;
    if (printed.has(key)) continue;
    printed.add(key);
    const cell = document.createElement('i');
    cell.className = 'beat-cell';
    if (downbeat) cell.setAttribute('data-beat','1');
    cell.style.cssText = `left:${x-width/2}px;top:${y-height/2}px;width:${width}px;height:${height}px`;
    track.appendChild(cell);
  }
  parent.appendChild(track);
  const marker = document.createElement('div');
  marker.className = ('beat-highlight ' + className).trim();
  marker.setAttribute('aria-hidden','true');
  marker.hidden = true;
  parent.appendChild(marker);
  let run, current, canAnimate = !!marker.animate;

  function stop() {
    run?.motion.cancel();
    run = current = null;
  }
  function clear() {
    stop();
    track.hidden = marker.hidden = true;
  }
  function show(beat, periodMs, start = points[0]?.at, sampledAt = performance.now()) {
    if (!points.length || beat >= points.at(-1).end) return clear();
    if (track.hidden) track.hidden = false;
    if (run && (run.periodMs !== periodMs || run.start !== start)) stop();
    if (periodMs && canAnimate) {
      try {
        if (!run) {
          const remaining = points.filter(p => p.end > start);
          marker.style.opacity = '0';
          marker.hidden = false;
          const motion = animateBeats(marker, remaining, periodMs, {start, countIn:true});
          run = {motion, periodMs, start};
          current = null;
        }
        // Layout and animation creation can take several frames on a WebView.
        // Keep the time of the audio sample that supplied this beat.
        syncBeatOrigin(run, sampledAt - (beat - start) * periodMs, periodMs);
        return;
      } catch {
        stop();
        canAnimate = false;
      }
    }
    // Untimed practice, pause and WebViews without Web Animations.
    const point = beat < start ? null : points.find(p => beat >= p.at && beat < p.end);
    if (!point) { marker.hidden = true; current = null; return; }
    if (current === point) return;
    current = point;
    const {x, y, width, height} = point;
    const size = height * 1.55;
    Object.assign(marker.style, {
      width:width+'px', height:size+'px', opacity:'1',
      transform:`translate3d(${x-width/2}px,${y-size/2}px,0)`,
    });
    marker.hidden = false;
  }
  return { show, clear };
}
