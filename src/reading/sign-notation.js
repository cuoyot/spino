import { translations } from './lessons-terms.js';

const captions = {
  dynamics: [['Soft', 'Suave', 'Suau', 'Leise', 'Halkan'], ['Loud', 'Fuerte', 'Fort', 'Laut', 'Hangosan']],
  staccato: [['Short', 'Corta', 'Curta', 'Kurz', 'Röviden']],
  crescendo: [['Grow louder', 'Aumenta el sonido', 'Augmenta el so', 'Lauter werden', 'Erősíts']],
  accent: [['Emphasise', 'Destaca', 'Destaca', 'Betonen', 'Hangsúly']],
  slur: [['Connect', 'Enlaza', 'Enllaça', 'Verbinden', 'Kösd össze']],
  pedal: [['Down', 'Pisa', 'Prem', 'Drücken', 'Le'], ['Up', 'Suelta', 'Amolla', 'Lösen', 'Fel']],
  fermata: [['Hold', 'Alarga', 'Allarga', 'Halten', 'Tartsd']],
  tremolo: [['Written', 'Como se escribe', 'Com s’escriu', 'Notiert', 'Leírás'], ['Played', 'Como suena', 'Com sona', 'Gespielt', 'Játék']],
};

// Directions are permanent black ink. Only the captions are visual aids.
export function drawDirections(group, study, bar, top, mode, lang, shape, label) {
  const id = study.sign, n = bar.number;
  const x = bar.left, end = x + bar.width, mid = (x + end) / 2;
  const at = bar.xAt;
  const ink = { color:'#000', size:12, max:bar.width - 12 };
  const path = (d, width = 1.5) => shape(group, 'path', { d, fill:'none', stroke:'#000', 'stroke-width':width });
  const symbol = (code, x, y, size = 38) => shape(group, 'text', {
    x, y, 'font-size':size, 'font-family':'Bravura', 'text-anchor':'middle', fill:'#000', stroke:'none',
  }, code);
  const mark = (text, x = mid) => label(group,x,top - 12,text,ink);
  if (id === 'endings' && n >= 3) {
    path('M'+(x+2)+' '+(top-12)+'v-17H'+(end-2)+(n===3?'v17':''));
    label(group,x+15,top-13,(n-2)+'.',ink);
  }
  if ((id === 'ds' || id === 'coda') && n === 2) symbol('\ue047', mid, top-20, 32);
  if (id === 'coda') {
    if (n === 3) mark('To Coda');
    if (n === 5) mark('D.S. al Coda');
    if (n === 6) symbol('\ue048', mid, top-20, 30);
  }
  if (id === 'dc' || id === 'ds') {
    if (n === (id === 'dc' ? 2 : 3)) mark('Fine');
    if (n === 4) mark(id === 'dc' ? 'D.C. al Fine' : 'D.S. al Fine');
  }
  if (id === 'crescendo') path('M'+at(3)+' '+(top+58)+'L'+at(0)+' '+(top+65)+'L'+at(3)+' '+(top+72));
  if (id === 'accent') path('M'+(at(2)-8)+' '+(top-19)+'l16 5-16 5');
  if (id === 'slur') {
    const width = at(3)-at(0);
    path('M'+at(0)+' '+(top+54)+'q'+width/2+' 19 '+width+' 0');
  }
  if (id === 'pedal') {
    symbol('\ue650',at(0)+6,top+72,32);
    symbol('\ue655',end-16,top+72,32);
  }
  if (id === 'fermata') symbol('\ue4c0',at(2),top-12);
  if (id === 'tremolo' && n === 1) symbol('\ue220',at(0)+6,top+18);
  if (captions[id] && mode === 'focus') {
    const hint = (i,x,max=bar.width-10) => label(group,x,top-13,translations(captions[id][i],lang),{max});
    if (id === 'pedal') {
      hint(0,x+bar.width*.22,bar.width*.38);
      hint(1,x+bar.width*.78,bar.width*.38);
    } else if (id === 'accent' || id === 'fermata') {
      label(group,at(2),top+72,translations(captions[id][0],lang),{max:bar.width*.65});
    } else if (id === 'staccato') hint(0,at(1));
    else hint(id === 'dynamics' || id === 'tremolo' ? n-1 : 0,mid);
  }
}
