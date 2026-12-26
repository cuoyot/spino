import {readMusicXML, bytesFromBase64} from './musicxml-document.js';
import {parseScore} from './musicxml-analysis.js';
import {digest} from './library.js';
import {comparePerformance} from './performance-engine.js';

// Keep the large parsed document in this worker until the user switches edition.
let score;
self.onmessage = async ({data}) => {
  if (data.reference) {
    try {
      const {buffer,base64,format,sha256}=data.reference;
      const bytes=buffer ? new Uint8Array(buffer) : bytesFromBase64(base64);
      const hash=await digest(bytes);
      if (sha256 && hash!==sha256) throw Error('reference');
      const {xml}=readMusicXML(bytes,format);
      score=parseScore(xml);
      const parts=score.parts.map(p=>({id:p.id,name:p.name,piano:p.pianoCandidate,
        labels:p.measures.map(m=>m.label||String(m.index+1))}));
      self.postMessage({parts,hash,xml});
    } catch { self.postMessage({error:'reference'}); }
    return;
  }
  try {
    const result=comparePerformance(score,data.attacks,data.options);
    self.postMessage({result});
  } catch (e) {
    self.postMessage({error:['empty','range','unsupported','repeats','limit'].includes(e.message)?e.message:'analysis'});
  }
};
