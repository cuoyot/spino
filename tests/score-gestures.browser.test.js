import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { openBrowser } from './browser.js';
import { scorePDF } from './pdf-fixture.js';
import { musicXMLFixture } from './musicxml-fixture.js';

test('score reading tolerates drift, supports wide edge taps and flicks, and preserves deliberate framing', { timeout: 120000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const folder = process.env.SCORE_GESTURE_CAPTURE_DIR || 'tmp/score-gestures-20261201/browser';
  await mkdir(folder, { recursive: true });
  const chunk = async (prefix, name) => {
    for (const file of (await readdir('dist/assets')).filter(file => file.startsWith(prefix + '-') && file.endsWith('.js'))) {
      if ((await readFile('dist/assets/' + file, 'utf8')).includes('as ' + name)) return '/assets/' + file;
    }
    throw Error('Missing viewer: ' + prefix);
  };
  const pdfChunk = await chunk('pdf-viewer', 'openScore'), xmlChunk = await chunk('musicxml-viewer', 'openMusicScore');
  const extraMeasures = Array.from({ length: 48 }, (_, i) => `<measure number="${i + 9}">${['C','D','E','F'].map(step => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>`).join('')}</measure>`).join('');
  const xmlFixture = musicXMLFixture().replaceAll('</part>', extraMeasures + '</part>');
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(${condition}){clearInterval(timer);resolve(true);}else if(++n>500){clearInterval(timer);reject(Error(${JSON.stringify(condition)}));}},20);})`);
  await send('Page.navigate', { url });
  await wait(`document.querySelector('#app-shell h1')`);
  // Direct imports bypass Vite's normal lazy-loading CSS wrapper.
  const styles = (await readdir('dist/assets')).filter(file => file.startsWith('pdf-viewer-') && file.endsWith('.css'));
  await evaluate(`Promise.all(${JSON.stringify(styles)}.map(file=>new Promise(resolve=>{const link=document.createElement('link');link.rel='stylesheet';link.href='/assets/'+file;link.onload=resolve;document.head.append(link);})))`);
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y, id: 1 }] });
  const gesture = async (x, y, dx = 0, dy = 0, { hold = 0, cancel = false, during } = {}) => {
    await touch('touchStart', x, y);
    if (hold) await new Promise(resolve => setTimeout(resolve, hold));
    if (dx || dy) for (let i = 1; i <= 4; i++) await touch('touchMove', x + dx * i / 4, y + dy * i / 4);
    if (during) await during();
    await touch(cancel ? 'touchCancel' : 'touchEnd');
  };
  const frames = [];
  for (const [width, height] of [[390,844], [844,390], [768,1024], [1024,768]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    for (const format of ['pdf', 'xml']) {
      await evaluate(`document.documentElement.dataset.theme='${width > height ? 'dark' : 'light'}'`);
      if (format === 'pdf') {
        await evaluate(`(async()=>{window.gestureViewer=await(await import(${JSON.stringify(pdfChunk)})).openScore({asset:{id:'gesture-pdf',name:'Synthetic score.pdf',base64:${JSON.stringify(scorePDF())},scoreView:{version:1,portrait:{zoom:1.8,centerX:.5,centerY:.5},landscape:{zoom:1.8,centerX:.5,centerY:.5}}},save:async marks=>window.gestureMarks=marks});})()`);
        await wait(`document.querySelector('.pdf-paper')?.getAttribute('aria-busy')==='false'`);
      } else {
        await evaluate(`(async()=>{const text=${JSON.stringify(xmlFixture)},bytes=new TextEncoder().encode(text),sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');window.gestureViewer=await(await import(${JSON.stringify(xmlChunk)})).openMusicScore({asset:{base64:btoa(text),sha256,format:'musicxml'},selection:['P']});})()`);
        await wait(`document.querySelector('.xml-score svg') && !document.querySelector('.xml-status')?.textContent.includes('Cargando')`);
      }
      const page = () => evaluate(`document.querySelector('${format === 'pdf' ? '.pdf-page-count' : '.xml-page-count'}').textContent`);
      const ready = async () => { if (format === 'pdf') await wait(`document.querySelector('.pdf-paper')?.getAttribute('aria-busy')==='false'`); };
      const scroll = () => evaluate(`(()=>{const v=document.querySelector('${format === 'pdf' ? '.pdf-viewport' : '.xml-score-scroll'}');return {x:v.scrollLeft,y:v.scrollTop};})()`);
      const initialPage = await page(), initialScroll = await scroll();
      assert.match(initialPage, /^1 \/ [2-9]/, `${format} has multiple pages at ${width}x${height}`);
      await gesture(width / 2, height * .4, 9, 6);
      assert.deepEqual(await scroll(), initialScroll, `${format}: drift does not move the score`);
      assert.equal(await page(), initialPage);
      await gesture(width * .6, height * .4, -100, 4, { during: async () => assert.deepEqual(await scroll(), initialScroll, 'Flick does not drag the score before release') });
      await ready(); assert.match(await page(), /^2 \//, `${format}: flick left advances`);
      await gesture(width * .4, height * .4, 100, -4);
      await ready(); assert.match(await page(), /^1 \//, `${format}: flick right goes back`);
      await gesture(width * .8, height * .4, 0, 9);
      await ready(); assert.match(await page(), /^2 \//, `${format}: wider right edge tolerates drift`);
      await gesture(width * .2, height * .4);
      await ready(); assert.match(await page(), /^1 \//, `${format}: wider left edge goes back`);
      await gesture(width * .6, height * .4, -100, 4, { cancel: true });
      assert.match(await page(), /^1 \//, `${format}: cancellation does not turn`);
      await send('Input.dispatchTouchEvent', { type:'touchStart',touchPoints:[{x:width*.4,y:height*.4,id:1},{x:width*.6,y:height*.4,id:2}] });
      await send('Input.dispatchTouchEvent', { type:'touchMove',touchPoints:[{x:width*.4-70,y:height*.4,id:1},{x:width*.6-70,y:height*.4,id:2}] });
      await touch('touchEnd'); await ready();
      assert.match(await page(), /^1 \//, `${format}: multiple fingers do not turn`);
      if (format === 'pdf') {
        const before = await scroll();
        const horizontal = await evaluate(`(()=>{const v=document.querySelector('.pdf-viewport');return v.scrollWidth-v.clientWidth>100;})()`);
        await gesture(width / 2, height * .4, horizontal ? -80 : 0, horizontal ? 0 : -80, { hold: 400 });
        assert.match(await page(), /^1 \//, 'Slow drag does not turn');
        const axis = horizontal ? 'x' : 'y';
        assert.ok((await scroll())[axis] > before[axis] + 20, `Deliberate drag still pans at ${width}x${height}`);
        const after = await scroll();
        await gesture(width / 2, height * .4, 8, 8);
        assert.deepEqual(await scroll(), after, 'Drift at a scrolled position remains stationary');
      }
      const file = `${format}-${width}x${height}.png`;
      await writeFile(folder + '/' + file, Buffer.from((await send('Page.captureScreenshot', { format:'png' })).data, 'base64'));
      frames.push({ file, width, height, format, page: await page(), scroll: await scroll() });
      await evaluate(`gestureViewer.close()`);
      await wait(`!document.querySelector('.pdf-viewer')`);
    }
  }
  assert.deepEqual(errors, []);
  const sources = {};
  for (const path of ['src/companion/score-gestures.js','src/companion/pdf-viewer.js','src/companion/musicxml-viewer.js','tests/score-gestures.browser.test.js','tests/pdf-fixture.js','tests/musicxml-fixture.js','dist/index.html']) sources[path] = createHash('sha256').update(await readFile(path)).digest('hex');
  await writeFile(folder + '/verification.json', JSON.stringify({ kind:'Responsive Chromium browser with disposable synthetic scores; not native-device acceptance', browser:await send('Browser.getVersion'), sources, frames }, null, 2));
});
