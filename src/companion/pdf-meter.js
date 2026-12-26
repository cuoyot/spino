// Each 8 x 8 sketch covers two staff spaces and measures the dark fraction
// of each cell, omitting staff lines. Some editions use plain text figures.
const occupancy = shape => Array.from(shape.replaceAll(' ', ''), pixel => '.-+#'.indexOf(pixel) / 3);
// The first ten entries represent digits, followed by common time.
const shapes = [
  '..++++.. .##..##. +#+..+#+ ##+..+## ##+..+## +#+..+#+ -##..##. .-++++..',
  '..-###-. .-####-. -++###-. ---###-. ..-###-. ..-###-. ..-###+. .-+####-',
  '.+++++-. +#+.-##- +++..##+ .--.+#+- ..-++-.. .+++-..- +######+ +--+##+.',
  '.+++++-. +#+.-##- -++.-##- ..-+#+-. ...-+#+- +#+..### ###.-##+ -+++#+-.',
  '..-##+.. ..-##--. ..+#-++. .-#-+#+. -+-.##+. ++-+##+- ...-##+. ...+###-',
  '-##++##- -++#++-. +----... ----+#+. .--..##+ +#+-.### +#+.-##- .+++#+-.',
  '..++-++. .+#-.##- +#+..++. ##+-++-. ###-.##+ +##..+## .##-.+#+ ..++-#+.',
  '++##+-.+ #++###++ +..-++#- ....-++. ...-##-. ..-##+.. ..+##-.. .-###-..',
  '.-+-++-. +#-..-#- +##+--#- -#####+. -+-+###+ #-..-+## ++...+#+ .+++++-.',
  '.+#-++.. +#+.-#+. ##+..##+ -##.-### .-++-### .+-..##+ -##--#+. .++-++..',
  '..++---. .++..+#- +#-.-+#+ ##-..--. ##-..... +#-....+ .#+...-- ..++---.',
].map(occupancy);
const variants = {
  2: occupancy('.+####+. --..+##. ....-##. ....+#-. ..-#-..- .-#+++++ +######- ........'),
  3: occupancy('.######+ --..+##+ ...-+#+. ..+####+ .....-## ---...#+ ###+.++. -+#++-..'),
  4: occupancy('....+##. ...++##. ..+-+##. .+-.+##. #######+ ++++##++ ....###. ....---.'),
  10: occupancy('.##+-.++ +##--+## ###--+#+ ###--..- ###--... +##--..+ -##--.-+ .-++-++.'),
};
// In narrow engravings an eight with upright loops can resemble a three
// where the middle stroke meets a staff line. Only the denominator rules out 3.
const denominatorVariants = {
  ...variants,
  8: occupancy('.-+##+-. .##++##. +##..##+ -##++##- -##++##- ###..### +##..##+ .+####+.'),
};

function readStaff({ width, ink }, { left, right, top, space }, bars) {
  const start = Math.max(0, Math.round(left)), end = Math.min(width, Math.round(right));
  // Extract the four gaps between the five lines, keeping the scale relative
  // to this staff so that headers, annotations and staff size don't affect it.
  const rows = [], columns = new Uint16Array(width);
  for (let gap = 0; gap < 4; gap++) {
    const low = top + gap * space, high = low + space;
    for (let y = Math.ceil(low + .1 * space); y <= Math.floor(high - .1 * space); y++) {
      const offset = y * width;
      let count = 0, run = 0, longest = 0;
      for (let x = start; x < end; x++) {
        if (ink[offset + x]) { count++; longest = Math.max(longest, ++run); }
        else run = 0;
      }
      // Deskewing can leave fragments of a staff line connecting the key
      // and meter. Ignore long, dense runs only at the edge of a gap.
      const fringe = Math.min(y - low, high - y) < .17 * space && longest > 3 * space;
      if (count > (end - start) * (fringe ? .25 : .5)) continue;
      for (let x = start; x < end; x++) columns[x] += ink[offset + x];
      rows.push({ offset, gap, bin: Math.floor((y - low) / space * 4) });
    }
  }

  const bands = [0, 1, 2].map(line => {
    const samples = rows.filter(({ gap }) => gap === line || gap === line + 1);
    const density = x => samples.reduce((sum, { offset }) => sum + ink[offset + x], 0);
    return { samples, density };
  });

  function match(a, b, line, allowed) {
    const { samples, density } = bands[line];
    while (a < b && density(a) < .08 * space) a++;
    while (a < b && density(b - 1) < .08 * space) b--;
    const size = (b - a) / space;
    if (size < .7 || size > 2.25) return { error: 1 };
    const cells = new Float32Array(64), counts = new Uint16Array(64);
    for (const { offset, gap, bin } of samples) {
      const base = (4 * (gap - line) + bin) * 8;
      for (let x = a; x < b; x++) {
        const i = base + Math.floor(8 * (x - a + .5) / (b - a));
        cells[i] += ink[offset + x];
        counts[i]++;
      }
    }
    let used = 0;
    for (let i = 0; i < 64; i++) if (counts[i]) { cells[i] /= counts[i]; used++; }
    function distance(shape) {
      let sum = 0;
      for (let i = 0; i < 64; i++) if (counts[i]) sum += (cells[i] - shape[i]) ** 2;
      return sum / used;
    }
    let best = { error: 1 };
    const alternatives = line === 2 ? denominatorVariants : variants;
    for (const digit of allowed) {
      const difference = Math.min(distance(shapes[digit]), alternatives[digit] ? distance(alternatives[digit]) : 1);
      const error = difference + .07 * (size - (digit === 1 ? 1.15 : 1.6)) ** 2;
      if (error < best.error) best = { error, digit, x: (a + b) / 2 };
    }
    return best;
  }

  function readNumber(a, b, line) {
    // Both rows are centered independently. A double-digit numerator can
    // span twice the width of the denominator, as in 12/8.
    const single = match(a, b, line, line ? [2, 4, 8] : [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    if (b - a < 1.8 * space || single.error < .08) return single;
    let best = single;
    for (const fraction of [.42, .5]) {
      const split = Math.round(a + (b - a) * fraction);
      const first = match(a, split, line, [1]);
      if (first.error >= best.error) continue;
      const second = match(split, b, line, line ? [6] : [0, 1, 2, 3, 4, 5, 6]);
      const error = Math.max(first.error, second.error);
      if (error < best.error) best = { error, digit: 10 + second.digit, x: (a + b) / 2 };
    }
    return best;
  }

  // Music fonts can start a meter a fraction of a space after the bar.
  // Remove only the columns of the barline before grouping nearby ink.
  for (const bar of bars) {
    for (let x = Math.ceil(bar - .25 * space); x <= bar + .25 * space; x++) {
      if (columns[x] > rows.length * .85) columns[x] = 0;
    }
  }

  const candidates = [];
  for (let x = start; x < end;) {
    if (columns[x] < space * .08) { x++; continue; }
    const a = x;
    let b = x;
    while (x < end && x - b <= .5 * space) {
      if (columns[x] >= space * .08) b = x + 1;
      x++;
    }
    if (b - a < space || b - a > space * 4.1) continue;
    const center = (a + b) / 2;
    const bar = bars.findLastIndex(leftEdge => leftEdge < center);
    if (bar < 0 || (center - bars[bar] > (bar ? 9 : 20) * space && end - b > space)) continue;
    // Numeric signs span all four spaces. Common time occupies the center
    // two and cut time adds a vertical stroke extending beyond both.
    const common = match(a, b, 1, [10]);
    const above = readNumber(a, b, 0), below = readNumber(a, b, 2);
    const error = (above.error + below.error) / 2;
    if (error < .115 && Math.max(above.error, below.error) < .155 && Math.abs(above.x - below.x) < .35 * space) {
      candidates.push({ x: center, right: b, numerator: above.digit, denominator: below.digit, error });
    } else if (common.error < .115) {
      let outerInk = 0;
      for (const { offset, gap } of rows) if (gap === 0 || gap === 3) {
        for (let i = a; i < b; i++) outerInk += ink[offset + i];
      }
      if (outerInk > .4 * space ** 2) continue;
      const vertical = Math.max(...columns.subarray(Math.round(center - .22 * space), Math.round(center + .22 * space)));
      const unit = vertical > rows.length * .58 ? 2 : 4;
      candidates.push({ x: center, right: b, numerator: unit, denominator: unit, error: common.error });
    }
  }
  return candidates;
}

export function detectMeters(image, { staves, bars }) {
  const matches = staves.flatMap(staff => readStaff(image, staff, bars));
  // Retain the clearer of the two impressions on a grand staff.
  const result = [];
  for (const { x, right, numerator, denominator } of matches.sort((a, b) => a.error - b.error)) {
    if (result.every(item => Math.abs(item.x - x) > staves[0].space)) result.push({ x, right, numerator, denominator });
  }
  return result.sort((a, b) => a.x - b.x);
}
