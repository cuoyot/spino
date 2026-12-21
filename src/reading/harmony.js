// Fixed harmonic vocabulary for levels 21–28. Upper-case melody letters are
// in octave 4, lower-case in octave 5. Parentheses divide one beat in two.
// A dash continues the preceding note. Each space separates complete bars.
export const harmonyVariants = ['triads','inversions','chordBass','unfold','minuet','waltzChords','minuetG','concertWaltz'];
export const harmonyStart = 21;
export const harmonyIndex = level => level - harmonyStart;
export const harmonyKey = level => level===27?'G':'C';
export const harmonyMeter = level => level>=25?'3/4':'4/4';

// The four entries per level are a playable example and three original
// studies. The signed seeds identify the written music across translations.
const piece = (seed,title,music,bass) => ({seed,title,music,bass});
export const introductions = [
  ['C D'],
  ['Cc h'],
  ['E-G- F-A-', 'CF'],
  ['G-E- G-E-', 'Cc'],
  ['EGF D--', 'CG'],
  ['E-- D--','CG'],
  ['G(AB)d cBA','GD'],
  ['G-E A-G','CA'],
];
export const harmonicTunes = [
  piece(-2101,'Primeras columnas','C D E C'),
  piece(-2102,'Escalones de cristal','CD E DC D CE F ED C'),
  piece(-2103,'La torre del reloj','CE D EF E DC DD C E FG F ED C'),
  piece(-2201,'Tres ventanas','C c h c'),
  piece(-2202,'Un mismo color','Cc h hc C Cf g gC C'),
  piece(-2203,'El carrusel','C ch c C fC g a g Cc h cg C'),
  piece(-2301,'Faros','E-G- F-EF D-G- E-C-', 'CFGC'),
  piece(-2302,'Canto del puerto','G-EC F-A- G-ED D--- E-GA A-GF D-ED C---','CFCGCA GC'),
  piece(-2303,'El jardín al alba','EFG- A-GE F-ED G--- A-GF E-FG A-FD D--- G-EC A-GF D-ED C---','CAFG AFDG CFGC'),
  piece(-2401,'Dos maneras de decir Do','E-G- G-E- D-G- E-C-', 'Ccgc'),
  piece(-2402,'El molino','G-EC A-F- E-G- D--- E-GA F-ED G-ED C---','Cfcg CfgC'),
  piece(-2403,'La corriente','C(EF)G- A-GF E-DC D--- E-GE A-G- F-ED G--- G(EF)G- E-C- D-ED C---','cfcG aFdG caGC'),
  piece(-2501,'Minueto del patio','EGF EDC F-E D-- GFE A-G D-E C--','CCFG CAGC'),
  piece(-2502,'Minueto de las cintas','C-E G(FE)D EFG D-- A-G F(ED)C D-E G-- CEG A-G F-E D-- E(FG)E F-E D-G C--','CCCG AF GG CAFG CFGC'),
  piece(-2503,'Minueto de la fuente','G-E F(GA)G EDC D-- E-G A(GF)E D-G C-- A-c B(AG)E F-E D-- F-A G(FE)D E-D G-- G-E F(GA)G EDC D-- C(DE)G A-F D-E C--','CFCG CAGC AEFG FCGG CFCG CFGC'),
  piece(-2601,'Vals de la brisa','E-- G-F E-D D-- E-F A-G D-E C--','CCCG CAGC'),
  piece(-2602,'Vals de las farolas','G-E C-E A-G D-- E(FG)A G-E D-G C-- A-c B-A G-F D-- G-E F-A D-E C--','CCFG ACGC AEGG CFGC'),
  piece(-2603,'Vals de la plaza','C-E G-E A(GF)E D-- G-F E-C D-G E-- A-B c-B A-G E-- F-A E-D D-E G-- C-E G(FE)G A-G D-- E-G F-A D-E C--','CCFG CCGC AAFE FDGG CCFG CFGC'),
  piece(-2701,'Minueto de los pinos','G(AB)d cBA B-G A-- B-c d-B A-F G--','GDGD GCDG'),
  piece(-2702,'Minueto en Sol','B-G d(cB)A G-B A-- G(AB)c d-B A-F G-- E-G c(BA)G A-B d-- B-G c(BA)G F-A G--','GDGD GCDG ECA D GCDG'),
  piece(-2703,'Minueto del claustro','G-B d(cB)A B-c A-- B(AG)B c-B A-F G-- E(FG)B A-G c-B A-- G-B c(BA)G F-E D-- G-B d(cB)A B-c A-- G(AB)d c-B A-F G--','GDGD GCDG EACD GC DD GDGD GCDG'),
  piece(-2801,'Vals de la tarde','G(EF)G A-c B-A G-- F-A E-G D-E C--','CAGC FCGC'),
  piece(-2802,'Vals de los balcones','E-G c-B A(GF)E D-- G-F E-C D-G C-- A-c B(EF)G A-F D-- E(FG)c A-G D-E C--','CCFG CCGC AEFG CFGC'),
  piece(-2803,'Vals de la bahía','C(DE)G E-C A-G D-- E(FG)c A-G D-E C-- A-c B-E F(GA)c E-- A-G F-D E-F G-- C(DE)G E-C A-G D-- G(AB)c A-F D-E C-- G-E F-A E-D G-- C(DE)G A-F D-E C--','CCFG CFGC AEFA AD EG CCFG CFGC CFDG CFGC'),
].map(({seed,title,music,bass})=>{
  const level=Math.floor(-seed/100);
  return {seed,level,variant:harmonyVariants[harmonyIndex(level)],kind:'original',
    title:Array(5).fill(title),music,bass:bass?.replaceAll(' ','')};
});

const triads = {
  C:['C4','E4','G4'], D:['D4','F4','A4'], E:['E4','G4','B4'], F:['F4','A4','C5'],
  G:['G4','B4','D5'], c:['E4','G4','C5'], h:['G4','C5','E5'],
  f:['C4','F4','A4'], g:['B3','D4','G4'], a:['C4','E4','A4'],
};
const close = {C:['C3','E3','G3'],F:['C3','F3','A3'],G:['B2','D3','G3'],
  A:['A2','C3','E3'],D:['D3','F3','A3'],E:['B2','E3','G3']};
const roots = {...close,G:['G2','B2','D3'],F:['F2','A2','C3']};
const inG = {...roots,E:['E3','G3','B3'],D:['D3','F#3','A3']};
const accompaniment = level => level<=24?close:level===27?inG:roots;

function append(bar,hand,at,dur,notes,target=false){
  bar.events.push({hand,at,dur,notes:[...notes],...(target?{target:true}:{})});
}
function writeBar(level,melody,bass,index,final){
  const beats=level>=25?3:4;
  const bar={beats,events:[]};
  if(level<=22){
    const dur=beats/melody.length;
    [...melody].forEach((symbol,i)=>append(bar,'R',i*dur,dur,triads[symbol],true));
    return bar;
  }
  const pitch=letter=>letter.toUpperCase()+(level===27&&letter==='F'?'#':'')+(letter===letter.toLowerCase()?5:4);
  const tokens=melody.match(/\([A-Ga-g]{2}\)|[A-Ga-g]-*/g);
  if(!tokens||tokens.join('')!==melody)throw Error('Invalid melody '+melody);
  let at=0;
  for(const token of tokens){
    if(token[0]==='('){
      for(const letter of token.slice(1,3)){append(bar,'R',at,.5,[pitch(letter)]);at+=.5;}
    }else{
      append(bar,'R',at,token.length,[pitch(token[0])]);
      at+=token.length;
    }
  }
  const chord=accompaniment(level)[bass.toUpperCase()];
  if(level===23||level===24&&bass===bass.toUpperCase()){
    append(bar,'L',0,4,chord,true);
  }else if(level===24){
    [0,1,2,1].forEach((n,i)=>append(bar,'L',i,1,[chord[n]],i===0||i===2));
  }else if(final){
    append(bar,'L',0,3,[chord[0]],true);
  }else if(level===25){
    append(bar,'L',0,2,[chord[0]],true);
    append(bar,'L',2,1,[chord[1]]);
  }else if(level===27){
    append(bar,'L',0,1,[chord[0]]);
    append(bar,'L',1,2,chord.slice(1),true);
  }else{
    append(bar,'L',0,1,[chord[0]]);
    append(bar,'L',1,1,chord.slice(1),true);
    append(bar,'L',2,1,chord.slice(1));
  }
  if(level>=25 && index%8===0)bar.events[0].dynamic=index%16===0?'p':'f';
  return bar;
}

export function harmonyBars(level,music,bass,example=false){
  const bars=music.split(' ');
  if(level>22&&bass?.length!==bars.length)throw Error('Unequal voices in '+music);
  return bars.map((part,i)=>writeBar(level,part,bass?.[i],i,!example&&i===bars.length-1));
}

export function harmonyWindows(level){
  if(level===21)return {R:['C4','D5']};
  if(level===22)return {R:['B3','E5']};
  return {R:['C4',level===27?'D5':'C5'],L:level<=24?['A2','A3']:level===27?['G2','B3']:['F2','B3']};
}

// Unseen tests choose a harmonic plan first, then a different compatible
// melodic cell per bar. The final dominant resolves to the tonic.
const commonTime={
  C:['E-G-','G-EC','C-EG','E-FG','G-EF','CEG-'],F:['F-A-','A-GF','F-EF','C-FA','AFG-'],
  A:['A-GE','E-CA','C-EA','A-E-','E-GA'],G:['D-G-','G-FD','D-EG','G-ED','D-GF'],
};
const tripleTime={
  C:['EGF','G-E','C(DE)G','E-C','G(FE)D','C-E'],F:['F-A','A(GF)E','F-E','A-G','F-G'],
  A:['A-c','E-G','A-G','C-E','A(GF)E'],G:['D-E','G-F','D-G','G(AB)G','D--'],
};
const solMajor={
  G:['G(AB)d','B-G','G-B','B(AG)B','G-A','d-B'], C:['c-B','G-E','E-G','c(BA)G','G-c'],
  D:['A-F','F-A','D-F','A-B','d-c'], E:['E-G','G-B','B-G','E(FG)B','G-E'],
};
export function generateHarmony(study,pick){
  const {level,bars}=study;
  const count=bars.length;
  const tonic=level===27?'G':'C';
  const cells=level===27?solMajor:level>=25?tripleTime:commonTime;
  const plan=level===27?pick(['GCDG','GEDG','GCGD']):pick(['CFGC','CAGC','CAFG']);
  const melody=[],bass=[];
  for(let i=0;i<count;i++){
    const last=i===count-1;
    if(level<=22){
      const pool=level===21?'CDEF':'Cchfga';
      const first=last?'C':i===0&&level===22?'c':pick([...pool]);
      melody.push(!last&&pick([true,false])?first+pick([...pool]):first);
      continue;
    }
    const root=last?tonic:i===count-2?(level===27?'D':'G'):plan[i%4];
    bass.push(level===24&&i%2===1?root.toLowerCase():root);
    melody.push(last?level===27?'G--':level>=25?'C--':'C---':pick(cells[root]));
  }
  const written=harmonyBars(level,melody.join(' '),bass.join(''));
  for(const [index,bar] of bars.entries())bar.events=written[index].events;
  study.windows=harmonyWindows(level);
}

// A first-inversion chord keeps the root name. The slash identifies the
// lowest written pitch. Full note names remain available as a separate aid.
export function triadLabel(notes,noteName){
  const pitches=notes.map(p=>p[0]);
  const scale='CDEFGAB';
  const root=notes.find(p=>[2,4].every(step=>pitches.includes(scale[(scale.indexOf(p[0])+step)%7])));
  if(!root)return '';
  const name=p=>noteName(p).replace(/[0-9]+$/,'');
  const minor='DEA'.includes(root[0]);
  return name(root)+(minor?'m':'')+(notes[0]===root?'':'/'+name(notes[0]));
}
