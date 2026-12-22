import {emptyData, addDays, weekOf, localDate, block, beginSession, saveSession, validateData} from '../../../../../src/companion/model.js';

export function sample(language='es',theme='dark') {
  const d=emptyData(), today=localDate(), monday=weekOf(today);
  Object.assign(d.preferences,{language,theme});
  const works=[
    ['satie','Gymnopédie No. 1','Erik Satie','Mantenimiento',[37,16,20,0,45,33,0,26,38,12,25,8,0]],
    ['mozart','Sonata en Do mayor, K. 545','W. A. Mozart','Por empezar',[]],
    ['bach','Prelude I in C major BWV 846 – Well-Tempered Clavier, First Book','J. S. Bach','Consolidando',[34,60,45,84,38,52,84,96,23,48,42,49,32]],
    ['adeline','Balada para Adelina','Paul de Senneville','En estudio',[38,75,60,43,86,80,54,94,105,82,123,98,46]],
    ['chopin','Prélude in E Minor, Op. 28 No. 4','F. Chopin','En estudio',[0,0,0,0,0,0,0,18,0,8,0,3,14]],
    ['beethoven','Für Elise','L. van Beethoven','Consolidando',[25,0,22,0,0,0,27,17,0,0,0,0,0]],
    ['etude','Étude No. 2','Review','Por empezar',[]],
  ];
  for (const [id,title,composer,stage,minutes] of works) {
    d.works.push({id,title,composer,stage,passage:id==='bach'?'Compases 17–20 · mantener el pulso al cambiar de posición.':'',notes:'',target:null,bpm:60});
    minutes.forEach((value,i)=>{
      if(!value)return;
      const date=addDays(monday,7*(i-12));
      const start=new Date(date+'T'+(id==='chopin'?'16':'10')+':00:00').getTime();
      const session=beginSession({title,context:'piano',blocks:[block('repertoire',{id:id+'-block-'+i,workId:id})]},start);
      session.id=id+'-session-'+i;
      session.elapsedMs=session.blockElapsedMs=value*60000;
      saveSession(d,session,{},start+session.elapsedMs);
    });
  }
  d.events=[
    ['audition','Audición de invierno','Audición',6,'18:30',['adeline','chopin']],
    ['class','Clase de piano','Clase',2,'17:00',['bach']],
    ['practice','Ensayo general','Ensayo',4,'11:00',['satie']],
  ].map(([id,title,type,offset,time,workIds])=>({id,title,type,date:addDays(today,offset),time,workIds,place:'',notes:''}));
  return validateData(d);
}
