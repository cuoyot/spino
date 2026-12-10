import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {emptyData} from '../../src/companion/model.js';
import {syntheticCameraSource} from '../../tests/fixtures/camera-controls.js';
import {workDetailFixture} from '../../tests/work-detail-fixture.js';

const root=resolve('dist');
function previewNotebook(score){
  const {data,assets}=score?workDetailFixture():{data:emptyData(),assets:[]};
  data.preferences.language='es';
  data.preferences.theme='light';
  if(score){
    data.works[0].title='Estudio de prueba';
    data.works[0].composer='';
    data.preferences.warmup={enabled:false,minutes:2,exercise:'hanon-1'};
  }
  const steps=score?[
    ['.cp-nav [data-action=piano]'],
    ['[data-action=work-detail][data-id=history-prelude]'],
    ['[data-action=practice-work]'],
    ['#prepare-form','requestSubmit'],
    ['.pdf-widget [data-pdf=record]'],
    ['.pdf-widget [data-media=video]']
  ]:[['[data-action=record-media]'],['[data-media=video]']];
  return `window.__SPINO_DISABLE_TOUR=true;
const originalOpen=indexedDB.open.bind(indexedDB);
indexedDB.open=(name,...args)=>originalOpen('${score?'spino-score-camera-review-':'spino-camera-review-20261018-'}'+name,...args);
await new Promise(resolve=>{
  const q=indexedDB.open('cuaderno-piano',1);
  q.onupgradeneeded=()=>{q.result.createObjectStore('state');q.result.createObjectStore('assets',{keyPath:'id'});};
  q.onsuccess=()=>{
    const db=q.result,tx=db.transaction(['state','assets'],'readwrite'),store=tx.objectStore('state');
    store.get('current').onsuccess=e=>{
      if(e.target.result)return;
      store.put(${JSON.stringify(data)},'current');
      for(const asset of ${JSON.stringify(assets)})tx.objectStore('assets').put(asset);
    };
    tx.oncomplete=()=>{db.close();resolve();};
  };
});
${syntheticCameraSource}
window.cameraPortraitSensor=${score};
const steps=${JSON.stringify(steps)};
const observer=new MutationObserver(()=>{
  const [selector,method='click']=steps[0];
  const control=document.querySelector(selector);
  if(!control||control.disabled)return;
  steps.shift();
  if(!steps.length)observer.disconnect();
  if(method==='requestSubmit')control.querySelector('[data-action=prepare-mode][data-default-mode=true]:not(:disabled)')?.click();
  control[method]();
});
document.title='SPino · synthetic camera controls review';
observer.observe(document.body,{childList:true,subtree:true});`;
}

createServer(async(req,res)=>{
  try{
    const {pathname,searchParams}=new URL(req.url,'http://localhost'),path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!path.startsWith(root+'/')){res.writeHead(403).end();return;}
    let body=await readFile(path);
    if(path.endsWith('/index.html'))body=body.toString().replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,(_,src)=>`<script type="module">${previewNotebook(searchParams.get('layout')==='score')}\nawait import(${JSON.stringify(src)});</script>`);
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.pdf':'application/pdf'})[extname(path)]||'application/octet-stream');res.end(body);
  }catch{res.writeHead(404).end();}
}).listen(Number(process.env.SPINO_CAMERA_PORT||5295),'127.0.0.1',()=>console.log('Synthetic camera review: http://127.0.0.1:'+(process.env.SPINO_CAMERA_PORT||5295)+'/'));
