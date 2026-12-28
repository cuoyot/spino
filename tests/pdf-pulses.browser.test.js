import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { rhythmPDF } from './pdf-rhythm-fixture.js';
import { openBrowser, disableWarmup } from './browser.js';

test('PDF pulses scan locally, follow the audio clock, loop a tapped bar and stop on pause', { timeout: 60000 }, async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion: true });
  const dir = process.env.PDF_PULSE_CAPTURE;
  const source = await rhythmPDF();
  const files = (await readdir('dist/assets')).filter(n => n.startsWith('pdf-viewer-'));
  let entry;
  for (const name of files.filter(n => n.endsWith('.js'))) {
    if (/\bas openScore\b/.test(await readFile('dist/assets/' + name, 'utf8'))) entry = name;
  }
  assert.ok(entry);
  async function wait(q) {
    for (let i = 0; i < 180; i++) {
      if (await evaluate('Boolean(' + q + ')')) return;
      await delay(35);
    }
    assert.fail(q + ' ' + await evaluate("document.querySelector('.pdf-metronome')?.innerText") + JSON.stringify(errors).slice(0,300));
  }
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const click = selector => evaluate(`document.querySelector('${selector}').click()`);
  async function tap(selector, holdMs = 0) {
    const {x, y} = await evaluate(`(() => {const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x,y,id:1}] });
    if (holdMs) await delay(holdMs);
    await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  }
  const screenshot = async label => {
    if (dir) await writeFile(dir + '/' + label + '.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  };
  if (dir) { await mkdir(dir, {recursive:true}); await writeFile(dir+'/rhythm.pdf',source); }
  await resize(768,1024);
  await send('Page.navigate',{url});
  await wait('document.querySelector(".cp-today")');
  await evaluate(`Promise.all(${JSON.stringify(files.filter(f=>f.endsWith('.css')))}.map(f=>new Promise(r=>{
    const css = document.createElement('link'); css.rel='stylesheet';css.href='/assets/'+f;css.onload=()=>r(true);document.head.append(css)
  })))`);
  await evaluate(`(async()=>{
    const {openScore} = await import('/assets/${entry}');
    window.running = false; window.writes = 0;
    window.reopen = async (mode = 'practice') => window.viewer = await openScore({asset:{base64:'${source.toString('base64')}',name:'Pulse study',scoreView:window.saved},
      save:async()=>window.writes++, saveView:async view=>{
        if (window.noSpace) throw Error('Storage full');
        window.saved=structuredClone(view);
      },
      session:mode === 'reader' ? null : {read:()=>({running:window.running, time:'0:00'}),
        toggle:()=>{window.running=!window.running}, beforeFinish:()=>!window.reviewTake,
        finish:()=>{}, record:mode === 'record' ? ()=>{} : null}});
    await window.reopen();
  })()`);
  const ready = 'document.querySelector(".pdf-paper").getAttribute("aria-busy")==="false"';
  const active = 'document.querySelector(".pdf-pulses rect.is-current")';
  const play = 'document.querySelector("[data-pulse=play]")';
  const playing = 'document.querySelector(".pdf-pulses.is-playing")';
  const setPulse = (selector, value) => evaluate(`(() => {
    const el = document.querySelector('${selector}');
    el.value = '${value}';
    el.dispatchEvent(new Event('change'));
  })()`);
  const checkTempo = async (unit, tempo) => {
    const result = await evaluate(`(() => {
      const toggle = document.querySelector('[data-pulse=toggle]');
      const field = document.querySelector('.pulse-tempo input');
      const info = el => {
        const note = el.querySelector('.pulse-mark svg');
        return [note.dataset.unit, !!note.querySelector('circle')];
      };
      return [info(toggle),info(field.parentElement),toggle.textContent.trim(),field.value,
        toggle.ariaLabel.includes('BPM') || field.parentElement.textContent.includes('BPM')];
    })()`);
    const mark = [unit, unit === 'dotted-quarter'];
    assert.deepEqual(result, [mark,mark,'='+tempo,String(tempo),false]);
  };
  const checkToolbar = async () => {
    const issues = await evaluate(`(() => {
      const widget = document.querySelector('.pdf-widget'), box = widget.getBoundingClientRect();
      const panel = document.querySelector('.pulse-panel'), r = panel.getBoundingClientRect();
      const errors = [];
      for (const selector of ['[data-pulse=toggle]', '.pulse-tempo label']) {
        const parent = document.querySelector(selector);
        const mark = parent.querySelector('.pulse-mark'), note = mark.querySelector('svg');
        const b = parent.getBoundingClientRect(), m = mark.getBoundingClientRect(), n = note.getBoundingClientRect();
        if (m.left < b.left || m.right > b.right || m.top < b.top || m.bottom > b.bottom ||
            n.width < 5 || n.height < 13 || n.left < b.left || n.right > b.right)
          errors.push(['tempo',selector,innerWidth,b,m,n]);
      }
      const overlaps = (a,b) => a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top;
      if (!r.height || r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight ||
          panel.scrollWidth > panel.clientWidth || overlaps(r,box)) errors.push(['panel', r, box]);
      for (const id of ['toggle','play']) {
        const el = widget.querySelector('[data-pulse='+id+']'), b = el?.getBoundingClientRect();
        if (!b || b.width < 36 || b.height < 44 || b.left < box.left || b.right > box.right ||
            b.top < box.top || b.bottom > box.bottom) errors.push([id,b,box]);
      }
      const actions = [...widget.querySelectorAll('[data-pulse=toggle],[data-pulse=play],[data-pdf=record]')]
        .map(el => el.getBoundingClientRect());
      if (widget.classList.contains('practice-widget')) {
        const style = getComputedStyle(widget.querySelector('[data-pulse=toggle]'));
        const outer = parseFloat(getComputedStyle(widget).borderTopLeftRadius);
        const inset = actions[0].left - box.left;
        if (inset < 5 || [style.borderTopLeftRadius,style.borderBottomLeftRadius].some(r => parseFloat(r) < outer - inset))
          errors.push(['outer curve',innerWidth,outer,inset,style.borderTopLeftRadius,style.borderBottomLeftRadius]);
      }
      for (let i=1; i<actions.length; i++) {
        const gap = actions[i].left - actions[i-1].right;
        if (gap < 4) errors.push(['gap',innerWidth,gap]);
      }
      const row = [...widget.querySelectorAll('button')].filter(e => e.offsetWidth);
      for (const el of row) {
        const b = el.getBoundingClientRect();
        if (overlaps(r,b) || !el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
          errors.push([el.dataset.pdf || el.dataset.pulse,b]);
      }
      if (box.height > 75 || widget.scrollWidth > widget.clientWidth+1) errors.push(['overflow',box]);
      return JSON.parse(JSON.stringify(errors));
    })()`);
    assert.deepEqual(issues,[]);
  };
  assert.equal(await evaluate('document.querySelectorAll(".pdf-pulses rect").length'),0);
  await tap('[data-pulse=toggle]');
  await wait(active);
  assert.equal(await evaluate('document.querySelectorAll(".pdf-pulses rect").length'),32);
  assert.equal(await evaluate(active+'.getAttribute("data-beat")'),'1');
  await checkTempo('quarter',60);
  assert.equal(await evaluate('!!window.saved'),false);
  const first = await evaluate(active+'.y.baseVal.value / 10000');
  assert.ok(first > (780-612+32)/780 && first < (780-612+86)/780);
  for (const [w,h] of [[320,568],[390,844],[844,390],[768,1024],[1024,768]]) {
    await resize(w,h); await delay(250); await wait(ready);
    await checkToolbar();
    await screenshot('controls-'+w+'x'+h);
  }
  await setPulse('.pulse-tempo input',136);
  await setPulse('[data-pulse=meter]','3/8');
  await checkTempo('eighth',136);
  assert.equal(await evaluate('document.querySelectorAll(\'.pdf-pulses rect[data-bar="1"]\').length'),3);
  await click('[data-pulse=faster]');
  await checkTempo('eighth',137);
  await click('[data-pulse=slower]');
  await setPulse('[data-pulse=subdivision]',2);
  await checkTempo('eighth',136);
  await setPulse('[data-pulse=meter]','');
  await checkTempo('quarter',136);
  await setPulse('.pulse-tempo input',240);
  await setPulse('[data-pulse=subdivision]',8);
  await click('[data-pulse=loop]');
  await click('[data-pulse=toggle]');
  await tap('rect[data-bar="5"][data-beat="3"]');
  await wait(active+'.dataset.bar==="5" && '+active+'.dataset.beat==="3"');
  await tap('[data-pulse=play]');
  for (const n of [4,3,2,1]) {
    await wait(play+'.textContent==="'+n+'" && !window.running && !'+playing);
    assert.equal(await evaluate(active+'.dataset.bar+"."+ '+active+'.dataset.beat'),'5.3');
  }
  await wait('window.running && '+playing+' && '+active+'.dataset.beat==="3"');
  await wait('window.running && document.querySelector(".pdf-pulses.is-playing") && '+active+'.dataset.beat==="4"');
  await wait(active+'.dataset.beat==="1"');
  assert.equal(await evaluate(active+'.dataset.bar'),'5');
  for (const [w,h] of [[390,844],[844,390],[768,1024],[1024,768]]) {
    await resize(w,h); await delay(300); await wait(ready);
    assert.equal(await evaluate('document.querySelectorAll(".pdf-pulses rect.is-current").length'),1);
    assert.equal(await evaluate(active+'.dataset.bar'),'5');
    await screenshot('playing-'+w+'x'+h);
  }
  await click('[data-pdf=timer]');
  await wait('!window.running && !document.querySelector(".pdf-pulses.is-playing")');
  await click('[data-pulse=loop]');
  await tap('rect[data-bar="8"][data-beat="4"]');
  await tap('[data-pulse=play]');
  await wait(ready+' && '+active+'?.dataset.bar==="9"');
  await tap('[data-pulse=play]');
  assert.ok(await evaluate(active+'.y.baseVal.value/10000') > (780-612+32)/780);
  await screenshot('single-staff');
  await click('[data-pdf=next]');
  await wait(ready+' && document.querySelector("[data-pulse=play]").disabled');
  assert.equal(await evaluate('document.querySelectorAll(".pdf-pulses rect").length'),0);
  await click('[data-pdf=prev]');
  await wait(ready+' && '+active);
  // A held Play returns to the first page. Its release must not stop the count-in.
  await click('[data-pdf=timer]');
  await wait('!window.running');
  await click('[data-pulse=sound]');
  await tap('[data-pulse=play]',630);
  await wait(ready+' && '+active+'?.dataset.bar==="1" && '+active+'.dataset.beat==="1" && '+play+'.textContent==="3"');
  await wait('window.running && '+playing+' && '+active+'.dataset.beat==="1"');
  // Keep the hold alive if the score finishes while the finger is still down.
  await tap('[data-pulse=play]');
  await click('[data-pdf=next]');
  await wait(ready+' && '+active+'?.dataset.bar==="9"');
  await tap('rect[data-bar="16"][data-beat="4"]');
  await wait(active+'.dataset.bar==="16" && '+active+'.dataset.beat==="4"');
  await tap('[data-pulse=play]');
  await wait(playing);
  await tap('[data-pulse=play]',630);
  await wait(ready+' && '+active+'?.dataset.bar==="1" && '+play+'.textContent==="3"');
  await click('[data-pdf=timer]');
  await wait('!window.running && !'+playing);
  // A second tap cancels a fresh lead-in, including a pending practice start.
  await tap('[data-pulse=play]');
  await wait(play+'.textContent==="4"');
  await tap('[data-pulse=play]');
  await wait(play+'.querySelector("svg") && !'+playing);
  await delay(1100);
  assert.ok(await evaluate('!window.running && !'+playing));
  // Reviewing a take can keep the PDF open when finishing practice.
  await evaluate('window.reviewTake=true');
  await tap('[data-pulse=play]');
  await wait(play+'.textContent==="4"');
  await click('[data-pdf=finish]');
  await wait(play+'.querySelector("svg") && !'+playing);
  await delay(1100);
  assert.ok(await evaluate('!window.running && !'+playing));
  await evaluate('window.reviewTake=false');
  await click('[data-pulse=off]');
  assert.equal(await evaluate('document.querySelectorAll(".pdf-pulses rect").length'),0);
  await evaluate('viewer.close()');
  assert.equal(await evaluate('window.writes'),0);
  assert.deepEqual(await evaluate('window.saved'), {version:1, pulseTempo:240});
  const reopen = async () => {
    await evaluate('(async()=>{await reopen()})()');
    await wait(ready);
    await click('[data-pulse=toggle]');
    await wait(active);
  };
  await reopen();
  await click('.pulse-edit summary');
  await setPulse('[data-pulse=local-meter]','3/8');
  const count = 'document.querySelectorAll(".pdf-pulses rect").length';
  await wait(count+'===31');
  await checkTempo('eighth',240);
  const before = await evaluate(active+'.x.baseVal.value');
  await click('[data-pulse=right]');
  await wait(active+'.x.baseVal.value > '+before);
  const moved = await evaluate(active+'.x.baseVal.value');
  assert.equal(await evaluate('saved.pulseEdits.length'),1);
  await screenshot('adjust-bar');
  await resize(390,844);
  await delay(350);
  await wait(ready);
  assert.ok(await evaluate(active+'.getBoundingClientRect().bottom < document.querySelector(".pulse-panel").getBoundingClientRect().top'));
  await screenshot('adjust-phone');
  await evaluate('viewer.close()');
  await reopen();
  assert.equal(await evaluate(count),31);
  await checkTempo('eighth',240);
  await setPulse('.pulse-tempo input',240);
  await click('[data-pulse=toggle]');
  await tap('rect[data-bar="1"][data-beat="3"]');
  await tap('[data-pulse=play]');
  await wait(playing+' && '+active+'.dataset.bar==="2"');
  await checkTempo('quarter',240);
  await click('[data-pdf=timer]');
  await tap('rect[data-bar="1"][data-beat="1"]');
  await checkTempo('eighth',240);
  await click('[data-pulse=toggle]');
  assert.equal(await evaluate(active+'.x.baseVal.value'),moved);
  await click('.pulse-edit summary');
  await evaluate('window.noSpace=true');
  await click('[data-pulse=reset]');
  assert.equal(await evaluate(active+'.x.baseVal.value'),moved);
  await evaluate('window.noSpace=false');
  await click('[data-pulse=reset]');
  await wait(count+'===32');
  await checkTempo('quarter',240);
  assert.equal(await evaluate(active+'.x.baseVal.value'),before);
  assert.equal(await evaluate('!!saved.pulseEdits'),false);
  assert.equal(await evaluate('window.writes'),0);
  await evaluate('window.noSpace=true');
  await click('[data-pulse=slower]');
  await wait('document.querySelector(".pulse-panel [role=status]").textContent.includes("guardar")');
  assert.equal(await evaluate('saved.pulseTempo'),240);
  await evaluate('window.noSpace=false');
  await setPulse('.pulse-tempo input',138);
  await evaluate('viewer.close()');
  assert.equal(await evaluate('saved.pulseTempo'),138);

  for (const mode of ['reader', 'record']) {
    await evaluate(`(async()=>{await reopen('${mode}')})()`);
    await wait(ready);
    await tap('.pdf-widget [data-pulse=toggle]');
    await wait(active);
    await setPulse('.pulse-tempo input',136);
    for (const [w,h] of [[320,568],[350,680],[360,740],[375,812],[390,844],[402,874],[568,320],[844,390],[768,1024],[1024,768]]) {
      await resize(w,h); await delay(240); await wait(ready);
      if (mode === 'record' && [320,360,844,768,1024].includes(w)) {
        for (const [signature,unit] of [['4/4','quarter'],['2/2','half'],['6/8','dotted-quarter'],['3/8','eighth']]) {
          await setPulse('[data-pulse=meter]',signature);
          await checkTempo(unit,136);
          await checkToolbar();
          await screenshot('tempo-'+unit+'-'+w+'x'+h);
        }
      }
      await checkToolbar();
      await screenshot(mode+'-'+w+'x'+h);
      if (mode === 'record' && [320,360,844,768,1024].includes(w)) {
        await tap('[data-pulse=play]');
        await wait(play+'.textContent==="4"');
        await screenshot('count-in-'+w+'x'+h);
        await tap('[data-pulse=play]');
        await tap('[data-pulse=toggle]');
        await wait('!document.querySelector(".pulse-panel").hidden');
      }
    }
    const grip = await evaluate(`(() => { const r=document.querySelector('[data-pdf=drag]').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}; })()`);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[grip]});
    await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:160,y:100,id:1}]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await wait('document.querySelector(".pulse-panel").getBoundingClientRect().top > document.querySelector(".pdf-widget").getBoundingClientRect().bottom');
    await checkToolbar();
    await screenshot(mode+'-dragged');
    const panelClosed = 'document.querySelector(".pulse-panel").hidden && document.querySelector("[data-pulse=toggle]").ariaExpanded==="false"';
    await evaluate('document.querySelector(".pdf-viewer").dispatchEvent(new Event("cancel",{cancelable:true}))');
    await wait(panelClosed);
    assert.ok(await evaluate(active+' && document.querySelector(".pdf-viewer").open'));
    if (mode === 'record') {
      await tap('[data-pulse=play]');
      await wait('window.running && document.querySelector(".pdf-pulses.is-playing")');
      await tap('[data-pulse=toggle]');
      await wait('!document.querySelector(".pulse-panel").hidden');
      await click('[data-pdf=drag]');
      await wait(panelClosed+' && !document.querySelector("[data-pulse=toggle]").offsetWidth');
      await click('[data-pdf=drag]');
      await wait('document.querySelector("[data-pulse=play]").offsetWidth && document.querySelector(".pdf-pulses.is-playing")');
      await tap('[data-pdf=timer]');
      await wait('!window.running');
    }
    await tap('[data-pulse=toggle]');
    await tap('[data-pdf=tools]');
    await wait(panelClosed+' && !document.querySelector(".pdf-panel").hidden');
    assert.equal(await evaluate(count),0);
    await evaluate('viewer.close()');
  }
  assert.deepEqual(errors,[]);
});

test('a PDF uses the printed tempo, then reopens with its own manual tempo and beat edits', {timeout: 60000}, async t => {
  const {send, evaluate, url, errors} = await openBrowser(t, {companion:true});
  const wait = async expression => {
    for (let i=0; i<200; i++) {
      if (await evaluate('Boolean(' + expression + ')')) return;
      await delay(50);
    }
    assert.fail(expression);
  };
  const click = selector => evaluate(`document.querySelector('${selector}').click()`);
  const go = async () => {
    await send('Page.navigate', {url});
    await wait('document.querySelector(".cp-today")');
    await disableWarmup(evaluate);
    await click('[data-action=piano]');
    await click('[data-action=repertoire]');
  };
  const open = async () => {
    await wait('document.querySelector("[data-action=open-pdf]")');
    await click('[data-action=open-pdf]');
    await wait('document.querySelector(".pdf-paper")?.getAttribute("aria-busy")==="false"');
    await click('[data-pulse=toggle]');
    await wait('document.querySelector(".pdf-pulses .is-current")');
  };
  const count = 'document.querySelectorAll(".pdf-pulses rect").length';
  await go();
  await click('[data-action=add-work], [data-action=new-work]');
  const source = await rhythmPDF(true), pdf = source.toString('base64');
  const dir = process.env.PDF_TEMPO_CAPTURE;
  if (dir) { await mkdir(dir, {recursive:true}); await writeFile(dir+'/study.pdf',source); }
  const tempo = 'document.querySelector(".pulse-tempo input")';
  const mark = 'document.querySelector("[data-pulse=toggle]").textContent.trim()';
  async function check(value) {
    assert.equal(await evaluate(tempo+'.valueAsNumber'),value);
    assert.equal(await evaluate(mark),'='+value);
    if (!dir) return;
    for (const [width, height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      await delay(350);
      await wait('document.querySelector(".pdf-paper[aria-busy=false]")');
      await writeFile(dir+'/'+value+'-'+width+'x'+height+'.png', Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
  }
  await evaluate(`(() => {
    const input = document.querySelector('#cp-dialog [name=score]');
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob('${pdf}'),c=>c.charCodeAt(0))],'Pulse study.pdf',{type:'application/pdf'}));
    input.files = data.files;
    input.dispatchEvent(new Event('change'));
  })()`);
  await wait('document.querySelector("#cp-dialog [name=score]")?.validity.valid');
  // Simulate an existing import with no saved marking and an unrelated target.
  await evaluate(`{
    const form = document.querySelector('#cp-dialog form');
    form.elements.tempoMark.value = '';
    form.elements.bpm.value = '72';
    form.requestSubmit();
  }`);
  await open();
  await check(136);
  assert.equal(await evaluate(tempo+'.dataset.unit'),'eighth');
  assert.equal(await evaluate(count),24);
  await evaluate(`{
    const field = ${tempo};
    field.focus();
    field.value = '140';
    field.dispatchEvent(new Event('input'));
  }`);
  assert.equal(await evaluate(mark),'=140');
  await click('[data-pdf=close]');
  await wait('!document.querySelector(".pdf-viewer")');
  await go();
  await click('[data-action=work-detail]');
  await open();
  await check(140);
  assert.equal(await evaluate(tempo+'.dataset.unit'),'eighth');
  await click('.pulse-edit summary');
  await evaluate(`(() => {
    const input = document.querySelector('[data-pulse=local-meter]');
    input.value = '2/8';
    input.dispatchEvent(new Event('change'));
  })()`);
  await wait(count+'===23');
  await click('[data-pulse=right]');
  await wait('!document.querySelector("[data-pulse=right]").disabled');
  const x = 'document.querySelector(".pdf-pulses .is-current").x.baseVal.value';
  const moved = await evaluate(x);
  await click('[data-pdf=close]');
  await wait('!document.querySelector(".pdf-viewer")');
  await go();
  await click('[data-action=work-detail]');
  await open();
  assert.equal(await evaluate(count),23);
  assert.equal(await evaluate(x),moved);
  assert.equal(await evaluate(tempo+'.valueAsNumber'),140);
  await click('[data-pulse=faster]');
  await click('[data-pulse=faster]');
  await click('[data-pulse=slower]');
  await click('[data-pdf=close]');
  await wait('!document.querySelector(".pdf-viewer")');
  await open();
  assert.equal(await evaluate(tempo+'.valueAsNumber'),141);
  assert.equal(await evaluate(x),moved);
  await click('[data-pdf=close]');
  assert.deepEqual(errors,[]);
});
