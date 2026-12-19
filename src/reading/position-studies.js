// Each row is a separate eight-bar miniature. A position changes only between
// scores, so the learner can locate the new starting key without a deadline.
const rows = [
  [-8101,1,'steps','C D E','C D E E | D C C D | E D E D | C C D D | E E D C | D E E D | C D E D | C D C C'],
  [-8102,1,'steps','F G A','F F G A | A G F G | A A G G | F G F F | G G A G | F F G G | A G F G | A G F F'],
  [-8103,1,'steps','A B C\'',"A B B C' | B A B B | C' B A A | B C' C' B | A A B C' | C' B A B | C' C' B B | A B A A"],
  [-8201,2,'bassClef','F G A','F G A G | F F G A | G G F G | A G F F | G A A G | F G G F | G G A A | G F F F'],
  [-8202,2,'bassClef','C D E','C C D D | E D C D | E E D E | D C D C | C D D E | D D E E | D C C D | E D C C'],
  [-8203,2,'bassClef','G A B','G A B B | A G A G | A B A A | G G A B | B A A G | G A B A | G A A B | A A G G'],
  [-8301,3,'range','C D E F G','C D E F | G F E D | C D D E | F E D D | E F G G | F E F G | F E D E | D C C C'],
  [-8302,3,'third','E F G A B','E G F E | F A G F | G B A G | F E F G | A G F A | B A G F | E F G F | G F E E'],
  [-8303,3,'thirds',"G A B C' D'","G B A C' | B D' C' B | A G A B | C' A B G | A C' B D' | C' B A C' | B A G B | A B A G"],
  [-8401,4,'halves','C D E F G','C:2 D E | F E D:2 | E:2 G:2 | F:2 E D | C D E:2 | G F E:2 | D:2 E D | C:2 C:2'],
  [-8402,4,'rests','E F G A B','E F - G | A G F - | G - A B | A G - F | E - G A | B - A G | F G - F | E:2 -:2'],
  [-8403,4,'whole',"G A B C' D'","G A B C' | D':4 | C' B A B | G:4 | B C' D':2 | C':2 B A | G B A:2 | G:4"],
  [-8501,5,'barRelay','C D E F G','C D E D | -:4 | E F G E | -:4 | D E F G | -:4 | E D C D | -:4','C D E F G','-:4 | C D E E | -:4 | F E D C | -:4 | D F G E | -:4 | C D C C'],
  [-8502,5,'beatRelay','E F G A B','E F -:2 | G A -:2 | B A -:2 | G F -:2 | E G -:2 | A G -:2 | F G -:2 | E:2 -:2','E F G A B','-:2 E F | -:2 G A | -:2 B A | -:2 G E | -:2 F G | -:2 A F | -:2 E F | -:2 E:2'],
  [-8503,5,'barRelay',"G A B C' D'","-:4 | G A B A | -:4 | B C' D' B | -:4 | A C' B A | -:4 | G B A G","F G A B C'","F A G F | -:4 | G A B C' | -:4 | B A G A | -:4 | F G A F | -:4"],
  [-8601,6,'fourth','C D E F G','C F E D | G D E F | C D F E | D G F D | C F G E | D F E C | F E D G | F D C C'],
  [-8602,6,'fifth','E F G A B','E B A G | F E B A | G F E G | B E F G | A G F E | B A G B | E G F A | G F E E'],
  [-8603,6,'fifth',"G A B C' D'","G D' G A | B C' D' B | G D' C' B | A G B A | G A B D' | G B C' D' | G D' B A | G A G G"],
];

const names = ['Keyboard positions','Posiciones del teclado','Posicions del teclat','Tastaturpositionen','Billentyűzethelyzetek'];
export const positionStudies = rows.map(([seed,level,variant,range,voice,leftRange,left])=>{
  const hand=level===2?'L':'R';
  const bounds=(text,h)=>text.split(' ').filter((_,i,a)=>!i||i===a.length-1)
    .map(p=>p[0]+((h==='R'?4:3)+Number(p.endsWith("'"))));
  const windows={[hand]:bounds(range,hand)};
  if(left)windows.L=bounds(leftRange,'L');
  const position=-seed%100;
  const title=names.map(name=>name+' '+level+' · '+position+'/3');
  return {seed,level,variant,kind:'original',position,title,windows,[hand]:voice,...(left?{L:left}:{})};
});
