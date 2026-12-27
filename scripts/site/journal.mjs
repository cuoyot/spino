import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { journalCopy } from '../../src/companion/developer-journal.js';
import { navigation } from './showcase.mjs';
import { themeHead } from './theme.mjs';
import { commentsMarkup } from './journal-comments.mjs';
import { LANGUAGES, localizedPath, absoluteUrl, metadata, jsonLd, escapeHtml as esc } from './seo.mjs';

const directory = new URL('../../docs/developer-journal/', import.meta.url);
const files = (await readdir(directory)).filter(name => name.endsWith('.json')).sort().reverse();
const entries = await Promise.all(files.map(async name => JSON.parse(await readFile(new URL(name, directory), 'utf8'))));
const ids = new Set();
for (const { id } of entries) {
  if (!/^[a-z0-9-]+$/.test(id) || ids.has(id)) throw Error(`Invalid journal identifier: ${id}`);
  ids.add(id);
}
const authorUrl = absoluteUrl('/journal/#miguel-coll');
const author = { '@type':'Person', '@id':authorUrl, url:authorUrl, name:'Miguel Coll' };
const website = { '@id':absoluteUrl('/#website') };
const notebook = { '@id':absoluteUrl('/#app') };
const route = entry => entry ? `/journal/${entry.id}/` : '/journal/';
export const journalBases = [route(), ...entries.map(route)];
export const journalLink = (lang, path = localizedPath(lang,route())) => `<a class="journal-link" href="${path}">${esc(journalCopy(lang).title)}</a>`;
const copy = {
  en: ['Read entry', 'Newer entry', 'Back to SPino'],
  es: ['Leer entrada', 'Entrada siguiente', 'Volver a SPino'],
  ca: ['Llegeix l’entrada', 'Entrada següent', 'Torna a SPino'],
  de: ['Eintrag lesen', 'Neuerer Eintrag', 'Zurück zu SPino'],
  hu: ['Bejegyzés olvasása', 'Újabb bejegyzés', 'Vissza a SPinóhoz'],
};

// The same illustrated cover identifies each story in the archive and on its own page.
const covers = {
  'beats-on-the-score': ['#155879','#51d9bc',`<rect x="-90" y="-57" width="180" height="118" rx="14"/>
    <path d="M-75-22H75M-75-10H75M-75 2H75M-75 14H75M-75 26H75" stroke="#1b6178" stroke-width="3"/>
    <path d="M-49 14V-30L-11-36V2M62 14V-29" fill="none" stroke="#163453" stroke-width="6"/>
    <path d="M-52-33L-8-40V-30L-52-23Z" fill="#163453"/>
    <g fill="#163453"><ellipse cx="-56" cy="14" rx="10" ry="8"/><ellipse cx="-18" cy="2" rx="10" ry="8"/><ellipse cx="55" cy="14" rx="10" ry="8"/></g>
    <rect x="14" y="-48" width="8" height="96" rx="4" fill="#e56230"/><circle cx="18" cy="2" r="13" fill="#ffb64f" stroke="#e56230" stroke-width="5"/>`],
  comments: ['#145b76','#6de9c8','<path d="M-78-58H24Q40-58 40-42V-8Q40 8 24 8H-30L-60 29V8H-78Q-94 8-94-8V-42Q-94-58-78-58Z"/><path d="M-7-16H79Q94-16 94-1V32Q94 47 79 47H67V67L36 47H-7Q-22 47-22 32V-1Q-22-16-7-16Z" fill="#163453" stroke="#90eed5" stroke-width="5"/><circle cx="13" cy="15" r="6"/><circle cx="36" cy="15" r="6"/><circle cx="59" cy="15" r="6"/>'],
  metronome: ['#145b91','#63e3e3','<path d="M-20-62H20L57 67H-57Z"/><path d="M-6-44H6L20 39H-20Z" fill="#163453"/><path d="M0 47L-55-64" stroke="#163453" stroke-width="8" stroke-linecap="round"/><rect x="-16" y="-65" width="32" height="21" rx="3" fill="#ffb64f" transform="rotate(-26 0 47)"/><circle cy="47" r="10" fill="#163453"/>'],
  feedback: ['#6762de','#fd97bd', '<path d="M-65 -43h82q19 0 19 19V9q0 17-17 17H-20L-48 47l3-21h-20q-16 0-16-17v-35q0-17 16-17Z"/><g fill="#28234e"><circle cx="-49" cy="-8" r="6"/><circle cx="-23" cy="-8" r="6"/><circle cx="3" cy="-8" r="6"/></g><path fill="#29234d" d="M-3 15H69Q83 15 83 29V57Q83 71 69 71H63L65 86L44 71H-3Q-17 71-17 57V29Q-17 15-3 15Z"/><path d="M2 42h5m8-10v20m9-28v36m9-23v10m9-19v28m9-24v20m8-10h5" stroke="white" stroke-width="4" stroke-linecap="round"/>'],
  'back-to-reading': ['#03688c','#51dec7','<path d="M-84-40Q-35-56-5-27V59Q-40 36-84 50ZM84-40Q35-56 5-27V59Q40 36 84 50Z"/><path d="M-67-18Q-49-24-25-13M-67 1Q-49-5-25 6M-67 20Q-49 14-25 25" stroke="#085569" fill="none" stroke-width="6"/><path fill="#085569" d="M47-20L66-27V-9L53-6V20A14 11-20 1 1 47 11Z"/>'],
  studio: ['#b14775','#ffc17a','<rect x="-79" y="-48" width="158" height="106" rx="18"/><path d="M-17-25L31 5L-17 35Z" fill="#822758"/>'],
  bach: ['#4141a0','#b3acff','<path d="M-43-40L58-57V30A23 17-23 1 1 47 17V-21L-32-7V46A23 17-23 1 1-43 33ZM-32-25L47-38V-46L-32-33Z" fill-rule="evenodd"/>'],
  'without-a-piano': ['#04649c','#8ed8ff','<path d="M-88 5L85-56L-12 79L-23 22L57-37L-33 10ZM3 40L38 64L85-56Z"/>'],
  free: ['#b33254','#fda29a','<path d="M0 65C-132-10-47-87 0-37C47-87 132-10 0 65Z"/>'],
  'practice-notebook': ['#06795e','#d1e87c','<rect x="-53" y="-55" width="111" height="128" rx="13"/><path d="M-63-31h20M-63-5h20M-63 21h20M-63 47h20M-18 17l16 16L35-10" stroke="#0f5945" fill="none" stroke-linecap="round" stroke-width="10"/>'],
  'sight-reader': ['#4248ad','#e796ff','<path d="M-99 4Q0-106 99 4Q0 114-99 4Z"/><circle cy="4" r="40" fill="#262258"/><circle cx="12" cy="-9" r="11"/>'],
};

const imagePath = item => `/img/journal/${item.id}.svg`;

function cover(item, standalone = false) {
  const [ink, sky, symbol] = covers[item.id] || covers.bach;
  const id = 'sky-' + item.id;
  const attributes = standalone ? 'xmlns="http://www.w3.org/2000/svg" width="1200" height="960"' : 'class="cover" aria-hidden="true"';
  return `<svg ${attributes} viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2=".95" y2=".6">
      <stop stop-color="#161737"/><stop offset=".54" stop-color="${ink}"/><stop offset="1" stop-color="${sky}"/>
    </linearGradient></defs>
    <path d="M0 0H400V320H0Z" fill="url(#${id})"/>
    <circle cx="235" cy="111" r="117" fill="${sky}" opacity=".66"/>
    <g fill="none" stroke="white" opacity=".35" stroke-width="1.5">
      ${[0,14,28,42,56].map(y => `<path d="M-10 ${82+y}q90-114 210-22T410 ${35+y}"/>`).join('')}
    </g>
    <g class="symbol" transform="translate(202 105) rotate(-8)" fill="#fffdf8">${symbol}</g>
    <g transform="translate(-65 257) rotate(-10)" fill="#12142c">
      <path d="M0 0H540V180H0Z"/>
      ${Array.from({length:15},(_,i) => `<rect x="${i*36}" y="7" width="34" height="167" fill="${i===8?sky:'#fffcf6'}"/>`).join('')}
      ${[1,2,4,5,6,8,9,11,12,13].map(i => `<rect x="${i*36-12}" width="22" height="85" rx="3"/>`).join('')}
    </g></svg>`;
}

function renderPage(lang, current, picker) {
  const t = journalCopy(lang);
  const position = entries.indexOf(current);
  const older = entries[position+1];
  const href = item => localizedPath(lang, route(item));
  const path = href(current);
  const url = absoluteUrl(path);
  const story = item => item[lang] || item.en || item.es;
  const contentLanguage = item => item[lang] ? lang : item.en ? 'en' : 'es';
  const text = current && story(current);
  const title = `${text?.title || t.heading} · ${t.title} · SPino`;
  const description = text?.paragraphs[0] || t.intro;
  const dates = new Intl.DateTimeFormat(lang, { dateStyle:'long', timeZone:'UTC' });
  const months = new Intl.DateTimeFormat(lang, { year:'numeric', month:'long', timeZone:'UTC' });
  function date(item) {
    const stamp = item.date || item.month;
    if (!stamp) return esc(t.memory);
    const label = (item.date ? dates : months).format(new Date(stamp));
    return `<time datetime="${esc(stamp)}">${esc(label)}</time>`;
  }
  const byline = current
    ? `<a class="byline" rel="author" href="${href()}#miguel-coll">${esc(author.name)}</a>`
    : `<span class="byline" id="miguel-coll">${esc(author.name)}</span>`;

  // Use one identity per translation across the index and individual entries.
  const journalUrl = absoluteUrl(href());
  const blog = { '@type':'Blog', '@id':journalUrl + '#blog', url:journalUrl, name:t.heading, inLanguage:lang };
  function posting(item) {
    const postUrl = absoluteUrl(href(item));
    const content = story(item);
    return {
      '@type':'BlogPosting', '@id':postUrl + '#post', url:postUrl, inLanguage:contentLanguage(item),
      mainEntityOfPage:{ '@id':postUrl + '#webpage' }, headline:content.title, description:content.paragraphs[0],
      author, image:absoluteUrl(imagePath(item)),
      // Some recollections only have a month. Never infer a day from the build.
      ...(item.date ? {datePublished:item.date} : {}),
    };
  }
  const mainEntity = current ? {
    ...posting(current), isPartOf:blog, articleBody:text.paragraphs.join('\n\n'),
  } : {
    ...blog, author, description, isPartOf:website, mainEntityOfPage:{ '@id':url + '#webpage' },
    blogPost:entries.map(posting),
  };
  const page = {
    '@type':current ? 'WebPage' : 'CollectionPage', '@id':url + '#webpage',
    url, name:title, description, inLanguage:lang, isPartOf:website, about:notebook,
    mainEntity:{ '@id':mainEntity['@id'] },
  };
  const data = { '@context':'https://schema.org', '@graph':[page, mainEntity] };
  const [read, newerLabel, homeLabel] = copy[lang];
  const newer = entries[position-1];
  const arrow = '<svg aria-hidden="true" class="arrow" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  const all = `<a class="return" href="${href()}">${arrow}${esc(t.index)}</a>`;
  const home = `<a class="return" href="${localizedPath(lang)}">${arrow}${esc(homeLabel)}</a>`;
  function adjacent(item,label) {
    return item ? `<a href="${href(item)}"><span>${esc(label)}${arrow}</span><strong lang="${contentLanguage(item)}">${esc(story(item).title)}</strong></a>` : '';
  }
  const body = current ? `<div class="page-links">${all}<span>${esc(t.title)}</span></div>
    <article id="post" lang="${contentLanguage(current)}">
      <div class="title-page">
        <div>
          <div class="meta" lang="${lang}">${byline} · ${date(current)}</div>
          <h1>${esc(text.title)}</h1>
        </div>
        ${cover(current)}
      </div>
      <div class="prose">${text.paragraphs.map(p => `<p>${esc(p)}</p>`).join('\n      ')}</div>
    </article>
    ${commentsMarkup(lang,current.id)}
    <footer>
      <nav aria-label="${esc(t.title)}">${adjacent(older,t.older)}${adjacent(newer,newerLabel)}</nav>
      <div class="page-links">${all}${home}</div>
    </footer>`
    : `<div class="intro" id="blog">
      <div><span class="kicker">${esc(t.title)}</span><h1>${esc(t.heading)}</h1></div>
      <div><p>${esc(t.intro)}</p>${byline}</div>
    </div>
    <ol reversed>${entries.map((item,i) => `
      <li><a class="story ${i?'archive':'latest'}" href="${href(item)}">
        ${cover(item)}
        <div lang="${contentLanguage(item)}">
          <div class="meta" lang="${lang}">${i===0?`<span>${esc(t.latest)}</span> · `:''}${date(item)}</div>
          <h2>${esc(story(item).title)}</h2>
          <p>${esc(story(item).paragraphs[0])}</p>
${i===0?`          <span class="read" lang="${lang}">${esc(read)}${arrow}</span>`:''}
        </div>${i?arrow:''}
      </a></li>`).join('')}
    </ol>
    <div class="page-links">${home}</div>`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${themeHead}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="${esc(author.name)}">
${current?.date ? `<meta property="article:published_time" content="${esc(current.date)}">` : ''}
${metadata({ path, lang, title, description, translationBase:route(current), type:current?'article':'website' })}
${jsonLd(data)}
<link rel="icon" href="/img/icon-64.png">
<link rel="stylesheet" href="/showcase.css">
<link rel="stylesheet" href="/theme.css">
<link rel="stylesheet" href="/journal.css">
${current?'<link rel="stylesheet" href="/comments.css"><script type="module" src="/comments.js"></script>':''}
<script src="/showcase.js" defer></script>
</head>
<body>
${navigation({lang,root:'/'}, picker, route(current).slice(1))}
<main class="shell journal" id="webpage">${body}</main>
</body>
</html>
`;
}

export async function buildJournal(out, picker) {
  await writeFile(join(out,'journal-ids.json'),JSON.stringify([...ids])+'\n');
  await mkdir(join(out,'journal-admin'),{recursive:true});
  for (const name of ['comments.css','comments.js','journal-admin/index.html','journal-admin/moderation.js']) {
    await writeFile(join(out,name),await readFile(new URL('./'+name,import.meta.url)));
  }
  const styles = await readFile(new URL('./journal.css',import.meta.url), 'utf8');
  await writeFile(join(out,'journal.css'), styles);
  // Publish the same artwork that readers see, once for all five translations.
  await mkdir(join(out,'img/journal'), { recursive:true });
  for (const item of entries) {
    await writeFile(join(out, imagePath(item)), cover(item, true));
  }
  for (const lang of LANGUAGES) {
    for (const item of [null, ...entries]) {
      const dir = join(out, localizedPath(lang,route(item)));
      await mkdir(dir,{recursive:true});
      await writeFile(join(dir,'index.html'),renderPage(lang,item,picker));
    }
  }
}
