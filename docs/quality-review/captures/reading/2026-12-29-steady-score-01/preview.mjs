// Add a local review entry point to a fresh web build, leaving the app entry intact.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.env.SPINO_BROWSER_ROOT || 'dist';
const html = await readFile(join(root,'index.html'),'utf8');
const review = html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, src) => `<script type="module">
  window.__SPINO_DISABLE_TOUR = true;
  const prefix = 'reading-review-' + crypto.randomUUID();
  const open = indexedDB.open.bind(indexedDB);
  indexedDB.open = (db,...args) => open(prefix + '-' + db,...args);
  const local = new Map([['spino.reading.turned','1'],['spino.release-notice.7-social','seen']]);
  Object.defineProperty(window, 'localStorage', {value:{
    getItem:key=>local.get(key) ?? null, setItem:(key,item)=>local.set(key,String(item)),
    removeItem:key=>local.delete(key)
  }});
  if (navigator.language !== 'es') Object.defineProperty(navigator,'language',{get:()=>'es'});
  const wait = async selector => {
    for(let i=0;i<300;i++){
      const target = document.querySelector(selector);
      if (target) return target;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(selector);
  };
  const click = async selector => {
    (await wait(selector)).click();
    await new Promise(r=>setTimeout(r,0));
  };
  await import('${src}');
  await click('.cp-nav [data-action=practice]');
  __sr.midi.simulateDevices(['Test MIDI']);
  await click('[data-action=reading-path]');
  await wait('.rp-midi');
  const menu = async () => {
    if (document.querySelector('#rp-nav').hidden) await click('[data-rp=map]');
  };
  await menu();
  await click('[data-rp="chapter:1"]');
  await click('[data-rp="level:5"]');
  await menu();
  const picker = await wait('#rp-nav [data-page]');
  picker.value = [...picker.options].find(o=>o.textContent.includes('Dos flautas')).value;
  picker.dispatchEvent(new Event('change',{bubbles:true}));
  if (!document.querySelector('#rp-nav').hidden) await click('[data-rp=closeMenu]');
  await document.fonts.ready;
  document.title = 'SPino · Dos flautas · 60 bpm';
</script>`);
if (html === review) throw Error('Missing module script');
await writeFile(join(root,'lectura.html'),review,{flag:'wx'});
