import { arcadePlayStore } from './store-links.mjs';
import { escapeHtml } from './seo.mjs';

export const arcadeCopy = {
  en: {
    title: 'Read the notes.', accent: 'Keep the beat.',
    intro: 'The music moves towards you. Tap the matching key as each note reaches the line. How long can you keep your streak going?',
    details: 'Android downloads', offline: 'Play offline · No ads',
    alt: ['Four starting difficulties, from Easy to Expert', 'Middle C approaching the line above the piano keys', 'Landscape game with the score beside the streak counter and a full octave below'],
    tips: [
      ['Start with three notes', 'Choose Easy and look for C, E and G. The names fade as you get to know the notes.'],
      ['Build a streak', 'Ten hits in a row earn 250 extra points. Reach twenty to recharge a heart.'],
      ['Watch for the next move', 'A short pause gives you time to find the new keys when the clef or hand position changes.'],
    ],
  },
  es: {
    title: 'Lee las notas.', accent: 'Mantén el pulso.',
    intro: 'La partitura avanza. Toca la tecla correspondiente cuando cada nota llegue a la línea. ¿Cuántas puedes encadenar sin fallar?',
    details: 'Descargas para Android', offline: 'Juega sin conexión · Sin anuncios',
    alt: ['Cuatro dificultades iniciales, de fácil a experto', 'El do central se acerca a la línea sobre el teclado', 'Partida en horizontal con el contador de rachas junto al pentagrama y una octava debajo'],
    tips: [
      ['Empieza con tres notas', 'Elige el modo fácil y busca do, mi y sol. Los nombres van desapareciendo a medida que reconoces las notas.'],
      ['Encadena aciertos', 'Diez aciertos seguidos te dan 250 puntos extra. Si llegas a veinte, recargas un corazón.'],
      ['Anticipa el cambio', 'Cuando cambia la clave o la posición de la mano, una pausa breve te da tiempo para localizar las nuevas teclas.'],
    ],
  },
  ca: {
    title: 'Llegeix les notes.', accent: 'Mantén la pulsació.',
    intro: 'La partitura avança. Toca la tecla corresponent quan cada nota arribi a la línia. Quantes en pots encadenar sense fallar?',
    details: 'Baixades per a Android', offline: 'Juga sense connexió · Sense anuncis',
    alt: ['Quatre dificultats inicials, de fàcil a expert', 'El do central s’acosta a la línia sobre el teclat', 'Partida en horitzontal amb el comptador de ratxes al costat del pentagrama i una octava a sota'],
    tips: [
      ['Comença amb tres notes', 'Tria el mode fàcil i busca el do, el mi i el sol. Els noms es van esvaint a mesura que reconeixes les notes.'],
      ['Encadena encerts', 'Deu encerts seguits et donen 250 punts extra. Si arribes a vint, recarregues un cor.'],
      ['Anticipa el canvi', 'Quan canvia la clau o la posició de la mà, una pausa breu et dona temps de trobar les tecles noves.'],
    ],
  },
  de: {
    title: 'Lies die Noten.', accent: 'Bleib im Takt.',
    intro: 'Die Noten wandern über den Bildschirm. Drücke die passende Taste, sobald die Note die Linie erreicht. Wie lange hält deine Serie?',
    details: 'Android-Downloads (EN)', offline: 'Offline spielen · Ohne Werbung',
    alt: ['Vier Schwierigkeitsgrade von leicht bis Experte', 'Das mittlere C nähert sich der Linie über den Tasten', 'Querformat mit Trefferanzeige neben den Noten und einer Oktave darunter'],
    tips: [
      ['Mit drei Tönen anfangen', 'Wähle die leichteste Stufe und suche C, E und G. Nach einigen Wiederholungen verschwinden die Notennamen.'],
      ['Treffer sammeln', 'Zehn Treffer in Folge bringen 250 Extrapunkte. Bei zwanzig lädst du ein Herz auf.'],
      ['Den Wechsel vorbereiten', 'Bei einem Wechsel von Schlüssel oder Handposition hast du kurz Zeit, die neuen Tasten zu finden.'],
    ],
  },
  hu: {
    title: 'Olvasd a kottát.', accent: 'Tartsd a ritmust.',
    intro: 'A kotta folyamatosan mozog. Amikor a hangjegy eléri a vonalat, üsd le a megfelelő billentyűt. Meddig bírod hiba nélkül?',
    details: 'Android-letöltések (EN)', offline: 'Offline játék · Reklámok nélkül',
    alt: ['Négy nehézségi fokozat a könnyűtől a szakértőig', 'A középső C közeledik a billentyűzet feletti vonalhoz', 'Fekvő nézetben a sorozatszámláló a kotta mellett, alul egy oktávnyi billentyű'],
    tips: [
      ['Kezdj három hanggal', 'Válaszd a könnyű szintet, és keresd a C, E és G hangokat. Néhány ismétlés után eltűnnek a hangnevek.'],
      ['Gyűjts találatokat', 'Tíz egymást követő találatért 250 extra pont jár. Húsz után feltölthetsz egy szívet.'],
      ['Készülj a váltásra', 'Kulcs- vagy kézpozícióváltáskor egy rövid szünet segít megtalálni az új billentyűket.'],
    ],
  },
};

export const arcadeIcon = '<svg aria-hidden="true" viewBox="0 0 42 42" width="38" height="38"><rect width="42" height="42" rx="11" fill="#24213b"/><path fill="#ffdb67" d="m11 7 2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-5 2.6 1-5.5-4-3.9 5.6-.8z"/><path fill="#ff987a" d="M22 10 34 7v7l-9 2v10c0 8-13 12-13 4 0-5 6-7 10-6z"/></svg>';

export function arcadePreview({lang,root}) {
  const c = arcadeCopy[lang];
  const gameLang = ['ca','es'].includes(lang) ? lang : 'en';
  const assets = root + 'arcade-preview-assets/';
  const game = root + 'arcade/';
  const details = game + (gameLang === 'es' ? '' : gameLang + '/');
  return `<section id="arcade" aria-labelledby="arcade-title">
    <div class="arcade-cover">
      <div class="arcade-intro">
        <h2 id="arcade-title">${arcadeIcon}SPino Arcade</h2>
        <p class="arcade-headline">${c.title} <span>${c.accent}</span></p>
        <p class="arcade-lead">${c.intro}</p>
        <div class="actions">
          <a class="cta" href="${details}" hreflang="${gameLang}">${c.details}</a>
          <a class="text-action" href="${escapeHtml(arcadePlayStore)}">Google Play <span aria-hidden="true">↗</span></a>
        </div>
        <small>${c.offline}</small>
      </div>
      <div class="arcade-pair">
        <img loading="lazy" src="${assets}levels-${gameLang}.jpg" width="540" height="960" alt="${c.alt[0]}">
        <img loading="lazy" src="${game}img/phone-game-${gameLang}.png" width="1080" height="1920" alt="${c.alt[1]}">
      </div>
    </div>
    <div class="arcade-guide">
      <img loading="lazy" src="${assets}landscape-${gameLang}.jpg" width="960" height="540" alt="${c.alt[2]}">
      <ol>${c.tips.map(([title,tip])=>`<li><h3>${title}</h3><p>${tip}</p></li>`).join('')}</ol>
    </div>
  </section>`;
}
