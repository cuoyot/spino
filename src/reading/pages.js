// Preserve the bar under the reader's eyes across reflows. Pages always
// start on a system boundary, even when the last one is only partly full.
export function scorePages(rows, rowHeight, available) {
  const capacity = Math.max(1, Math.floor(available / rowHeight));
  const pages = [];
  for (let i = 0; i < rows.length; i += capacity) {
    const end = Math.min(rows.length, i + capacity);
    pages.push({
      first: rows[i].first, last: rows[end - 1].first + rows[end - 1].count - 1,
      offset: i * rowHeight, height: (end - i) * rowHeight,
    });
  }
  return pages;
}

// Schedule each system from the performance timeline, including returns.
// When there is room, retain the current system and bring the next one into
// view as soon as the reader reaches the bottom line of the visible music.
export function playbackTurns(visits, rowCount, capacity) {
  const turns = [{ beat:0, first:0 }];
  let first = 0, prior;
  for (const { row, start } of visits) {
    if (row === prior) continue;
    prior = row;
    if (row >= first && row < first + capacity - 1) continue;
    const next = Math.min(row, Math.max(0, rowCount - capacity));
    if (next === first) continue;
    const overlap = row === first + capacity - 1 && capacity > 1;
    turns.push({ beat:start, first:next, overlap });
    first = next;
  }
  return turns;
}

// The same audio origin drives the cursor and sheet. Scheduling all page
// changes up front keeps a busy UI thread from holding up a downbeat.
function scheduleTurns(sheet, score, capacity) {
  const turns = playbackTurns(score.visits, score.rows.length, capacity);
  const end = score.visits.at(-1).end;
  const transform = first => 'translate3d(0,' + (-first * score.rowHeight) + 'px,0)';
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let motion, origin, last = -1;
  function follow(beat, quarterMs) {
    if (!sheet.animate) {
      const first = turns.findLast(t => t.beat <= beat)?.first ?? 0;
      if (first !== last) sheet.style.transform = transform(first);
      last = first;
      return;
    }
    const target = performance.now() - beat * quarterMs;
    if (!motion) {
      const frames = [];
      const add = (time, first) => frames.push({ offset:time/end, transform:transform(first) });
      turns.forEach(({ beat, first, overlap }, i) => {
        if (i) add(beat, turns[i-1].first);
        const travel = overlap && !reduced ? Math.min(.5, 280/quarterMs) : 0;
        add(beat + travel, first);
      });
      add(end, turns.at(-1).first);
      motion = sheet.animate(frames, { duration:end*quarterMs, fill:'both', easing:'linear' });
      motion.startTime = origin = target;
    } else if (Math.abs(target-origin) > 20) {
      origin += Math.max(-3,Math.min(3,target-origin));
      motion.startTime = origin;
    }
  }
  return { follow, stop:() => motion?.cancel() };
}

export function paginateScore(container, score, height, controls, anchor = 0, {before=false, after=false, preview=false, running=false} = {}) {
  const pages = scorePages(score.rows, score.rowHeight, height);
  const previous = controls.querySelector('[data-rp=previousPage]');
  const next = controls.querySelector('[data-rp=nextPage]');
  const count = controls.querySelector('output');
  const sheet = container.firstElementChild;
  controls.hidden = pages.length < 2 && !before && !after;
  count.hidden = pages.length < 2;
  // Only a preview may scale down a single tall system. Active notation keeps
  // its selected size and page boundaries always remain on complete systems.
  const scale = preview ? Math.min(1, Math.max(96,height) / score.rowHeight) : 1;
  const turns = running && pages.length>1 ? scheduleTurns(sheet,score,Math.round(pages[0].height/score.rowHeight)) : null;
  let index = -1;
  function show(i) {
    if (i === index || !pages[i]) return false;
    index = i;
    const page = pages[index];
    // Clip the SVG, leaving the full engraving and cursor in place. Keep
    // controls stationary on a short final page and after every page turn.
    sheet.style.marginBlock = '0';
    sheet.style.transformOrigin = 'center top';
    if (!turns) sheet.style.transform = `scale(${scale}) translateY(-${page.offset}px)`;
    container.style.height = Math.ceil(pages[0].height * scale) + 'px';
    container.scrollLeft = 0;
    previous.disabled = !index && !before;
    next.disabled = index === pages.length - 1 && !after;
    count.textContent = `${index + 1} / ${pages.length}`;
    return true;
  }
  function showBar(bar) {
    show(pages.findIndex(page => page.first <= bar && page.last >= bar));
  }
  showBar(anchor);
  if (index === -1) show(0);
  return { ...turns, showBar, turn: delta => show(index + delta), get anchor() { return pages[index].first; } };
}
