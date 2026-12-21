import { featureLabel } from './feature-request.js';
import { escapeHTML as esc } from './views.js';

export const INDEPENDENT_RELEASE = '6.2.4';
const UPDATE_KEY = 'spino.release-6.2.4';

export const RELEASE_NOTICE_KEY = 'spino.release-notice.v1';

// Installation-local state stays separate from the notebook and cloud backups.
export function createReleaseNoticeState({ storage, version, existingNotebook }) {
  let pending = false;
  try {
    const series = value => String(value || '').match(/^(\d+\.\d+)(?:\.|-|$)/)?.[1];
    const current = series(version), seen = series(storage.getItem(RELEASE_NOTICE_KEY));
    pending = version === INDEPENDENT_RELEASE
      ? Boolean(existingNotebook && !storage.getItem(UPDATE_KEY))
      : Boolean(existingNotebook && current && seen && seen !== current);
    if (version === INDEPENDENT_RELEASE && !existingNotebook) storage.setItem(UPDATE_KEY, 'seen');
    if (!pending && current) storage.setItem(RELEASE_NOTICE_KEY, current);
  } catch { /* Unavailable preference storage must not create repeated prompts. */ }
  return {
    get pending() { return pending; },
    acknowledge(nativeReview = false) {
      pending = false;
      try {
        if (version === INDEPENDENT_RELEASE) storage.setItem(UPDATE_KEY, nativeReview ? 'review-pending' : 'seen');
        storage.setItem(RELEASE_NOTICE_KEY, version.match(/^(\d+\.\d+)/)?.[1] || version); } catch {}
    },
    takeNativeReview() {
      try {
        if (version !== INDEPENDENT_RELEASE || storage.getItem(UPDATE_KEY) !== 'review-pending') return false;
        storage.setItem(UPDATE_KEY, 'seen');
        return true;
      } catch { return false; }
    },
  };
}

const COPY = {
  en: { title: 'What’s new in SPino', interface: 'A clearer interface', interfaceText: 'More readable Calendar, Library and Progress screens, with clearer practice controls.', catalogue: 'An easier catalogue', catalogueText: 'Find and organize scores and choose the edition you want to practise.', xml: 'More comfortable MusicXML reading', xmlText: 'Choose instruments, zoom from 20 to 300%, and show or hide names, credits and fingering.', feedback: 'Your opinion will help us make SPino even better.', rate: 'Rate SPino', next: 'Continue' },
  es: { title: 'Novedades de SPino', interface: 'Una interfaz más clara', interfaceText: 'Calendario, Biblioteca y Progreso más legibles, con controles de práctica más claros.', catalogue: 'Un catálogo más cómodo', catalogueText: 'Encuentra y organiza partituras y elige la edición que quieres practicar.', xml: 'Mejor lectura de MusicXML', xmlText: 'Elige instrumentos, ajusta el zoom del 20 al 300 % y muestra u oculta nombres, créditos y digitaciones.', feedback: 'Tu opinión nos ayudará a mejorar aún más SPino.', rate: 'Valorar SPino', next: 'Continuar' },
  ca: { title: 'Novetats de SPino', interface: 'Una interfície més clara', interfaceText: 'Calendari, Biblioteca i Progrés més llegibles, amb controls de pràctica més clars.', catalogue: 'Un catàleg més còmode', catalogueText: 'Troba i organitza partitures i tria l’edició que vols practicar.', xml: 'Millor lectura de MusicXML', xmlText: 'Tria instruments, ajusta el zoom del 20 al 300 % i mostra o amaga noms, crèdits i digitacions.', feedback: 'La teva opinió ens ajudarà a millorar encara més SPino.', rate: 'Valora SPino', next: 'Continua' },
  de: { title: 'Neu in SPino', interface: 'Eine übersichtlichere Oberfläche', interfaceText: 'Kalender, Bibliothek und Fortschritt sind besser lesbar und die Übungssteuerung ist klarer.', catalogue: 'Ein einfacherer Katalog', catalogueText: 'Noten finden und ordnen sowie die gewünschte Ausgabe zum Üben wählen.', xml: 'Angenehmeres Lesen von MusicXML', xmlText: 'Instrumente wählen, von 20 bis 300 % zoomen und Namen, Angaben und Fingersätze ein- oder ausblenden.', feedback: 'Deine Meinung hilft uns, SPino weiter zu verbessern.', rate: 'SPino bewerten', next: 'Weiter' },
  hu: { title: 'A SPino újdonságai', interface: 'Áttekinthetőbb felület', interfaceText: 'Jobban olvasható naptár, könyvtár és fejlődési nézet, egyértelműbb gyakorlási vezérlőkkel.', catalogue: 'Kényelmesebb katalógus', catalogueText: 'Kották keresése és rendezése, valamint a gyakorolni kívánt kiadás kiválasztása.', xml: 'Kényelmesebb MusicXML-olvasás', xmlText: 'Hangszerválasztás, 20–300%-os nagyítás, valamint elrejthető nevek, szerzői adatok és ujjrendek.', feedback: 'Véleményed segít a SPino további fejlesztésében.', rate: 'SPino értékelése', next: 'Folytatás' },
};
export const releaseNoticeCopy = language => COPY[language] || COPY.en;
const UPDATE_COPY = {
  en: ['A clearer practice summary, simpler calendar controls and more room for long titles on mobile.', 'I develop SPino independently. What would make your practice easier? Even a small idea can help shape the app.', 'Send feedback'],
  es: ['Un resumen de práctica más claro, controles de calendario más sencillos y más espacio para títulos largos en móvil.', 'Desarrollo SPino de forma independiente. ¿Qué te facilitaría la práctica? Hasta una pequeña idea puede ayudar a mejorar la app.', 'Enviar sugerencias'],
  ca: ['Un resum de pràctica més clar, controls de calendari més senzills i més espai per als títols llargs al mòbil.', 'Desenvolupo SPino de manera independent. Què et facilitaria la pràctica? Fins i tot una petita idea pot ajudar a millorar l’app.', 'Envia suggeriments'],
  de: ['Eine übersichtlichere Übungszusammenfassung, einfachere Kalenderfunktionen und mehr Platz für lange Titel auf dem Handy.', 'Ich entwickle SPino unabhängig. Was würde dir das Üben erleichtern? Auch eine kleine Idee kann die App verbessern.', 'Feedback senden'],
  hu: ['Áttekinthetőbb gyakorlási összefoglaló, egyszerűbb naptár és több hely a hosszú címeknek mobilon.', 'Független fejlesztőként készítem a SPinót. Mi könnyítené meg a gyakorlásodat? Egy apró ötlet is segíthet jobbá tenni az appot.', 'Visszajelzés küldése'],
};
const STUDIO_NEWS = {
  es: [["Studio", "Con Studio puedes dividir una obra en pasajes, comparar secciones relacionadas y revisar propuestas de estudio antes de aplicarlas."], ["Villancicos", "Practica 11 villancicos con 22 partituras gratuitas sin conexión, clasificadas por nivel y con planes de 10 minutos en inglés."]],
  en: [["Studio", "Use Studio to divide a piece into passages, compare related sections and review study suggestions before applying them."], ["Christmas carols", "Play 11 Christmas carols with 22 free offline scores, grouped by level with 10-minute practice plans in English."]],
  ca: [["Studio", "Amb Studio pots dividir una obra en passatges, comparar seccions relacionades i revisar propostes d’estudi abans d’aplicar-les."], ["Nadales", "Practica 11 nadales amb 22 partitures gratuïtes sense connexió, classificades per nivell i amb plans de 10 minuts en anglès."]],
  de: [["Studio", "Mit Studio kannst du Stücke in Abschnitte gliedern, verwandte Stellen vergleichen und Übungsvorschläge vor der Übernahme prüfen."], ["Weihnachtslieder", "Übe 11 Weihnachtslieder mit 22 kostenlosen Offline-Notenausgaben nach Spielniveau und 10-Minuten-Übungsplänen auf Englisch."]],
  hu: [["Studio", "A Studio segítségével szakaszokra bonthatod a darabokat, összehasonlíthatod a kapcsolódó részeket, és alkalmazás előtt áttekintheted a gyakorlási javaslatokat."], ["Karácsonyi dalok", "Gyakorolj 11 karácsonyi dalt 22 ingyenes, offline kottával, nehézségi szint és 10 perces angol gyakorlási terv alapján."]],
};
const READING_NEWS = {
  en: [
    ['28 sight-reading levels', 'Start with three notes in one hand. Add a simple bass line and learn to prepare changes of hand position.'],
    ['From guided to independent reading', 'Adjust note size and bar width. Use interval and pulse hints, then try a new piece without help. Review your progress with MIDI or self-assessment.'],
    ["Developer journal", "Read the stories offline in Profile. Open the website for recent entries and comments."],
  ],
  es: [
    ['28 niveles de lectura a primera vista', 'Empieza con tres notas en una mano. Añade un bajo sencillo y aprende a preparar los cambios de posición.'],
    ['De la lectura guiada a la autónoma', 'Ajusta el tamaño de las notas y el ancho de los compases. Usa las pistas de intervalos y pulso, y prueba una pieza nueva sin ayudas. Revisa tu progreso con MIDI o una autoevaluación.'],
    ["Diario del desarrollador", "Lee las historias sin conexión desde Perfil. En la web encontrarás las últimas entradas y los comentarios."],
  ],
  ca: [
    ['28 nivells de lectura a vista', 'Comença amb tres notes amb una mà. Afegeix un baix senzill i aprèn a preparar els canvis de posició.'],
    ['De la lectura guiada a l’autònoma', 'Ajusta la mida de les notes i l’amplada dels compassos. Fes servir les pistes d’intervals i pulsació i prova una peça nova sense ajudes. Revisa el progrés amb MIDI o una autoavaluació.'],
    ["Diari del desenvolupador", "Llegeix les històries sense connexió des del Perfil. Al web trobaràs les darreres entrades i els comentaris."],
  ],
  de: [
    ['Vom Blatt spielen in 28 Stufen', 'Beginne mit drei Noten in einer Hand. Ergänze einen einfachen Bass und lerne, Lagenwechsel vorzubereiten.'],
    ['Schritt für Schritt selbstständig lesen', 'Passe Notengröße und Taktbreite an. Nutze Hinweise zu Intervallen und Puls und probiere dann ein neues Stück ohne Hilfen. Prüfe deinen Fortschritt mit MIDI oder per Selbsteinschätzung.'],
    ["Entwicklertagebuch", "Lies die Geschichten im Profil offline. Auf der Website findest du die neuesten Einträge und Kommentare."],
  ],
  hu: [
    ['Lapról olvasás 28 szinten', 'Kezdj három hanggal, egy kézzel. Adj hozzá egyszerű basszust, és tanuld meg előkészíteni a helyzetváltásokat.'],
    ['Segítséggel, majd önállóan', 'Állítsd be a hangjegyméretet és az ütemszélességet. Használd a hangközök és a lüktetés jelöléseit, majd próbálj ki egy új darabot segítség nélkül. Kövesd a haladásodat MIDI-vel vagy önértékeléssel.'],
    ["Fejlesztői napló", "A Profilban offline is olvashatod a történeteket. A legújabb bejegyzéseket és hozzászólásokat a weboldalon találod."],
  ],
};
export function releaseNoticeMarkup(version, language, {nativeReview = false} = {}) {
  const c = releaseNoticeCopy(language);
  if (version === INDEPENDENT_RELEASE) {
    const [changes, feedback, send] = UPDATE_COPY[language] || UPDATE_COPY.en;
    return `<section class="cp-release-notice" data-release-notice>
      <p class="cp-release-version">SPino ${esc(version)}</p>
      <p>${esc(changes)}</p><p class="cp-release-feedback">${esc(feedback)}</p>
      <div class="cp-actions cp-release-actions">
        <button type="button" class="primary" data-action="close-dialog">${esc(c.next)}</button>
        <button type="button" data-action="release-notice-feedback">${esc(send)}</button>
        ${nativeReview ? '' : `<button type="button" data-action="release-notice-rate">${esc(c.rate)}</button>`}
      </div>
    </section>`;
  }
  const seriesNews = /^7\.0\./.test(version) ? READING_NEWS : /^6\.3\./.test(version) ? STUDIO_NEWS : null;
  const news = seriesNews
    ? seriesNews[language] || seriesNews.en
    : [[c.interface,c.interfaceText],[c.catalogue,c.catalogueText],[c.xml,c.xmlText]];
  return `<section class="cp-release-notice" data-release-notice><p class="cp-release-version">SPino ${esc(version)}</p><ul class="cp-release-list">${news.map(([title,text])=>`<li><strong>${esc(title)}</strong><p>${esc(text)}</p></li>`).join('')}</ul><p class="cp-release-feedback">${esc(c.feedback)}</p><div class="cp-actions cp-release-actions"><button type="button" class="primary" data-action="close-dialog">${esc(c.next)}</button><button type="button" data-action="release-notice-rate">${esc(c.rate)}</button><button type="button" data-action="feature-request">${esc(featureLabel(language))}</button></div></section>`;
}
