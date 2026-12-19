import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { journalCopy } from '../../src/companion/developer-journal.js';
import { themeButton, themeHead } from './theme.mjs';
import { LANGUAGES, localizedPath, absoluteUrl, metadata, jsonLd, escapeHtml as esc } from './seo.mjs';

const directory = new URL('../../docs/developer-journal/', import.meta.url);
const files = (await readdir(directory)).filter(name => name.endsWith('.json')).sort().reverse();
const entries = await Promise.all(files.map(async name => JSON.parse(await readFile(new URL(name, directory), 'utf8'))));
const ids = new Set();
for (const { id } of entries) {
  if (!/^[a-z0-9-]+$/.test(id) || ids.has(id)) throw Error(`Invalid journal identifier: ${id}`);
  ids.add(id);
}
const author = 'Miguel Coll';
const route = entry => entry ? `/journal/${entry.id}/` : '/journal/';
export const journalBases = [route(), ...entries.map(route)];
export const journalLink = (lang, path = localizedPath(lang,route())) => `<a class="journal-link" href="${path}">${esc(journalCopy(lang).title)}</a>`;
const motif = `<svg aria-hidden="true" class="motif" viewBox="0 0 152 42" fill="currentColor">
  <path d="M1 10h150M1 15h150M1 20h150M1 25h150M1 30h150M76 10v20M144 10v20" stroke="currentColor" opacity=".55"/>
  <path d="M149 10v20" stroke="currentColor" stroke-width="3"/>
  ${[30,25,20,15,17.5,22.5,27.5].map((y,i) => `<g transform="translate(${12 + i*19 + (i>3?4:0)} ${y})"><ellipse rx="3.7" ry="2.55" transform="rotate(-22)" stroke="currentColor" ${i===6?'fill="none"':''}/><path d="${y<=20?'M-3.5 0v16':'M3.5 0v-16'}" stroke="currentColor" stroke-width="1.25"/></g>`).join('')}
</svg>`;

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
  const byline = `<span class="byline">${author}</span>`;
  const number = i => String(entries.length-i).padStart(2,'0');
  const data = {
    '@context':'https://schema.org', '@type':current?'BlogPosting':'Blog',
    url, inLanguage:lang, description, author:{'@type':'Person', name:author},
    ...(current ? { headline:text.title, isPartOf:{'@type':'Blog',url:absoluteUrl(href()),name:t.heading},
      ...(current.date ? {datePublished:current.date} : {}) }
    : {name:t.heading, blogPost:entries.map(item => ({'@type':'BlogPosting',headline:story(item).title,url:absoluteUrl(href(item))}))}),
  };
  const arrow = '<span class="arrow" aria-hidden="true">→</span>';
  const all = `<a class="journal-link back" href="${href()}"><span aria-hidden="true">←</span><span>${esc(t.index)}</span></a>`;
  const body = current ? `<article lang="${contentLanguage(current)}">
      <div class="meta">${byline} · ${date(current)}</div>
      <h1>${esc(text.title)}</h1>
      ${text.paragraphs.map(p => `<p>${esc(p)}</p>`).join('\n      ')}
    </article>
    <footer>${older ? `<a class="next" href="${href(older)}"><span>${esc(t.older)}<strong lang="${contentLanguage(older)}">${esc(story(older).title)}</strong></span>${arrow}</a>` : all}</footer>`
    : `<div class="intro">
      <div class="mast"><span>${esc(t.title)}</span>${motif}</div>
      <h1>${esc(t.heading)}</h1>
      <p>${esc(t.intro)}</p>${byline}
    </div>
    <ol reversed>${entries.map((item,i) => `
      <li><a class="story" href="${href(item)}">
        <span class="number" aria-hidden="true">${number(i)}</span>
        <div lang="${contentLanguage(item)}">
          <div class="meta" lang="${lang}">${i===0?`<span>${esc(t.latest)}</span> · `:''}${date(item)}</div>
          <h2>${esc(story(item).title)}</h2>
          <p>${esc(story(item).paragraphs[0])}</p>
        </div>${arrow}
      </a></li>`).join('')}
    </ol>`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${themeHead}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${metadata({ path, lang, title, description, translationBase:route(current), type:current?'article':'website' })}
${jsonLd(data)}
<link rel="icon" href="/img/icon.png">
<link rel="stylesheet" href="/journal.css">
<link rel="stylesheet" href="/theme.css">
</head>
<body>
<div class="wrap">
<header class="top"><a class="brand" href="${localizedPath(lang)}"><img src="/img/icon.png" alt="" width="36" height="36">SPino</a>${current?all:''}${themeButton(lang)}${picker(lang,'/',route(current).slice(1))}</header>
<main>${body}</main>
</div>
</body>
</html>
`;
}

export async function buildJournal(out, picker, sharedStyles) {
  const styles = await readFile(new URL('./journal.css',import.meta.url), 'utf8');
  await writeFile(join(out,'journal.css'), sharedStyles + '\n' + styles);
  for (const lang of LANGUAGES) {
    for (const item of [null, ...entries]) {
      const dir = join(out, localizedPath(lang,route(item)));
      await mkdir(dir,{recursive:true});
      await writeFile(join(dir,'index.html'),renderPage(lang,item,picker));
    }
  }
}
