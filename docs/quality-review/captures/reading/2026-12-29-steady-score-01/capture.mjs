// Run preview.mjs first. Each viewport uses a separate test notebook.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser } from '../../../../../tests/browser.js';
import { courseStudy, readingCourse } from '../../../../../src/reading/course.js';
import { pitchToMidi } from '../../../../../src/reading/studies.js';

const dir=process.env.SPINO_CAPTURE || join(import.meta.dirname,'review');
await mkdir(dir,{recursive:true});
const page=readingCourse('es')[4].find(p=>p.title==='Dos flautas');
const keys=courseStudy(page.seed).bars.flatMap(bar=>bar.events.flatMap(e=>e.notes.map(pitchToMidi)));

const sizes = [[390,844],[412,915],[844,390],[640,360],[568,320],[768,1024],[1024,768],[800,1280]];
describe('Steady score', {concurrency: 4}, () => {
for(const [width,height] of sizes){
  const size=width+'x'+height;
  test('Dos flautas '+size,{timeout:40000},async t=>{
    const {send,evaluate,url,errors}=await openBrowser(t,{companion:true});
    await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
    await send('Page.navigate',{url:url+'lectura.html'});
    const wait=fn=>evaluate(`(async()=>{
      const start=performance.now();
      while(!(${fn})){
        if(performance.now()-start>24000)throw Error(${JSON.stringify(fn)});
        await new Promise(r=>setTimeout(r,25));
      }
    })()`);
    const save=(file,data)=>writeFile(join(dir,size+'-'+file),data,{flag:'wx'});
    const measurements={};
    const shot=async label=>{
      measurements[label]=await evaluate(`(async()=>{
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const box=s=>document.querySelector(s).getBoundingClientRect();
        const paper=box('[data-paper]');
        return {top:paper.top,height:paper.height,scroll:document.querySelector('.rp-notebook').scrollTop,
          staves:[...document.querySelectorAll('[data-paper] .vf-stave')].map(e=>e.getBoundingClientRect())
            .filter(r=>r.top>=paper.top && r.bottom<=paper.bottom).map(r=>r.top),
          controls:box('.rp[data-screen=result] .rp-result-actions, .rp[data-screen=play] .rp-controls').bottom};
      })()`);
      await save(label+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    };
    await wait("document.title.includes('Dos flautas')");
    await shot('ready');
    for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65});
    const play=()=>evaluate("document.querySelector('[data-rp=play]').click()");
    await play();
    await wait("document.querySelector('.rp-beat').textContent==='1'");
    await shot('count');
    await play();
    await wait("!document.querySelector('.rp-notebook').classList.contains('is-running')");
    await shot('pause');
    await play();
    await wait("document.querySelector('[data-paper] .reading-guide').getAnimations().length");
    await evaluate(`(()=>{
      const motion=document.querySelector('[data-paper] .reading-guide').getAnimations()[0];
      ${JSON.stringify(keys)}.forEach((key,i)=>{
        const at=motion.startTime+1000*i+50;
        setTimeout(()=>__sr.midi.simulateNote(key,true,at),at-performance.now()+5);
        setTimeout(()=>__sr.midi.simulateNote(key,false,at+650),at-performance.now()+655);
      });
    })()`);
    await wait("document.querySelector('[data-paper] .reading-guide').getAnimations()[0]?.currentTime>1200");
    await shot('playing');
    await wait("document.querySelector('.rp-metrics')");
    await shot('result');
    await evaluate("document.querySelector('[data-rp^=\"next:\"]').click()");
    await shot('repeat');
    await save('positions.json',JSON.stringify(measurements,null,2)+'\n');
    assert.deepEqual(errors,[]);
    assert.ok(measurements.ready.staves.length>=2);
    for(const [state,m] of Object.entries(measurements)){
      assert.equal(m.top,measurements.ready.top,state);
      assert.equal(m.height,measurements.ready.height,state);
      // A landscape page turn translates the next system by a fractional row height.
      assert.equal(m.staves.length,measurements.ready.staves.length,state);
      m.staves.forEach((y,i)=>assert.ok(Math.abs(y-measurements.ready.staves[i])<0.05,state));
      assert.ok(m.controls<=height,state);
    }
  });
}
});
