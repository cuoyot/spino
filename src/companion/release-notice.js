import { updateScore } from './update-score.js';
import { featureLabel } from './feature-request.js';
import { escapeHTML as esc } from './views.js';

export const INDEPENDENT_RELEASE = '6.2.4';
const UPDATE_KEY = 'spino.release-6.2.4';
const SOCIAL_NOTICE_KEY = 'spino.release-notice.7-social';

export const RELEASE_NOTICE_KEY = 'spino.release-notice.v1';

// Installation-local state stays separate from the notebook and cloud backups.
export function createReleaseNoticeState({ storage, version, existingNotebook }) {
  let pending = false;
  try {
    const series = value => String(value || '').match(/^(\d+\.\d+)(?:\.|-|$)/)?.[1];
    const current = series(version), seen = series(storage.getItem(RELEASE_NOTICE_KEY));
    // Earlier 7.0 testers saw the original three highlights before sharing shipped.
    const sharingUpdate = current === '7.0' && seen === current && storage.getItem(SOCIAL_NOTICE_KEY) !== 'seen';
    pending = version === INDEPENDENT_RELEASE
      ? Boolean(existingNotebook && !storage.getItem(UPDATE_KEY))
      : Boolean(existingNotebook && current && seen && (seen !== current || sharingUpdate));
    if (version === INDEPENDENT_RELEASE && !existingNotebook) storage.setItem(UPDATE_KEY, 'seen');
    if (!pending && current) {
      if (current === '7.0') storage.setItem(SOCIAL_NOTICE_KEY, 'seen');
      storage.setItem(RELEASE_NOTICE_KEY, current);
    }
  } catch { /* Unavailable preference storage must not create repeated prompts. */ }
  return {
    get pending() { return pending; },
    acknowledge(nativeReview = false) {
      pending = false;
      try {
        if (isSeven(version)) storage.setItem(SOCIAL_NOTICE_KEY, 'seen');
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
const SEVEN_ONE_NEWS = {
  en: [
    ['Studio on both devices', 'Update both devices and sync the same Google Drive notebook to share existing maps. JSON and ZIP backups include them too.'],
    ['Metronome on the score', 'Follow the beat in a PDF and loop a bar. Studio and the metronome use the same bar numbers.'],
    ['Annotate your scores', 'Make a PDF from MusicXML and add text and musical notes. You can still open the original.'],
    ['Review your playing', 'Compare audio or MIDI recordings with MusicXML or MXL to check notes and timing. Save results in Progress on this device.'],
  ],
  es: [
    ['Estudio en ambos dispositivos', 'Actualiza los dos dispositivos y sincroniza el mismo cuaderno de Google Drive para compartir tus esquemas. Las copias JSON y ZIP también los incluyen.'],
    ['Metrónomo en la partitura', 'Sigue el pulso en el PDF y repite un compás. Estudio y el metrónomo numeran igual los compases.'],
    ['Anota tus partituras', 'Crea un PDF a partir de MusicXML y añade texto y figuras musicales. Podrás seguir abriendo el original.'],
    ['Revisa tu interpretación', 'Compara grabaciones de audio o MIDI con MusicXML o MXL para revisar notas y ritmo. Guarda los resultados en Progreso en este dispositivo.'],
  ],
  ca: [
    ['Estudi als dos dispositius', 'Actualitza tots dos dispositius i sincronitza el mateix quadern de Google Drive per compartir els teus esquemes. Les còpies JSON i ZIP també els inclouen.'],
    ['Metrònom a la partitura', 'Segueix la pulsació al PDF i repeteix un compàs. Estudi i el metrònom numeren igual els compassos.'],
    ['Anota les partitures', 'Crea un PDF a partir de MusicXML i afegeix-hi text i figures musicals. Podràs continuar obrint l’original.'],
    ['Revisa la interpretació', 'Compara gravacions d’àudio o MIDI amb MusicXML o MXL per revisar notes i ritme. Desa els resultats a Progrés en aquest dispositiu.'],
  ],
  de: [
    ['Studio auf beiden Geräten', 'Aktualisiere beide Geräte und synchronisiere dasselbe Notizbuch über Google Drive. So übernimmst du deine Studio-Übersichten. Auch JSON- und ZIP-Sicherungen enthalten sie.'],
    ['Metronom im Notenblatt', 'Folge dem Puls im PDF und wiederhole einzelne Takte. Studio und Metronom verwenden dieselben Taktnummern.'],
    ['Noten ergänzen', 'Erstelle aus MusicXML ein PDF und füge Text und Noten hinzu. Das Original bleibt verfügbar.'],
    ['Dein Spiel auswerten', 'Vergleiche Audio- oder MIDI-Aufnahmen mit MusicXML oder MXL und prüfe Töne und Rhythmus. Speichere die Ergebnisse unter Fortschritt auf diesem Gerät.'],
  ],
  hu: [
    ['Stúdió mindkét eszközön', 'Frissítsd az alkalmazást mindkét eszközön, majd szinkronizáld ugyanazt a füzetet a Google Drive-on. A formai vázlatok a JSON- és ZIP-mentésekbe is bekerülnek.'],
    ['Metronóm a kottán', 'Kövesd a lüktetést a PDF-ben, és ismételj meg egy ütemet. A Stúdió és a metronóm ugyanúgy számozza az ütemeket.'],
    ['Jegyzetelj a kottán', 'Készíts PDF-et a MusicXML-kottából, majd adj hozzá szöveget és hangjegyeket. Az eredetit továbbra is megnyithatod.'],
    ['Ellenőrizd a játékodat', 'Hasonlítsd össze a hang- vagy MIDI-felvételt a MusicXML- vagy MXL-kottával. Ellenőrizd a hangokat és a ritmust, majd mentsd az eredményt ezen az eszközön a Haladás nézetben.'],
  ],
};
const SEVEN = {
  en: {
    skip: 'Skip', title: 'Your piano practice notebook', intro: 'Plan your practice and track your progress. Choose from 28 difficulty levels for sight-reading.',
    start: 'Practise sight-reading',
    social: ['Share on social media', 'Show your progress with 20 designs, photos and videos.'],
    midi: ['MIDI feedback', 'Check notes and timing separately. Replay tricky bars.'],
    studio: ['Studio in your PDFs', 'Mark passages and add notes as you practise.'],
    journal: ['Developer journal', 'Read the story behind SPino offline in Profile.'],
  },
  es: {
    skip: 'Saltar', title: 'Tu cuaderno de piano', intro: 'Planifica tus sesiones y sigue tu progreso. Practica la lectura de partituras con 28 niveles de dificultad.',
    start: 'Practicar lectura',
    social: ['Comparte en redes', 'Muestra tu progreso con 20 diseños, fotos y vídeos.'],
    midi: ['Resultados con MIDI', 'Revisa notas y ritmo por separado. Repite los compases difíciles.'],
    studio: ['Estudio en tus PDF', 'Marca pasajes y añade notas mientras practicas.'],
    journal: ['Diario del desarrollador', 'Lee la historia de SPino sin conexión desde Perfil.'],
  },
  ca: {
    skip: 'Ometre', title: 'El teu quadern de piano', intro: 'Planifica les sessions i segueix el teu progrés. Practica la lectura de partitures amb 28 nivells de dificultat.',
    start: 'Practica la lectura',
    social: ['Comparteix a les xarxes', 'Mostra el teu progrés amb 20 dissenys, fotos i vídeos.'],
    midi: ['Resultats amb MIDI', 'Revisa notes i ritme per separat. Repeteix els compassos difícils.'],
    studio: ['Estudi als teus PDF', 'Marca passatges i afegeix notes mentre practiques.'],
    journal: ['Diari del desenvolupador', 'Llegeix la història de SPino sense connexió des del Perfil.'],
  },
  de: {
    skip: 'Überspringen', title: 'Dein Klaviertagebuch', intro: 'Plane deine Übezeit und verfolge deine Fortschritte. Übe das Blattspiel in 28 Schwierigkeitsstufen.',
    start: 'Blattspiel üben',
    social: ['Auf Social Media teilen', 'Zeig deine Fortschritte mit 20 Designs, Fotos und Videos.'],
    midi: ['MIDI-Feedback', 'Prüfe Töne und Rhythmus getrennt. Wiederhole schwierige Takte.'],
    studio: ['Studio im PDF', 'Markiere Passagen und mach dir beim Üben Notizen.'],
    journal: ['Entwicklertagebuch', 'Lies im Profil auch offline, wie SPino entstanden ist.'],
  },
  hu: {
    skip: 'Kihagyás', title: 'A zongoranaplód', intro: 'Tervezd meg a gyakorlást, és kövesd a fejlődésed. A lapról olvasáshoz 28 nehézségi szint közül választhatsz.',
    start: 'Lapról olvasás',
    social: ['Oszd meg a haladásod', 'Posztolj fotókat és videókat. Válassz 20 sablon közül.'],
    midi: ['MIDI-visszajelzés', 'Ellenőrizd külön a hangokat és a ritmust. Ismételd a nehéz ütemeket.'],
    studio: ['Stúdió a PDF-ben', 'Jelölj ki részleteket és jegyzetelj gyakorlás közben.'],
    journal: ['Fejlesztői napló', 'A Profilban offline is olvashatsz a SPino történetéről.'],
  },
};

const isSeven = version => /^7\.0\./.test(version);
export function releaseNoticeCopy(language, version) {
  const copy = COPY[language] || COPY.en;
  if (!isSeven(version)) return copy;
  return { ...copy, title: 'SPino 7', skip: (SEVEN[language] || SEVEN.en).skip };
}

function sevenMarkup(language, copy) {
  const t = SEVEN[language] || SEVEN.en;
  const feature = key => {
    const [title, detail] = t[key];
    return `<li><img src="./brand/update-${key}.svg" alt="" width="144" height="104">
      <div><h4>${esc(title)}</h4><p>${esc(detail)}</p></div></li>`;
  };
  return `<section class="cp-seven" data-release-notice>
    <div class="cp-seven-cover">
      ${updateScore(language)}
      <h3>${esc(t.title).replace(/piano|Klavier|zongora/, '<span>$&</span>')}</h3>
      <p>${esc(t.intro)}</p>
      <button type="button" data-action="release-notice-read">${esc(t.start)}
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
      </button>
    </div>
    <ul>${feature('social')}${feature('midi')}${feature('studio')}${feature('journal')}</ul>
    <footer>
      <button type="button" data-action="release-notice-rate">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 3.1 6.5 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1Z"/></svg>
        ${esc(copy.rate)}
      </button>
      <button type="button" data-action="feature-request">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9H9Zm0 3h6m-4 3h2"/></svg>
        ${esc(featureLabel(language))}
      </button>
    </footer>
  </section>`;
}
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
  if (isSeven(version)) return sevenMarkup(language, c);
  const seriesNews = /^7\.1\./.test(version) ? SEVEN_ONE_NEWS
    : /^6\.3\./.test(version) ? STUDIO_NEWS : null;
  const news = seriesNews
    ? seriesNews[language] || seriesNews.en
    : [[c.interface,c.interfaceText],[c.catalogue,c.catalogueText],[c.xml,c.xmlText]];
  return `<section class="cp-release-notice" data-release-notice><p class="cp-release-version">SPino ${esc(version)}</p><ul class="cp-release-list">${news.map(([title,text])=>`<li><strong>${esc(title)}</strong><p>${esc(text)}</p></li>`).join('')}</ul><p class="cp-release-feedback">${esc(c.feedback)}</p><div class="cp-actions cp-release-actions"><button type="button" class="primary" data-action="close-dialog">${esc(c.next)}</button><button type="button" data-action="release-notice-rate">${esc(c.rate)}</button><button type="button" data-action="feature-request">${esc(featureLabel(language))}</button></div></section>`;
}
