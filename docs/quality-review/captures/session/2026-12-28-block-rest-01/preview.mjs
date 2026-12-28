// Run from the app root after building. Seed only a new origin for a local review.
import { readFile, writeFile } from 'node:fs/promises';
import { studyKey } from '../../../../../src/companion/studio/notebook.js';

const { data, generation, snapshot } = JSON.parse(await readFile(new URL('labels/notebook.json', import.meta.url)));
const work = data.works[0];
const key = studyKey(generation, work);
const asset = { id: work.assetId, name: work.title + '.pdf', type: 'application/pdf',
  base64: await readFile(new URL('labels/study.pdf', import.meta.url), 'base64') };
const index = await readFile('dist/index.html', 'utf8');
const review = index.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, src) => `<script type="module">
  window.__SPINO_DISABLE_TOUR = true;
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
    localStorage.setItem("spino.release-notice.v1", "7.1.1-beta.2");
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
    const id = location.search === '?section' ? 'c' : 'development';
    (await wait('button.st-' + (id === 'c' ? 'node' : 'child') + '[data-id=' + id + ']')).click();
    const action = location.search === '?loop' ? 'loop' : 'pdf';
    (await wait('[data-study=' + action + '][data-id=' + id + ']')).click();
    document.title = 'SPino · Studio · Local browser review';
  }
</script>`);
if (review === index) throw Error('Could not find the app entry point.');
await writeFile('dist/rest.html', review);
