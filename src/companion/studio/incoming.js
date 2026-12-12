import {makeRequest, parseResponse, reviewResponse} from './exchange.js';
import {emptyMap, readMap} from './map.js';
import {studyScore} from './score.js';

// A hint avoids reading every PDF. It never authorizes a match.
const key = 'spino.studio.recentRequests';
function recent() {
  try {
    const rows = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(rows)) return rows.filter(row=>Array.isArray(row) && row.length===2).slice(0,32);
  } catch {}
  return [];
}

export function rememberRequest(token,id) {
  try {
    const rows = recent().filter(([previous])=>previous!==token);
    localStorage.setItem(key,JSON.stringify([[token,id],...rows].slice(0,32)));
  } catch {}
}

export async function matchAnalysis(raw,{works,store,assetFor,currentId}) {
  const {token,scope}=parseResponse(raw);
  const hint=recent().find(([value])=>value===token)?.[1];
  const candidates=works.filter(w=>!w.trashedAt && (!hint || w.id===hint));
  candidates.sort((a,b)=>Number(b.id===currentId)-Number(a.id===currentId));
  for (const work of candidates) {
    // Older exports have no hint. Skip incompatible maps before loading a score.
    const {snapshot,studyKey}=await store.localStudy(work);
    let map;
    try { map=snapshot ? readMap(snapshot.map) : emptyMap(); }
    catch { continue; }
    if ((scope==='structure') !== !map.blocks.length) continue;
    if (scope.startsWith('b') && Number(scope.slice(1))>map.blocks.length) continue;
    const score=studyScore({store,assetId:assetFor(work)},{});
    const source=await score.localAsset(map.score?.sha256).catch(()=>null);
    const context={map,studyKey,revision:snapshot?.revision??0,sourceHash:source?.hash};
    if ((await makeRequest(context,scope)).token!==token) continue;
    await reviewResponse(raw,context);
    return work.id;
  }
  throw new Error('stale');
}
