import { ui } from './locale.js';
import { TEXT_FONTS } from './pdf-annotations.js';
import garamond from './annotation-fonts/eb-garamond-latin-500-italic.woff2?inline';
import garamondExt from './annotation-fonts/eb-garamond-latin-ext-500-italic.woff2?inline';
import caveat from './annotation-fonts/caveat-latin-600-normal.woff2?inline';
import caveatExt from './annotation-fonts/caveat-latin-ext-600-normal.woff2?inline';
import pirata from './annotation-fonts/pirata-one-latin-400-normal.woff2?inline';
import pirataExt from './annotation-fonts/pirata-one-latin-ext-400-normal.woff2?inline';

// A printed SVG is decoded as an isolated image, so it needs its own font data.
const faces = {
  system: { family: 'system-ui, sans-serif' },
  serif: { family: 'Georgia, "Times New Roman", serif' },
  garamond: { family: '"EB Garamond", Georgia, serif', style: 'italic', weight: 500, files: [garamond, garamondExt] },
  caveat: { family: '"Caveat", cursive', weight: 600, files: [caveat, caveatExt] },
  pirata: { family: '"Pirata One", serif', files: [pirata, pirataExt] },
  bold: { family: 'system-ui, sans-serif', weight: 750 },
};
const extended = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';

export function fontCSS(fonts = TEXT_FONTS) {
  return [...new Set(fonts)].map(key => {
    const { family, style = 'normal', weight = 400, files = [] } = faces[key];
    return files.map((url, index) => `@font-face{font-family:${family.split(',')[0]};font-style:${style};font-weight:${weight};src:url("${url}") format("woff2");${index ? 'unicode-range:' + extended + ';' : ''}}`).join('');
  }).join('');
}

export function applyTextFont(node, key = 'system') {
  const { family, style = 'normal', weight = 400 } = faces[key];
  node.style.fontFamily = family;
  node.style.fontStyle = style;
  node.style.fontWeight = weight;
}

export function fontPicker(modal, anchor, current, onChoose) {
  const labels = {
    system: ui('Standard', 'Estándar'), serif: ui('Classic', 'Clásica'),
    garamond: ui('Vintage score', 'Partitura antigua'), caveat: ui('Handwritten', 'Manuscrita'),
    pirata: ui('Gothic', 'Gótica'), bold: ui('Bold', 'Negrita'),
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'pdf-font-picker';
  dialog.setAttribute('aria-label', ui('Text font', 'Tipo de letra'));
  for (const key of TEXT_FONTS) {
    const option = document.createElement('button');
    option.type = 'button';
    option.dataset.font = key;
    option.setAttribute('aria-pressed', String(current === key));
    option.autofocus = current === key;
    const label = document.createElement('span');
    label.textContent = labels[key];
    const sample = document.createElement('span');
    sample.setAttribute('aria-hidden', 'true');
    sample.textContent = 'Andante';
    applyTextFont(sample, key);
    option.append(label, sample);
    dialog.append(option);
  }
  function position() {
    const r = anchor.getBoundingClientRect();
    const left = r.left + (r.width - dialog.offsetWidth) / 2;
    const above = r.top - dialog.offsetHeight - 8;
    const top = above >= 8 ? above : r.bottom + 8;
    dialog.style.left = `${Math.max(8, Math.min(innerWidth - dialog.offsetWidth - 8, left))}px`;
    dialog.style.top = `${Math.max(8, Math.min(innerHeight - dialog.offsetHeight - 8, top))}px`;
  }
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('click', event => {
    event.stopPropagation();
    const option = event.target.closest('button[data-font]');
    if (option) { dialog.close(); onChoose(option.dataset.font); }
    else if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', position);
    anchor.setAttribute('aria-expanded', 'false');
    dialog.remove();
  }, { once: true });
  modal.append(dialog);
  anchor.setAttribute('aria-expanded', 'true');
  dialog.showModal();
  position();
  window.addEventListener('resize', position);
  return dialog;
}
