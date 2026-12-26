const copy = {
  en: {
    more: 'Discover SPino 7', label: 'New in SPino 7', title: 'Your week at the piano, in a poster.',
    intro: 'Turn a session or a week of practice into a story. Pick one of 20 designs, add your photos and videos, and share it with friends.',
    gallery: 'Choose a cover style', styles: ['Impressionism', 'Grunge 93', 'Cubism'],
    example: 'A sample week at the piano with 3 hours and 20 minutes of practice over 5 days.',
    reading: 'Read at your own pace', levels: 'Explore 28 levels and check notes and rhythm separately with MIDI.',
    technique: 'See the scale before you play', scales: 'Follow the notes on the staff and the 3D keyboard, then try them in thirds.',
    detail: 'Look back at your session', time: 'See how much time you spent on each piece and exercise.',
    beta: 'SPino Beta installs alongside the stable app with its own notebook. Follow the beat in PDF scores, correct a bar or practice with up to 8 clicks per beat. In Multimedia, analyze tempo and dynamics in audio and MIDI recordings on your device.'
  },
  es: {
    more: 'Descubre la 7', label: 'Novedades de SPino 7', title: 'Tu semana al piano, hecha póster.',
    intro: 'Convierte una práctica o el progreso de toda la semana en una historia. Elige entre 20 diseños, añade tus fotos y vídeos y compártela con quien quieras.',
    gallery: 'Elige una portada', styles: ['Impresionismo', 'Grunge 93', 'Cubismo'],
    example: 'Ejemplo de una semana al piano con 3 horas y 20 minutos de práctica en 5 días.',
    reading: 'Lee a tu ritmo', levels: 'Explora 28 niveles y revisa por separado las notas y el ritmo con MIDI.',
    technique: 'Visualiza la escala antes de tocar', scales: 'Sigue las notas en el pentagrama y el teclado 3D. Después, prueba a tocar en terceras.',
    detail: 'Repasa tu sesión', time: 'Descubre cuánto tiempo has dedicado a cada obra y ejercicio.',
    beta: 'SPino Beta se instala junto a la versión estable y tiene su propio cuaderno. Sigue los pulsos en tus PDF, corrige un compás o practica con hasta 8 clics por pulso. En Multimedia, analiza el tempo y la intensidad de tus grabaciones de audio y MIDI en el dispositivo.'
  },
  ca: {
    more: 'Descobreix la 7', label: 'Novetats de SPino 7', title: 'La teva setmana al piano, feta pòster.',
    intro: 'Converteix una pràctica o el progrés de tota la setmana en una història. Tria entre 20 dissenys, afegeix-hi fotos i vídeos i comparteix-la amb qui vulguis.',
    gallery: 'Tria una portada', styles: ['Impressionisme', 'Grunge 93', 'Cubisme'],
    example: 'Exemple d’una setmana al piano amb 3 hores i 20 minuts de pràctica en 5 dies.',
    reading: 'Llegeix al teu ritme', levels: 'Explora 28 nivells i revisa per separat les notes i el ritme amb MIDI.',
    technique: 'Visualitza l’escala abans de tocar', scales: 'Segueix les notes al pentagrama i al teclat 3D. Després, prova de tocar en terceres.',
    detail: 'Repassa la sessió', time: 'Descobreix quant de temps has dedicat a cada obra i exercici.',
    beta: 'SPino Beta s’instal·la al costat de la versió estable i té un quadern propi. Segueix les pulsacions als PDF, corregeix un compàs o practica amb fins a 8 clics per pulsació. A Multimèdia, analitza el tempo i la intensitat de les gravacions d’àudio i MIDI al dispositiu.'
  },
  de: {
    more: 'SPino 7 entdecken', label: 'Neu in SPino 7', title: 'Deine Woche am Klavier als Poster.',
    intro: 'Mach aus einer Übungseinheit oder deinem Wochenfortschritt eine Story. Wähle aus 20 Designs, füge Fotos und Videos hinzu und teile sie mit Freunden.',
    gallery: 'Wähle ein Titelbild', styles: ['Impressionismus', 'Grunge 93', 'Kubismus'],
    example: 'Eine Beispielwoche am Klavier mit 3 Stunden und 20 Minuten Übungszeit an 5 Tagen.',
    reading: 'Lies in deinem Tempo', levels: 'Entdecke 28 Stufen und überprüfe mit MIDI Töne und Rhythmus getrennt.',
    technique: 'Schau dir die Tonleiter vor dem Spielen an', scales: 'Folge den Noten im Notenbild und auf der 3D-Klaviatur. Probiere dann Terzen aus.',
    detail: 'Blicke auf deine Übungszeit zurück', time: 'Sieh nach, wie viel Zeit du jedem Stück und jeder Übung gewidmet hast.',
    beta: 'SPino Beta hat ein eigenes Übungsbuch neben der stabilen App. Folge dem Takt im PDF, korrigiere Schläge oder übe mit bis zu 8 Klicks pro Schlag. Analysiere Tempo und Dynamik von Audio- und MIDI-Aufnahmen lokal unter Multimedia.'
  },
  hu: {
    more: 'Fedezd fel a SPino 7-et', label: 'A SPino 7 újdonságai', title: 'Egy hét a zongoránál, egy plakáton.',
    intro: 'Készíts történetet egy gyakorlásból vagy az egész heti haladásodból. Válassz 20 stílus közül, adj hozzá fotókat és videókat, majd oszd meg a barátaiddal.',
    gallery: 'Válassz borítót', styles: ['Impresszionizmus', 'Grunge 93', 'Kubizmus'],
    example: 'Példa egy hétre a zongoránál, 5 nap alatt 3 óra 20 perc gyakorlással.',
    reading: 'Olvass kottát a saját tempódban', levels: 'Fedezz fel 28 szintet, és MIDI-vel ellenőrizd külön a hangokat és a ritmust.',
    technique: 'Nézd meg a skálát játék előtt', scales: 'Kövesd a hangokat a kottában és a 3D-s billentyűzeten, majd próbálj meg tercekben játszani.',
    detail: 'Tekints vissza a gyakorlásodra', time: 'Nézd meg, mennyi időt szántál egy-egy darabra és gyakorlatra.',
    beta: 'A SPino Beta a stabil alkalmazás mellett, saját naplóval működik. Kövesd és javítsd az ütéseket a PDF-kottában, vagy gyakorolj ütésenként akár 8 kattintással. A Multimédia részben helyben elemezheted a hang- és MIDI-felvételek tempóját és dinamikáját.'
  }
};

export const launchCopy = lang => copy[lang];

export function launchSeven(t) {
  const c = launchCopy(t.lang);
  const items = [
    [c.reading, c.levels, 'M9 18V5l12-3v13M9 9l12-3M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
    [c.technique, c.scales, 'M2 5h20v14H2zM7 5v8h2V5m6 0v8h2V5M8 13v6m8-6v6'],
    [c.detail, c.time, 'M3 19h18M5 15v-4m7 4V4m7 11V8']
  ];
  return `<section id="spino-7" aria-labelledby="seven-title">
    <div class="seven-lead">
      <p class="seven-label">${c.label} · Android · iPhone · iPad</p>
      <h2 id="seven-title">${c.title}</h2>
      <p>${c.intro}</p>
    </div>
    <fieldset class="seven-covers" aria-describedby="seven-example">
      <legend class="sr">${c.gallery}</legend>
      <span class="sr" id="seven-example">${c.example}</span>
      <div class="seven-stack">
        ${c.styles.map((name,i)=>`<input class="sr" type="radio" name="seven-cover" id="seven-cover-${i}"${i===0?' checked':''}>
        <label for="seven-cover-${i}"><img width="486" height="864" loading="lazy" decoding="async" fetchpriority="low" src="${t.root}img/launch-7/${t.lang}-${i+1}.webp" alt=""><span>${name}</span></label>`).join('\n        ')}
      </div>
    </fieldset>
    <ul class="seven-notes">${items.map(([name,detail,path],i)=>`
      <li><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>
        <div><h3>${i===0?`<a href="#beta">${name} <span aria-hidden="true">→</span></a>`:name}</h3><p>${detail}</p></div></li>`).join('')}
    </ul>
  </section>`;
}
