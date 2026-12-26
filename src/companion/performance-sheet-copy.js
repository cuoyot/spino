import { getAppLanguage } from './locale.js';

const labels = {
  bar: ['Bar', 'Compás', 'Compàs', 'Takt', 'Ütem'],
  pass: ['Pass', 'Vuelta', 'Volta', 'Durchgang', 'Lejátszás'],
  previous: ['Previous bar', 'Compás anterior', 'Compàs anterior', 'Vorheriger Takt', 'Előző ütem'],
  next: ['Next bar', 'Compás siguiente', 'Compàs següent', 'Nächster Takt', 'Következő ütem'],
  review: ['To review', 'Por revisar', 'Per revisar', 'Prüfstellen', 'Ellenőrzés'],
  back: ['Previous mark', 'Marca anterior', 'Marca anterior', 'Vorherige Markierung', 'Előző jelölés'],
  forward: ['Next mark', 'Marca siguiente', 'Marca següent', 'Nächste Markierung', 'Következő jelölés'],
  early: ['Early', 'Adelanto', 'Avançament', 'Zu früh', 'Korai'],
  late: ['Late', 'Retraso', 'Retard', 'Zu spät', 'Késői'],
  ok: ['On time', 'A tiempo', 'A temps', 'Im Takt', 'Időben'],
  correct: ['Correct note', 'Nota correcta', 'Nota correcta', 'Richtiger Ton', 'Helyes hang'],
  wrong: ['Wrong note', 'Nota incorrecta', 'Nota incorrecta', 'Falscher Ton', 'Hibás hang'],
  missing: ['Missing', 'Omitida', 'Omesa', 'Fehlend', 'Hiányzó'],
  extra: ['Extra', 'De más', 'De més', 'Zusätzlich', 'Többlet'],
  uncertain: ['Uncertain', 'Dudosa', 'Dubtosa', 'Unsicher', 'Bizonytalan'],
  score: ['Score', 'Partitura', 'Partitura', 'Noten', 'Kotta'],
  played: ['Played', 'Tocada', 'Tocada', 'Gespielt', 'Lejátszott'],
  offset: ['Timing', 'Entrada', 'Entrada', 'Einsatz', 'Belépés'],
  listen: ['Listen', 'Escuchar', 'Escolta', 'Anhören', 'Hallgatás'],
  noNotes: ['No attacks in this bar.', 'Sin ataques en este compás.', 'Cap atac en aquest compàs.', 'Keine Anschläge in diesem Takt.', 'Ebben az ütemben nincs hangindítás.'],
  unavailable: ['The score could not be displayed.', 'No se ha podido mostrar la partitura.', 'No s’ha pogut mostrar la partitura.', 'Die Partitur konnte nicht angezeigt werden.', 'A kotta nem jeleníthető meg.'],
  unmapped: ['Some notes are shown only in the list.', 'Algunas notas solo aparecen en la lista.', 'Algunes notes només apareixen a la llista.', 'Einige Töne erscheinen nur in der Liste.', 'Egyes hangok csak a listában jelennek meg.'],
  audioError: ['Playback failed.', 'No se ha podido reproducir.', 'No s’ha pogut reproduir.', 'Wiedergabe fehlgeschlagen.', 'A lejátszás sikertelen.'],
};

export function sheetText(key) {
  const values = labels[key];
  return values[['en','es','ca','de','hu'].indexOf(getAppLanguage())] ?? values[0];
}

export function sheetNote(midi, event) {
  if (!Number.isInteger(midi)) return '—';
  const lang = getAppLanguage();
  const names = ['es','ca'].includes(lang)
    ? ['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si']
    : ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯',['hu','de'].includes(lang) ? 'H' : 'B'];
  // Keep the score's spelling for matching keys. The recording only supplies
  // a semitone number, which alone cannot distinguish E-flat from D-sharp.
  const diatonic = ['C','D','E','F','G','A','B'].indexOf(event?.step);
  const natural = [0,2,4,5,7,9,11][diatonic];
  const alter = event?.alter;
  if (midi === event?.pitch && diatonic >= 0 && Number.isInteger(event.octave)
      && Number.isInteger(alter) && Math.abs(alter) <= 2 && 12 * (event.octave + 1) + natural + alter === midi) {
    if (natural === 11 && alter === -1 && names[11] === 'H') return 'B' + event.octave;
    return names[natural] + ['♭♭','♭','','♯','♯♯'][alter + 2] + event.octave;
  }
  return names[midi % 12] + (Math.floor(midi / 12) - 1);
}
