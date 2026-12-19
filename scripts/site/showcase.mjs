import { themeButton } from './theme.mjs';

const labels = {
  es: {
    title:'Tu cuaderno', accent:'de piano.', lead:'Organiza tus partituras, grábate al tocar y escucha cómo avanzas de una sesión a otra.',
    home:'Inicio', explore:'Explorar', tools:'Funciones', scores:'Catálogo', help:'Ayuda', journal:'Diario', download:'Descargar', get:'Descargar gratis',
    beta:'Prueba la beta 7', reading:'Lectura a primera vista', gallery:'Capturas', previous:'Anterior', next:'Siguiente', screens:['Hoy','Repertorio','Progreso'],
  },
  en: {
    title:'Your piano', accent:'notebook.', lead:'Organise your sheet music, record yourself playing and hear your progress from one session to the next.',
    home:'Home', explore:'Explore', tools:'Features', scores:'Catalogue', help:'Help', journal:'Journal', download:'Download', get:'Download free',
    beta:'Try beta 7', reading:'Sight-reading', gallery:'Screenshots', previous:'Previous', next:'Next', screens:['Today','Repertoire','Progress'],
  },
  ca: {
    title:'El teu quadern', accent:'de piano.', lead:'Organitza les partitures, grava’t mentre toques i escolta com avances d’una sessió a l’altra.',
    home:'Inici', explore:'Explora', tools:'Funcions', scores:'Catàleg', help:'Ajuda', journal:'Diari', download:'Descarrega', get:'Descarrega gratis',
    beta:'Prova la beta 7', reading:'Lectura a vista', gallery:'Captures', previous:'Anterior', next:'Següent', screens:['Avui','Repertori','Progrés'],
  },
  de: {
    title:'Dein digitales', accent:'Klavierheft.', lead:'Ordne deine Noten, nimm dein Spiel auf und höre, wie du dich von Übung zu Übung verbesserst.',
    home:'Start', explore:'Entdecken', tools:'Funktionen', scores:'Katalog', help:'Hilfe', journal:'Tagebuch', download:'Download', get:'Gratis laden',
    beta:'Beta 7 testen', reading:'Blattspiel', gallery:'Screenshots', previous:'Zurück', next:'Weiter', screens:['Heute','Repertoire','Fortschritt'],
  },
  hu: {
    title:'Saját digitális', accent:'zongoranaplód.', lead:'Rendszerezd a kottáidat, vedd fel a játékodat, és hallgasd meg, hogyan fejlődsz gyakorlásról gyakorlásra.',
    home:'Kezdőlap', explore:'Felfedezés', tools:'Funkciók', scores:'Katalógus', help:'Súgó', journal:'Napló', download:'Letöltés', get:'Ingyenes letöltés',
    beta:'Próbáld ki a 7-es bétát', reading:'Lapról olvasás', gallery:'Képernyőképek', previous:'Előző', next:'Következő', screens:['Ma','Repertoár','Haladás'],
  }
};
const chevron = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg>';

export function navigation(t, picker) {
  const c = labels[t.lang];
  const quickLinks = `<a href="#catalogue">${c.scores}</a><a href="journal/">${c.journal}</a><a href="#beta">Beta 7</a>`;
  return `<header class="masthead">
    <nav class="shell" aria-label="SPino">
      <a class="brand" href="#home"><img src="${t.root}img/icon.png" width="34" height="34" alt="">SPino</a>
      <details class="explore">
        <summary><span>${c.explore}</span>${chevron}<svg class="hamburger" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 8h18M3 16h18"/></svg></summary>
        <div class="flyout">
          <a href="#home">${c.home}</a><a href="#features">${c.tools}</a>
          <a href="#beta">${c.reading} · Beta 7</a>
          <a href="#catalogue">${c.scores}</a><a href="#gallery">${c.gallery}</a>
          <a href="#hanon">Hanon</a><a href="journal/">${c.journal}</a>
          <a href="#arcade">SPino Arcade</a><a href="#faq">${c.help}</a>
        </div>
      </details>
      <div class="shortcuts">${quickLinks}</div>
      <div class="utilities">${themeButton(t.lang)}${picker(t.lang,t.root)}</div>
      <a href="#downloads" class="cta nav-download">${c.download}</a>
    </nav>
  </header>`;
}

export function overview(t, shots) {
  const c = labels[t.lang];
  const photo = name => `${t.root}img/${t.lang}/${name}.png?v=2026-11-07-calendar-library-progress-01`;
  return `<section class="hero" id="home">
    <div class="pitch">
      <h1><span class="sr">SPino · </span>${c.title} <span class="tone">${c.accent}</span></h1>
      <p>${c.lead}</p>
      <div class="actions"><a href="#downloads" class="cta">${c.get}</a><a href="#beta" class="text-action">${c.beta} ${chevron}</a></div>
      <small>Android · iPhone · iPad</small>
    </div>
    <div class="product">
      <div class="devices">
        <div class="tablet"><img src="${photo('wide-reading')}" alt="${t.wideAlt}" width="2560" height="1600" fetchpriority="high"></div>
        <div class="mobile">
          ${[0,2,5].map((idx,i)=>`<img class="phone" width="1080" height="1920" src="${photo(shots[idx])}" alt="${t.shotAlt[idx]}" ${i?'hidden':'fetchpriority="high"'}>`).join('')}
        </div>
      </div>
      <div class="selector" role="group" aria-label="${t.shotsTitle}" hidden>
        ${c.screens.map((name,i)=>`<button type="button" aria-pressed="${!i}">${name}</button>`).join('')}
      </div>
    </div>
  </section>`;
}

export function gallery(t, shots, shot) {
  const c = labels[t.lang];
  return `<section id="gallery">
    <div class="gallery-head"><h2>${t.shotsTitle}</h2><div class="steppers" hidden>
      <button aria-label="${c.previous}">${chevron}</button><output></output><button aria-label="${c.next}">${chevron}</button>
    </div></div>
    <div class="slides">
      ${shots.map((name,i)=>`<figure>${shot(name,i)}<figcaption>${t.shotAlt[i]}</figcaption></figure>`).join('')}
      ${['wide','landscape'].map(name=>`<figure><img src="${t.root}img/${t.lang}/${name}-reading.png?v=2026-10-23-de-hu-04" alt="${t[name+'Alt']}" loading="lazy"><figcaption>${t[name+'Alt']}</figcaption></figure>`).join('')}
    </div>
    <p class="shots-note">${t.shotsNote}</p>
  </section>`;
}

export function footer(t) {
  const c = labels[t.lang];
  return `<footer class="shell">
    <span>© ${new Date().getFullYear()} ${t.footer}</span>
    <nav><a href="#features">${c.tools}</a><a href="#gallery">${c.gallery}</a><a href="#faq">${c.help}</a>
    <a href="mailto:support@spinoapp.com">${t.contact}</a><a href="${t.root}privacy/">${t.privacyLink}</a></nav>
  </footer>`;
}
