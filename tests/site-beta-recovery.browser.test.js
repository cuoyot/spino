import test from 'node:test';
import {playStore} from '../scripts/site/store-links.mjs';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {openBrowser} from './browser.js';

test('stable and beta downloads stay readable and separate in all languages',async t=>{
 const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,rootDirectory:'site'});
 const plan=JSON.parse(await readFile('scripts/store/release-plan.json','utf8'));
 const folder=process.env.SPINO_BETA_SITE_EVIDENCE;
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 const sizes=[[320,680],[390,844],[700,900],[701,900],[844,390],[768,1024],[1024,768],[1280,900]];
 for(const lang of ['es','en','ca','de','hu'])for(const [width,height] of sizes){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1100});
  await send('Page.navigate',{url:url+(lang==='es'?'':lang+'/')});
  // Dismiss the first-visit overlay before measuring or tapping the content.
  await evaluate(`document.querySelector('#spino-privacy')?.shadowRoot.querySelector('aside:not([hidden]) #decline')?.click()`);
  assert.equal(await evaluate('document.documentElement.lang'),lang);
  assert.equal(await evaluate(`document.querySelector('[data-channel=stable] a.cta').href`),playStore);
  assert.equal(await evaluate(`document.querySelector('[data-channel=beta] a.cta').getAttribute('href').split('/').at(-1)`),`spino-${plan.beta.version}-${plan.beta.build}-beta-android.apk`);
  assert.match(await evaluate(`document.querySelector('[data-channel=beta]').textContent`),new RegExp(plan.beta.version.replaceAll('.','\\.')));
  assert.equal(await evaluate(`document.documentElement.scrollWidth>innerWidth+1`),false);
  // A subgrid with too few rows can stack several children in the last track.
  const cards=await evaluate(`(async()=>{
   await document.fonts.ready;
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   return [...document.querySelectorAll('#downloads article[data-channel]')].map(card=>({
    channel:card.dataset.channel,
    rows:[...card.children].map(child=>{
     const {top,bottom}=child.getBoundingClientRect();
     return {label:child.dataset.platform||child.className||child.localName,top,bottom};
    })
   }));
  })()`);
  assert.deepEqual(cards.map(card=>card.channel).sort(),['beta','stable']);
  for(const {channel,rows} of cards){
   const context=`${lang} ${width}×${height} ${channel}`;
   for(const [index,row] of rows.entries()){
    assert.ok(row.bottom>row.top,`${context} — ${row.label} has no height`);
    const previous=rows[index-1];
    if(previous)assert.ok(row.top>=previous.bottom,
     `${context} — ${previous.label} overlaps ${row.label} by ${previous.bottom-row.top}px`);
   }
  }
  if(folder){await mkdir(folder,{recursive:true});await evaluate(`document.querySelector('[data-channel=beta]').scrollIntoView({block:'center'})`);const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(`${folder}/${lang}-${width}x${height}.png`,Buffer.from(shot.data,'base64'));}
 }
 assert.deepEqual(errors,[]);
});
