import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowser } from './browser.js';
import { connectedDriveBootstrap } from '../scripts/review/drive-connected-fixture.mjs';
import { cloudRecoveryFixture } from '../scripts/review/cloud-recovery-fixture.mjs';
import { emptyMap } from '../src/companion/studio/map.js';

const study = note => ({...emptyMap(),blocks:[{
  id:'intro',name:'Entrada',kind:'section',start:1,end:4,movement:1,
  parent:'',link:'',relation:'',cue:'Respira',note,
}]});

test('Drive shows both versions of a Studio map and syncs subsequent edits without another notebook change', {timeout: 60000}, async t => {
  const notebook = cloudRecoveryFixture();
  notebook.data.works[0].studioMap = study('Tocar más lento');
  notebook.data.works[0].bpm = 72;
  const {send, evaluate, url, errors} = await openBrowser(t,{companion:true});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:await connectedDriveBootstrap({notebook})});
  await send('Page.navigate',{url});
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{
    let n=0; const timer=setInterval(()=>{
      if (${condition}) { clearInterval(timer); resolve(); }
      else if (++n>400) { clearInterval(timer); reject(Error(${JSON.stringify(condition)}+' '+document.body.innerText.slice(-650))); }
    },25);
  })`);
  const click = async selector => {
    await wait(`document.querySelector(${JSON.stringify(selector)})`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const action = name => click('[data-action='+name+']');
  const capture = async step => {
    const folder = process.env.STUDIO_SYNC_CAPTURE;
    if (folder) await mkdir(folder,{recursive:true});
    for (const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
      assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false);
      if (folder) {
        const shot = await send('Page.captureScreenshot',{format:'png'});
        await writeFile(folder+'/'+step+'-'+width+'.png',Buffer.from(shot.data,'base64'));
      }
    }
  };
  await wait(`document.querySelector('.cp-today') && __cloudReview.statusCalls`);
  await evaluate(`new Promise((resolve,reject)=>{
    const req=indexedDB.open('cuaderno-piano');
    req.onsuccess=()=>{
      const tx=req.result.transaction('state','readwrite'),state=tx.objectStore('state');
      state.put('beta183','study-generation');
      state.put({revision:4,map:${JSON.stringify(study('Acentuar la entrada'))}},['study-v1','beta183','synthetic-work','']);
      tx.oncomplete=()=>{req.result.close();resolve();};
      tx.onabort=()=>reject(tx.error);
    };
  })`);
  await action('settings');
  await action('profile-backup');
  await action('drive-connect');
  await wait(`document.querySelector('[data-drive-picker] input[name=notebook]:checked')`);
  await evaluate(`document.querySelector('[data-drive-picker]').requestSubmit()`);
  await wait(`document.querySelector('[data-open-remote]')`);
  await evaluate(`document.querySelector('#cp-dialog form').requestSubmit()`);
  await wait(`document.querySelector('#cloud-backup[data-cloud-status=conflict]')`);
  await action('cloud-conflicts');
  const review = await evaluate(`document.querySelector('#cp-dialog').innerText`);
  for (const term of ['Synthetic score','Esquema de Estudio','Acentuar la entrada','Tocar más lento'])
    assert.ok(review.includes(term),review);
  await capture('conflict');
  await action('cloud-resolve-remote');
  await wait(`document.querySelector('#cloud-backup[data-cloud-status=saved]')`);
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=work-detail][data-id=synthetic-work]');
  await action('open-studio');
  await wait(`document.querySelector('.st-info')?.innerText.includes('Tocar más lento')`);
  await capture('synced');
  await click('[data-study=edit]');
  await evaluate(`const form=document.querySelector('#cp-dialog form');form.elements.note.value='Añadir pedal';form.requestSubmit()`);
  await wait(`document.querySelector('.st-info')?.innerText.includes('Añadir pedal')`);
  await wait(`[...__driveFixture.files.values()].some(file=>file.text?.includes('Añadir pedal'))`);
  const saved = await evaluate(`new Promise(resolve=>{
    const q=indexedDB.open('cuaderno-piano');
    q.onsuccess=()=>{
      const db=q.result,r=db.transaction('state').objectStore('state').get('current');
      r.onsuccess=()=>{db.close();resolve(r.result)};
    };
  })`);
  assert.equal(saved.works[0].bpm,72);
  assert.deepEqual(errors,[]);
});
