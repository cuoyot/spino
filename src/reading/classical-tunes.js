// Teaching arrangements. Sources and editorial changes are recorded in
// docs/reading-repertoire-sources.md. A comma lowers a pitch by one octave.
// Validation limits here apply only to these fixed notebook seeds.
const chopin = {
  seed:-2304, level:23, variant:'chordBass', kind:'classical', key:'Em',
  title:['Chopin · Prelude Op. 28 No. 4 (arr.)','Chopin · Preludio op. 28 n.º 4 (adapt.)',
    'Chopin · Preludi op. 28 núm. 4 (adapt.)','Chopin · Prélude op. 28 Nr. 4 (Bearb.)','Chopin · Prelűd, op. 28/4 (átirat)'],
  guide:[
    'Opening six bars in E minor, without the pickup. Hold each left-hand chord until a note changes. Halfway through bar 2, keep F♯ and A still while E drops to E♭.',
    'Seis compases iniciales en Mi menor, sin anacrusa. Mantén cada acorde de la izquierda hasta que cambie una nota. A mitad del compás 2, deja quietos Fa♯ y La mientras Mi baja a Mi♭.',
    'Sis compassos inicials en Mi menor, sense anacrusi. Mantén cada acord de l’esquerra fins que canviï una nota. A mig compàs 2, conserva Fa♯ i La mentre Mi baixa a Mi♭.',
    'Die ersten sechs Takte in e-Moll ohne Auftakt. Halte den linken Akkord bis zum nächsten Tonwechsel. In der Mitte von Takt 2 bleiben Fis und A liegen, während E zu Es wird.',
    'Az első hat ütem e-mollban, felütés nélkül. Tartsd a bal kéz akkordját a következő változásig. A 2. ütem közepén a fisz és az a marad, az e eszre lép le.',
  ],
  windows:{R:['A4','C5'],L:['D#3','E4']}, measures:6, accidentals:['F#3','Eb4','G#3','C#4','Bb4','D#3'],
  R:"B:3 C' | B:3 C' | B:3 C' | B:3 Bb* | A:3 B | A:3 B",
  L:"GBE':4* | F#AE':2 F#AEb':2* | FAEb':2 FAD' FG#D'* | EG#D':2 EGD' EGC#'* | EGC':2 EF#C':2* | EF#C':2 D#F#C':2*",
};

// Each of the two eight-note cells in a source bar gets its own 4/4 bar.
// The second left-hand note rings across beat three. The first is released.
const cells = [
  ["C'","E'", "G C' E'"],
  ["C'","D'", "A D' F'"],
  ['B',"D'", "G D' F'"],
  ["C'","E'", "G C' E'"],
].flatMap(cell=>[cell,cell]);
const bach = {
  seed:-2404, level:24, variant:'unfold', kind:'classical', key:'C',
  title:['Bach · Prelude BWV 846 (arr.)','Bach · Preludio BWV 846 (adapt.)','Bach · Preludi BWV 846 (adapt.)',
    'Bach · Präludium BWV 846 (Bearb.)','Bach · Prelúdium BWV 846 (átirat)'],
  guide:[
    'The Well-Tempered Clavier I, bars 1–4 in eighth notes. Each original bar now takes two. Play two notes with the left hand, then the same three twice with the right. Look ahead to the next bass.',
    'El clave bien temperado I, compases 1–4 en corcheas. Cada compás original ocupa dos. Toca dos notas con la izquierda y repite dos veces el grupo de tres con la derecha. Anticipa el siguiente bajo.',
    'El clavecí ben temprat I, compassos 1–4 en corxeres. Cada compàs original n’ocupa dos. Toca dues notes amb l’esquerra i repeteix dos cops el grup de tres amb la dreta. Anticipa el baix següent.',
    'Das Wohltemperierte Klavier I, Takte 1–4 in Achteln. Jeder Takt wird zu zwei Takten. Spiele links zwei Töne, dann rechts zweimal die gleiche Dreiergruppe. Lies den nächsten Bass voraus.',
    'A jól temperált zongora I., 1–4. ütem nyolcadokban. Minden eredeti ütem két ütemet foglal el. Bal kézzel játssz két hangot, majd jobb kézzel kétszer ugyanazt a három hangot. Nézz előre a következő basszusra.',
  ],
  windows:{R:['G4','F5'],L:['B3','E4']}, measures:8, accidentals:[],
  R:cells.map(([,,group])=>{
    const notes=group.split(' ').map(note=>note+':0.5').join(' ');
    return '- '+notes+' '+notes;
  }).join('|'),
  L:cells.map(([bass,inner],i)=>bass+':0.5'+(i%2?'':'*')+' '+inner+':1.5~ '+inner+':2').join('|'),
};

const petzold = {
  seed:-2704, level:27, variant:'minuetG', kind:'classical', key:'G', meter:'3/4',
  title:['Petzold · Minuet in G (arr.)','Petzold · Minueto en Sol (adapt.)','Petzold · Minuet en Sol (adapt.)',
    'Petzold · Menuett in G (Bearb.)','Petzold · G-dúr menüett (átirat)'],
  guide:[
    'BWV Anh. 114, attributed to Christian Petzold. Play each half once, without ornaments. Compare bars 7–8 with 15–16. Where does the phrase settle on G? Look for C♯ in bar 20.',
    'BWV Anh. 114, atribuido a Christian Petzold. Toca cada mitad una vez, sin adornos. Compara los compases 7–8 y 15–16. ¿En qué final descansa la melodía en Sol? Busca el Do♯ del compás 20.',
    'BWV Anh. 114, atribuït a Christian Petzold. Toca cada meitat un cop, sense ornaments. Compara els compassos 7–8 i 15–16. En quin final reposa la melodia en Sol? Busca el Do♯ del compàs 20.',
    'BWV Anh. 114, Christian Petzold zugeschrieben. Spiele beide Teile einmal ohne Verzierungen. Vergleiche Takte 7–8 und 15–16. Wo kommt die Melodie auf G zur Ruhe? Suche das Cis in Takt 20.',
    'BWV Anh. 114, valószínűleg Christian Petzold műve. Mindkét részt egyszer játszd el, díszítések nélkül. Vesd össze a 7–8. és a 15–16. ütemet. Hol nyugszik meg a dallam g-n? Keresd a ciszt a 20. ütemben.',
  ],
  windows:{R:['B3','B5'],L:['G2','E4']}, measures:32, accidentals:['F#3','F#4','F#5','C#4','C#5'],
  R:[
    "D'* G:0.5 A:0.5 B:0.5 C':0.5 | D' G G | E' C':0.5 D':0.5 E':0.5 F#':0.5 | G' G G",
    "C' D':0.5 C':0.5 B:0.5 A:0.5 | B C':0.5 B:0.5 A:0.5 G:0.5 | F# G:0.5 A:0.5 B:0.5 G:0.5 | A:3*",
    "D' G:0.5 A:0.5 B:0.5 C':0.5 | D' G G | E' C':0.5 D':0.5 E':0.5 F#':0.5 | G' G G",
    "C' D':0.5 C':0.5 B:0.5 A:0.5 | B C':0.5 B:0.5 A:0.5 G:0.5 | A B:0.5 A:0.5 G:0.5 F#:0.5 | G:3*",
    "B'* G':0.5 A':0.5 B':0.5 G':0.5 | A' D':0.5 E':0.5 F#':0.5 D':0.5 | G' E':0.5 F#':0.5 G':0.5 D':0.5 | C#'* B:0.5 C#':0.5 A",
    "A:0.5 B:0.5 C#':0.5 D':0.5 E':0.5 F#':0.5 | G' F#' E' | F#' A C#' | D':3",
    "D' G:0.5 F#:0.5 G | E' G:0.5 F#:0.5 G | D' C' B | A:0.5 G:0.5 F#:0.5 G:0.5 A",
    "D:0.5 E:0.5 F#:0.5 G:0.5 A:0.5 B:0.5 | C' B A | B:0.5 D':0.5 G F# | B,DG:3*",
  ].join('|'),
  L:[
    "GBD':2 A | B:3 | C':3 | B:3 | A:3 | G:3 | D' B G | D' D:0.5 C':0.5 B:0.5 A:0.5",
    "B:2 A | G B G | C':3 | B C':0.5 B:0.5 A:0.5 G:0.5 | A:2 F# | G:2 B | C' D' D | G:2 G,",
    "G:3 | F#:3 | E G E | A:2 A, | A:3 | B D' C#'* | D' F# A | D' D C'",
    "B BD':2 | C' C'E':2 | B A G | D':2 - | D:2 DF# | E G F# | G B, D | G D G,",
  ].join('|'),
};

export const classicalTunes=[chopin,bach,petzold];
export const classicalBySeed=new Map(classicalTunes.map(tune=>[tune.seed,tune]));
