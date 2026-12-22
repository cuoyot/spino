import { escapeHtml as esc } from './seo.mjs';

const words = {
  en: {
    more:'Explore tools', zoom:'Enlarge', close:'Close', preview:'Score preview in the catalogue',
    chapters:[
      ['What will you play today?', 'Set aside ten minutes for technique and twenty for the piece you love. Put the routine on your calendar.'],
      ['Your scores, your markings.', 'Choose a piece from the catalogue or open your own PDF or MusicXML. Mark the tricky bars and add your fingering.'],
      ['From the staff to the keys.', 'Warm up with Hanon or pick a score to play at your own tempo. Show or hide hints as you practise.'],
      ['Listen to yourself play.', 'Save a take with the piece. Come back next week and listen for the detail that changed.'],
      ['See where your time goes.', 'Follow twelve weeks of practice. Pick a piece to see how much time you’ve spent with it.']
    ]
  },
  es: {
    more:'Ver herramientas', zoom:'Ampliar', close:'Cerrar', preview:'Vista previa de una partitura del catálogo',
    chapters:[
      ['¿Qué vas a tocar hoy?', 'Diez minutos de técnica y veinte para esa pieza que te encanta. Prepara tu rutina y resérvale un hueco en el calendario.'],
      ['Tus partituras, con tus apuntes.', 'Escoge una obra del catálogo o abre tu PDF o MusicXML. Marca los compases difíciles y anota la digitación.'],
      ['Del pentagrama a las teclas.', 'Calienta con Hanon o elige una partitura para tocar a tu ritmo. Muestra u oculta las pistas mientras practicas.'],
      ['Escúchate al tocar.', 'Guarda una toma junto a la partitura. Vuelve a escucharla la semana que viene y fíjate en qué ha cambiado.'],
      ['¿A qué le dedicas más tiempo?', 'Recorre doce semanas de práctica. Elige una obra y comprueba cuánto tiempo le has dedicado.']
    ]
  },
  ca: {
    more:'Veure les eines', zoom:'Amplia', close:'Tanca', preview:'Vista prèvia d’una partitura del catàleg',
    chapters:[
      ['Què tocaràs avui?', 'Deu minuts de tècnica i vint per a aquella peça que t’encanta. Prepara la rutina i reserva-li una estona al calendari.'],
      ['Les partitures, amb els teus apunts.', 'Tria una obra del catàleg o obre el teu PDF o MusicXML. Marca els compassos difícils i anota la digitació.'],
      ['Del pentagrama a les tecles.', 'Escalfa amb Hanon o tria una partitura per tocar al teu ritme. Mostra o amaga les pistes mentre practiques.'],
      ['Escolta com toques.', 'Desa una gravació amb la partitura. Torna-la a escoltar la setmana vinent i fixa’t en què ha canviat.'],
      ['A què dediques més temps?', 'Repassa dotze setmanes de pràctica. Tria una obra i mira quant de temps hi has dedicat.']
    ]
  },
  de: {
    more:'Werkzeuge ansehen', zoom:'Vergrößern', close:'Schließen', preview:'Notenvorschau im Katalog',
    chapters:[
      ['Was spielst du heute?', 'Zehn Minuten Technik und zwanzig für dein Lieblingsstück. Stelle deinen Übungsplan zusammen und trage ihn in den Kalender ein.'],
      ['Deine Noten, deine Notizen.', 'Wähle ein Stück im Katalog oder öffne eine PDF- oder MusicXML-Datei. Markiere schwierige Takte und ergänze Fingersätze.'],
      ['Von den Noten zu den Tasten.', 'Wärme dich mit Hanon auf oder spiele ein Stück in deinem Tempo. Blende beim Üben die Hinweise ein oder aus.'],
      ['Hör dir beim Spielen zu.', 'Speichere eine Aufnahme beim Stück. Hör sie dir nächste Woche noch einmal an. Was hat sich verändert?'],
      ['Wofür nimmst du dir Zeit?', 'Schau auf zwölf Wochen Übung zurück. Wähle ein Stück und sieh nach, wie lange du daran gearbeitet hast.']
    ]
  },
  hu: {
    more:'Eszközök megtekintése', zoom:'Nagyítás', close:'Bezárás', preview:'A kotta előnézete a katalógusban',
    chapters:[
      ['Mit játszol ma?', 'Tíz perc technika és húsz perc a kedvenc darabodra. Állítsd össze a gyakorlást, és foglalj neki helyet a naptárban.'],
      ['Kottáid és jegyzeteid.', 'Válassz a katalógusból, vagy nyisd meg saját PDF- vagy MusicXML-fájlodat. Jelöld a nehéz ütemeket, és írd be az ujjrendet.'],
      ['A kottától a billentyűkig.', 'Melegíts be Hanon gyakorlataival, vagy válassz egy darabot, és játssz a saját tempódban. Gyakorlás közben be- és kikapcsolhatod a tippeket.'],
      ['Hallgasd vissza a játékod.', 'Mentsd a felvételt a darab mellé. Hallgasd meg újra a jövő héten, és figyeld meg, mi változott.'],
      ['Mire jut a legtöbb idő?', 'Tekintsd át az elmúlt tizenkét hét gyakorlását. Válassz egy darabot, és nézd meg, mennyi időt szántál rá.']
    ]
  }
};

// Pair each story with its original, localized app screens and the full tool descriptions.
const chapters = [
  { images:[0,8,1], tools:[3,9], tint:'#468eff' },
  { images:[2,'catalogue-preview-beta8'], tools:[4,10], tint:'#a581ff' },
  { images:[3,4], tools:[0,1,2,5,6], tint:'#29c3b0' },
  { images:[6], tools:[8], tint:'#ff7996' },
  { images:[5,7], tools:[7,11], tint:'#efaa43' }
];

export function featureTour(t, shots, shot, icons, c, arrow) {
  const w = words[t.lang];
  function picture(key) {
    const file = (typeof key === 'number' ? shots[key] : key);
    const alt = esc(t.shotAlt[key] || w.preview);
    const image = t.shotAlt[key] ? shot(file,key) : `<img src="${t.root}img/${t.lang}/${file}.png" width="1080" height="1920" loading="lazy" alt="${alt}">`;
    return `<a href="${t.root}img/${t.lang}/${file}.png" aria-label="${w.zoom} · ${alt}">${image}</a>`;
  }
  return `<section id="features">
    <h2 class="sr" id="gallery">${t.featuresTitle}</h2>
    <div class="tour">${chapters.map(({images,tools,tint},i) => {
      const [headline,body] = w.chapters[i];
      const next = w.chapters[i+1];
      return `<div class="scene" style="--tint:${tint}">
        <div class="scene-text">
          <div class="chapter-mark">${c.tools} <span>0${i+1} / 0${chapters.length}</span></div>
          <h3>${esc(headline)}</h3><p>${esc(body)}</p>
          <details class="tool-list">
            <summary>${w.more}</summary>
            ${tools.map(n=>{
              const [icon,title,description] = t.features[n];
              return `<article class="feature"><h4>${icons[icon]}${title}</h4><p>${description}</p></article>`;
            }).join('')}
          </details>
          <div class="scene-nav">
            ${next ? `<button type="button" class="advance" hidden aria-label="${c.next} · ${esc(next[0])}">${arrow}</button>` : `<a class="cta" href="#downloads">${c.get}</a>`}
            ${i===1?`<a href="#catalogue">${c.scores} ${arrow}</a>`:i===2?`<a href="#beta">${c.reading} ${arrow}</a>`:''}
          </div>
        </div>
        <figure class="scene-art"><div class="frames">${images.map(picture).join('')}</div>
          <button type="button" hidden class="enlarge" aria-label="${w.zoom} · ${esc(headline)}"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5M5 8h6M8 5v6"/></svg></button>
        </figure>
      </div>`;
    }).join('')}</div>
    ${zoomDialog(t.lang,c,arrow)}
  </section>`;
}

export function zoomDialog(lang, c, arrow) {
  return `<dialog class="zoom" aria-label="${c.gallery}">
      <button type="button" class="zoom-close" aria-label="${words[lang].close}">×</button>
      <figure><div class="zoom-page" tabindex="0"><img alt=""></div><figcaption aria-live="polite"></figcaption></figure>
      <button type="button" class="zoom-prev" aria-label="${c.previous}">${arrow}</button>
      <button type="button" class="zoom-next" aria-label="${c.next}">${arrow}</button>
    </dialog>`;
}
