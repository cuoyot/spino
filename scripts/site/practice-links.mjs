import { escapeHtml as esc, PRACTICE_PATHS } from './seo.mjs';
import { lessons, practiceHeadings } from './practice-copy.mjs';
import { storeLinks } from './store-links.mjs';

export function storeButtons(source) {
  const links = storeLinks(source);
  return `<div class="practice-stores">
    <a class="cta" href="${esc(links.playStore)}">Google Play <small>Android</small></a>
    <a class="cta" href="${esc(links.appStore)}">App Store <small>iPhone · iPad</small></a>
  </div>`;
}

export function practiceLink(lang, key, prefix = '') {
  return `<a href="${prefix}${PRACTICE_PATHS[key].slice(1)}">${esc(lessons[key][lang][0])} <span aria-hidden="true">→</span></a>`;
}

export function practiceLinks(lang, current) {
  return `<section id="practice" aria-labelledby="practice-title">
    <h2 id="practice-title">${practiceHeadings[lang][0]}</h2>
    <div>${Object.keys(PRACTICE_PATHS).filter(key => key !== current)
      .map(key => practiceLink(lang, key, current ? '../' : '')).join('')}</div>
  </section>`;
}
