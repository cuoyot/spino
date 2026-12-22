import { formatSessionDuration } from './progress-duration.js';

// Catalogue order is the tie-breaker for new designs. Stable IDs are stored per pianist.
const names = {
  nina: ['Nina Simone'],
  evans: ['Bill Evans'],
  bach: ['Baroque · Bach', 'Barroco · Bach', 'Barroc · Bach', 'Barock · Bach', 'Barokk · Bach'],
  mozart: ['Classical · Mozart', 'Clasicismo · Mozart', 'Classicisme · Mozart', 'Klassik · Mozart', 'Klasszicizmus · Mozart'],
  chopin: ['Romantic · Chopin', 'Romanticismo · Chopin', 'Romanticisme · Chopin', 'Romantik · Chopin', 'Romantika · Chopin'],
  oleo: ['Impressionism', 'Impresionismo', 'Impressionisme', 'Impressionismus', 'Impresszionizmus'],
  modernismo: ['Art Nouveau', 'Modernismo', 'Modernisme', 'Jugendstil', 'Szecesszió'],
  cubismo: ['Cubism', 'Cubismo', 'Cubisme', 'Kubismus', 'Kubizmus'],
  recortes: ['Cutouts', 'Recortes', 'Retalls', 'Scherenschnitt', 'Papírkivágás'],
  jazz: ['Jazz club', 'Club de jazz', 'Club de jazz', 'Jazzclub', 'Jazzklub'],
  zurich: ['Zurich', 'Zúrich', 'Zuric', 'Zürich', 'Zürich'],
  festival: ['Festival 67', 'Festival 67', 'Festival 67', 'Festival 67', 'Fesztivál 67'],
  vinilo: ['Vinyl', 'Vinilo', 'Vinil', 'Vinyl', 'Bakelit'],
  synth: ['Synth 84'],
  pop: ['Pop 88'],
  grunge: ['Grunge 93'],
  rave: ['Rave 96'],
  cromo: ['Chrome 2000', 'Cromo 2000', 'Crom 2000', 'Chrom 2000', 'Króm 2000'],
  lofi: ['Lo-fi'],
  pulso: ['Pulse', 'Pulso', 'Pols', 'Puls', 'Pulzus'],
};
export function coverNames(lang) {
  const language = ['en', 'es', 'ca', 'de', 'hu'].indexOf(lang);
  return Object.fromEntries(Object.entries(names).map(([id, labels]) => [id, labels[language] || labels[0]]));
}

const artwork = new Map(),
  pending = new Map();
const plates = new Set([
  'nina',
  'evans',
  'bach',
  'mozart',
  'chopin',
  'oleo',
  'litografia',
  'cubismo',
  'collage',
  'jazz',
  'grunge',
  'cromo',
  'lofi',
]);
export async function loadArt(style) {
  if (!Object.hasOwn(names, style)) return false;
  const name = { modernismo: 'litografia', recortes: 'collage' }[style] || style;
  if (!plates.has(name) || artwork.has(name)) return true;
  if (pending.has(name)) return pending.get(name);
  const image = new Image();
  image.src = new URL(`./social-covers/${name}.webp`, import.meta.url).href;
  const decoded = image
    .decode()
    .then(() => {
      if (pending.get(name) !== decoded) return false;
      artwork.set(name, image);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      if (pending.get(name) === decoded) pending.delete(name);
    });
  pending.set(name, decoded);
  return decoded;
}

// Drop decoded bitmaps on close even if a gallery request is still in flight.
export function releaseArt() {
  pending.clear();
  artwork.clear();
}

function splitHeading(title) {
  const text = title.toUpperCase();
  const spaces = [...text.matchAll(/ /g)].map((match) => match.index);
  if (!spaces.length) return text === 'ZONGORAGYAKORLÁSOM' ? ['ZONGORA-', 'GYAKORLÁSOM'] : [text, ''];
  const nearest = spaces.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0];
  return [text.slice(0, nearest), text.slice(nearest + 1)];
}

// Preview, carousel thumbnails and the exported JPEG use the same normalized frame.
// Only model fields approved for a shared cover enter the drawing routines.
export function paintCover(canvas, style, s, picture = null, offset = { x: 0, y: 0, zoom: 1 }, above = false) {
  const W = 1080,
    H = { square: 1080, post: 1350, story: 1920 }[s.ratio],
    story = H === 1920,
    sq = H === 1080;
  const c = canvas.getContext('2d'),
    scale = canvas.width / W;
  if (canvas.height !== Math.round(H * scale)) canvas.height = Math.round(H * scale);
  const { model } = s,
    { title, series = [], daysLabel, sessionsLabel } = model;
  const progress = model.source === 'progress',
    top = above && !!picture;
  const piece = typeof s.piece === 'string' && model.pieces?.includes(s.piece) ? s.piece : '';
  const work = !progress && !!piece;
  const sub = progress && daysLabel && sessionsLabel ? daysLabel + '  ·  ' + sessionsLabel : model.sub;
  const date = (progress ? s.dates : s.day) ? model.date : '';
  const filter = progress ? model.scope || '' : '';
  const scope = filter && piece && model.pieceLabel ? filter.replace(model.pieceLabel, () => piece) : filter;
  const days = series.map((point) => point.label),
    values = series.map((point) => point.ms);
  const peak = Math.max(0, ...values),
    bars = progress && s.chart && peak > 0;
  const words = formatSessionDuration(model.elapsedMs).split(' ');
  if (words[1] === 'hr' && ['es', 'ca'].includes(model.language)) words[1] = 'h';
  c.save();
  c.scale(scale, scale);
  const serif = 'Georgia, "Times New Roman", serif',
    classic = '"Baskerville", Georgia, serif',
    sans = '"Helvetica Neue", Arial, sans-serif',
    fat = '"Arial Black", "Helvetica Neue", sans-serif';
  let seed = 68;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function fill(color, x = 0, y = 0, w = W, h = H) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function segment(x, y, u, v, col, width = 2) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function disc(x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function grad(y, h, stops) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    stops.forEach(([n, color]) => g.addColorStop(n, color));
    return g;
  }
  function path(d, col) {
    c.fillStyle = col;
    c.fill(new Path2D(d));
  }
  // Fit titles by measurement using the current platform's actual font. Preserve case.
  function fittingPrefix(text, max, suffix) {
    const glyphs = Array.from(text);
    let lo = 0,
      hi = glyphs.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (c.measureText(glyphs.slice(0, mid).join('') + suffix).width <= max) lo = mid;
      else hi = mid - 1;
    }
    return glyphs.slice(0, lo).join('');
  }
  function draw(str, x, y, size, color, face = sans, weight = '500', align = 'center', max = 900, spacing = 0) {
    if (!str) return;
    c.save();
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    if ('letterSpacing' in c) c.letterSpacing = spacing + 'px';
    c.font = weight + ' ' + size + 'px ' + face;
    const measured = c.measureText(str).width;
    if (measured > max) {
      const fit = Math.floor((size * max) / measured);
      if ('letterSpacing' in c) c.letterSpacing = '0px';
      if (work && str === piece && fit < 35) {
        const height = Math.min(34, Math.round(size * 0.56));
        c.font = weight + ' ' + height + 'px ' + face;
        const prefix = fittingPrefix(str, max, '');
        const boundary = prefix.lastIndexOf(' ');
        const first = boundary > prefix.length * 0.62 ? prefix.slice(0, boundary) : prefix;
        c.fillText(first, x, y - height * 0.8, max);
        str = str.slice(first.length).trimStart();
        y += height * 0.25;
      } else c.font = weight + ' ' + Math.max(Math.min(size, 28), fit) + 'px ' + face;
      if (c.measureText(str).width > max) str = fittingPrefix(str, max, '…').trimEnd() + '…';
    }
    c.fillText(str, x, y, max);
    c.restore();
  }
  function timer(x, y, size, color, face = sans, weight = '600', align = 'center', max = 890, unit = color) {
    const spans = words.map((word, i) => {
      const sm = i % 2,
        fs = sm ? size * 0.41 : size;
      const font = (sm ? '500' : weight) + ' ' + fs + 'px ' + face;
      c.font = font;
      return { word, font, width: c.measureText(word).width, sm };
    });
    let total = 0;
    spans.forEach(({ width, sm }, i) => {
      total += width + (i ? (sm ? 0.045 : 0.17) * size : 0);
    });
    const k = Math.min(1, max / total);
    c.save();
    c.translate(x - (align === 'center' ? (total * k) / 2 : 0), y);
    c.scale(k, k);
    let at = 0;
    spans.forEach(({ word, font, width, sm }, i) => {
      if (i) at += size * (sm ? 0.045 : 0.17);
      c.font = font;
      c.fillStyle = sm ? unit : color;
      c.textAlign = 'left';
      c.fillText(word, at, 0);
      at += width;
    });
    c.restore();
  }
  function chart(x, y, w, h, col, ink, kind = 'bar') {
    if (!bars) return;
    const d = w / values.length;
    values.forEach((v, i) => {
      const cx = x + d * (i + 0.5),
        n = (h * v) / peak;
      if (kind === 'bulb') {
        segment(cx, y, cx, y - n, col, 4);
        disc(cx, y - n, v ? 13 : 5, col);
      } else if (kind === 'pulse') {
        c.beginPath();
        c.roundRect(cx - d * 0.345, y - Math.max(n, 8), d * 0.69, Math.max(n, 8), Math.min(38, Math.max(n, 8) / 2));
        c.fillStyle = v === peak ? '#e5fe65' : v ? col : '#77738d';
        c.fill();
      } else if (v) {
        const bw = d * (kind === 'thin' ? 0.2 : kind === 'block' ? 0.68 : 0.41);
        c.beginPath();
        c.roundRect(cx - bw / 2, y - n, bw, n, kind === 'block' ? 0 : Math.min(bw * 0.5, 9));
        c.fillStyle = col;
        c.fill();
      } else {
        c.save();
        c.globalAlpha = 0.5;
        segment(cx - 10, y - 2, cx + 10, y - 2, ink, 4);
        c.restore();
      }
      draw(days[i], cx, y + 49, 34, ink, sans, '500', 'center', d - 5);
    });
  }
  function footer(y, col, x = 540, w = 860, left = false) {
    const loc = left ? 'left' : 'center';
    if (scope) {
      // A filter must stay visible when dates, the piece title or the signature are hidden.
      draw(scope, x, date || s.brand ? y - 10 : y, 36, col, sans, '500', loc, w);
      y += 28;
    }
    if (!date && !s.brand) return;
    if (!s.brand || !date) {
      draw(date || 'SPino', x, y, scope ? 33 : 39, col, date ? sans : classic, date ? '500' : 'bold', loc, w);
      return;
    }
    const l = left ? x : x - w / 2;
    draw(date, l, y, scope ? 32 : 38, col, sans, '500', 'left', w - 168);
    draw('SPino', l + w, y, scope ? 34 : 44, col, classic, 'bold', 'right', 148);
  }
  function paperGrain(amount) {
    if (canvas.width < 300) return;
    c.save();
    c.globalAlpha = amount;
    for (let i = 0; i < 14500; i++) fill(i % 2 ? '#000000' : '#ffffff', rand() * W, rand() * H, 1 + rand() * 2, 1.3 + rand());
    c.restore();
  }
  function photo(x, y, w, h) {
    const iw = picture.naturalWidth || picture.width,
      ih = picture.naturalHeight || picture.height;
    const scale = Math.max(w / iw, h / ih) * offset.zoom;
    const maxX = Math.max(0, (iw * scale - w) / 2),
      maxY = Math.max(0, (ih * scale - h) / 2);
    const dx = Math.min(maxX, Math.max(-maxX, offset.x * W));
    const dy = Math.min(maxY, Math.max(-maxY, offset.y * H));
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.drawImage(picture, x + (w - iw * scale) / 2 + dx, y + (h - ih * scale) / 2 + dy, iw * scale, ih * scale);
    c.restore();
    return { x: maxX / W, y: maxY / H };
  }
  let limits = { x: 0, y: 0 };
  // A filter caption uses a second footer row. Keep artwork clear of it in top-aligned layouts.
  const margin = scope && (date || s.brand) ? 30 : 0;
  const tail = !!(date || s.brand || scope),
    bottom = H - (story ? 154 : 72),
    head = story ? 254 : 82;
  function area(height) {
    return top ? head : bottom - height;
  }
  function shaded(start, end, color) {
    limits = photo(0, 0, W, H);
    const edge = top ? end + margin : start;
    const range = Math.min(400, Math.max(180, H * 0.27));
    const g = c.createLinearGradient(0, edge + (top ? range : -range), 0, top ? 0 : H);
    g.addColorStop(0, color + '00');
    g.addColorStop(range / (range + (top ? edge : H - edge)), color + 'ac');
    g.addColorStop(1, color + 'ed');
    fill(g);
  }
  function pulse() {
    const ink = '#161425',
      lime = '#e5fe65',
      lav = '#b9a2ff',
      white = '#fffcf2';
    fill(ink);
    const h = (bars ? (picture ? 571 : 680) : work ? 436 : 327) + (tail ? 85 : 0) + (sq ? 0 : 46),
      y = picture ? area(h) : head + 12,
      end = picture ? y + h : bottom;
    const bandA = top ? end + margin + 35 : 0,
      bandB = top ? H : y - 30;
    if (picture) limits = photo(0, bandA, W, bandB - bandA);
    draw(title.toUpperCase(), 80, y + 31, 41, lime, sans, '700', 'left', 782, 2.6);
    for (let i = 0; i < 4; i++) {
      const x = 889 + 29 * i;
      segment(x, y + 31, x + 19, y - 2, i === 3 ? lime : lav, 13);
    }
    const ty = y + (sq ? 226 : 263),
      bottomY = end - (tail ? 96 : 0);
    timer(76, ty, sq ? 214 : 251, white, fat, '900', 'left', 923, lime);
    draw(sub, 84, ty + 78, 56, white, sans, '500', 'left');
    if (bars) {
      chart(66, bottomY - 54, 948, Math.max(108, bottomY - ty - 177), lav, white, 'pulse');
    } else {
      if (work) draw(piece, 82, bottomY - 18, 86, lav, sans, '700', 'left', 902);
      const topY = ty + 130,
        low = bottomY - (work ? 150 : 28);
      if (low > topY + 35) {
        for (let i = 0; i < 13; i++) {
          const a = i / 12,
            m = (low + topY) / 2;
          c.beginPath();
          c.moveTo(80, topY + (low - topY) * a);
          c.bezierCurveTo(395, topY, 668, low, 1000, low - (low - topY) * a);
          c.lineWidth = i === 6 ? 12 : 5;
          c.strokeStyle = i === 6 ? lime : lav;
          c.stroke();
        }
      }
    }
    if (tail) {
      segment(79, end - 61, 1001, end - 61, '#635e76', 2);
      footer(end, white, 80, 916, true);
    }
  }
  function vinyl() {
    const ink = '#211d1a',
      cream = '#fff5dd',
      red = '#e25135';
    const h = (bars ? 474 : work ? 355 : 284) + (tail ? 80 : 0) + (sq ? 0 : 57),
      y = area(h),
      end = y + h;
    fill('#ffb17a');
    const a = top ? end + margin + 50 : 0,
      b = top ? H : y - 46,
      hi = b - a;
    c.save();
    c.beginPath();
    c.rect(0, a, W, hi);
    c.clip();
    fill(red, 0, a, W, hi);
    const r = Math.max(333, hi * 0.57),
      x = picture ? 831 : 676,
      mid = a + hi * 0.64;
    disc(x, mid, r, ink);
    for (let j = 1; j < r * 0.62; j += 6) {
      c.beginPath();
      c.arc(x, mid, r - j, 0, Math.PI * 2);
      c.strokeStyle = j % 4 === 1 ? '#67645c' : '#3e3a32';
      c.lineWidth = 1.6;
      c.stroke();
    }
    for (const t of [0.6, 3.75]) {
      c.fillStyle = '#fff6e416';
      c.beginPath();
      c.moveTo(x, mid);
      c.arc(x, mid, r - 5, t, t + 0.37);
      c.closePath();
      c.fill();
    }
    disc(x, mid, r * 0.325, '#fbd287');
    disc(x, mid, r * 0.22, red);
    disc(x, mid, 16, ink);
    if (picture) {
      const size = Math.min(hi * 0.9, 715),
        cx = Math.max(73, (W - size) * 0.34),
        cy = a + (hi - size) * 0.5;
      c.shadowColor = '#160d0a60';
      c.shadowBlur = 24;
      fill(cream, cx - 11, cy - 11, size + 22, size + 22);
      c.shadowBlur = 0;
      limits = photo(cx, cy, size, size);
    } else {
      c.strokeStyle = cream;
      c.lineWidth = 6;
      for (let j = 0; j < 5; j++) {
        c.beginPath();
        c.moveTo(-44, a + hi * 0.41 + 32 * j);
        c.bezierCurveTo(102, a + hi * 0.09 + 32 * j, 135, a + hi * 0.76 + 32 * j, 377, a + hi * 0.2 + 32 * j);
        c.stroke();
      }
    }
    c.restore();
    paperGrain(0.065);
    const base = top ? 0 : b;
    fill(cream, 0, base, W, top ? a : H - b);
    draw(title, 77, y + 48, 65, ink, sans, '700', 'left', 918);
    timer(72, y + (sq ? 206 : 242), sq ? 174 : 199, ink, sans, '700', 'left', 913, red);
    draw(sub, 78, y + (sq ? 274 : 321), 51, ink, sans, '500', 'left', 901);
    const floor = end - (tail ? 82 : 0);
    if (bars) chart(64, floor - 51, 947, 105, red, ink, 'block');
    if (work) draw(piece, 76, floor - 4, 56, red, classic, 'italic', 'left');
    if (tail) {
      segment(78, end - 58, 1002, end - 58, '#d1bda0');
      footer(end, ink, 78, 916, true);
    }
  }
  const condensed = '"DIN Condensed", Impact, "Arial Narrow", sans-serif';
  function illustration(name, x, y, w, h, fx = 0.5, fy = 0.5) {
    if (picture) {
      limits = photo(x, y, w, h);
      return;
    }
    const img = artwork.get(name);
    if (!img || !img.width) return;
    const iw = img.naturalWidth || img.width,
      ih = img.naturalHeight || img.height,
      s = Math.max(w / iw, h / ih);
    c.drawImage(img, (iw - w / s) * fx, (ih - h / s) * fy, w / s, h / s, x, y, w, h);
  }
  function windowArea(edge, md = 0) {
    const from = top ? H - edge : 0;
    return { y: from + md, h: edge - md * 2 };
  }
  function border(x, y, w, h, col, thick = 2) {
    c.strokeStyle = col;
    c.lineWidth = thick;
    c.strokeRect(x, y, w, h);
  }
  function painting() {
    const ink = picture ? '#fff4dd' : '#31281e',
      terra = picture ? '#ffdb93' : '#9c3924',
      h = (story ? 474 : sq ? 314 : 361) + (tail ? 78 : 0) + (work ? 64 : 0) + (story && bars ? 117 : 0),
      y = area(h),
      end = y + h;
    const band = top ? end + margin + 42 : y - 46;
    const r = windowArea(top ? H - band : band, 0);
    fill('#fff6e3');
    if (picture) shaded(y, end, '#1e120c');
    else {
      illustration('oleo', 0, r.y, W, r.h, 0.52, 0.52);
      fill(terra, 0, band - 5, W, 10);
    }
    const narrow = bars && !story;
    const capY = y + (story ? 88 : 48);
    draw(work ? piece : title, 73, capY, story ? 100 : sq ? 65 : 76, ink, classic, 'italic', 'left', 922);
    const baseline = y + (story ? 303 : sq ? 206 : 244);
    timer(64, baseline, story ? 245 : sq ? 168 : 205, terra, classic, '400', 'left', narrow ? 564 : 907, terra);
    draw(sub, 76, baseline + (story ? 89 : 76), story ? 58 : 45, ink, sans, '400', 'left', narrow ? 548 : 920);
    const low = end - (tail ? 90 : 0);
    if (bars && story) chart(58, low - 45, 937, 108, terra, ink, 'thin');
    if (narrow) chart(648, baseline + 18, 365, sq ? 105 : 128, terra, ink, 'thin');
    if (tail) {
      segment(76, end - 55, 1004, end - 55, '#98664680', 1.8);
      footer(end, ink, 76, 925, true);
    }
    if (!picture) paperGrain(0.03);
  }
  function ornament(x, y) {
    c.save();
    c.translate(x, y);
    for (const mirror of [-1, 1]) {
      c.save();
      c.scale(mirror, 1);
      const line = new Path2D('M0 0 C56 -40 49 24 76 9 C98 -3 73 -18 69 -6 Q68 -3 76 -3 M93 0 L250 0');
      c.strokeStyle = '#d6a559';
      c.lineWidth = 3;
      c.stroke(line);
      path('M0 0 Q28 -2 39 -19 Q20 -27 0 0', '#e7bc70');
      c.restore();
    }
    path('M0 -15 L8 0 L0 15 L-8 0Z', '#ffe2a1');
    c.restore();
  }
  function floral() {
    const fern = '#103934',
      brass = '#ffcf86',
      shell = '#fff0cb';
    const h = (bars ? 494 : work ? 403 : 319) + (tail ? 71 : 0) + (story ? 105 : sq ? 0 : 71),
      y = area(h),
      end = y + h;
    const cut = top ? end + margin + 52 : y - 62,
      from = top ? cut : 0,
      depth = top ? H - cut : cut;
    fill(fern);
    c.save();
    c.beginPath();
    if (!top) {
      c.moveTo(0, 0);
      c.lineTo(W, 0);
      c.lineTo(W, cut - 63);
      c.bezierCurveTo(873, cut + 49, 742, cut - 14, 540, cut + 29);
      c.bezierCurveTo(338, cut - 14, 207, cut + 49, 0, cut - 63);
    } else {
      c.moveTo(0, H);
      c.lineTo(W, H);
      c.lineTo(W, cut + 63);
      c.quadraticCurveTo(540, cut - 105, 0, cut + 63);
    }
    c.closePath();
    c.clip();
    illustration('litografia', 0, from - (top ? 40 : 0), W, depth + 42, 0.75, 0.32);
    c.lineWidth = 14;
    c.strokeStyle = '#e9b86b';
    c.stroke();
    c.restore();
    border(20, 20, W - 40, H - 40, '#eab670', 3);
    border(30, 30, W - 60, H - 60, '#ecc47b', 1.5);
    for (const i of [1, -1]) {
      c.save();
      c.translate(i === 1 ? 35 : W - 35, top ? 75 : H - 75);
      c.scale(i, top ? -1 : 1);
      const vine = new Path2D('M0 40 Q23 -118 72 -78 C110 -41 26 -41 53 -66 M9 -13 C-15 -134 160 -135 39 -244 M19 -94 Q72 -155 30 -183');
      c.strokeStyle = '#d9aa66';
      c.lineWidth = 3;
      c.stroke(vine);
      c.restore();
    }
    draw(work ? piece : title.toUpperCase(), 540, y + 42, story ? 63 : 53, shell, classic, '500', 'center', 897, 4.7);
    ornament(540, y + 83);
    timer(540, y + (story ? 312 : sq ? 228 : 261), story ? 236 : sq ? 166 : 192, brass, serif, '400', 'center', 800);
    draw(sub, 540, y + (story ? 390 : sq ? 293 : 350), story ? 54 : 47, shell, classic, 'italic', 'center', 854);
    const foot = end - (tail ? 80 : 0);
    if (bars) chart(158, foot - 46, 764, story ? 110 : 96, brass, shell, 'bulb');
    if (work) draw(title, 540, foot - 6, 43, shell, classic, '400');
    if (tail) footer(end - 7, shell, 540, 730);
  }
  function club() {
    const aqua = '#20e1cf',
      paper = '#fff7df',
      cherry = '#ff583f',
      ink = '#111317';
    const textH = (story ? 605 : sq ? 405 : 455) - (tail ? 0 : 74),
      y = area(textH),
      end = y + textH,
      edge = top ? end + margin + 57 : y - 44;
    const start = top ? edge : 0,
      tall = top ? H - edge : edge;
    fill(ink);
    const split = story ? 0 : 372;
    c.save();
    if (picture) c.filter = 'grayscale(1) contrast(1.09)';
    illustration('jazz', split, start, W - split, tall, 0.45, 0.46);
    c.filter = 'none';
    if (picture) {
      c.globalCompositeOperation = 'multiply';
      fill(aqua, split, start, W - split, tall);
    }
    c.restore();
    if (!story) {
      const size = Math.min(117, tall * 0.166),
        y0 = start + tall * 0.5;
      const [startLine, endLine] = splitHeading(title);
      const space = startLine.indexOf(' ');
      const lines = space > 0 ? [startLine.slice(0, space), startLine.slice(space + 1), endLine] : [startLine, endLine];
      lines.forEach((line, i) =>
        draw(line, 45, y0 + size * (0.22 + 0.85 * (i - (lines.length - 1) / 2)), size, i ? paper : aqua, condensed, 'bold', 'left', 302)
      );
      for (let j = 0; j < 3; j++) disc(67 + j * 51, start + tall - 59, 16, cherry);
    } else draw(title.toUpperCase(), 62, y + 77, 91, aqua, condensed, 'bold', 'left', 926, 1.5);
    const base = y + (story ? 278 : sq ? 151 : 183);
    timer(51, base, story ? 238 : sq ? 198 : 218, paper, fat, '900', 'left', 962, aqua);
    const low = end - (tail ? 78 : 0);
    if (bars) {
      draw(daysLabel.toUpperCase(), 63, base + (story ? 99 : 91), story ? 76 : 62, cherry, condensed, 'bold', 'left', 330);
      draw(sessionsLabel.toUpperCase(), 63, base + (story ? 181 : 161), story ? 76 : 62, paper, condensed, 'bold', 'left', 330);
      chart(454, low - 55, 572, story ? 129 : 92, aqua, paper, 'block');
    } else {
      draw(sub.toUpperCase(), 63, base + (story ? 115 : 74), 75, cherry, condensed, 'bold', 'left', 900, 1.8);
      if (work) draw(piece, 63, low - 10, 56, paper, sans, 'bold', 'left', 894);
    }
    if (tail) {
      segment(63, end - 52, 1012, end - 52, '#898982', 2);
      footer(end, paper, 63, 945, true);
    }
    if (!picture) paperGrain(0.05);
  }
  function cutouts() {
    const blue = '#132f9b',
      red = '#d92131',
      sun = '#ffcb15',
      ivory = '#fff1d2',
      ink = '#15172d';
    const h = (bars ? 457 : work ? 392 : 301) + (tail ? 85 : 0) + (story ? 116 : sq ? 0 : 43),
      y = area(h),
      end = y + h;
    const band = top ? end + margin + 45 : y - 42,
      r = windowArea(top ? H - band : band);
    fill(ivory);
    illustration('collage', 0, r.y, W, r.h, 0.29, 0.015);
    c.save();
    c.translate(0, band);
    c.scale(1, top ? -1 : 1);
    c.beginPath();
    c.moveTo(0, -29);
    for (let i = 0; i < 1100; i += 16) c.lineTo(i, Math.sin(i * 0.012) * 12 - rand() * 12 - 21);
    c.lineTo(1100, 15);
    c.lineTo(0, 15);
    c.closePath();
    c.fillStyle = ivory;
    c.fill();
    c.restore();
    c.save();
    c.translate(540, y + 39);
    c.rotate(-0.041);
    path('M-404 -49 L402 -51 L389 43 L-403 39Z', blue);
    draw(work ? piece : title.toUpperCase(), 0, 15, 52, ivory, fat, '900', 'center', 733, 0.5);
    c.restore();
    timer(540, y + (story ? 308 : sq ? 231 : 261), story ? 241 : sq ? 164 : 177, red, fat, '900', 'center', 870, blue);
    draw(sub, 540, y + (story ? 385 : sq ? 297 : 320), story ? 58 : 48, ink, sans, 'bold');
    const floor = end - (tail ? 85 : 0);
    if (bars) {
      const d = 770 / values.length;
      for (let i = 0; i < values.length; i++) {
        const x = 155 + (i + 0.5) * d,
          v = values[i],
          height = ((story ? 105 : sq ? 73 : 91) * v) / peak;
        c.save();
        c.translate(x, floor - 51);
        c.rotate(Math.sin(i * 2) * 0.07);
        if (v) fill([blue, red, ink, blue, red, blue, ink][i % 7], -d * 0.27, -height, d * 0.54, height);
        else segment(-14, 0, 14, 0, '#36304790', 4);
        c.restore();
        draw(days[i], x, floor - 3, 35, ink, sans, 'bold', 'center', d - 4);
      }
    }
    if (work) draw(title, 540, floor - 2, 48, blue, sans, 'bold');
    if (tail) footer(end, ink, 540, 786);
    if (!picture) paperGrain(0.055);
  }
  function zurich() {
    const ink = '#121316',
      orange = '#f13c20',
      page = '#fff9e8';
    const h = (story ? 516 : sq ? 358 : 416) + (tail ? 74 : 0) + (bars && story ? 135 : 0),
      y = area(h),
      end = y + h;
    const edge = top ? end + margin + 37 : y - 54,
      start = top ? edge : 0,
      tall = top ? H - edge : edge;
    fill(page);
    fill(orange, 0, start, W, tall);
    c.save();
    c.beginPath();
    c.rect(0, start, W, tall);
    c.clip();
    if (picture) {
      c.save();
      c.filter = 'grayscale(1)';
      limits = photo(0, start, 835, tall);
      c.restore();
      c.beginPath();
      c.rect(833, start, 247, tall);
      c.clip();
    }
    const x = picture ? 1040 : 722,
      cy = start + tall * 0.64;
    c.translate(x, cy);
    c.rotate(-0.27);
    for (let i = 0; i < 18; i++) {
      const radius = 60 + i * 51;
      c.beginPath();
      c.arc(0, 0, radius, Math.PI * (0.17 + 0.053 * i), Math.PI * (1.79 + 0.053 * i));
      c.strokeStyle = i % 6 === 5 ? page : ink;
      c.lineWidth = 34;
      c.stroke();
    }
    c.restore();
    fill(ink, 0, edge - 5, W, 10);
    draw(work ? piece : title.toLowerCase(), 57, y + 55, story ? 92 : 77, ink, sans, 'bold', 'left', 959, -2);
    const duo = bars && !story;
    timer(47, y + (story ? 315 : sq ? 224 : 255), story ? 268 : sq ? 196 : 210, ink, sans, 'bold', 'left', duo ? 574 : 950);
    draw(sub, 60, y + (story ? 417 : sq ? 307 : 350), story ? 61 : 49, ink, sans, '500', 'left', duo ? 555 : 930);
    const low = end - (tail ? 90 : 0);
    if (bars) {
      if (story) chart(36, low - 52, 986, 134, orange, ink, 'block');
      else chart(636, low - 68, 391, sq ? 137 : 160, orange, ink, 'block');
    }
    if (tail) {
      segment(58, end - 58, 1022, end - 58, ink, 3);
      footer(end, ink, 58, 965, true);
    }
    if (!picture) paperGrain(0.055);
  }
  function flower(x, y, r, ink, heart) {
    c.save();
    c.translate(x, y);
    for (let i = 0; i < 9; i++) {
      c.rotate((Math.PI * 2) / 9);
      c.beginPath();
      c.ellipse(0, -r * 0.51, r * 0.244, r * 0.5, 0, 0, Math.PI * 2);
      c.fillStyle = ink;
      c.fill();
    }
    disc(0, 0, r * 0.31, heart);
    c.restore();
  }
  function festival() {
    const dark = '#31104f',
      pink = '#fc639c',
      cream = '#fff29d',
      orange = '#ff6623',
      font = '"Cooper Black", "Rockwell", "Georgia", serif';
    const compact = sq && !!picture;
    const h = (bars ? 642 : work ? 547 : 468) + (tail ? 77 : 0) + (story ? 94 : 0) - (compact ? 164 : 0),
      y = picture ? area(h) : H / 2 - h * 0.5 + 8,
      end = y + h;
    fill(dark);
    if (picture) {
      const edge = top ? end + margin + 94 : y - 73,
        from = top ? edge : 0,
        depth = top ? H - edge : edge;
      limits = photo(0, from, W, depth);
      c.save();
      c.translate(0, edge);
      c.scale(1, top ? -1 : 1);
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.moveTo(0, 140);
        for (let x = 0; x <= W; x += 4) c.lineTo(x, Math.sin(x * 0.021) * 26 - 54 + j * 25);
        c.lineTo(W, 138);
        c.closePath();
        c.fillStyle = [cream, orange, pink, dark][j];
        c.fill();
      }
      c.restore();
    } else {
      for (let side of [-1, 1]) {
        c.save();
        c.translate(540, H / 2);
        c.scale(side, side);
        const hole = Math.max(346, h / 2 + 80);
        for (let i = 0; i < 11; i++) {
          c.beginPath();
          c.moveTo(-575, -H / 2);
          c.lineTo(575, -H / 2);
          c.lineTo(575, 0);
          for (let x = 575; x >= -575; x -= 4) {
            const dy =
              -hole +
              Math.pow(Math.abs(x) / 540, 6) * 137 +
              Math.sin(0.016 * x - 0.33 * i) * 22 +
              Math.sin(0.03 * x + 0.45 * i) * 10 -
              i * (story ? 65 : 33);
            c.lineTo(x, dy);
          }
          c.closePath();
          c.fillStyle = [orange, pink, dark, cream, pink, dark, orange, pink, dark, cream, pink][i];
          c.fill();
        }
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.ellipse(548 + i * 24, 0, 78, 271 + i * 11, 0.12, 0, Math.PI * 2);
          c.fillStyle = [cream, orange, pink, dark][i];
          c.fill();
        }
        flower(-464, -254, 56, cream, orange);
        flower(-408, -310, 29, pink, dark);
        flower(442, -370, 56, orange, cream);
        if (!sq) flower(80, -H * 0.443, story ? 115 : 70, cream, dark);
        c.restore();
      }
    }
    function arcType(str, yy, span, amp, size) {
      const glyphs = Array.from(str);
      const step = span / Math.max(1, glyphs.length - 1);
      glyphs.forEach((ch, i) => {
        const t = glyphs.length === 1 ? 0 : i / (glyphs.length - 1) - 0.5;
        c.save();
        c.translate(540 + span * t, yy + amp * 4 * t * t);
        c.rotate(Math.atan((8 * amp * t) / span));
        draw(ch, 0, 0, size, cream, font, 'bold', 'center', step * 1.1);
        c.restore();
      });
    }
    if (compact) arcType(title.toUpperCase(), y + 24, 884, 39, 58);
    else {
      const [headline, ending] = splitHeading(title);
      arcType(headline, y + 47, 647, 46, 99);
      draw(ending, 540, y + 168, 87, pink, font, 'bold', 'center', 711, 3);
    }
    const t = y + (compact ? 188 : story ? 410 : 352);
    timer(540, t, compact ? 135 : story ? 232 : 177, cream, font, 'bold', 'center', 855, cream);
    draw(sub, 540, t + 84, 50, pink, sans, 'bold', 'center', 751);
    const low = end - (tail ? 90 : 0);
    if (bars) chart(192, low - 57, 696, story ? 119 : 94, cream, cream, 'bulb');
    if (work) draw(piece, 540, low - 8, 68, cream, classic, 'italic', 'center', 736);
    if (tail) footer(end - 7, cream, 540, 701);
    if (!picture) paperGrain(0.06);
  }
  function portrait() {
    const themes = {
      nina: ['#231514', '#fff1d2', '#ffaf1a', condensed, 'bold'],
      evans: ['#eae2d4', '#15233d', '#243e6a', classic, '400'],
      bach: ['#160f08', '#ffe6ad', '#e3aa5b', serif, '400'],
      mozart: ['#fdf3dd', '#203d41', '#913224', classic, '400'],
      chopin: ['#311012', '#fff2d6', '#f5bd95', classic, '400'],
      cubismo: ['#fad297', '#132949', '#9d341f', serif, 'bold'],
      grunge: ['#161515', '#f7efdf', '#ff5240', fat, '900'],
      cromo: ['#040208', '#ffffff', '#c6abff', sans, 'bold'],
      lofi: ['#201e43', '#fff4df', '#ffbc84', sans, '500'],
    };
    const [bg, ink, hit, face, bold] = themes[style],
      n = style === 'nina',
      e = style === 'evans',
      b = style === 'bach',
      m = style === 'mozart',
      rom = style === 'chopin',
      cu = style === 'cubismo',
      punk = style === 'grunge',
      ch = style === 'cromo',
      lo = style === 'lofi';
    const pair = bars && !story && !m && !b && !ch,
      center = m || b || ch || (rom && story);
    const h = (sq ? 300 : story ? 427 : 336) + (tail ? 81 : 0) + (bars && !pair ? (story ? 200 : 144) : 0) + (work ? 60 : 0);
    const y = area(h),
      end = y + h,
      cut = top ? end + margin + (b ? 45 : 37) : y - (b ? 53 : 43),
      r = windowArea(top ? H - cut : cut);
    fill(bg);
    if (m) {
      const size = Math.min(r.h - 100, story ? 840 : 753),
        cw = Math.min(896, size * 1.14);
      const mid = r.y + r.h * 0.5 + (top ? -19 : 19);
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.ellipse(540, mid, cw / 2 + 6 * j, size / 2 + 6 * j, 0, 0, Math.PI * 2);
        c.strokeStyle = j === 1 ? bg : '#ae8352';
        c.lineWidth = 2;
        c.stroke();
      }
      c.save();
      c.beginPath();
      c.ellipse(540, mid, cw / 2, size / 2, 0, 0, Math.PI * 2);
      c.clip();
      illustration(style, (W - cw) / 2, mid - size / 2, cw, size, 0.5, 0.43);
      c.restore();
      border(20, 20, W - 40, H - 40, '#956441', 2);
      border(30, 30, W - 60, H - 60, '#b58a54', 1.3);
      segment(85, mid, (W - cw) / 2 - 36, mid, '#b58a54', 2);
      segment(995, mid, (W + cw) / 2 + 36, mid, '#b58a54', 2);
    } else if (ch && !picture) {
      const img = artwork.get('cromo');
      fill('#000');
      if (img?.width) {
        const scale = Math.min(989 / img.width, (r.h - 18) / img.height);
        c.drawImage(img, (W - img.width * scale) * 0.5, r.y + (r.h - img.height * scale) * 0.5, img.width * scale, img.height * scale);
      }
    } else {
      illustration(style, 0, r.y, W, r.h, rom ? 0.62 : n ? 0.57 : 0.5, b ? 0.46 : e ? 0.51 : punk ? 0.7 : 0.5);
      if (rom || lo || e || b) {
        const d = lo ? 227 : 133;
        fill(
          grad(top ? cut : cut - d, d, [
            [0, bg + (top ? 'ff' : '00')],
            [1, bg + (top ? '00' : 'ff')],
          ]),
          0,
          top ? cut : cut - d,
          W,
          d
        );
      }
    }
    if (n) {
      fill('#df4124', 0, cut - 5, 1080, 11);
      fill(hit, 0, cut - 5, 256, 11);
    }
    if (b) {
      border(23, 23, W - 46, H - 46, '#d4994d', 2);
      ornament(540, cut + 1);
    }
    if (cu) {
      c.save();
      c.translate(0, cut);
      c.scale(1, top ? -1 : 1);
      path('M0 -118 L450 0 L0 0Z', '#182b46');
      path('M1080 -89 L750 0 L1080 0Z', '#ad3b1b');
      c.restore();
    }
    if (punk) {
      c.save();
      c.translate(0, cut);
      c.scale(1, top ? -1 : 1);
      for (let i = 0; i < 1100; i += 5) fill(i % 3 ? '#f8f2de' : '#fb835d', i, -rand() * 20, 7, 23);
      c.restore();
    }
    const usePieceHeading = work && (m || b || rom || e),
      header = usePieceHeading ? piece : title;
    const mono = '"Menlo",monospace';
    if (n || punk || cu) {
      c.save();
      c.translate(64, y + 39);
      c.rotate(punk ? -0.04 : 0);
      if (punk) {
        fill('#e33620', -12, -53, 797, 79);
        draw(header.toUpperCase(), 9, 3, 52, '#fff9e8', fat, '900', 'left', 745, 1.4);
      } else draw(header.toUpperCase(), 0, 13, n ? 86 : 56, n ? hit : ink, n ? condensed : fat, 'bold', 'left', 929, 1);
      c.restore();
    } else {
      const ital = rom || e;
      draw(
        ital || work ? header : header.toUpperCase(),
        center ? 540 : 73,
        y + (story ? 73 : 51),
        ital ? 82 : m ? 61 : lo ? 44 : 49,
        ink,
        ital || b || m ? classic : lo ? mono : sans,
        ital ? 'italic' : b || m ? '400' : 'bold',
        center ? 'center' : 'left',
        911,
        ch ? 7 : b ? 5 : 1
      );
    }
    const numberY = y + (story ? 293 : sq ? 200 : 224),
      tx = center ? 540 : 66;
    let color = n ? ink : hit;
    if (ch)
      color = grad(numberY - 155, 175, [
        [0, '#96dfff'],
        [0.35, '#ffffff'],
        [0.55, '#bdacff'],
        [0.61, '#816ed5'],
        [0.86, '#fff2fe'],
        [1, '#e3ade7'],
      ]);
    timer(
      tx,
      numberY,
      story ? 249 : n ? 177 : b ? 157 : punk ? 143 : sq ? 170 : 190,
      color,
      face,
      bold,
      center ? 'center' : 'left',
      pair ? 558 : 899,
      n ? hit : color
    );
    draw(
      sub,
      center ? 540 : 70,
      numberY + (story ? 91 : 72),
      story ? 58 : lo ? 42 : 48,
      ink,
      lo ? mono : sans,
      '500',
      center ? 'center' : 'left',
      pair ? 555 : 917
    );
    const low = end - (tail ? 85 : 0);
    if (work && !usePieceHeading)
      draw(piece, center ? 540 : 70, low - 1, story ? 68 : 54, ink, classic, 'italic', center ? 'center' : 'left', 912);
    if (pair) chart(642, numberY + 17, 377, sq ? 105 : 128, hit, ink, e ? 'thin' : lo ? 'bar' : 'block');
    else if (bars) chart(134, low - 52, 812, story ? 113 : 77, hit, ink, b || m ? 'bulb' : 'thin');
    if (tail) {
      segment(71, end - 58, 1009, end - 58, ink + '63', 1.5);
      footer(end - 3, ink, center ? 540 : 73, center ? 815 : 930, !center);
    }
  }
  function decades() {
    const synth = style === 'synth',
      rave = style === 'rave';
    const bg = synth ? '#1e1242' : rave ? '#181652' : '#fef5d9',
      hot = synth ? '#ff87d8' : rave ? '#d4ff09' : '#a51b60',
      fg = synth ? '#baffff' : rave ? '#edfee5' : '#152950';
    const h = (bars ? 523 : work ? 407 : 320) + (tail ? 81 : 0) + (story ? 124 : 0),
      y = area(h),
      end = y + h,
      cut = top ? end + margin + 37 : y - 39,
      r = windowArea(top ? H - cut : cut);
    fill(bg);
    c.save();
    c.beginPath();
    c.rect(0, r.y, W, r.h);
    c.clip();
    if (picture) limits = photo(0, r.y, W, r.h);
    else if (synth) {
      const horizon = r.h * 0.72;
      fill(
        grad(0, horizon, [
          [0, '#251449'],
          [0.65, '#981894'],
          [1, '#ff4270'],
        ])
      );
      for (let i = 0; i < 110; i++) disc(rand() * W, rand() * horizon, rand() * 2.2 + 0.65, '#ffdcf8');
      const rad = horizon * 0.54;
      const sunset = grad(horizon - rad * 1.6, rad * 1.7, [
        [0, '#ffef76'],
        [1, '#ff3f75'],
      ]);
      disc(540, horizon * 0.77, rad, sunset);
      for (let i = 0; i < 7; i++) fill('#991d88', 530 - rad, horizon * 0.58 + horizon * i * 0.063, rad * 2 + 20, 2 + i * 1.07);
      for (let j = 0; j < 42; j++) {
        const hh = rand() * (40 + Math.abs(j - 21) * 8) + 15;
        fill('#20103b', j * 26, horizon - hh, 28, hh);
        for (let v = 0; v < hh - 11; v += 11) if (rand() > 0.54) fill('#ffc585', j * 26 + 7, horizon - hh + v, 6, 3);
      }
      fill('#1c123e', 0, horizon, W, r.h - horizon);
      for (let j = -15; j <= 15; j++) segment(540 + j * 28, horizon, 540 + j * 185, r.h, '#ca60ff', 2);
      for (let i = 0; i <= 7; i++) {
        const a = horizon + (r.h - horizon) * (i / 7) ** 2;
        segment(0, a, W, a, '#cb62ff', 2);
      }
    } else if (rave) {
      fill(
        grad(0, r.h, [
          [0, '#211278'],
          [0.75, '#3345e6'],
          [1, '#5d85ff'],
        ])
      );
      for (let i = -20; i <= 20; i++) segment(540 + i * 21, r.h * 0.3, 540 + i * 160, r.h, '#96f1ff88', 2);
      c.save();
      c.translate(540, r.h * 0.47);
      c.scale(1, r.h / 795);
      c.rotate(-0.25);
      for (let i = 0; i < 39; i++) {
        c.beginPath();
        c.ellipse(0, 0, 465 - i * 7.8, 263 - i * 3.1, 0.089 * i, 0, Math.PI * 2);
        c.strokeStyle = i % 3 ? '#caff03' : '#73edff';
        c.lineWidth = i % 3 ? 5 : 3;
        c.stroke();
      }
      c.restore();
    } else {
      fill('#fd6390');
      c.save();
      c.translate(540, r.h / 2);
      c.scale(Math.min(1, r.h / 487), Math.min(1, r.h / 487));
      c.rotate(-0.2);
      fill('#56cfce', -750, -15, 1490, 980);
      disc(174, 35, 245, '#ffda3b');
      for (let j = 0; j < 9; j++) segment(-685 + j * 80, -387, -557 + j * 80, -109, fg, 17);
      fill(fg, -335, -116, 649, 340);
      fill('#fff4d4', -309, -93, 597, 228);
      for (let j = 0; j < 4; j++) fill(['#f44662', '#ffb33d', '#52d8d6', '#4953b3'][j], -305, 10 + j * 30, 589, 30);
      fill(fg, -214, -35, 428, 132);
      for (let xx of [-149, 149]) {
        disc(xx, 30, 51, '#ffffdf');
        disc(xx, 30, 31, fg);
      }
      fill('#fb6997', 182, -79, 81, 35);
      path('M-240 203 L-182 149 L160 149 L211 203Z', '#4e5385');
      c.restore();
    }
    c.restore();
    fill(hot, 0, cut - 5, W, 10);
    if (!synth && !rave) {
      for (let i = 0; i < 16; i++) disc(853 + (i % 8) * 23, y + 4 + Math.floor(i / 8) * 22, 6, fg);
    }
    const text = title.toUpperCase();
    const tagface = synth ? serif : rave ? condensed : fat;
    draw(
      text,
      synth ? 540 : 66,
      y + 52,
      synth ? 63 : rave ? 84 : 52,
      hot,
      tagface,
      synth ? 'italic bold' : 'bold',
      synth ? 'center' : 'left',
      synth || rave ? 941 : 742,
      rave ? 5 : 1
    );
    const mid = y + (story ? 306 : 213);
    c.save();
    c.translate(540, mid);
    if (rave || synth) c.transform(1, 0, -0.18, 1, 0, 0);
    if (synth) {
      c.shadowColor = '#ec2e97';
      c.shadowBlur = 15 * scale;
    }
    timer(0, 0, story ? 242 : 185, fg, rave ? fat : sans, '900', 'center', 919, hot);
    c.restore();
    draw(sub, 540, mid + 78, story ? 56 : 48, fg, sans, '500', 'center', 915);
    const low = end - (tail ? 89 : 0);
    if (bars) chart(111, low - 50, 858, 125, hot, fg, synth ? 'thin' : 'block');
    if (work) draw(piece, 540, low - 6, 64, fg, classic, 'italic');
    if (tail) footer(end - 3, fg, 540, 900);
  }
  ({
    nina: portrait,
    evans: portrait,
    bach: portrait,
    mozart: portrait,
    chopin: portrait,
    cubismo: portrait,
    grunge: portrait,
    cromo: portrait,
    lofi: portrait,
    synth: decades,
    pop: decades,
    rave: decades,
    oleo: painting,
    jazz: club,
    modernismo: floral,
    recortes: cutouts,
    zurich,
    festival,
    pulso: pulse,
    vinilo: vinyl,
  })[style]();
  c.restore();
  return limits;
}
