import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openBrowser} from './browser.js';
import {readFile} from 'node:fs/promises';
const version = JSON.parse(await readFile('package.json','utf8')).version;
const stableUpdate = version === '6.2.4';
const previous = version.startsWith('7.1.') ? '7.0' : version.startsWith('7.0.') ? '6.3' : '5.9.9';
const simulateUpgrade = `localStorage.removeItem('spino.release-notice.7-social'); localStorage.setItem('spino.release-notice.v1','${previous}'); ${stableUpdate ? "localStorage.removeItem('spino.release-6.2.4')" : ''}`;
test('update notice is once per installation, defers active practice and opens the existing store listing', {timeout:60000}, async t=>{
 const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,releaseNotice:true});
 const wait=exp=>evaluate(`new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(${exp}){clearInterval(timer);resolve();}else if(++n>1000){clearInterval(timer);reject(Error('Release notice timeout'));}},20)})`);
 const data=()=>evaluate(`new Promise(resolve=>{const r=indexedDB.open('cuaderno-piano',1);r.onsuccess=()=>{const q=r.result.transaction('state').objectStore('state').get('current');q.onsuccess=()=>{resolve(q.result);r.result.close();};};})`);
 await send('Page.navigate',{url});await wait(`document.querySelector('.cp-today')`);
 assert.equal(await evaluate(`!!document.querySelector('[data-release-notice]')`),false);
 const before=await data();
 if (version.startsWith('7.0.')) {
  assert.equal(await evaluate("localStorage.getItem('spino.release-notice.7-social')"),'seen');
 }
 await evaluate(simulateUpgrade);
 await send('Page.reload');await wait(`document.querySelector('[data-release-notice]')`);
 if (version.startsWith('7.1.')) {
  assert.equal(await evaluate("localStorage.getItem('spino.release-notice.v1')"),'7.1');
  assert.equal(await evaluate("document.querySelectorAll('.cp-release-list li').length"),4);
  assert.match(await evaluate("document.querySelector('.cp-release-list').textContent"),/Google Drive.*JSON.*ZIP.*PDF.*MusicXML.*MIDI.*MXL/);
 }
 assert.match(await evaluate(`document.querySelector('[data-release-notice]').textContent`),stableUpdate ? /independiente|independently/ : version.startsWith('7.0.') ? /28[\s\S]*MIDI/ : /Studio|MusicXML/);
 assert.equal(await evaluate(`document.activeElement.id`),'cp-dialog-title');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('#cp-dialog-title')).outlineStyle`),'none');
 await evaluate(`document.querySelector('#cp-dialog .cp-dialog-head [data-action=close-dialog]').click()`);
 await wait(`!document.querySelector('#cp-dialog').open`);assert.deepEqual(await data(),before);
 await send('Page.reload');await wait(`document.querySelector('.cp-today')`);
 assert.equal(await evaluate(`!!document.querySelector('[data-release-notice]')`),false);
 if (version.startsWith('7.0.')) {
  assert.deepEqual(await evaluate("[localStorage.getItem('spino.release-notice.v1'),localStorage.getItem('spino.release-notice.7-social')]"),['7.0','seen']);
  // Earlier 7.0 builds had the original screen and no sharing marker.
  await evaluate("localStorage.removeItem('spino.release-notice.7-social')");
  await send('Page.reload');
  await wait("document.querySelector('#cp-dialog[open] .cp-seven')");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.cp-seven li img')].map(img=>img.getAttribute('src').split('/').pop())"),
    ['update-social.svg','update-midi.svg','update-studio.svg','update-journal.svg']);
  await evaluate("document.querySelector('#cp-dialog [data-action=close-dialog]').click()");
  await send('Page.reload');
  await wait("document.querySelector('.cp-today')");
  assert.equal(await evaluate("!!document.querySelector('[data-release-notice]')"),false);
  assert.deepEqual(await data(),before);
  const reopen = async () => {
    await evaluate(simulateUpgrade);
    await send('Page.reload');
    await wait("document.querySelector('#cp-dialog[open] .cp-seven')");
  };
  await reopen();
  for (const [width,height] of [[320,568],[320,640],[390,844],[568,320],[844,390],[768,1024],[768,600],[1024,500],[1024,768]]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    const result = await evaluate(`(async () => {
      const dialog=document.querySelector('#cp-dialog'), body=dialog.querySelector('.cp-dialog-body');
      await Promise.all([...dialog.querySelectorAll('img, image')].map(img=>img.decode()));
      const box=dialog.getBoundingClientRect();
      return [box.width,box.height,body.scrollWidth-body.clientWidth,body.scrollHeight-body.clientHeight,
        [...dialog.querySelectorAll('button')].every(b=>b.offsetHeight>=44)];
    })()`);
    assert.deepEqual(result,[width,height,0,0,true]);
  }
  await evaluate("document.querySelector('[data-action=release-notice-read]').click()");
  await wait("document.querySelector('.rp[open] [data-paper] svg')");
  assert.equal(await evaluate("document.querySelector('#cp-dialog').open"), false);
  await evaluate("document.querySelector('.rp [data-rp=exit]').click()");
  await wait("!document.querySelector('.rp[open]') && document.querySelector('.cp-today')");
  assert.deepEqual(await data(),before);
  await reopen();
  await evaluate("document.querySelector('.cp-seven [data-action=feature-request]').click()");
  await wait("document.querySelector('#cp-dialog[open] #feature-request')");
  assert.equal(await evaluate("document.querySelector('#cp-dialog').offsetWidth < innerWidth"),true);
  await evaluate("document.querySelector('#cp-dialog .cp-dialog-head button').click()");
  assert.deepEqual(await data(),before);
 }
 // An upgraded installation does not interrupt an unfinished practice.
 await evaluate(`document.querySelector('[data-action=practice]').click();document.querySelector('[data-action=prepare][data-id=free]').click();document.querySelector('#prepare-form').requestSubmit()`);
 await wait(`document.querySelector('[data-action=finish-session]') || document.querySelector('[data-action=session-finish]') || document.querySelector('.cp-session')`);
 await evaluate(simulateUpgrade);await send('Page.reload');await wait(`document.querySelector('.cp-today')`);
 assert.equal(await evaluate(`!!document.querySelector('[data-release-notice]')`),false);
 await evaluate(`document.querySelector('.cp-nav [data-action=practice]').click()`);
 // Discard through the ordinary recovery control, retaining a disposable notebook.
 await evaluate(`document.querySelector('[data-action=resume-session]').click()`);
 await wait(`document.querySelector('.cp-session')`);
 await evaluate(`document.querySelector('[data-action=discard-session]').click();document.querySelector('#cp-confirm').click()`);
 await wait(`document.querySelector('.cp-today')`);
 await wait(`document.querySelector('[data-release-notice]')`);
 await evaluate(`window.openedStore=null;window.open=url=>{window.openedStore=url;};document.querySelector('[data-action=release-notice-rate]').click()`);
 assert.equal(await evaluate(`window.openedStore`),'https://play.google.com/store/apps/details?id=com.miguecoll.spino');
 await wait(`!document.querySelector('#cp-dialog').open`);
 assert.deepEqual(errors,[]);
});
