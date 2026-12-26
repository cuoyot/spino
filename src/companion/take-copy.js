import {getAppLanguage} from './locale.js';

const labels = {
  compare: ['Compare with score','Comparar con la partitura','Compara amb la partitura','Mit Noten vergleichen','Összevetés a kottával'],
  action: ['Analyze', 'Analizar', 'Analitza', 'Analysieren', 'Elemzés'],
  title: ['Performance analysis', 'Análisis de la interpretación', 'Anàlisi de la interpretació', 'Spielanalyse', 'Játékelemzés'],
  loading: ['Analyzing on this device…', 'Analizando en este dispositivo…', 'Analitzant en aquest dispositiu…', 'Analyse auf diesem Gerät…', 'Elemzés ezen az eszközön…'],
  error: ['Could not decode this recording on this device.', 'Este dispositivo no ha podido leer la grabación.', 'Aquest dispositiu no ha pogut llegir la gravació.', 'Diese Aufnahme konnte auf diesem Gerät nicht gelesen werden.', 'A felvétel nem olvasható ezen az eszközön.'],
  empty: ['No clear attacks detected.', 'No se detectaron ataques claros.', 'No s’han detectat atacs clars.', 'Keine deutlichen Anschläge erkannt.', 'Nem észlelhető egyértelmű hangindítás.'],
  tempo: ['Estimated tempo', 'Tempo estimado', 'Tempo estimat', 'Geschätztes Tempo', 'Becsült tempó'],
  count: ['Attacks', 'Ataques', 'Atacs', 'Anschläge', 'Hangindítások'],
  range: ['Dynamic range', 'Rango dinámico', 'Rang dinàmic', 'Dynamikumfang', 'Dinamikatartomány'],
  pulse: ['Pulse reference', 'Pulso de referencia', 'Puls de referència', 'Referenzpuls', 'Viszonyítási tempó'],
  auto: ['Automatic', 'Automático', 'Automàtic', 'Automatisch', 'Automatikus'],
  apply: ['Apply', 'Aplicar', 'Aplica', 'Anwenden', 'Alkalmaz'],
  sections: ['Tempo by passage', 'Tempo por fragmento', 'Tempo per fragment', 'Tempo nach Abschnitt', 'Tempó szakaszonként'],
  passage: ['Passage', 'Fragmento', 'Fragment', 'Abschnitt', 'Szakasz'],
  slower: ['Slowest', 'Más lento', 'Més lent', 'Am langsamsten', 'Leglassabb'],
  faster: ['Fastest', 'Más rápido', 'Més ràpid', 'Am schnellsten', 'Leggyorsabb'],
  hear: ['Listen', 'Escuchar', 'Escolta', 'Anhören', 'Meghallgatás'],
  playback: ['Could not play this passage.', 'No se ha podido reproducir el fragmento.', 'No s’ha pogut reproduir el fragment.', 'Dieser Abschnitt konnte nicht abgespielt werden.', 'A szakasz nem játszható le.'],
  stop: ['Stop', 'Detener', 'Atura', 'Stopp', 'Leállítás'],
  time: ['Time', 'Tiempo', 'Temps', 'Zeit', 'Idő'],
  notes: ['Notes', 'Notas', 'Notes', 'Töne', 'Hangok'],
  level: ['Level', 'Nivel', 'Nivell', 'Pegel', 'Szint'],
  velocity: ['Velocity', 'Velocidad', 'Velocitat', 'Anschlag', 'Leütés'],
  early: ['Early', 'Antes', 'Abans', 'Früh', 'Korai'],
  late: ['Late', 'Después', 'Després', 'Spät', 'Késői'],
  details: ['How to read this', 'Cómo interpretarlo', 'Com s’interpreta', 'Hinweise', 'Értelmezés'],
  audio: ['Audio estimates can be uncertain with pedal, chords or noise. A ? marks a tentative pitch.', 'En audio, el pedal, los acordes y el ruido pueden confundir al detector. El signo ? indica una nota dudosa.', 'En àudio, el pedal, els acords i el soroll poden confondre el detector. El signe ? indica una nota dubtosa.', 'Pedal, Akkorde und Geräusche erschweren die Tonerkennung. Ein ? markiert unsichere Töne.', 'Pedál, akkordok vagy zaj esetén bizonytalan lehet a felismerés. A ? bizonytalan hangot jelöl.'],
  dynamics: ['Level in dB relative to the median attack. Range covers the middle 80% of attacks.', 'Nivel en dB respecto a la mediana de los ataques. El rango abarca el 80 % central.', 'Nivell en dB respecte a la mediana dels atacs. El rang inclou el 80 % central.', 'Pegel in dB relativ zum Median der Anschläge. Der Bereich umfasst die mittleren 80 %.', 'A szint a hangindítások mediánjához viszonyított dB-érték. A tartomány a középső 80%-ot fedi le.'],
  midi: ['Keys within 35 ms count as one attack. Velocity is the highest in each group (1–127). Range covers the middle 80%.', 'Las teclas pulsadas en 35 ms cuentan como un ataque. Se muestra la velocidad más alta del grupo (1–127). El rango abarca el 80 % central.', 'Les tecles premudes en 35 ms compten com un atac. Es mostra la velocitat més alta del grup (1–127). El rang inclou el 80 % central.', 'Tasten innerhalb von 35 ms zählen als ein Anschlag. Angezeigt wird der höchste Wert (1–127). Der Bereich umfasst die mittleren 80 %.', 'A 35 ms-on belüli hangok egy csoportot alkotnak. A legnagyobb leütési érték látható (1–127). A tartomány a középső 80%-ot jelenti.'],
  hint: ['Tap an attack to hear it in context.', 'Toca un ataque para escucharlo en contexto.', 'Toca un atac per escoltar-lo en context.', 'Tippe auf einen Anschlag, um ihn im Zusammenhang zu hören.', 'Koppints egy hangindításra a részlet meghallgatásához.'],
  grid: ['Timing uses the nearest estimated beat or subdivision. Musical variations can be intentional.', 'El pulso se estima a partir de la toma. No se conoce el clic original. Las variaciones pueden ser expresivas.', 'El puls s’estima a partir de la gravació. No es coneix el clic original. Les variacions poden ser expressives.', 'Der Puls wird aus der Aufnahme geschätzt. Der ursprüngliche Klick ist unbekannt. Abweichungen können beabsichtigt sein.', 'A lüktetést a felvételből becsüljük. Az eredeti metronómütés nem ismert. Az eltérések lehetnek szándékosak.'],
  division: ['Subdivisions per beat', 'Divisiones por pulso', 'Divisions per puls', 'Unterteilungen pro Schlag', 'Felosztás ütemegységenként'],
  unknown: ['No clear pulse. Set a reference tempo or review the dynamics.', 'Pulso poco claro. Indica un tempo de referencia o revisa la dinámica.', 'Puls poc clar. Indica un tempo de referència o revisa la dinàmica.', 'Kein eindeutiger Puls. Referenztempo einstellen oder Dynamik prüfen.', 'A lüktetés bizonytalan. Állíts be tempót vagy nézd meg a dinamikát.'],
  more: ['More attacks', 'Más ataques', 'Més atacs', 'Weitere Anschläge', 'További hangindítások'],
};
export function takeText(key) {
  const index = ['en','es','ca','de','hu'].indexOf(getAppLanguage());
  return labels[key][index] ?? labels[key][0];
}
