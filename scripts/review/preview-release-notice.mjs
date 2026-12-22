import { readFile } from 'node:fs/promises';
import { preview } from 'vite';
import { emptyData, VERSION } from '../../src/companion/model.js';

// Seed a disposable browser origin before loading the unchanged production bundle.
const fixture = emptyData();
fixture.preferences.language = 'es';
fixture.preferences.theme = 'dark';
const outDir = process.env.SPINO_BROWSER_ROOT || 'dist';
const html = await readFile(outDir + '/index.html', 'utf8');
const review = html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, src) => `<script type="module">
  const marker = 'spino.synthetic.update-review';
  if (!localStorage.getItem(marker)) {
    if (localStorage.length || (await indexedDB.databases()).length) {
      document.body.textContent = 'This browser origin is in use. Run the preview on an unused port.';
      throw Error('A disposable origin is required for the update preview.');
    }
    await new Promise((resolve,reject) => {
      const request = indexedDB.open('cuaderno-piano', ${VERSION});
      request.onupgradeneeded = () => {
        request.result.createObjectStore('state').add(${JSON.stringify(fixture)}, 'current');
        request.result.createObjectStore('assets', {keyPath:'id'});
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => { request.result.close(); resolve(); };
    });
    localStorage.setItem(marker, '1');
  }
  const params = new URLSearchParams(location.search);
  const language = params.get('lang'), theme = params.get('theme');
  if (language || theme) {
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('cuaderno-piano', ${VERSION});
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction('state', 'readwrite');
        const store = tx.objectStore('state'), current = store.get('current');
        current.onsuccess = () => {
          const prefs = current.result.preferences;
          if (['en','es','de','ca','hu'].includes(language)) prefs.language = language;
          if (['light','dark'].includes(theme)) prefs.theme = theme;
          store.put(current.result,'current');
        };
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }
  localStorage.setItem('spino.release-notice.v1', '6.3');
  await import(${JSON.stringify(src)});
</script>`);
if (html === review) throw Error('Missing built SPino entry point.');
const server = await preview({
  configFile: false,
  build: { outDir },
  preview: { host: '127.0.0.1', port: Number(process.env.PORT || 5499), strictPort: true },
  plugins: [{
    name: 'preview-release-notice',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://127.0.0.1');
        if (url.pathname !== '/' || url.searchParams.get('review') !== '7') return next();
        res.writeHead(200, {'Content-Type':'text/html;charset=utf-8', 'Cache-Control':'no-store'});
        res.end(review);
      });
    },
  }],
});
console.log(server.resolvedUrls.local[0] + '?review=7');
