// Build the app, set SPINO_BROWSER_ROOT and run preview.mjs first.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {openBrowser} from '../../../../../tests/browser.js';

const output = process.env.SPINO_CAPTURE || join(import.meta.dirname,'review');
await mkdir(output,{recursive:true});
const index = await readFile(join(process.env.SPINO_BROWSER_ROOT,'index.html'));
const build = createHash('sha256').update(index).digest('hex');
for (const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
  const size = width+'x'+height;
  test('Technique metronome controls '+size, {timeout:30000}, async t=>{
    const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
    await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
    await send('Page.navigate',{url:url+'metronomo.html'});
    const shot=async label=>writeFile(join(output,size+'-'+label+'.png'),
      Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'),{flag:'wx'});
    const settle=()=>evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    const click=async name=>{
      const point=await evaluate(`(()=>{
        const el=document.querySelector('[data-managed="${name}"]');
        el.scrollIntoView({block:'nearest',behavior:'instant'});
        const r=el.getBoundingClientRect();
        return {x:r.left+r.width/2,y:r.top+r.height/2};
      })()`);
      for (const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...point});
      await settle();
    };
    await evaluate(`(async()=>{
      window.find=s=>document.querySelector(s);
      window.visible=s=>!!find(s)?.checkVisibility({opacityProperty:true,visibilityProperty:true});
      window.until=async fn=>{for(let i=0;i<400;i++){if(fn())return true;await new Promise(r=>setTimeout(r,25));}throw Error(String(fn));};
      await until(()=>visible('[data-managed=metronome]'));
      await document.fonts.ready;
    })()`);
    await settle();
    const panel=await evaluate(`(()=>{
      const el=find('.managed-practice-widget .pdf-panel');
      const r=el.getBoundingClientRect(), sound=find('[data-managed=sound]').getBoundingClientRect();
      return {within:r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight,
        fits:el.scrollWidth<=el.clientWidth, soundVisible:sound.bottom<=r.bottom,
        labels:find('.managed-metronome').innerText, title:find('#key-name').textContent};
    })()`);
    assert.ok(panel.within && panel.fits,JSON.stringify(panel));
    await shot('options');
    await click('sound');
    assert.equal(await evaluate("find('[data-managed=sound]').checked"),false);
    await click('timer');
    await evaluate(`until(()=>__sr.line.idx>0 && visible('#staff .beat-highlight'))`);
    assert.equal(await evaluate(`visible('#read-window') || [...document.querySelectorAll('.st-current .note-feedback')].some(n=>getComputedStyle(n).stroke!=='none')`),false);
    await shot('silent');
    await click('options');
    await click('metronome');
    assert.equal(await evaluate("find('[data-managed=sound]').disabled"),true);
    await click('timer');
    assert.equal(await evaluate(`visible('#staff .beat-track') || visible('#staff .beat-highlight') || visible('#count-in')`),false);
    assert.equal(await evaluate("visible('#staff .vf-annotation text')"),true);
    await shot('off');
    assert.deepEqual(errors,[]);
    await writeFile(join(output,size+'.json'),JSON.stringify({width,height,build,panel,errors},null,2)+'\n',{flag:'wx'});
  });
}
