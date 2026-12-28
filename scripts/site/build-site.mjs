import {addWebPrivacy} from "./web-privacy.mjs";
import {buildPractice} from './practice.mjs';
import {practiceLinks, storeButtons} from './practice-links.mjs';
import {hanon} from './hanon.mjs';
import {arcadePreview} from './arcade-preview.mjs';
import {arcadePage, arcadePrivacyPage} from './arcade-page.mjs';
import {navigation,overview,features,footer} from './showcase.mjs';
import {themeHead} from './theme.mjs';
import {launchSeven, launchCopy} from './launch-seven.mjs';
import {readingDemo} from './reading-demo.mjs';
import {buildJournal, journalBases} from './journal.mjs';
import {constants as fsConstants} from 'node:fs';
import {extraCopy} from '../../src/companion/locale-extra.js';
// Builds the public website in site/ (served by the Cloudflare Worker): landing page in Spanish (/) and
// English (/en/), Catalan (/ca/) and the bilingual privacy policy (/privacy/).
import { mkdir, readFile, writeFile, copyFile, cp } from 'node:fs/promises';
import { join } from 'node:path';
import {fileURLToPath} from 'node:url';

import {COPY} from './site-copy.mjs';
import {catalogueSection} from './catalogue-section.mjs';
import {releaseDialog} from './release-history.mjs';
import {LANGUAGES, ARCADE_LANGUAGES, metadata, structuredData, faqSection, localizedPath, enhanceStaticPage, sitemap, ROBOTS, STABLE_RELEASE, APP_STORE_RELEASE} from './seo.mjs';
const OUT = 'site';
const releasePlan=JSON.parse(await readFile('scripts/store/release-plan.json','utf8'));
const SHOT_SOURCE='docs/quality-review/captures/website/2026-10-23-de-hu-04';
const REVIEW_SHOT_SOURCE='docs/quality-review/captures/website/2026-11-07-calendar-library-progress-01';
const SHOTS = ['01-today','02-routine','03-repertoire','04-quick-practice','05-quick-result','06-progress','07-multimedia','08-time-details','09-calendar'];
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  read: icon('<path d="M3 6h18M3 10h18M3 14h18M3 18h18"/><circle cx="9" cy="10" r="2" fill="currentColor"/><circle cx="15" cy="14" r="2" fill="currentColor"/>'),
  hands: icon('<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v9c0 4-2.5 6-6 6s-5-1.5-7-5l-1.5-3a1.5 1.5 0 0 1 2.6-1.5L8 13"/>'),
  midi: icon('<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M7 6v8M12 6v8M17 6v8"/>'),
  level: icon('<path d="M4 20V14M10 20V9M16 20V4M2 20h20"/>'),
  plan: icon('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 14h3"/>'),
  media: icon('<rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 9 5-3v12l-5-3"/><circle cx="10" cy="12" r="3"/>'),
  score: icon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  game: icon('<path d="m12 3 3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z"/>'),
  metronome: icon('<path d="m9 3-5 18h16L15 3zM12 17l5-9M8 14h8"/>'),
  lock: icon('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
};

function downloads(t){
 const copies={
  en:{stable:'Stable',betaApk:'Android beta APK',notes:'Release notes',source:'Source code'},
  es:{stable:'Estable',betaApk:'APK beta de Android',notes:'Notas de versión',source:'Código fuente'},
  ca:{stable:'Estable',betaApk:'APK beta d’Android',notes:'Notes de versió',source:'Codi font'}
 };
 const copy=copies[t.lang]||extraCopy(copies.en,t.lang);
 const releaseCopy={
 en:["In your PDF, the bar numbers now appear alongside the section names and colors from Studio. Sync your maps with Google Drive and compare recordings with a MusicXML score.", "Signed Android APK", "Share your practice with 20 cover designs, try 28 sight-reading levels and mark PDF scores in Studio."],
 es:["En el PDF, junto a los compases verás los nombres y colores de las secciones de Estudio. Sincroniza tus esquemas con Google Drive y compara tus grabaciones con la partitura MusicXML.", "APK de Android firmado", "Comparte tus prácticas con 20 diseños de portada, prueba 28 niveles de lectura a primera vista y anota partituras PDF en Estudio."],
 ca:["Al PDF, al costat dels compassos veuràs els noms i colors de les seccions d’Estudi. Sincronitza els esquemes amb Google Drive i compara les gravacions amb la partitura MusicXML.", "APK d’Android signat", "Comparteix les pràctiques amb 20 dissenys de portada, prova 28 nivells de lectura a vista i anota partitures PDF a l’Estudi."],
 de:["Im PDF siehst du neben den Taktnummern die Namen und Farben der Abschnitte aus dem Studio. Synchronisiere deine Übersichten über Google Drive und vergleiche Aufnahmen mit der MusicXML-Partitur.", "Signierte Android-APK", "Teile deine Übung mit 20 Coverdesigns, übe das Blattspiel in 28 Stufen und markiere PDF-Noten im Studio."],
 hu:["A PDF-kottában az ütemszámok mellett a Stúdióban megadott szakasznevek és színek is megjelennek. Szinkronizáld a vázlatokat a Google Drive-on, és hasonlítsd össze a felvételeidet a MusicXML-kottával.", "Aláírt Android APK", "Oszd meg gyakorlásaidat 20 borítómintával, próbáld ki a lapról olvasás 28 szintjét, és jegyzetelj a PDF-kottákba a Stúdióban."]
 }[t.lang];
 const {version,code}=STABLE_RELEASE;
 const beta=releasePlan.beta;
 const title=({en:"Download SPino",es:"Descarga SPino",ca:"Descarrega SPino",de:"SPino herunterladen",hu:"SPino letöltése"})[t.lang];
 const notes=id=>`<button type="button" class="release-open" data-release-open="${id}">${copy.notes}</button>`;
 return `<div id="downloads">
  <h2>${title}</h2><p class="download-note">${t.description}</p>
  <article class="feature" data-channel="stable">
    <h3>${copy.stable} · SPino</h3>
    ${storeButtons('web')}
    <p data-platform="apple"><strong>iPhone · iPad · SPino ${APP_STORE_RELEASE.version}</strong><br>${releaseCopy[2]}<br><small>iOS ${APP_STORE_RELEASE.minimumOS}+ · iPadOS ${APP_STORE_RELEASE.minimumOS}+</small></p>
    <p data-platform="android"><strong>Android ${version} (${code})</strong><br>${releaseCopy[0]}</p>
    <div class="download-actions">${notes(version)}</div>
    <div class="download-links">
      <a href="${t.root}downloads/spino-${version}-${code}-android.apk" download>${releaseCopy[1]}</a>
      <a href="${t.root}downloads/spino-${version}-checksums.json">SHA-256</a>
      <a href="https://github.com/cuoyot/spino/tree/v${version}">${copy.source}</a>
    </div>
  </article>
  <article class="feature" data-channel="beta">
    <h3>Beta · Android ${beta.version} (${beta.build})</h3>
    <p>${launchCopy(t.lang).beta}</p>
    <div class="download-actions">
      <a class="cta" href="${t.root}downloads/spino-${beta.version}-${beta.build}-beta-android.apk" download>${copy.betaApk}</a>
      ${notes(beta.version)}
    </div>
    <div class="download-links"><a href="${t.root}downloads/spino-${beta.version}-checksums.json">SHA-256</a></div>
  </article>
 </div>`;
}

function languagePicker(lang,root,trail='',languages=LANGUAGES){const names={"es":"Español","en":"English","ca":"Català","de":"Deutsch","hu":"Magyar"};return `<details class="language-picker"><summary aria-label="${names[lang]} — ${lang==='de'?'Sprache ändern':lang==='hu'?'Nyelv módosítása':lang==='ca'?'Canvia l’idioma':lang==='es'?'Cambiar idioma':'Change language'}" title="${names[lang]}"><span class="flag flag-${lang}" aria-hidden="true"></span></summary><div class="language-options">${languages.filter(l=>l!==lang).map(l=>`<a href="${root}${l==='es'?'':l+'/'}${trail}" lang="${l}" hreflang="${l}"><span class="flag flag-${l}" aria-hidden="true"></span>${names[l]}</a>`).join('')}</div></details>`; }
function page(t) {
  const shot = (name, i) => `<img src="${t.root}img/${t.lang}/${name}.png?v=2026-11-07-calendar-library-progress-01" alt="${t.shotAlt[i]}" width="1080" height="1920" loading="lazy">`;
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${t.description}">
${metadata({path:localizedPath(t.lang),lang:t.lang,title:t.title,description:t.description,translationBase:'/'})}
${structuredData(t)}
<link rel="icon" href="${t.root}img/icon-64.png">
<link rel="apple-touch-icon" href="${t.root}img/icon.png">
${themeHead}
<link rel="stylesheet" href="${t.root}theme.css">
<link rel="stylesheet" href="${t.root}showcase.css">
<link rel="stylesheet" href="${t.root}reading-demo.css">
<script src="${t.root}showcase.js" defer></script>
</head>
<body>
${navigation(t, languagePicker)}
<main class="shell">
${overview(t,SHOTS)}
${practiceLinks(t.lang)}
${launchSeven(t)}
${downloads(t)}
${readingDemo(t,releasePlan.stable)}
${catalogueSection(t)}
${hanon(t)}
${features(t, SHOTS, shot, ICONS)}
<div id="help">
${faqSection(t)}
<div class="privacy">${ICONS.lock}<div><h2>${t.privacyTitle}</h2><p>${t.privacy}</p><a href="${t.root}privacy/">${t.privacyLink}</a></div></div></div>
${arcadePreview(t)}</main>
${footer(t)}
${releaseDialog(t.lang)}
</body>
</html>
`.replace(/[ \t]+$/gm,'');
}

export {page,COPY};
async function buildJournalPages(){
  await mkdir(OUT,{recursive:true});
  await buildJournal(OUT,languagePicker);
  await writeFile(join(OUT,'sitemap.xml'),sitemap(journalBases));
  await addWebPrivacy(OUT,{journalOnly:process.argv.includes("--journal-only")});
}
const buildingSite=process.argv[1]===fileURLToPath(import.meta.url);
if(buildingSite && process.argv.includes('--journal-only')){
  await buildJournalPages();
  console.log('Journal and sitemap built');
}else if(buildingSite){
// Refresh generated pages without deleting unrelated files in the site directory.
for (const t of Object.values(COPY)) {
  const dir = t.lang === 'es' ? OUT : join(OUT, t.lang);
  await mkdir(join(OUT, 'img', t.lang), { recursive: true }); await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'index.html'), page(t));
  await copyFile(`scripts/site/hero-previews/${t.lang}.webp`, join(OUT, 'img', t.lang, 'today-432.webp'));
  for (const name of SHOTS) await copyFile(`${['03-repertoire','06-progress','09-calendar'].includes(name)?REVIEW_SHOT_SOURCE:SHOT_SOURCE}/${t.lang}/phone/${name}.png`, join(OUT, 'img', t.lang, `${name}.png`));
  for(const name of ['catalogue','period-author','preview']) await copyFile(`${SHOT_SOURCE}/${t.lang}/phone/catalogue-${name}.png`,join(OUT,'img',t.lang,`catalogue-${name}-beta8.png`));
  await copyFile(`${SHOT_SOURCE}/${t.lang}/tablet/wide-reading.png`, join(OUT, 'img', t.lang, 'wide-reading.png'));
  await copyFile(`${SHOT_SOURCE}/${t.lang}/phone-landscape/landscape-reading.png`, join(OUT, 'img', t.lang, 'landscape-reading.png'));
}
await copyFile('scripts/site/hero-previews/menuet.webp', join(OUT, 'img', 'menuet-bwv-anh-114.webp'));
await copyFile('public/catalogue-previews/pdf/mutopia-75.png', join(OUT, 'img', 'menuet-bwv-anh-114.png'));
await copyFile('public/brand/spino-mark-128.png', join(OUT, 'img', 'mark-128.png'));
await copyFile('public/brand/spino-icon-64.png', join(OUT, 'img', 'icon-64.png'));
await copyFile('assets/brand/spino-symbol-512.png', join(OUT, 'img', 'icon.png'));
await copyFile('assets/brand/play-store-feature-1024x500.png', join(OUT, 'img', 'feature.png'));
// The privacy policy is the reviewed Play Store page, with a way back to the home page.
const policy = (await readFile('docs/play-store/privacy-policy.html', 'utf8'))
  .replace('<main>', '<main>\n<p><a href="../">← SPino</a></p>')
  .replace('Privacy policy of SPino: Smart Piano Notebook for Android.', 'How SPino handles your practice notebook, scores, recordings, permissions and optional backups. Read the policy in English or Spanish.')
  .replace('<head>', '<head>\n<link rel="icon" href="../img/icon-64.png">');
await mkdir(join(OUT, 'privacy'), { recursive: true });
await writeFile(join(OUT, 'privacy', 'index.html'), enhanceStaticPage(policy, {path:'/privacy/',lang:'en'}));
await mkdir(join(OUT, 'go', 'github'), { recursive: true });
await copyFile('scripts/site/github.html', join(OUT, 'go', 'github', 'index.html'));
await writeFile(join(OUT, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
/img/*
  Cache-Control: public, max-age=604800
/downloads/*
  X-Robots-Tag: noindex
/robots.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=3600
/sitemap.xml
  Content-Type: application/xml; charset=utf-8
  Cache-Control: public, max-age=3600
`);
await writeFile(join(OUT, '_headers'), (await readFile(join(OUT, '_headers'), 'utf8')) + "\n/downloads/*.apk\n  Content-Type: application/vnd.android.package-archive\n  Content-Disposition: attachment\n  Cache-Control: public, max-age=300\n");
await writeFile(join(OUT, '404.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | SPino</title><body style="margin:0;background:#14161a;color:#e8eaed;font:17px/1.6 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center"><div><h1>Page not found</h1><p lang="es">Página no encontrada</p><p><a style="color:#4f8cff" href="/">SPino</a></p></div></body></html>\n`);
await writeFile(join(OUT, '_headers'), (await readFile(join(OUT, '_headers'), 'utf8')) + "\n/downloads/*.zip\n  Content-Type: application/zip\n  Content-Disposition: attachment\n  Cache-Control: public, max-age=300\n");
// Versioned downloads are immutable; retain existing files to avoid copying the historical archive.
await cp('scripts/site/downloads' , join(OUT, 'downloads'), { recursive: true, force: false, mode:fsConstants.COPYFILE_FICLONE });
// A regenerated build of the same version must replace provisional downloads.
// Compare only current releases so immutable historical artifacts stay untouched.
const downloadParts=(await import('./download-parts.mjs')).default;
for(const {version} of [releasePlan.stable,releasePlan.beta]){
  const manifestName=`spino-${version}-checksums.json`;
  const manifest=JSON.parse(await readFile(join('scripts/site/downloads',manifestName),'utf8'));
  const files=[manifestName,...manifest.artifacts.flatMap(artifact=>downloadParts['/downloads/'+artifact.file]?.parts.map(part=>part.path.replace('/downloads/',''))||[artifact.file])];
  for(const name of files){
    const source=await readFile(join('scripts/site/downloads',name)),destination=join(OUT,'downloads',name);
    let current;try{current=await readFile(destination);}catch(error){if(error.code!=='ENOENT')throw error;}
    if(!current||!source.equals(current))await copyFile(join('scripts/site/downloads',name),destination,fsConstants.COPYFILE_FICLONE);
  }
}
await cp('scripts/site/arcade', join(OUT, 'arcade'), { recursive: true, mode:fsConstants.COPYFILE_FICLONE });
for (const lang of ARCADE_LANGUAGES) {
  const dir = join(OUT, localizedPath(lang, '/arcade/'));
  await mkdir(dir, {recursive:true});
  await writeFile(join(dir, 'index.html'), arcadePage(lang, languagePicker));
}
const arcadePrivacy = join(OUT, 'arcade/privacy/index.html');
await writeFile(arcadePrivacy, arcadePrivacyPage(await readFile(arcadePrivacy, 'utf8')));
await writeFile(join(OUT, 'robots.txt'), ROBOTS);
await cp('scripts/site/arcade-preview-assets', join(OUT, 'arcade-preview-assets'), { recursive:true });
await cp('scripts/site/launch-covers', join(OUT, 'img/launch-7'), { recursive:true });
await buildPractice(OUT,languagePicker);
const sheets = ['practice','showcase','launch-seven','score-hero','feature-tour','arcade-preview','hanon'];
const css = await Promise.all(sheets.map(name => readFile(join('scripts/site',name+'.css'),'utf8')));
await writeFile(join(OUT,'showcase.css'),css.join('\n'));
for (const name of ['showcase.js','theme.css','reading-demo.css']) {
  await copyFile(join('scripts/site',name),join(OUT,name));
}
await buildJournalPages();
await cp('scripts/site/media', join(OUT, 'media'), { recursive: true, mode:fsConstants.COPYFILE_FICLONE });
console.log('site/ built');

}
