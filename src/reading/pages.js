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

export function paginateScore(container, score, height, controls, anchor = 0, {before=false, after=false, preview=false} = {}) {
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
  let index = -1;
  function show(i) {
    if (i === index || !pages[i]) return false;
    index = i;
    const page = pages[index];
    // Clip the SVG, leaving the full engraving and cursor in place. Keep
    // controls stationary on a short final page and after every page turn.
    sheet.style.marginBlock = '0';
    sheet.style.transformOrigin = 'center top';
    sheet.style.transform = `scale(${scale}) translateY(-${page.offset}px)`;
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
  return { showBar, turn: delta => show(index + delta), get anchor() { return pages[index].first; } };
}
