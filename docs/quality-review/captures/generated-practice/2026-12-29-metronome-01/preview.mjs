// Run from the app root with SPINO_BROWSER_ROOT pointing at the built app.
// The preview page uses a separate synthetic notebook on every visit.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { block, beginSession, emptyData, validateData } from '../../../../../src/companion/model.js';

const root = process.env.SPINO_BROWSER_ROOT || 'dist';
const data = emptyData();
Object.assign(data.preferences, { language:'es', theme:'light', context:'piano' });
data.active = beginSession({ title:'Do mayor', context:'piano', blocks:[
  block('technique', { target:'C-major', hand:'right', minutes:40, bpm:60, presentation:'page' }),
]});
validateData(data);
const index = await readFile(join(root,'index.html'),'utf8');
const page = index.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, src) => `<script type="module">
  window.__SPINO_DISABLE_TOUR = true;
  const name = 'spino-options-preview-' + crypto.randomUUID();
  const open = indexedDB.open.bind(indexedDB);
  indexedDB.open = (db,...args) => open(name + '-' + db,...args);
  const local = new Map([['spino.release-notice.v1','7.1']]);
  local.set('spino.technique.aid',JSON.stringify({aid:'fingers'}));
  Object.defineProperty(window, 'localStorage', {value:{
    getItem:key=>local.get(key) ?? null, setItem:(key,item)=>local.set(key,String(item)),
    removeItem:key=>local.delete(key)
  }});
  await new Promise((resolve,reject) => {
    const req = indexedDB.open('cuaderno-piano',1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('state').put(${JSON.stringify(data)},'current');
      req.result.createObjectStore('assets',{keyPath:'id'});
    };
    req.onsuccess = () => { req.result.close(); resolve(); };
    req.onerror = () => reject(req.error);
  });
  await import('${src}');
  const wait = async selector => {
    for(let i=0;i<200;i++){
      const target = document.querySelector(selector);
      if (target) return target;
      await new Promise(r=>setTimeout(r,40));
    }
    throw Error(selector);
  };
  (await wait('[data-action=resume-session]')).click();
  (await wait('[data-action=open-reader]')).click();
  await wait('#staff .beat-cell');
  (await wait('[data-managed=options]')).click();
  document.title = 'SPino · Do mayor · 60 BPM';
</script>`);
if (index === page) throw Error('Could not find the app entry point.');
await writeFile(join(root,'metronomo.html'),page,{flag:'wx'});
