import { featureTour, zoomDialog } from './feature-tour.mjs';
import { launchCopy } from './launch-seven.mjs';
import { scoreHero } from './score-hero.mjs';
import { localizedPath, SOCIAL_PROFILES } from './seo.mjs';
import { themeButton } from './theme.mjs';

const labels = {
  es: {
    newTab:'se abre en otra pestaña',
    title:'Tu cuaderno', accent:'de piano.', lead:'Organiza tus partituras, grábate al tocar y escucha cómo avanzas de una sesión a otra.',
    home:'Inicio', explore:'Explorar', tools:'Funciones', scores:'Catálogo', help:'Ayuda', journal:'Diario', download:'Descargar', get:'Descargar gratis',
    reading:'Lectura de partituras', gallery:'Capturas', previous:'Anterior', next:'Siguiente', screens:['Hoy','Repertorio','Progreso'],
  },
  en: {
    newTab:'opens in a new tab',
    title:'Your piano', accent:'notebook.', lead:'Organise your sheet music, record yourself playing and hear your progress from one session to the next.',
    home:'Home', explore:'Explore', tools:'Features', scores:'Catalogue', help:'Help', journal:'Journal', download:'Download', get:'Download free',
    reading:'Reading sheet music', gallery:'Screenshots', previous:'Previous', next:'Next', screens:['Today','Repertoire','Progress'],
  },
  ca: {
    newTab:'s’obre en una pestanya nova',
    title:'El teu quadern', accent:'de piano.', lead:'Organitza les partitures, grava’t mentre toques i escolta com avances d’una sessió a l’altra.',
    home:'Inici', explore:'Explora', tools:'Funcions', scores:'Catàleg', help:'Ajuda', journal:'Diari', download:'Descarrega', get:'Descarrega gratis',
    reading:'Lectura de partitures', gallery:'Captures', previous:'Anterior', next:'Següent', screens:['Avui','Repertori','Progrés'],
  },
  de: {
    newTab:'öffnet sich in einem neuen Tab',
    title:'Dein digitales', accent:'Klavierheft.', lead:'Ordne deine Noten, nimm dein Spiel auf und höre, wie du dich von Übung zu Übung verbesserst.',
    home:'Start', explore:'Entdecken', tools:'Funktionen', scores:'Katalog', help:'Hilfe', journal:'Tagebuch', download:'Download', get:'Gratis laden',
    reading:'Notenlesen', gallery:'Screenshots', previous:'Zurück', next:'Weiter', screens:['Heute','Repertoire','Fortschritt'],
  },
  hu: {
    newTab:'új lapon nyílik meg',
    title:'Saját digitális', accent:'zongoranaplód.', lead:'Rendszerezd a kottáidat, vedd fel a játékodat, és hallgasd meg, hogyan fejlődsz gyakorlásról gyakorlásra.',
    home:'Kezdőlap', explore:'Felfedezés', tools:'Funkciók', scores:'Katalógus', help:'Súgó', journal:'Napló', download:'Letöltés', get:'Ingyenes letöltés',
    reading:'Kottaolvasás', gallery:'Képernyőképek', previous:'Előző', next:'Következő', screens:['Ma','Repertoár','Haladás'],
  }
};
const chevron = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg>';

const socialIcons = {
  YouTube: '<path fill="currentColor" fill-rule="evenodd" d="M12 4c-2.8 0-7.3.1-8.6.5a3 3 0 0 0-2.1 2.1C1 8 1 10.8 1 12s0 4 .3 5.4a3 3 0 0 0 2.1 2.1c1.3.4 5.8.5 8.6.5s7.3-.1 8.6-.5a3 3 0 0 0 2.1-2.1c.3-1.4.3-4.2.3-5.4s0-4-.3-5.4a3 3 0 0 0-2.1-2.1C19.3 4.1 14.8 4 12 4Zm-2.2 4.5v7l6-3.5Z"/>',
  Instagram: '<g fill="none" stroke="currentColor" stroke-width="2.1"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.5"/></g><circle fill="currentColor" cx="17.8" cy="6.3" r="1.3"/>',
};

function socialLinks(lang) {
  const links = Object.entries(SOCIAL_PROFILES).map(([name, url]) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="SPino · ${name} (${labels[lang].newTab})"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">${socialIcons[name]}</svg>${name}</a>`);
  return `<div class="social-links">${links.join('')}</div>`;
}

export function navigation(t, picker, trail = '', download = '') {
  const c = labels[t.lang];
  const root = trail ? localizedPath(t.lang) : '';
  const journal = `<a href="${root}journal/"${trail.startsWith('journal/')?' aria-current="location"':''}>${c.journal}</a>`;
  const quickLinks = `<a href="${root}#features">${c.tools}</a><a href="${root}#catalogue">${c.scores}</a>${journal}<a href="${root}#spino-7">SPino 7</a>`;
  return `<header class="masthead">
    <nav class="shell" aria-label="SPino">
      <a class="brand" href="${root || '#home'}"><img src="${t.root}img/mark-128.png" width="34" height="34" alt="">SPino</a>
      <details class="explore">
        <summary><span>${c.explore}</span>${chevron}<svg class="hamburger" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 8h18M3 16h18"/></svg></summary>
        <div class="flyout">
          <a href="${root || '#home'}">${c.home}</a><a href="${root}#features">${c.tools}</a>
          <a href="${root}#spino-7">SPino 7</a>
          <a href="${root}#beta">${c.reading}</a>
          <a href="${root}#catalogue">${c.scores}</a>
          <a href="${root}#hanon">Hanon</a>${journal}
          <a href="${root}#arcade">SPino Arcade</a><a href="${root}#faq">${c.help}</a>
          ${socialLinks(t.lang)}
        </div>
      </details>
      <div class="shortcuts">${quickLinks}</div>
      <div class="utilities">${themeButton(t.lang)}${picker(t.lang,t.root,trail)}</div>
      <a href="${download || root + '#downloads'}" class="cta nav-download">${c.download}</a>
    </nav>
  </header>`;
}

export function overview(t, shots) {
  const c = labels[t.lang];
  const photo = name => `${t.root}img/${t.lang}/${name}.png?v=2026-11-07-calendar-library-progress-01`;
  return `<section class="hero" id="home">
    <div class="pitch">
      <a class="seven-label" href="#spino-7">${launchCopy(t.lang).label}</a>
      <h1><span class="sr">SPino · </span>${c.title} <span class="tone">${c.accent}</span></h1>
      <p>${c.lead}</p>
      <div class="actions"><a href="#downloads" class="cta">${c.get}</a><a href="#spino-7" class="text-action">${launchCopy(t.lang).more} ${chevron}</a></div>
      <small>Android · iPhone · iPad</small>
    </div>
    <div class="product">
      <div class="devices">
        <div class="tablet">${scoreHero(t)}</div>
        <div class="mobile">
          ${[0,2,5].map((idx,i)=>`<img class="phone" width="1080" height="1920" src="${photo(shots[idx])}" ${i ? '' : `srcset="${t.root}img/${t.lang}/today-432.webp 432w, ${photo(shots[idx])} 1080w" sizes="(max-width: 760px) 22vw, 155px"`} alt="${t.shotAlt[idx]}" ${i?'hidden loading="lazy" decoding="async" fetchpriority="low"':'fetchpriority="high"'}>`).join('')}
        </div>
      </div>
      <div class="selector" role="group" aria-label="${t.shotsTitle}" hidden>
        ${c.screens.map((name,i)=>`<button type="button" aria-pressed="${!i}">${name}</button>`).join('')}
      </div>
    </div>
  </section>`;
}

export function features(t, shots, shot, icons) {
  return featureTour(t, shots, shot, icons, labels[t.lang], chevron);
}

export function screenshotDialog(lang) {
  return zoomDialog(lang, labels[lang], chevron);
}

export function footer(t) {
  const c = labels[t.lang];
  return `<footer class="shell product-footer">
    <span>© ${new Date().getFullYear()} ${t.footer}</span>
    <nav><a href="#features">${c.tools}</a><a href="journal/">${c.journal}</a><a href="#arcade">SPino Arcade</a><a href="#faq">${c.help}</a>
    <a href="mailto:support@spinoapp.com">${t.contact}</a><a href="${t.root}privacy/">${t.privacyLink}</a></nav>
    ${socialLinks(t.lang)}
  </footer>`;
}
