import {sample as repertoire} from '../2026-12-22-repertoire-01/fixture.mjs';
import {addDays, weekOf, localDate, block, beginSession, saveSession, validateData} from '../../../../../src/companion/model.js';
import {recordAttempt} from '../../../../../src/reading/records.js';

export function sample(language='es',theme='dark') {
  const d=repertoire(language,theme), monday=weekOf(localDate());
  const series={
    reading:[8,17,0,20,30,18,24,32,14,24,45,34,22],
    technique:[20,10,15,12,22,32,42,18,28,12,16,24,12],
    quick:[0,0,5,0,4,0,8,7,10,5,4,12,5],
  };
  const names={reading:'Lectura de partituras',technique:'Técnica',quick:'Práctica rápida'};
  for(const [type,minutes] of Object.entries(series)){
    minutes.forEach((value,i)=>{
      if(!value)return;
      const date=addDays(monday,7*(i-12)),start=new Date(date+'T09:00:00').getTime();
      const id='area-'+type+'-'+i;
      const path={level:3,source:'manual',variant:i===11?'third':'range'};
      const fields=type==='reading'?{readingPath:path}:type==='quick'?{quickPractice:true,timing:'wait'}:{bpm:72};
      const activity=block(type==='technique'?'technique':'reading',{...fields,id});
      const session=beginSession({title:names[type],context:type==='quick'?'mobile':type==='technique'?'midi':'piano',blocks:[activity]},start);
      session.id=id;
      session.elapsedMs=session.blockElapsedMs=value*60000;
      if(type==='reading')recordAttempt(session.blocks[0],{...path,id,bpm:60,day:date,eligible:i>=11,passed:i>=11,phase:i>=11?'independent':'guided',fingerprint:id,recordedAt:start});
      if(type==='quick'){
        const correct=i===11?32:10+i;
        session.quickScore={version:1,correct,wrong:2,bonus:correct*50,points:correct*150-100};
      }
      const correct=12+Math.floor(i/2);
      const measurement=type==='technique'?{source:'midi',correct,wrong:20-correct,guide:'off'}:null;
      saveSession(d,session,{measurement},start+session.elapsedMs);
    });
  }
  d.sessions.sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
  return validateData(d);
}
