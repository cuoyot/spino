import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openBrowser } from '../../../../../tests/browser.js';
import { readingCourse } from '../../../../../src/reading/course.js';

const book = readingCourse('es').flat();
const folder = new URL('./',import.meta.url);
test('Spanish book and playable signs with a disposable MIDI notebook', {timeout:90000}, async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
  const show=async selector=>evaluate(`(async()=>{
    const selector=${JSON.stringify(selector)}, start=performance.now();
    while(!document.querySelector(selector)){
      if(performance.now()-start>6000)throw Error(selector);
      await new Promise(resolve=>setTimeout(resolve,30));
    }
    document.querySelector(selector).click();
  })()`);
  const action=id=>show('[data-rp="'+id+'"]');
  const paint=()=>evaluate("document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))");
  const results=[];
  await send('Page.navigate',{url});
  await show('.cp-nav [data-action=practice]');
  await evaluate("__sr.midi.simulateDevices(['Test MIDI'])");
  await show('[data-action=reading-path]');
  await paint();
  let active;
  for(const [w,h] of [[820,1024],[1180,820],[390,844],[844,390]]) {
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,mobile:true,deviceScaleFactor:1});
    await paint();
    for(const page of book.filter(p=>p.sign||p.practice||[-9002,-9005,-9205,-501,-8501,-9007,-9207].includes(p.seed))){
      if(await evaluate("document.querySelector('#rp-nav').hidden"))await action('map');
      if(active!==page.level) {
        await action('chapter:'+Math.floor((page.level-1)/4));
        await action('level:'+page.level);
        active=page.level;
        if(await evaluate("document.querySelector('#rp-nav').hidden"))await action('map');
      }
      await evaluate(`(()=>{
        const picker=document.querySelector('[data-page]');
        picker.value='${page.index}';
        picker.dispatchEvent(new Event('change',{bubbles:true}));
      })()`);
      await paint();
      const state=await evaluate(`(()=>{
        const $=s=>document.querySelector(s), b=$('.rp-notebook'), p=$('[data-paper]'), svg=p.querySelector('svg');
        return {title:$('.rp-page-head h2').textContent,play:!!$('[data-rp=play]'),listen:!!$('[data-rp=listen]'),
          count:svg.querySelectorAll('.vf-stavenote').length, overflow:[b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight],
          scoreOverflow:p.scrollWidth-p.clientWidth, startBottom:Math.ceil($('[data-rp=play]').getBoundingClientRect().bottom),
          cut:!!$('[role=alert]')};
      })()`);
      results.push({w,h,seed:page.seed,...state});
      assert.equal(state.title,page.title);
      assert.ok(state.play&&state.listen&&state.count>0);
      if([-9205,-9102,-9302,-9300,-8501].includes(page.seed)||w===820&&[-9002,-501,-9207,-9306].includes(page.seed)){
        const shot=await send('Page.captureScreenshot',{format:'png'});
        await writeFile(new URL('page'+page.seed+'-'+w+'x'+h+'.png',folder),Buffer.from(shot.data,'base64'));
      }
    }
  }
  for(const [w,h] of [[820,1024],[1180,820]]) {
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,mobile:true,deviceScaleFactor:1});
    await paint();
    if(await evaluate("document.querySelector('#rp-nav').hidden"))await action('map');
    await action('chapter:1');
    await action('level:5');
    if(!await evaluate("document.querySelector('#rp-nav').hidden"))await action('map');
    await action('prepare');
    for(const state of ['closed','open']){
      if(state==='open')await action('map');
      await paint();
      const shot=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(new URL('settings-'+state+'-'+w+'x'+h+'.png',folder),Buffer.from(shot.data,'base64'));
    }
    await action('map');
    await action('done');
  }
  await writeFile(new URL('layouts.json',folder),JSON.stringify(results,null,2)+'\n');
  assert.deepEqual(errors,[]);
});
