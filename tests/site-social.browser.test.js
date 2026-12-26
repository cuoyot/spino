import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';

test('SPino profiles are reachable from Explore and the home footer without loading third-party widgets', async t => {
  const { send, evaluate, url, errors } = await openBrowser(t, { companion:true, rootDirectory:'site' });
  const dir = process.env.SPINO_SOCIAL_EVIDENCE;
  if (dir) await mkdir(dir, {recursive:true});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  for (const lang of ['es','en','ca','de','hu']) {
    await send('Page.navigate',{url:url+(lang==='es'?'':lang+'/')});
    await evaluate("document.querySelector('#spino-privacy')?.shadowRoot.querySelector('aside:not([hidden]) #decline')?.click()");
    for (const [width,height] of [[320,568],[390,844],[568,320],[844,390],[768,1024],[1024,768],[1200,800],[1440,900]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
      for (const area of ['footer','.flyout']) {
        const label = lang+'-'+width+'-'+area.replace('.','');
        const state = await evaluate(`(async () => {
          const menu = document.querySelector('.explore');
          menu.open = '${area}' === '.flyout';
          if (menu.open) window.scrollTo(0,0);
          await document.fonts.ready;
          const links = [...document.querySelectorAll('${area} .social-links a')];
          if (menu.open) links[0].scrollIntoView({block:'nearest'});
          else window.scrollTo(0,document.documentElement.scrollHeight);
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const rects = links.map(a=>a.getBoundingClientRect());
          return {
            visible:links.map((a,i)=>{
              const r=rects[i];
              return r.height>=44 && r.width>=44 && r.left>=0 && r.right<=innerWidth+1 &&
                a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
            }),
            aligned:rects[0].top===rects[1].top && rects[0].right<=rects[1].left,
            fits:document.documentElement.scrollWidth<=innerWidth+1,
            requests:performance.getEntriesByType('resource').filter(r=>/youtube|instagram/.test(r.name)).length
          };
        })()`);
        assert.deepEqual(state,{visible:[true,true],aligned:true,fits:true,requests:0},label);
        if (dir && (lang==='es' || width===320 || width===1200)) {
          const shot = await send('Page.captureScreenshot',{format:'png'});
          await writeFile(dir+'/'+label+'.png', Buffer.from(shot.data,'base64'));
        }
      }
    }
  }
  assert.deepEqual(errors,[]);
});
