// Run from the app root after building. Seed only a new origin for a local review.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { studyKey } from '../../../../../src/companion/studio/notebook.js';

const { data, generation, snapshot } = JSON.parse(await readFile(new URL('notebook.json', import.meta.url)));
const work = data.works[0];
const key = studyKey(generation, work);
const asset = { id: work.assetId, name: work.title + '.pdf', type: 'application/pdf',
  base64: await readFile(new URL('study.pdf', import.meta.url), 'base64') };
const root = process.env.SPINO_BROWSER_ROOT || 'dist';
const index = await readFile(join(root, 'index.html'), 'utf8');
const review = index.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, src) => `<script type="module">
  window.__SPINO_DISABLE_TOUR = true;
  const name = 'spino-contrast-' + crypto.randomUUID();
  const open = indexedDB.open.bind(indexedDB);
  indexedDB.open = (db, ...args) => open(name + '-' + db, ...args);
  if (location.search === '?antes') {
    const style = document.createElement('style');
    style.textContent = '.pdf-study-links .pdf-study-fade { opacity: .4; }';
    document.head.append(style);
  }
  const demo = await new Promise((resolve, reject) => {
    const req = indexedDB.open('cuaderno-piano', 1);
    req.onupgradeneeded = () => {
      const state = req.result.createObjectStore('state');
      state.put(${JSON.stringify(data)}, 'current');
      state.put(${JSON.stringify(generation)}, 'study-generation');
      state.put(${JSON.stringify(snapshot)}, ${JSON.stringify(key)});
      req.result.createObjectStore('assets', {keyPath: 'id'}).put(${JSON.stringify(asset)});
    };
    req.onsuccess = () => {
      const current = req.result.transaction('state').objectStore('state').get(${JSON.stringify(key)});
      current.onsuccess = () => { req.result.close(); resolve(!!current.result); };
    };
    req.onerror = () => reject(req.error);
  });
  if (demo) {
    localStorage.setItem("spino.release-notice.v1", "7.1.1-beta.4");
    localStorage.setItem("spino.release-notice.7-social", "seen");
  }
  await import('${src}');
  if (demo) {
    const wait = async selector => {
      for (let i=0; i<200; i++) {
        const el = document.querySelector(selector);
        if (el) return el;
        await new Promise(r=>setTimeout(r,40));
      }
      throw Error(selector);
    };
    (await wait('.cp-nav [data-action=piano]')).click();
    (await wait('[data-action=work-detail][data-id=phrase-study]')).click();
    (await wait('[data-action=open-studio]')).click();
    (await wait('button.st-child[data-id=development]')).click();
    (await wait('[data-study=loop][data-id=development]')).click();
    await wait('.pdf-pulses rect.is-current');
    document.querySelector('[data-pulse=toggle][aria-expanded=true]')?.click();
    document.title = 'SPino · Studio · Local browser review';
  }
</script>`);
if (review === index) throw Error('Could not find the app entry point.');
await writeFile(join(root, 'estudio.html'), review, { flag: 'wx' });
