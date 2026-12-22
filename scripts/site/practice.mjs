import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { absoluteUrl, localizedPath, escapeHtml as esc, metadata, jsonLd, LANGUAGES, PRACTICE_PATHS } from './seo.mjs';
import { navigation } from './showcase.mjs';
import { themeHead } from './theme.mjs';
import { practiceLinks, storeButtons } from './practice-links.mjs';
import { lessons, practiceHeadings } from './practice-copy.mjs';
import { trackerExercise } from './study-tracker.mjs';
import { readingExercise } from './study-reading.mjs';
import { scoreExercise } from './study-score.mjs';
import { hanonExercise } from './study-hanon.mjs';

const exercises = { tracker: trackerExercise, reading: readingExercise, score: scoreExercise, hanon: hanonExercise };

export function practicePage(lang, key, picker) {
  const base = PRACTICE_PATHS[key], path = localizedPath(lang, base), url = absoluteUrl(path);
  const root = lang === 'es' ? '../' : '../../';
  const [,heading,description,question,answer,benefit] = lessons[key][lang];
  const [label,download,enable] = practiceHeadings[lang];
  const title = heading + ' · SPino';
  const data = {
    '@context': 'https://schema.org', '@type': 'WebPage', '@id': url + '#webpage',
    url, name: title, description, inLanguage: lang, isPartOf: { '@id': absoluteUrl('/#website') },
    mentions: { '@id': absoluteUrl('/#app'), '@type': 'SoftwareApplication', name: 'SPino', url: absoluteUrl('/') },
    mainEntity: {
      '@type': 'LearningResource', '@id': url + '#exercise', name: heading, description,
      inLanguage: lang, isAccessibleForFree: true, learningResourceType: 'exercise',
      mainEntityOfPage: { '@id': url + '#webpage' },
      hasPart: { '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } },
    },
  };
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${metadata({ path, lang, title, description, translationBase: base })}
${jsonLd(data)}
<link rel="icon" href="${root}img/icon-64.png">
<link rel="apple-touch-icon" href="${root}img/icon.png">
${themeHead}
<link rel="stylesheet" href="${root}theme.css">
<link rel="stylesheet" href="${root}showcase.css">
<link rel="stylesheet" href="${root}study-${key}.css">
<script defer src="${root}showcase.js"></script>
<script defer src="${root}study-${key}.js"></script>
</head>
<body>
${navigation({lang,root}, picker, base.slice(1), '#get-spino')}
<main class="shell study">
  <article>
    <header>
      <a href="../#practice">${esc(label)}</a>
      <h1>${esc(heading)}</h1>
      <p>${esc(description)}</p>
    </header>
    <div id="exercise">
      <noscript><p>${esc(enable)}</p></noscript>
      ${exercises[key](lang, root)}
    </div>
    <section class="study-tip"><h2>${esc(question)}</h2><p>${esc(answer)}</p></section>
  </article>
  <section id="get-spino">
    <div><h2>${esc(download)}</h2><p>${esc(benefit)}</p></div>
    ${storeButtons(key)}
  </section>
  ${practiceLinks(lang,key)}
</main>
</body>
</html>
`;
}

export async function buildPractice(out, picker) {
  for (const [key,base] of Object.entries(PRACTICE_PATHS)) {
    for (const lang of LANGUAGES) {
      const dir = join(out, localizedPath(lang,base));
      await mkdir(dir, {recursive:true});
      await writeFile(join(dir,'index.html'), practicePage(lang,key,picker));
    }
    for (const ext of ['css','js']) {
      const file = `study-${key}.${ext}`;
      await copyFile(join('scripts/site',file), join(out,file));
    }
  }
}
