import {stableJSON} from './cloud-merge.js';
import {readMap,systemBarNumbers} from './studio/map.js';

// The materialized Drive record can be the local branch. Show and resolve
// against the other map in that case, without changing the cached record.
export function studioReviewWork(local,remote,detail) {
  if(!remote || !detail || !Object.hasOwn(detail,'otherStudioMap') ||
    stableJSON(local?.studioMap)!==stableJSON(remote.studioMap))return remote;
  const work={...remote};
  if(detail.otherStudioMap===null)delete work.studioMap;
  else work.studioMap=readMap(detail.otherStudioMap);
  return work;
}

// Presentation summaries never contain score bytes or complete notebook snapshots.
const decode=value=>{try{return decodeURIComponent(value);}catch{return value;}};
function logicalPath(path,encoded=false) {
  const parts=path.split('/').filter(Boolean);
  if(parts[0]==='header')return parts.slice(1);
  if(parts[0]==='preference')return ['data','preferences',decode(parts[1]),...parts.slice(2)];
  if(parts[0]==='asset')return ['assets',decode(parts[1]),...parts.slice(2)];
  if(parts[0]==='execution')return ['library','executions',decode(parts[1]),...parts.slice(2)];
  if((encoded||parts[3]==='studioMap')&&parts[0]==='data'&&parts[2])parts[2]=decode(parts[2]);
  return parts;
}
const at=(value,path)=>path.reduce((item,key)=>Array.isArray(item)?item.find(row=>row?.id===key||row?.catalogId===key):item&&Object.hasOwn(item,key)?item[key]:undefined,value);
function studioPreview(map,other) {
  const previous=new Map(other?.blocks?.map(block=>[block.id,block]));
  const block=map.blocks.find(b=>stableJSON(b)!==stableJSON(previous.get(b.id)));
  const before=previous.get(block?.id);
  let text='';
  if(block){
    const changed=[block.group!==before?.group && block.group,block.cue!==before?.cue && block.cue,block.note!==before?.note && block.note];
    if(block.link && block.link!==before?.link)changed.push('→ '+map.blocks.find(b=>b.id===block.link).name);
    if(block.pdfStart && stableJSON(block.pdfStart)!==stableJSON(before?.pdfStart)){
      const {page,x,y}=block.pdfStart;
      changed.push(`PDF ${page} · ${Math.round(100*x)}%, ${Math.round(100*y)}%`);
    }
    text=[block.name,`${block.start}–${block.end}`,...changed].filter(Boolean).join(' · ');
  }else if(map.score){
    const rows=map.score.systems;
    text=`PDF · ${rows[0].start}–${systemBarNumbers(rows.at(-1)).at(-1)}`;
  }
  return {kind:'studio',count:map.blocks.length,text:text.slice(0,240)};
}
function preview(value,field,notebook,other) {
  if(value===undefined)return {kind:'removed'};
  if(value===null||value==='')return {kind:'empty'};
  if(field==='studioMap')return studioPreview(value,other);
  if(field==='sessionId'){
    const session=notebook.data?.sessions?.find(s=>s.id===value);
    return session?{kind:'practice',title:session.title,date:session.date,elapsedMs:session.elapsedMs}:{kind:'details'};
  }
  if(field==='elapsedMs'&&typeof value==='number')return {kind:'duration',elapsedMs:value};
  if(typeof value==='object')return value.title?{kind:'text',text:value.title.slice(0,240)}:{kind:'details'};
  if(typeof value==='boolean')return {kind:value?'yes':'no'};
  return {kind:'text',text:String(value).startsWith('data:image/')?'':String(value).slice(0,240)};
}
export function notebookConflictReview(local,remote,merged,conflicts,remoteConflicts=[]) {
  const encoded=new Set(remoteConflicts),canonical=path=>logicalPath(path,encoded.has(path));
  const values=conflicts.map(path=>{
    const parts=canonical(path),group=parts[0]==='data'?parts[1]:parts[0],recordPath=parts[0]==='data'?parts.slice(0,3):parts.slice(0,2),record=at(local,recordPath)||at(remote,recordPath);
    const field=parts.length>recordPath.length?parts.at(-1):group==='preferences'?parts.at(-1):'record';
    const here=at(local,parts),there=at(remote,parts);
    return {path,group,title:record?.title||'',field,local:preview(here,field,local,there),remote:preview(there,field,remote,here)};
  });
  const contested=new Set(conflicts.map(canonical).filter(p=>p[0]==='data'&&p[1]==='sessions').map(p=>p[2]));
  const kept=(merged.data?.sessions||[]).filter(s=>!contested.has(s.id)).slice().sort((a,b)=>String(b.startedAt||b.date||'').localeCompare(String(a.startedAt||a.date||'')));
  return {practiceCount:kept.length,practices:kept.slice(0,6).map(({id,title,date,elapsedMs})=>({id,title,date,elapsedMs})),values:values.slice(0,50)};
}
export function notebookConflictValues(local,remote,conflicts,remoteConflicts=[]) {
  const encoded=new Set(remoteConflicts),value=item=>item===undefined?{absent:true}:{value:item};
  return [...conflicts].sort().map(path=>{const parts=logicalPath(path,encoded.has(path));return {path,local:value(at(local,parts)),remote:value(at(remote,parts))};});
}
