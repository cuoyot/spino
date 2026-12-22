import test from 'node:test';
import {playStore, appStore} from '../scripts/site/store-links.mjs';
import assert from 'node:assert/strict';
import {openBrowser} from './browser.js';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import splitDownloads from '../scripts/site/download-parts.mjs';

test('public site distinguishes stable and beta in every language',{timeout:45000},async t=>{
 const plan=JSON.parse(await readFile('scripts/store/release-plan.json','utf8'));
 // Each published manifest records both channels as they stood on its release date.
 const {version}=plan.beta;
 const latest=plan.stable.build>plan.beta.build?plan.stable:plan.beta;
 const manifest=JSON.parse(await readFile(`docs/releases/${latest.version}-artifacts.json`,'utf8'));
 assert.deepEqual(manifest.beta,plan.beta);
 assert.deepEqual(manifest.stable,plan.stable);
 const loadChannel=async channel=>{
  const current=plan[channel];
  const published=JSON.parse(await readFile(`site/downloads/spino-${current.version}-checksums.json`,'utf8'));
  assert.equal(published.channel,channel);
  assert.equal(published.version,current.version);
  assert.equal(published.build,current.build);
  assert.deepEqual(published[channel],current);
  assert.equal(published.artifacts[0].applicationId,channel==='stable'?'com.miguecoll.spino':'com.miguecoll.spino.beta');
  return published;
 };
 const betaManifest=await loadChannel('beta'),apk=betaManifest.artifacts[0].file;
 const stableVersion=manifest.stable.version,stableBuild=manifest.stable.build;
 const stableManifest=await loadChannel('stable'),stableAPK=stableManifest.artifacts[0].file;
 const {send,evaluate,url,errors}=await openBrowser(t,{rootDirectory:'site',companion:true});
 for(const language of ['es','en','ca','de','hu']){
  await send('Page.navigate',{url:url.replace(/\?.*$/,'')+(language==='es'?'':language+'/')});
  await evaluate(`new Promise(resolve=>{const timer=setInterval(()=>{if(document.querySelector('#downloads')){clearInterval(timer);resolve()}},20)})`);
  assert.equal(await evaluate('document.documentElement.lang'),language);
  const links=await evaluate(`Array.from(document.querySelectorAll('#downloads a')).map(a=>({text:a.textContent,href:a.getAttribute('href')}))`);
  assert.ok(links.some(a=>a.href===playStore));
  assert.ok(links.some(a=>a.href===appStore));
  for(const file of [stableAPK,`spino-${stableVersion}-checksums.json`,apk])assert.ok(links.some(a=>a.href.endsWith(file)));
  const stable=await evaluate(`document.querySelector('[data-channel=stable]').innerText`);assert.ok(stable.includes(`${stableVersion} (${stableBuild})`));assert.ok(await evaluate(`document.querySelector('[data-channel=stable] a[download]').getAttribute('href').endsWith(${JSON.stringify(stableAPK)})`));assert.ok(await evaluate(`document.querySelector('[data-channel=beta] a[download]').getAttribute('href').endsWith(${JSON.stringify(apk)})`));
  const text=await evaluate(`document.querySelector('#downloads').innerText`);assert.ok(text.includes(`${manifest.beta.version} (${manifest.beta.build})`));
  await send('Emulation.setDeviceMetricsOverride',{width:402,height:874,deviceScaleFactor:1,mobile:true});assert.equal(await evaluate(`document.documentElement.scrollWidth>innerWidth+1`),false);
  const evidence=process.env.SPINO_BETA_DOWNLOADS_EVIDENCE||`artifacts/releases/${version}-${plan.beta.build}/site`;
  await evaluate(`(async()=>{const panel=document.querySelector('[data-channel=beta]');panel.scrollIntoView({block:'center',behavior:'instant'});await Promise.all(document.querySelector('#downloads').getAnimations().map(a=>a.finished));})()`);
  await mkdir(evidence,{recursive:true});const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(`${evidence}/${language}.png`,Buffer.from(shot.data,'base64'));
 }
 for(const artifact of [...stableManifest.artifacts,...betaManifest.artifacts]){
  const split=splitDownloads['/downloads/'+artifact.file];
  const bytes=split?Buffer.concat(await Promise.all(split.parts.map(part=>readFile('site'+part.path)))):await readFile('site/downloads/'+artifact.file);
  assert.equal(bytes.byteLength,artifact.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),artifact.sha256);
 }
 assert.deepEqual(errors,[]);
});
