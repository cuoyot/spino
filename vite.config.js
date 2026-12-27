import { defineConfig } from 'vite';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

function localRepertoireFiles() {
  const root = fileURLToPath(new URL('./Exercises_Library/', import.meta.url));
  const destination = fileURLToPath(new URL('./public/repertoire/', import.meta.url));
  const index = JSON.parse(readFileSync(`${root}/library.json`, 'utf8'));
  const paths = ['library.json', index.config.sources, index.config.ingestion, 'provenance/evidence.json', 'provenance/OpenScore-CC0-1.0.txt', ...index.manifests.map(m => m.path)];
  for (const path of paths) {
    if (!/^[\w./-]+$/.test(path) || path.startsWith('/') || path.split('/').includes('..')) throw new Error(`Invalid repertoire path: ${path}`);
    mkdirSync(`${destination}/${path.split('/').slice(0, -1).join('/')}`, { recursive: true });
    cpSync(`${root}/${path}`, `${destination}/${path}`);
  }
  mkdirSync(`${destination}/licenses`, { recursive: true });
  for (const name of ['opensheetmusicdisplay', '@xmldom/xmldom', 'fflate', 'ajv', 'ajv-formats']) {
    cpSync(fileURLToPath(new URL(`./node_modules/${name}/LICENSE`, import.meta.url)), `${destination}/licenses/${name.replaceAll('/', '-')}.txt`);
  }
}

// Ship every decoder and font locally, including the dev server and direct Vite builds.
function localPDFFiles() {
  const destination = fileURLToPath(new URL('./public/pdfjs/', import.meta.url));
  mkdirSync(destination, { recursive: true });
  for (const directory of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
    cpSync(fileURLToPath(new URL(`./node_modules/pdfjs-dist/${directory}`, import.meta.url)), `${destination}/${directory}`, { recursive: true });
  }
  cpSync(fileURLToPath(new URL('./node_modules/pdfjs-dist/LICENSE', import.meta.url)), `${destination}/LICENSE`);
  // The worker has its own global scope. Keep its module exports for PDF.js's fallback.
  const compat = readFileSync(new URL('./src/companion/pdf-compat.js', import.meta.url), 'utf8');
  const worker = readFileSync(new URL('./node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url), 'utf8');
  writeFileSync(`${destination}/pdf.worker.min.js`, compat + '\n' + worker);
}

// OCR is optional at runtime, but its worker, engine and language data are always local.
function localOCRFiles() {
  const destination = fileURLToPath(new URL('./public/ocr/', import.meta.url));
  const dependency = path => fileURLToPath(new URL(`./node_modules/${path}`, import.meta.url));
  mkdirSync(`${destination}/core`, { recursive: true });
  cpSync(dependency('tesseract.js/dist/worker.min.js'), `${destination}/worker.min.js`);
  cpSync(dependency('tesseract.js/LICENSE.md'), `${destination}/LICENSE-tesseract-js.md`);
  cpSync(dependency('tesseract.js-core/LICENSE'), `${destination}/LICENSE-core`);
  // Only LSTM is used; include all three hardware variants for older WebViews too.
  for (const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
    cpSync(dependency(`tesseract.js-core/tesseract-core-${variant}.wasm.js`), `${destination}/core/tesseract-core-${variant}.wasm.js`);
  }
  for (const language of ['eng', 'spa']) {
    // AAPT strips .gz suffixes when packaging assets; use identical filenames on web and Android.
    writeFileSync(`${destination}/${language}.traineddata`, gunzipSync(readFileSync(dependency(`@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`))));
    rmSync(`${destination}/${language}.traineddata.gz`, { force: true });
  }
}

// Retain historical authoring baselines in public, but ship only the active bank.
function compactHanonDelivery() {
  let output;
  return { name: 'compact-hanon-delivery', apply: 'build', configResolved(config) {
    output = resolve(config.root, config.build.outDir);
  }, closeBundle() {
    const bank = JSON.parse(readFileSync(new URL('./public/warmups/hanon-video-v1/index.json', import.meta.url), 'utf8'));
    if (!bank.complete || bank.exercises.length !== 10) throw new Error('Complete Hanon video bank required');
    for (const version of [1, 2, 3]) rmSync(resolve(output, 'warmups', `hanon-frames-v${version}`), { recursive: true, force: true });
  } };
}

export default defineConfig({
  base: './',
  plugins: [compactHanonDelivery(), { name: 'local-pdf-resources', buildStart: localPDFFiles }, { name: 'local-ocr-resources', buildStart: localOCRFiles }, { name: 'local-repertoire', buildStart: localRepertoireFiles }],
  build: { outDir: 'dist', chunkSizeWarningLimit: 4000, rollupOptions: { input: { app:'index.html' } } },
  // the Android project churns on every APK build; watching it reloads the page and can crash the watcher
  server: { watch: { ignored: ['**/android/**', '**/dist/**', '**/dist-studio/**', '**/*.apk'] } },
});
