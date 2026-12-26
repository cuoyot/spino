import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';

test('SPino 7 launch covers switch with touch and keyboard in every language', { timeout: 100000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true, rootDirectory: 'site' });
  const dir = process.env.SPINO_SEVEN_EVIDENCE;
  if (dir) await mkdir(dir, {recursive:true});
  async function capture(name) {
    if (!dir) return;
    const { data } = await send('Page.captureScreenshot', {format:'jpeg', quality:85});
    await writeFile(dir + '/' + name + '.jpg', Buffer.from(data, 'base64'));
  }
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await send('Emulation.setTouchEmulationEnabled', {enabled:true});
  for (const [width, height] of [[390,844],[1280,920],[768,1024],[320,640],[1024,768]]) {
    await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor:1, mobile: width < 1000});
    for (const lang of ['es','ca','en','hu','de']) {
      const page = url + (lang === 'es' ? '' : lang + '/');
      await send('Page.navigate', {url:page});
      await evaluate(`new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{
        if(document.documentElement.lang==='${lang}' && document.querySelector('.phone')?.naturalWidth && document.querySelector('.seven-stack')){clearInterval(timer);resolve()}
        else if(++n>250){clearInterval(timer);reject(Error('Missing launch section'))}
      },20)})`);
      // Dismiss the first-visit overlay before measuring or tapping the content.
      await evaluate(`document.querySelector('#spino-privacy')?.shadowRoot.querySelector('aside:not([hidden]) #decline')?.click()`);
      if (lang==='es') await capture('home-'+width);
      await evaluate(`document.querySelector('.pitch .text-action').click()`);
      await evaluate(`Promise.all([...document.querySelectorAll('.seven-stack img')].map(img=>{img.loading='eager';return img.decode()}))`);
      const state=await evaluate(`({
        hash:location.hash, width:document.documentElement.scrollWidth,
        visible:document.querySelector('#spino-7').offsetHeight>0,
        images:[...document.querySelectorAll('.seven-stack img')].map(img=>[img.naturalWidth,img.naturalHeight,img.src.split('/').pop()])
      })`);
      assert.equal(state.hash, '#spino-7');
      assert.ok(state.visible && state.width<=width+1,lang+' '+width+' '+JSON.stringify(state));
      assert.deepEqual(state.images, [1,2,3].map(i=>[486,864,lang+'-'+i+'.webp']));
      await evaluate(`document.querySelector('.seven-stack').scrollIntoView({block:'center'})`);
      if (lang==='es'||width===390) await capture(lang+'-'+width);
      const touch=await evaluate(`(()=>{const b=document.querySelector('[for="seven-cover-1"] img').getBoundingClientRect();return {x:b.left+b.width*.2,y:b.top+b.height*.5}})()`);
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      const selected=()=>evaluate("document.querySelector('.seven-stack input:checked').id");
      assert.equal(await selected(), 'seven-cover-1',lang+' touch '+width);
      await evaluate("document.getElementById('seven-cover-1').focus({preventScroll:true})");
      for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
      assert.equal(await selected(), 'seven-cover-2');
      await evaluate("document.querySelector('.seven-notes a').click()");
      assert.ok(await evaluate("document.querySelector('#beta').offsetHeight>0 && !document.querySelector('#spino-7').offsetHeight"));
    }
  }
  assert.deepEqual(errors, []);
});
