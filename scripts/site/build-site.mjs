import {hanon} from './hanon.mjs';
import {arcadePreview} from './arcade-preview.mjs';
import {arcadePage, arcadePrivacyPage} from './arcade-page.mjs';
import {navigation,overview,features,footer} from './showcase.mjs';
import {themeHead} from './theme.mjs';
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
import {appStore, playStore} from './store-links.mjs';
import {LANGUAGES, ARCADE_LANGUAGES, escapeHtml, metadata, structuredData, faqSection, localizedPath, enhanceStaticPage, sitemap, ROBOTS, STABLE_RELEASE} from './seo.mjs';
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

const TEST_DOWNLOAD_COPY=Object.fromEntries(Object.entries(COPY).map(([lang,copy])=>[lang,copy.testDownload]));

function downloads(t){
 const copies={
  en:{stable:'Stable',apk:'Get it on Google Play',betaApk:'Android beta APK',notes:'Release notes',source:'Source code',stableSummary:'Practice recording and trimming, video title cards, revised catalogue, improved Google Drive sync and repertoire in in-person lessons.',betaSummary:'Optional practice notifications: return to the piano, work towards your weekly goal and keep your weekly streak. Enable them in Profile.'},
  es:{stable:'Estable',apk:'Descargar en Google Play',betaApk:'APK beta de Android',notes:'Notas de versión',source:'Código fuente',stableSummary:'Grabación y recorte de prácticas, portadas de vídeo, catálogo revisado, mejoras en Google Drive y repertorio en clases presenciales.',betaSummary:'Notificaciones opcionales para volver al piano, avanzar hacia el objetivo semanal y mantener la racha. Actívalas desde Perfil.'},
  ca:{stable:'Estable',apk:'Descarrega a Google Play',betaApk:'APK beta d’Android',notes:'Notes de versió',source:'Codi font',stableSummary:'Gravació i retall de pràctiques, portades de vídeo, catàleg revisat, millores a Google Drive i repertori a les classes presencials.',betaSummary:'Notificacions opcionals per tornar al piano, avançar cap a l’objectiu setmanal i mantenir la ratxa. Activa-les des de Perfil.'}
 };
 const copy=copies[t.lang]||extraCopy(copies.en,t.lang);
 const releaseCopy={
 en:["Use Studio to divide a piece into passages, compare related sections and review study suggestions before applying them. Play 11 Christmas carols with 22 free offline scores, grouped by level with 10-minute practice plans in English.", "Signed Android APK", "The latest store version appears after review."],
 es:["Con Studio puedes dividir una obra en pasajes, comparar secciones relacionadas y revisar propuestas de estudio antes de aplicarlas. Practica 11 villancicos con 22 partituras gratuitas sin conexión, clasificadas por nivel y con planes de 10 minutos en inglés.", "APK de Android firmado", "La versión más reciente aparece en las tiendas tras su aprobación."],
 ca:["Amb Studio pots dividir una obra en passatges, comparar seccions relacionades i revisar propostes d’estudi abans d’aplicar-les. Practica 11 nadales amb 22 partitures gratuïtes sense connexió, classificades per nivell i amb plans de 10 minuts en anglès.", "APK d’Android signat", "La versió més recent apareix a les botigues quan s’aprova."],
 de:["Mit Studio kannst du Stücke in Abschnitte gliedern, verwandte Stellen vergleichen und Übungsvorschläge vor der Übernahme prüfen. Übe 11 Weihnachtslieder mit 22 kostenlosen Offline-Notenausgaben nach Spielniveau und 10-Minuten-Übungsplänen auf Englisch.", "Signierte Android-APK", "Die aktuelle Version erscheint nach der Freigabe in den Stores."],
 hu:["A Studio segítségével szakaszokra bonthatod a darabokat, összehasonlíthatod a kapcsolódó részeket, és alkalmazás előtt áttekintheted a gyakorlási javaslatokat. Gyakorolj 11 karácsonyi dalt 22 ingyenes, offline kottával, nehézségi szint és 10 perces angol gyakorlási terv alapján.", "Aláírt Android APK", "A legújabb verzió jóváhagyás után jelenik meg az áruházakban."]
 }[t.lang];
 copy.stableSummary=releaseCopy[0];
 copy.betaSummary=releasePlan.beta.version==='7.0.0-beta.6'?{
  es:"Abre o reanuda ejercicios desde cada nivel. Sigue un pulso más uniforme y comprueba tus notas y tu ritmo con un teclado MIDI.",
  en:"Open or resume exercises from any level. Follow a steadier click and check your notes and timing with a MIDI keyboard.",
  ca:"Obre o reprèn exercicis des de cada nivell. Segueix un pols més uniforme i comprova les notes i el ritme amb un teclat MIDI.",
  de:"Öffne Übungen auf jeder Stufe oder setze sie fort. Spiele zum gleichmäßigeren Metronom und prüfe Töne und Rhythmus mit einer MIDI-Tastatur.",
  hu:"Bármelyik szintről indíthatsz vagy folytathatsz gyakorlatot. Kövesd az egyenletesebb metronómot, és ellenőrizd a hangokat és a ritmust MIDI-billentyűzettel.",
 }[t.lang]:{
  es:"Practica la lectura a primera vista con 18 piezas nuevas en distintas zonas del teclado. Retoma un ejercicio desde el mapa de niveles. Leer y escuchar también cuenta como tiempo de práctica.",
  en:"Practise sight-reading with 18 new pieces in different keyboard ranges. Resume an exercise from the level map. Reading and listening also count towards your practice time.",
  ca:"Practica la lectura a vista amb 18 peces noves en diferents zones del teclat. Reprèn un exercici des del mapa de nivells. Llegir i escoltar també compta com a temps de pràctica.",
  de:"Übe das Blattspiel mit 18 neuen Stücken in verschiedenen Lagen. Setze eine Übung über die Stufenübersicht fort. Auch Lesen und Zuhören zählen zur Übezeit.",
  hu:"Gyakorold a lapról olvasást 18 új darabbal a billentyűzet különböző részein. A szintek térképén folytathatod a gyakorlatot. A kottaolvasás és a zenehallgatás is beleszámít a gyakorlási időbe.",
 }[t.lang];
 const card=(channel,title,version,code,summary,apk)=>`<article class="feature" data-channel="${channel}"><h3>${title} · ${version} (${code})</h3><p>${summary}</p><div class="download-actions"><a class="cta" href="${channel==='stable'?escapeHtml(playStore):`${t.root}downloads/spino-${version}-${code}-beta-android.apk`}" ${channel==='beta'?'download':''}>${apk}</a>${channel==='stable'?`<a class="cta" href="${escapeHtml(appStore)}">${({en:"Download on the App Store",es:"Descargar en App Store",ca:"Descarrega a l’App Store",de:"Im App Store laden",hu:"Letöltés az App Store-ból"})[t.lang]}</a>`:''}<button type="button" class="release-open" data-release-open="${version}">${copy.notes}</button></div><div class="download-links">${channel==='beta'?`<a href="${t.root}downloads/spino-${version}-checksums.json">SHA-256</a>`:`<a href="${t.root}downloads/spino-${version}-${code}-android.apk" download>${releaseCopy[1]}</a><a href="${t.root}downloads/spino-${version}-checksums.json">SHA-256</a><span>${releaseCopy[2]}</span>`}${channel==='stable'?`<a href="https://github.com/cuoyot/spino/tree/v${version}">${copy.source}</a>`:''}</div></article>`;
 return `<div id="downloads"><h2>${({en:"Download SPino",es:"Descarga SPino",ca:"Descarrega SPino",de:"SPino herunterladen",hu:"SPino letöltése"})[t.lang]}</h2><p class="download-note">${t.ctaNote}</p>${card('stable',copy.stable,STABLE_RELEASE.version,STABLE_RELEASE.code,copy.stableSummary,copy.apk)}${card('beta','Beta',releasePlan.beta.version,releasePlan.beta.build,copy.betaSummary,copy.betaApk)}</div>`;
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
<link rel="icon" href="${t.root}img/icon.png">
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
${downloads(t)}
${readingDemo(t,releasePlan.beta)}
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
  for (const name of SHOTS) await copyFile(`${['03-repertoire','06-progress','09-calendar'].includes(name)?REVIEW_SHOT_SOURCE:SHOT_SOURCE}/${t.lang}/phone/${name}.png`, join(OUT, 'img', t.lang, `${name}.png`));
  for(const name of ['catalogue','period-author','preview']) await copyFile(`${SHOT_SOURCE}/${t.lang}/phone/catalogue-${name}.png`,join(OUT,'img',t.lang,`catalogue-${name}-beta8.png`));
  await copyFile(`${SHOT_SOURCE}/${t.lang}/tablet/wide-reading.png`, join(OUT, 'img', t.lang, 'wide-reading.png'));
  await copyFile(`${SHOT_SOURCE}/${t.lang}/phone-landscape/landscape-reading.png`, join(OUT, 'img', t.lang, 'landscape-reading.png'));
}
await copyFile('public/catalogue-previews/pdf/mutopia-75.png', join(OUT, 'img', 'menuet-bwv-anh-114.png'));
await copyFile('assets/brand/spino-symbol-512.png', join(OUT, 'img', 'icon.png'));
await copyFile('assets/brand/play-store-feature-1024x500.png', join(OUT, 'img', 'feature.png'));
// The privacy policy is the reviewed Play Store page, with a way back to the home page.
const policy = (await readFile('docs/play-store/privacy-policy.html', 'utf8'))
  .replace('<main>', '<main>\n<p><a href="../">← SPino</a></p>')
  .replace('<head>', '<head>\n<link rel="icon" href="../img/icon.png">');
await mkdir(join(OUT, 'privacy'), { recursive: true });
await writeFile(join(OUT, 'privacy', 'index.html'), enhanceStaticPage(policy, {path:'/privacy/',lang:'en'}));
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
const sheets = ['showcase','score-hero','feature-tour','arcade-preview','hanon'];
const css = await Promise.all(sheets.map(name => readFile(join('scripts/site',name+'.css'),'utf8')));
await writeFile(join(OUT,'showcase.css'),css.join('\n'));
for (const name of ['showcase.js','theme.css','reading-demo.css']) {
  await copyFile(join('scripts/site',name),join(OUT,name));
}
await buildJournalPages();
await cp('scripts/site/media', join(OUT, 'media'), { recursive: true, mode:fsConstants.COPYFILE_FICLONE });
console.log('site/ built');

}
