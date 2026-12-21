import { harmonyVariants } from './harmony.js';
import { lessons, chapters } from './lessons-copy.js';
import { variants, supplemental, translations, cueFor } from './lessons-terms.js';
import { illustrate } from './lessons-illustrations.js';

// These identifiers are independent of translated labels and the practice seed.
const primary = [
  'anchor', 'fa', 'intervals', 'rests', 'relay', 'fifth', 'bass', 'changes', 'halves', 'eighths',
  'waltz', 'move', 'key', 'minor', 'broken', 'dyad', 'tie', 'compound', 'pickup', 'phrase', ...harmonyVariants,
];

function locale(lang) {
  const language = String(lang).slice(0, 2).toLowerCase();
  return Object.hasOwn(lessons, language) ? language : 'en';
}

export function lesson(level, lang = 'en', variant) {
  const code = locale(lang);
  if (!Number.isInteger(level) || !lessons[code][level - 1]) throw new RangeError('Unknown reading level');
  const [title, objective, tip, goal] = lessons[code][level - 1];
  return { title, objective, tip: cueFor(variant, code) || tip, goal, chapter: chapters[code][Math.floor((level - 1) / 4)] };
}

export function variantTitle(level, lang, variant) {
  return translations(variants[variant], locale(lang)) || lesson(level, lang).title;
}

export function concepts(lang = 'en') {
  const code = locale(lang);
  const items = primary.map((id, i) => {
    const item = { id, level: i + 1, ...lesson(i + 1, code) };
    if (id === 'pickup') {
      item.title = variantTitle(19, code, id);
      item.tip = cueFor(id, code);
    }
    if (id === 'move') item.tip = cueFor('galleryMove', code);
    return item;
  });
  for (const [id, { level, title, tip, goal }] of Object.entries(supplemental)) {
    items.push({ id, level, title: translations(title, code), tip: translations(tip, code), goal: translations(goal, code) });
  }
  return items.sort((a, b) => a.level - b.level);
}

export function renderConcept(container, id, { lang = 'en', help = true, compact = false } = {}) {
  const code = locale(lang);
  const item = concepts(code).find(concept => concept.id === id);
  if (!item) throw new RangeError('Unknown reading concept');
  illustrate(container, item, code, help, compact);
}
