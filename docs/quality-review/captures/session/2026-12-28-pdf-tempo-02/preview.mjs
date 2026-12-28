// Run from the built application root. The fixture only initializes a fresh local origin.
import { readFile, writeFile } from 'node:fs/promises';
import { beginSession, block, emptyData } from '../../../../../src/companion/model.js';

const data = emptyData();
data.preferences.language = 'es';
data.works.push({
  id: 'tempo-study', title: 'Pulse study', composer: '', stage: 'En estudio',
  notes: '', passage: '', bpm: 72, target: null, assetId: 'tempo-pdf', onStand: true,
});
data.active = beginSession({ title: 'Pulse study', context: 'piano',
  blocks: [block('repertoire', { id: 'study-block', workId: 'tempo-study', bpm: 72, minutes: 15 })] });
data.active.flexibleBlocks = true;
const asset = { id: 'tempo-pdf', name: 'Pulse study.pdf', type: 'application/pdf',
  base64: await readFile(new URL('study.pdf', import.meta.url), 'base64') };
const index = await readFile('dist/index.html', 'utf8');
const review = index.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, src) => `<script type="module">
  window.__SPINO_DISABLE_TOUR = true;
  const demo = await new Promise((resolve, reject) => {
    const req = indexedDB.open('cuaderno-piano', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('state').put(${JSON.stringify(data)}, 'current');
      req.result.createObjectStore('assets', {keyPath: 'id'}).put(${JSON.stringify(asset)});
    };
    req.onsuccess = () => {
      const current = req.result.transaction('state').objectStore('state').get('current');
      current.onsuccess = () => { req.result.close(); resolve(current.result?.active?.blocks[0]?.id === 'study-block'); };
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
    (await wait('[data-action=resume-session]')).click();
    (await wait('[data-action=session-select-block][data-id=study-block]')).click();
    await wait('.pdf-paper[aria-busy=false]');
    document.querySelector('.pdf-viewer[data-running=true] [data-pdf=timer]')?.click();
    (await wait('[data-pulse=toggle]:enabled')).click();
    document.title = 'SPino · PDF tempo · Local browser review';
  }
</script>`);
await writeFile('dist/tempo.html', review);
