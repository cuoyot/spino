import { escapeHTML as esc } from './views.js';

const labels = {
  en: {
    title: 'Developer journal', hint: 'The stories behind SPino',
    heading: 'Between two keyboards',
    intro: 'I wanted to get better at reading music. Here’s how I ended up writing my own piano practice app along the way.',
    profile: 'Profile', index: 'All entries', older: 'Older entry', latest: 'Latest entry', memory: 'Looking back',
  },
  es: {
    title: 'Diario del desarrollador', hint: 'Las historias detrás de SPino',
    heading: 'Entre dos teclados',
    intro: 'Quería aprender a leer mejor las partituras. Aquí te cuento cómo acabé programando mi propio cuaderno de piano.',
    profile: 'Perfil', index: 'Todas las entradas', older: 'Entrada anterior', latest: 'Última entrada', memory: 'Recuerdo',
  },
  ca: {
    title: 'Diari del desenvolupador', hint: 'Les històries que hi ha darrere de SPino',
    heading: 'Entre dos teclats',
    intro: 'Volia aprendre a llegir millor les partitures. Aquí et cont com vaig acabar programant el meu propi quadern de piano.',
    profile: 'Perfil', index: 'Totes les entrades', older: 'Entrada anterior', latest: 'Darrera entrada', memory: 'Record',
  },
  de: {
    title: 'Entwicklertagebuch', hint: 'Die Geschichten hinter SPino',
    heading: 'Zwischen zwei Tastaturen',
    intro: 'Ich wollte besser Noten lesen lernen. Hier erzähle ich, wie ich dabei mein eigenes Übungstagebuch fürs Klavier programmiert habe.',
    profile: 'Profil', index: 'Alle Einträge', older: 'Älterer Eintrag', latest: 'Neuester Eintrag', memory: 'Rückblick',
  },
  hu: {
    title: 'Fejlesztői napló', hint: 'Történetek a SPino születéséről',
    heading: 'Két billentyűzet között',
    intro: 'Szerettem volna jobban olvasni a kottát. Itt mesélem el, hogyan jutottam el odáig, hogy saját gyakorlónaplót írjak a zongorázáshoz.',
    profile: 'Profil', index: 'Összes bejegyzés', older: 'Korábbi bejegyzés', latest: 'Legújabb bejegyzés', memory: 'Visszatekintés',
  },
};

export const journalCopy = lang => labels[lang] || labels.en;

const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';

// A two-bar motif recalls the original sight-reading exercises.
const motif = `<svg class="cp-journal-motif" aria-hidden="true" viewBox="0 0 132 36" fill="currentColor">
  <path d="M0 9h132M0 14h132M0 19h132M0 24h132M0 29h132M65 9v20M125 9v20" fill="none" stroke="currentColor" opacity=".53"/>
  <path d="M130 9v20" stroke="currentColor" stroke-width="3"/>
  ${[[10,29],[25,24],[40,19],[55,14],[76,16.5],[91,21.5],[109,26.5]].map(([x,y],i) =>
    `<g transform="translate(${x} ${y})"><ellipse rx="3.3" ry="2.15" transform="rotate(-22)" stroke="currentColor" stroke-width="1.1" ${i===6?'fill="none"':''}/><path d="${y<=19?'M-3.1 1v15':'M3.1 -1v-15'}" stroke="currentColor" stroke-width="1.2"/></g>`
  ).join('')}
</svg>`;

function story(entry, lang) {
  const language = entry[lang] ? lang : entry.en ? 'en' : 'es';
  return { ...entry[language], language };
}

export function developerJournalMarkup(publishedEntries, id, lang = 'en') {
  // File numbers give publication order even when stories share a month or have no date.
  const entries = [...publishedEntries].reverse();
  const t = journalCopy(lang);
  const position = entries.findIndex(entry => entry.id === id);
  const current = entries[position];
  const months = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dates = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' });
  function entryDate(entry) {
    const value = entry.date || entry.month;
    if (!value) return esc(t.memory);
    const formatter = entry.date ? dates : months;
    return `<time datetime="${esc(value)}">${esc(formatter.format(new Date(value)))}</time>`;
  }
  const back = label => `<button type="button" class="quiet cp-journal-back" data-action="profile-back">${arrow}${esc(label)}</button>`;

  function index() {
    return `<div class="cp-journal-intro">
      <h2 tabindex="-1">${esc(t.heading)}</h2>
      <p>${esc(t.intro)}</p>
      <div class="cp-journal-byline">
        <span class="cp-journal-author">Miguel Coll</span>
        ${entries.length > 1 ? `<button type="button" class="quiet cp-journal-latest" data-action="profile-journal" data-id="${esc(entries[0].id)}">${esc(t.latest)}${arrow}</button>` : ''}
      </div>
    </div>
    <ol reversed>${entries.map((entry, i) => {
      const text = story(entry, lang);
      return `<li><button type="button" class="cp-journal-link" data-action="profile-journal" data-id="${esc(entry.id)}">
        <span class="cp-journal-date"><span aria-hidden="true">${String(entries.length - i).padStart(2,'0')}</span>${entryDate(entry)}</span>
        <strong lang="${text.language}">${esc(text.title)}</strong>
        <span lang="${text.language}" class="cp-journal-excerpt">${esc(text.paragraphs[0])}</span>
        ${arrow}
      </button></li>`;
    }).join('')}</ol>`;
  }

  function article() {
    const text = story(current, lang);
    const older = entries[position + 1];
    const olderText = older && story(older, lang);
    return `<article lang="${text.language}" aria-labelledby="journal-title">
      <h2 id="journal-title" tabindex="-1">${esc(text.title)}</h2>
      ${text.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}
      <footer class="cp-journal-author">Miguel Coll</footer>
    </article>
    <footer class="cp-journal-end">${older ? `<button type="button" class="cp-journal-link" data-action="profile-journal" data-id="${esc(older.id)}">
      <span class="cp-journal-date">${esc(t.older)}</span>
      <strong lang="${olderText.language}">${esc(olderText.title)}</strong>${arrow}
    </button>` : back(t.index)}</footer>`;
  }

  return `<section class="cp-journal">
    <h1>${esc(t.title)}</h1>
    <div class="cp-journal-bar">${back(current ? t.index : t.profile)}${current ? entryDate(current) : motif}</div>
    ${current ? article() : index()}
  </section>`;
}
