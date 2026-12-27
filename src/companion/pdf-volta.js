// A one-bar first ending sits above a closing repeat. Modern brackets have
// vertical hooks. Older editions use a shallow arch over a centred numeral.
export function firstEnding({ ink, width }, { top, space }, left, right) {
  const start = Math.ceil(left), end = Math.floor(right);
  const span = end - start;
  const until = Math.floor(top - .7 * space);
  const at = (x, y) => ink[y * width + x];

  function down(x, y) {
    let length = 0;
    for (; length < 2.5 * space; length++) {
      if (!at(x, y + length) && !at(x - 1, y + length) && !at(x + 1, y + length)) break;
    }
    return length > .88 * space && length < 2.5 * space;
  }

  // Look for a detached, narrow 1 below the line. A slur alone, or a beam
  // with note stems continuing straight down, is insufficient.
  function numeral(a, b, y) {
    for (let x = a; x < b; x++) {
      let row = y;
      while (row < until && at(x, row)) row++;
      const gap = row;
      while (row < until && !at(x, row)) row++;
      if (row - gap < .18 * space || row - y > 1.65 * space) continue;
      const first = row;
      while (row < top && at(x, row)) row++;
      if (row - first < .85 * space || row - first > 2.25 * space) continue;
      const radius = Math.ceil(.55 * space);
      let clear = 0;
      for (let j = first; j < row; j++) if (!at(x - radius, j) && !at(x + radius, j)) clear++;
      if (clear > .72 * (row - first)) return true;
    }
    return false;
  }

  for (let y = Math.max(0, Math.ceil(top - 8 * space)); y < until; y++) {
    for (let x = start; x < end; x++) {
      if (!at(x, y)) continue;
      const a = x;
      while (x < end && at(x, y)) x++;
      const b = x - 1;
      if (b - a < Math.max(3 * space, span * .4) || a > start + .4 * span || b < end - .32 * span) continue;
      const middle = Math.round((a + b) / 2);
      if (b - a > .76 * span && !at(middle, y - 1) && !at(middle, y + Math.ceil(.38 * space))
          && down(a, y) && down(b, y)) return true;
      if (numeral(a + Math.ceil(.4 * space), b, y)) return true;
    }
  }
  return false;
}
