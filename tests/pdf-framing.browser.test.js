import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser } from './browser.js';
import { scorePDF } from './pdf-fixture.js';

test('PDF framing keeps zoom, save and split visible together on phones and tablets', { timeout: 90000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const dir = process.env.PDF_FRAMING_CAPTURE;
  const files = (await readdir('dist/assets')).filter(n => n.startsWith('pdf-viewer-'));
  let entry;
  for (const name of files.filter(n => n.endsWith('.js'))) {
    if (/\bas openScore\b/.test(await readFile('dist/assets/' + name, 'utf8'))) entry = name;
  }
  assert.ok(entry);
  const score = process.env.PDF_FRAMING_FIXTURE ? (await readFile(process.env.PDF_FRAMING_FIXTURE)).toString('base64') : scorePDF();
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  async function wait(condition) {
    for (let i = 0; i < 250; i++) {
      if (await evaluate(`Boolean(${condition})`)) return;
      await delay(30);
    }
    assert.fail(condition);
  }
  if (dir) await mkdir(dir, { recursive: true });
  await resize(390, 844);
  await send('Page.navigate', { url });
  await wait('document.querySelector(".cp-today")');
  await evaluate(`Promise.all(${JSON.stringify(files.filter(n => n.endsWith('.css')))}.map(f => new Promise(resolve => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = '/assets/' + f;
    link.onload = () => resolve(true); document.head.append(link);
  })))`);
  await evaluate(`(async () => {
    const {openScore} = await import('/assets/${entry}');
    await openScore({ asset: {name:'Estudio breve', base64:'${score}'}, save:async()=>{} });
    document.querySelector('[data-pdf=tools]').click();
    document.querySelector('[data-pdf=view]').click();
  })()`);
  const ready = 'document.querySelector(".pdf-paper")?.getAttribute("aria-busy") === "false"';
  await wait(ready);
  const samples = [];
  for (const [width,height] of [[320,568],[390,844],[450,780],[568,320],[844,390],[768,1024],[1024,768]]) {
    await resize(width, height);
    await delay(400);
    await wait(ready);
    const layout = await evaluate(`(() => {
      const bounds = document.querySelector('.pdf-widget').getBoundingClientRect();
      const buttons = [...document.querySelectorAll('.pdf-framing-controls button:not([hidden])')];
      const rects = Object.fromEntries(buttons.map(b => {
        const {x,y,width,height} = b.getBoundingClientRect();
        return [b.dataset.pdf,{x,y,width,height,reachable:b.contains(document.elementFromPoint(x+width/2,y+height/2))}];
      }));
      return {height:bounds.height,rects};
    })()`);
    const b = layout.rects;
    const label = width + 'x' + height;
    assert.ok(b.in && b.out && b.fit && b['reset-view'] && b['save-view'] && b.split, label);
    assert.equal(b['save-view'].y, b.split.y, label);
    assert.ok(Math.abs(b['save-view'].width - b.split.width) < 1, label);
    assert.equal(b.out.y, b.in.y, label);
    assert.ok(layout.height < Math.min(290,height), label);
    for (const [name,r] of Object.entries(b)) {
      assert.ok(r.reachable && r.x >= 0 && r.x+r.width <= width && r.height >= 44 && r.width >= 42, label + ' ' + name + JSON.stringify(r));
    }
    if (dir) {
      const image = await send('Page.captureScreenshot',{format:'png'});
      await writeFile(dir + '/' + label + '.png',Buffer.from(image.data,'base64'));
    }
    samples.push({ width, height, rects: layout.rects, panelHeight: layout.height });
  }
  if (dir) await writeFile(dir + '/controls.json',JSON.stringify(samples,null,2));
  const split = samples.at(-1).rects.split;
  await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x:split.x + split.width/2,y:split.y + split.height/2,id:1}] });
  await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  await wait('document.querySelector("[data-pdf=split]").getAttribute("aria-pressed") === "true"');
  assert.ok(await evaluate('document.querySelector(".pdf-panel").hidden'));
  assert.deepEqual(errors, []);
});
