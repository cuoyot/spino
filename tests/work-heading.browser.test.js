import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';
import { workDetailFixture } from './work-detail-fixture.js';

test('the sticky work title covers the top of the scroll area', {timeout:60000}, async t => {
  const {send, evaluate, url} = await openBrowser(t,{companion:true});
  const {data,assets} = workDetailFixture();
  const wait = selector => evaluate(`new Promise(resolve=>{
    const timer=setInterval(()=>{if(document.querySelector('${selector}')){clearInterval(timer);resolve()}},20);
  })`);
  await send('Page.navigate',{url});
  await wait('.cp-today');
  await evaluate(`new Promise((resolve,reject)=>{
    const open=indexedDB.open('cuaderno-piano');
    open.onsuccess=()=>{
      const db=open.result, tx=db.transaction(['state','assets'],'readwrite');
      tx.objectStore('state').put(${JSON.stringify(data)},'current');
      for(const asset of ${JSON.stringify(assets)}) tx.objectStore('assets').put(asset);
      tx.oncomplete=()=>{db.close();resolve()};
      tx.onabort=()=>reject(tx.error);
    };
  })`);
  await send('Page.reload');
  await wait('.cp-today');
  for(const selector of ['.cp-nav [data-action=piano]', '.cp-library-navigation [data-action=repertoire]', '[data-action=work-detail][data-id=history-prelude]']) {
    await wait(selector);
    await evaluate(`document.querySelector('${selector}').click()`);
  }
  await wait('.cp-work-heading');
  for (const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    const gap = await evaluate(`(()=>{
      const page=document.querySelector('.cp-page');
      const heading=page.querySelector('.cp-work-heading');
      // Allow the short synthetic history to scroll on tall tablets too.
      const padding=page.style.paddingBottom;
      page.style.paddingBottom='100vh';
      page.scrollTop=128;
      const offset=heading.getBoundingClientRect().top-page.getBoundingClientRect().top;
      page.scrollTop=0;
      page.style.paddingBottom=padding;
      return offset;
    })()`);
    assert.ok(Math.abs(gap)<1, `Work heading leaves a ${gap}px gap at ${width}x${height}`);
  }
});
