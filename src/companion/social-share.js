import { coverNames, loadArt, paintCover, releaseArt } from './social-cover.js';
import { editorLabels } from './social-share-copy.js';
import { editorMarkup } from './social-share-markup.js';
import { android, deliver, importItem, jpeg, orderedFiles, release } from './social-share-files.js';
import './social-share.css';

const usageKey = (key) => 'spino.cover-use.v1:' + (key || 'local');
export function clearSocialShareUsage(key) {
  try {
    localStorage.removeItem(usageKey(key));
  } catch {}
}

let activeBack;
export function handleSocialShareBack() {
  if (!activeBack) return false;
  activeBack();
  return true;
}

export async function openSocialShare(model, profileKey) {
  if (!model || activeBack) return;
  const root = document.createElement('dialog');
  const t = editorLabels(model.language);
  const names = coverNames(model.language);
  root.id = 'spino-share7';
  root.setAttribute('aria-labelledby', 'ss7-title');
  root.innerHTML = editorMarkup(t, model.source);
  document.body.append(root);
  const el = (q) => root.querySelector(q),
    all = (q) => root.querySelectorAll(q);
  const paper = el('.ss-paper'),
    cover = el('#ss7-cover'),
    plain = el('.ss-plain'),
    picker = el('#ss7-file');
  const variants = { post: 1350, story: 1920, square: 1080 };
  const styles = Object.keys(names);
  const settings = {
    model,
    source: model.source,
    ratio: 'square',
    style: styles[0],
    piece: '',
    chart: !!model.series?.length,
    day: true,
    dates: true,
    brand: false,
  };
  const piece = el('#ss7-piece');
  piece.add(new Option(t.hidden, ''));
  for (const name of model.pieces) piece.add(new Option(name, name));
  piece.onchange = () => update('piece', piece.value);
  el('#ss7-piece-line').hidden = !model.pieces.length;
  el('#ss7-chart-line').hidden = !settings.chart;
  const share = el('#ss7-share'),
    save = el('#ss7-save'),
    status = el('#ss7-status');
  let closed = false,
    busy = false,
    prepared = null,
    revision = 0;
  const ready = new Set();
  let files = [],
    selected = 0,
    above = false,
    drag = null,
    limits = { x: 0, y: 0 },
    animation = 0;
  let cacheKey = '',
    loading = false;
  const emptyCover = { kind: 'illustration', node: null, crops: {} };
  const lead = () => (files[0]?.kind === 'image' ? files[0] : emptyCover);
  const items = () => (lead() === emptyCover ? [emptyCover, ...files] : files.slice());
  const crop = () => (lead().crops[settings.ratio] ??= { zoom: 1, x: 0, y: 0 });
  const roll = el('.ss-roll'),
    list = el('.ss-list');
  const surfaces = new Map();
  function centerInRow(row, button) {
    if (!button || row.scrollWidth <= row.clientWidth) return;
    const r = row.getBoundingClientRect(),
      b = button.getBoundingClientRect();
    row.scrollLeft += b.left + b.width / 2 - r.left - r.width / 2;
  }
  for (const style of styles) {
    const button = document.createElement('button'),
      mini = document.createElement('canvas');
    button.type = 'button';
    button.dataset.style = style;
    button.setAttribute('aria-label', names[style]);
    mini.width = 232;
    mini.setAttribute('aria-hidden', 'true');
    button.append(mini);
    roll.append(button);
    surfaces.set(style, mini);
    button.onclick = () => update('style', style);
  }
  const catalog = el('#ss7-catalog'),
    editor = el('.ss-shell'),
    grid = el('.ss-grid');
  const collections = {
    all: styles,
    pianists: styles.slice(0, 5),
    art: styles.slice(5, 9),
    posters: styles.slice(9, 13),
    retro: styles.slice(13, 17),
    new: styles.slice(17),
  };
  let collection = 'all';
  const tiles = new Map();
  function collectionView() {
    const visible = collections[collection];
    for (const [id, tile] of tiles) {
      tile.button.hidden = !visible.includes(id);
      tile.button.setAttribute('aria-pressed', id === settings.style);
      const thumb = surfaces.get(id);
      if (!tile.button.hidden && thumb.width && thumb.height) {
        tile.image.width = thumb.width;
        tile.image.height = thumb.height;
        tile.image.getContext('2d').drawImage(thumb, 0, 0);
      }
    }
    all('[data-collection]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.collection === collection));
  }
  function showEditor(id) {
    catalog.hidden = true;
    editor.hidden = false;
    root.scrollTop = 0;
    update('style', id);
  }
  for (const id of styles) {
    const button = document.createElement('button'),
      image = document.createElement('canvas'),
      label = document.createElement('span');
    button.type = 'button';
    button.setAttribute('aria-label', names[id]);
    image.setAttribute('aria-hidden', 'true');
    label.textContent = names[id];
    button.append(image, label);
    grid.append(button);
    tiles.set(id, { button, image });
    button.onclick = () => showEditor(id);
  }
  all('[data-collection]').forEach(
    (b) =>
      (b.onclick = () => {
        collection = b.dataset.collection;
        collectionView();
      }),
  );
  el('#ss7-browse').onclick = () => {
    hidePlain();
    editor.hidden = true;
    catalog.hidden = false;
    root.scrollTop = 0;
    if (!collections[collection].includes(settings.style)) collection = 'all';
    collectionView();
  };
  el('#ss7-edit').onclick = () => showEditor(settings.style);
  const usage = {};
  let order = styles.slice(),
    sequence = 0;
  function loadUsage(snapshot) {
    for (const id of styles) {
      const entry = snapshot?.[id];
      const count = Number.isSafeInteger(entry?.count) && entry.count > 0 ? entry.count : 0;
      const recent = count && Number.isSafeInteger(entry?.recent) && entry.recent > 0 ? entry.recent : 0;
      usage[id] = { count, recent };
      sequence = Math.max(sequence, recent);
    }
  }
  function sortForNextVisit() {
    order = styles
      .slice()
      .sort(
        (a, b) =>
          usage[b].count - usage[a].count || usage[b].recent - usage[a].recent || styles.indexOf(a) - styles.indexOf(b),
      );
    const nodes = new Map([...roll.children].map((node) => [node.dataset.style, node]));
    roll.replaceChildren(...order.map((id) => nodes.get(id)));
    grid.replaceChildren(...order.map((id) => tiles.get(id).button));
  }
  try {
    loadUsage(JSON.parse(localStorage.getItem(usageKey(profileKey))));
  } catch {
    loadUsage(null);
  }
  sortForNextVisit();
  settings.style = order[0];
  function completed() {
    const current = usage[settings.style];
    current.count++;
    current.recent = ++sequence;
    try {
      localStorage.setItem(usageKey(profileKey), JSON.stringify(usage));
    } catch {}
  }

  function enableActions() {
    share.disabled = save.disabled = busy || loading || !prepared;
  }
  function prepare() {
    const token = ++revision;
    prepared = null;
    enableActions();
    if (!lead().node && !ready.has(settings.style)) return;
    jpeg(cover)
      .then((blob) => {
        if (closed || token !== revision) return;
        prepared = orderedFiles(blob, items());
        enableActions();
      })
      .catch(() => {
        if (!closed && token === revision) message(t.retry);
      });
  }
  function caption() {
    return [
      names[settings.style],
      model.title,
      [
        Math.floor(model.elapsedMs / 3600000),
        Math.floor(model.elapsedMs / 60000) % 60,
        Math.floor(model.elapsedMs / 1000) % 60,
      ]
        .map((n) => String(n).padStart(2, '0'))
        .join(':'),
      model.sub,
      settings.piece,
      (settings.source === 'progress' ? settings.dates : settings.day) ? model.date : '',
      settings.brand ? 'SPino' : '',
    ]
      .filter(Boolean)
      .join('. ');
  }
  function paint(mainOnly = false) {
    const c = crop(),
      pic = lead().node;
    limits = paintCover(cover, settings.style, settings, pic, c, above);
    if (mainOnly) {
      prepared = null;
      revision++;
      enableActions();
      return;
    }
    prepare();
    cover.setAttribute('aria-label', caption());
    const key = JSON.stringify([{ ...settings, style: null }, c, above]);
    if (cacheKey !== key) {
      for (const [id, mini] of surfaces) paintCover(mini, id, settings, pic, c, above);
      cacheKey = key;
    }
    const first = list.querySelector('canvas');
    if (first) icon(first, cover);
    if (!catalog.hidden) collectionView();
  }
  function icon(canvas, node) {
    const ctx = canvas.getContext('2d'),
      w = node.videoWidth || node.naturalWidth || node.width,
      h = node.videoHeight || node.naturalHeight || node.height;
    if (!w || !h) return;
    const size = Math.min(w, h);
    ctx.drawImage(node, (w - size) / 2, (h - size) / 2, size, size, 0, 0, canvas.width, canvas.height);
  }
  function filmstrip() {
    list.replaceChildren();
    if (!files.length) return;
    items().forEach((item, i) => {
      const button = document.createElement('button'),
        canvas = document.createElement('canvas'),
        badge = document.createElement('span');
      button.type = 'button';
      canvas.width = canvas.height = 124;
      badge.textContent = i ? (item.kind === 'video' ? '▶ ' : '') + String(i + 1) : t.cover;
      button.setAttribute(
        'aria-label',
        i ? (item.kind === 'video' ? ' ' + t.video + ' ' : t.post + ' ') + (i + 1) : t.cover,
      );
      if (i) icon(canvas, item.node);
      button.append(canvas, badge);
      button.onclick = () => {
        select(i);
        if (editor.clientWidth < 545) root.scrollTop = 0;
      };
      list.append(button);
    });
  }
  function hidePlain() {
    const video = plain.querySelector('video');
    if (video) video.pause();
    plain.replaceChildren();
  }
  function select(index) {
    const seq = items();
    selected = Math.min(Math.max(0, index), seq.length - 1);
    const item = seq[selected],
      isCover = selected === 0,
      video = item.kind === 'video';
    hidePlain();
    paper.dataset.photo = String(isCover && !!lead().node);
    paper.setAttribute('aria-label', isCover ? t.preview : t.plain);
    cover.hidden = !isCover;
    plain.hidden = isCover;
    if (!isCover) plain.append(item.node);
    el('.ss-styles').hidden = el('.ss-cover-controls').hidden = !isCover;
    el('.ss-clean').hidden = isCover;
    el('.ss-size').textContent = isCover
      ? (seq.length > 1 ? t.cover + ' · ' : '') + '1080 × ' + variants[settings.ratio] + ' px'
      : (video ? t.video : t.post) + ' · ' + (selected + 1) + ' / ' + seq.length;
    el('.ss-files').hidden = !files.length;
    el('.ss-line').hidden = item === emptyCover;
    el('#ss7-total').textContent = files.length ? String(seq.length) : '';
    el('#ss7-pin').hidden = isCover || video;
    el('#ss7-left').hidden = el('#ss7-right').hidden = isCover;
    el('#ss7-left').disabled = selected <= 1;
    el('#ss7-right').disabled = selected === seq.length - 1;
    el('#ss7-add span').textContent = files.length ? t.more : t.add;
    el('.ss-only').textContent =
      (files.length && lead() === emptyCover ? t.videoOnly : t.only) +
      (files.some((f) => f.kind === 'video') ? ' ' + t.meta : '');
    el('#ss7-share span').textContent = seq.length > 1 ? t.shareMany : t.share;
    el('#ss7-save span').textContent = seq.length > 1 ? t.saveMany : t.save;
    [...list.children].forEach((b, i) => b.setAttribute('aria-pressed', i === selected));
    centerInRow(list, list.children[selected]);
  }
  function render(centerCover = false) {
    const week = settings.source === 'progress';
    paper.dataset.format = settings.ratio;
    all('[data-ratio]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ratio === settings.ratio));
    all('[data-style]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.style === settings.style));
    const i = order.indexOf(settings.style);
    el('.ss-name').textContent = names[settings.style];
    const pos = document.createElement('small');
    pos.textContent = i + 1 + ' / ' + styles.length;
    el('.ss-name').append(pos);
    el('#ss7-date-label').textContent = week ? t.dates : t.date;
    el('#ss7-extra').checked = settings.chart;
    el('#ss7-date').checked = week ? settings.dates : settings.day;
    el('#ss7-brand').checked = settings.brand;
    el('.ss-crop').hidden = !lead().node;
    el('#ss7-zoom').value = crop().zoom;
    el('#ss7-top').checked = above;

    paint();
    select(0);
    if (centerCover) centerInRow(roll, roll.children[i]);
  }
  function update(key, value) {
    settings[key] = value;
    message('');
    status.textContent = '';
    render(key === 'style');
  }
  function step(dir) {
    update('style', order[(order.indexOf(settings.style) + dir + styles.length) % styles.length]);
  }
  el('#ss7-prev').onclick = () => step(-1);
  el('#ss7-next').onclick = () => step(1);
  // Touch and trackpad panning stay native. A mouse only captures a real drag,
  // leaving clicks on individual covers and keyboard activation intact.
  let mouseDrag = null;
  roll.onpointerdown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    mouseDrag = { id: event.pointerId, x: event.clientX, left: roll.scrollLeft };
  };
  roll.onpointermove = (event) => {
    if (event.pointerId !== mouseDrag?.id || !(event.buttons & 1)) return;
    const dx = event.clientX - mouseDrag.x;
    if (!roll.hasPointerCapture(event.pointerId)) {
      if (Math.abs(dx) < 6) return;
      roll.setPointerCapture(event.pointerId);
    }
    roll.scrollTo({ left: mouseDrag.left - dx, behavior: 'instant' });
  };
  roll.onpointerup = roll.onpointercancel = roll.onlostpointercapture = () => {
    mouseDrag = null;
  };
  roll.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
    roll.children[order.indexOf(settings.style)].focus({ preventScroll: true });
  };
  all('[data-ratio]').forEach((b) => (b.onclick = () => update('ratio', b.dataset.ratio)));
  el('#ss7-extra').onchange = (e) => update('chart', e.target.checked);
  el('#ss7-date').onchange = (e) => update(settings.source === 'progress' ? 'dates' : 'day', e.target.checked);
  el('#ss7-brand').onchange = (e) => update('brand', e.target.checked);
  el('#ss7-top').onchange = (e) => {
    above = e.target.checked;
    render();
  };
  el('#ss7-add').onclick = () => picker.click();
  function message(value) {
    el('#ss7-error').textContent = value;
    el('#ss7-error').hidden = !value;
  }
  function settle(index = 0) {
    const first = files.findIndex((item) => item.kind === 'image');
    if (first > 0) files.unshift(files.splice(first, 1)[0]);
    cacheKey = '';
    filmstrip();
    render();
    if (index) select(index);
    status.textContent = '';
  }
  picker.onchange = async () => {
    const chosen = Array.from(picker.files || []);
    picker.value = '';
    if (!chosen.length || loading) return;
    loading = true;
    el('#ss7-add').disabled = true;
    enableActions();
    status.textContent = t.loading;
    message('');
    const additions = [];
    let errors = 0;
    try {
      for (const file of chosen) {
        if (closed) break;
        try {
          additions.push(await importItem(file, t));
        } catch {
          errors++;
        }
      }
      if (closed || errors) {
        additions.forEach(release);
        if (!closed) message(t.failed);
        return;
      }
      files.push(...additions);
      settle();
      root.scrollTop = 0;
    } finally {
      loading = false;
      status.textContent = '';
      enableActions();
      el('#ss7-add').disabled = false;
    }
  };
  el('#ss7-remove').onclick = () => {
    const item = items()[selected],
      idx = files.indexOf(item);
    if (idx < 0) return;
    hidePlain();
    files.splice(idx, 1);
    release(item);
    message('');
    if (!files.length) above = false;
    settle(Math.min(selected, items().length - 1));
  };
  el('#ss7-back-cover').onclick = () => select(0);
  el('#ss7-pin').onclick = () => {
    const item = items()[selected];
    if (item.kind !== 'image' || !selected) return;
    files.splice(files.indexOf(item), 1);
    files.unshift(item);
    settle();
  };
  function move(delta) {
    const n = selected + delta;
    if (selected === 0 || n < 1 || n >= items().length) return;
    const idx = files.indexOf(items()[selected]);
    [files[idx], files[idx + delta]] = [files[idx + delta], files[idx]];
    settle(n);
  }
  el('#ss7-left').onclick = () => move(-1);
  el('#ss7-right').onclick = () => move(1);
  function bound(v, l) {
    return Math.max(-l, Math.min(l, v));
  }
  el('#ss7-zoom').oninput = (e) => {
    status.textContent = '';
    const f = crop();
    f.zoom = Number(e.target.value);
    paint(true);
    f.x = bound(f.x, limits.x);
    f.y = bound(f.y, limits.y);
    paint();
  };
  cover.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    status.textContent = '';
    const f = crop();
    drag = { x: e.clientX, y: e.clientY, dx: f.x, dy: f.y, id: e.pointerId };
    cover.setPointerCapture(e.pointerId);
  };
  cover.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId || !lead().node) return;
    const f = crop();
    f.x = bound(drag.dx + (e.clientX - drag.x) / cover.clientWidth, limits.x);
    f.y = bound(drag.dy + (e.clientY - drag.y) / cover.clientHeight, limits.y);
    if (!animation)
      animation = requestAnimationFrame(() => {
        animation = 0;
        paint(true);
      });
  };
  cover.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag = null;
    if (lead().node) {
      cancelAnimationFrame(animation);
      animation = 0;
      paint();
    } else if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx > 0 ? -1 : 1);
  };
  cover.onpointercancel = cover.onlostpointercapture = () => {
    if (drag) {
      drag = null;
      cancelAnimationFrame(animation);
      animation = 0;
      paint();
    }
  };

  async function send(action) {
    if (!prepared || busy || loading) return;
    busy = true;
    message('');
    status.textContent = t.preparing;
    el('.ss-shell').inert = true;
    enableActions();
    plain.querySelector('video')?.pause();
    try {
      const result = await deliver(prepared, action, model.language);
      status.textContent = '';
      if (result === null) message(t.fallback);
      if (result) {
        if (android || action === 'share') completed();
        if (action === 'save') status.textContent = android ? t.saved : t.download;
      }
    } catch (error) {
      status.textContent = '';
      if (error.name !== 'AbortError') message(t.retry);
    } finally {
      busy = false;
      el('.ss-shell').inert = false;
      enableActions();
    }
  }
  share.onclick = () => send('share');
  save.onclick = () => send('save');

  function close() {
    if (busy || closed) return;
    closed = true;
    activeBack = null;
    cancelAnimationFrame(animation);
    hidePlain();
    files.forEach(release);
    files = [];
    prepared = null;
    releaseArt();
    if (root.open) root.close();
    root.remove();
  }
  activeBack = () => {
    if (!catalog.hidden) showEditor(settings.style);
    else if (selected) select(0);
    else close();
  };
  root.oncancel = (e) => {
    e.preventDefault();
    handleSocialShareBack();
  };
  root.onclose = close;
  el('#ss7-close').onclick = close;
  root.showModal();
  render(true);
  for (const id of order) {
    if (closed) break;
    const loaded = await loadArt(id);
    if (closed) break;
    if (loaded) ready.add(id);
    if (id === settings.style) {
      if (!loaded && !lead().node) message(t.artError);
      paint();
    }
    const mini = surfaces.get(id);
    paintCover(mini, id, settings, lead().node, crop(), above);
    if (!catalog.hidden) collectionView();
  }
}
