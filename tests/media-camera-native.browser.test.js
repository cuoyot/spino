import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {openBrowser} from './browser.js';
import {driveNotebookBootstrap} from '../scripts/review/drive-notebook-fixture.mjs';

test('native camera UI controls keep a paused take and ignore stale completion events',{timeout:45000},async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'en'});
  const clip=await readFile('tests/fixtures/media/bookends-portrait.webm');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:driveNotebookBootstrap({})+`
    window.cameraActions=[];window.cameraListeners={};
    const originalPromise=Capacitor.nativePromise;
    Capacitor.PluginHeaders.push({name:'MediaCamera',methods:[
      ...['open','start','close','flip','layout','zoom','pause','stop'].map(name=>({name,rtype:'promise'})),
      {name:'addListener',rtype:'callback'}
    ]});
    Capacitor.nativeCallback=(plugin,method,args,callback)=>{
      cameraListeners[args.eventName]=callback;
      return args.eventName;
    };
    Capacitor.nativePromise=async(plugin,method,args)=>{
      if(plugin!=='MediaCamera')return originalPromise(plugin,method,args);
      cameraActions.push({method,args});
      if(method==='open'||method==='flip')return {front:method==='open',canSwitch:true,minZoom:1,maxZoom:4};
      if(method==='start')window.currentCameraTake=args.token;
      if(method==='stop'){
        const file={token:window.currentCameraTake,durationMs:2500,bytes:${clip.length},path:'data:video/webm;base64,${clip.toString('base64')}'};
        cameraListeners.finalized({...file,token:'an earlier take'});
        setTimeout(()=>cameraListeners.finalized(file),50);
      }
      return {};
    };
  `});
  await send('Page.navigate',{url});
  const wait=async expression=>evaluate(`new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(${expression}){clearInterval(timer);resolve()}else if(++n>300){clearInterval(timer);reject(Error('Missing '+${JSON.stringify(expression)}))}},20)})`);
  const el=selector=>`document.querySelector(${JSON.stringify(selector)})`;
  const click=selector=>send('Runtime.evaluate',{expression:`${el(selector)}.click()`,userGesture:true,awaitPromise:true});
  await wait(el('[data-action=record-media]'));
  await click('[data-action=record-media]');
  await click('[data-media=video]');
  await wait(el('[data-native-preview]'));
  await click('[data-media=native-grid]');
  await wait('cameraActions.some(a=>a.method==="layout"&&a.args.grid)');
  assert.equal(await evaluate(`${el('[data-media=native-grid]')}.getAttribute('aria-pressed')`),'true');
  await click('[data-media=native-flip]');
  await wait('cameraActions.some(a=>a.method==="flip")');
  await wait(`!${el('[data-media=start-video]')}.disabled`);
  const folder=process.env.SPINO_NATIVE_CAMERA_SIMULATED_CAPTURE,frames=[];
  if(folder)await mkdir(folder,{recursive:true});
  for(const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
    await wait('cameraActions.at(-1)?.args?.viewport===innerWidth');
    const geometry=await evaluate(`(()=>{
      const view=${el('[data-native-preview]')},p=view.getBoundingClientRect();
      const controls=['start-video','camera-settings','native-grid','native-flip','close'];
      return {previewHeight:p.height,controls:controls.every(action=>{
        const button=view.querySelector('[data-media='+action+']'),b=button.getBoundingClientRect();
        const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
        return b.left>=p.left&&b.top>=p.top&&b.right<=p.right&&b.bottom<=p.bottom&&button.contains(hit);
      })};
    })()`);
    const filename='preview-'+width+'x'+height+'.png';
    if(folder)await writeFile(folder+'/'+filename,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    frames.push({filename,width,height,geometry});
    assert.ok(geometry.previewHeight>height/2,JSON.stringify({height,...geometry}));
    assert.equal(geometry.controls,true);
  }
  await click('[data-media=camera-settings]');
  await wait('cameraActions.at(-1)?.args?.controls.some(rect=>rect[4])');
  assert.equal(await evaluate(`${el('#cp-camera-adjustments')}.closest('[data-native-preview]')!==null`),true);
  await click('[data-media=camera-settings]');
  await wait('!cameraActions.at(-1)?.args?.controls.some(rect=>rect[4])');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:1});
  await click('[data-media=start-video]');
  await wait(el('[data-native-level]'));
  assert.ok(await evaluate(`(()=>{
    const view=document.querySelector('[data-native-preview]').getBoundingClientRect();
    const stop=document.querySelector('[data-media=stop]').getBoundingClientRect();
    return Math.abs(view.x+view.width/2-stop.x-stop.width/2)<1;
  })()`),'The shutter stays centered when the pause control appears');
  await evaluate(`cameraListeners.level({token:currentCameraTake,level:.98})`);
  assert.equal(await evaluate(`${el('[data-native-level]')}.classList.contains('is-loud')`),true);
  await click('[data-media=pause-video]');
  await wait(`!document.querySelector('[data-native-level]') && !document.querySelector('[data-media=pause-video]').disabled`);
  assert.equal(await evaluate('cameraActions.filter(a=>a.method==="pause").at(-1).args.paused'),true);
  await click('[data-media=pause-video]');
  await wait(el('[data-native-level]'));
  assert.equal(await evaluate('cameraActions.filter(a=>a.method==="pause").at(-1).args.paused'),false);
  await click('[data-media=stop]');
  await wait(`${el('[data-media=save]')} && !${el('[data-media=save]')}.disabled`);
  const take=await evaluate(`new Promise(resolve=>{const q=indexedDB.open('spino-local-media');q.onsuccess=()=>{const db=q.result,r=db.transaction('recordings').objectStore('recordings').get(currentCameraTake);r.onsuccess=()=>{const take=r.result;db.close();resolve({draft:take.draft,durationMs:take.durationMs,bytes:take.blob.size,workId:take.workId,sessionId:take.sessionId});};}})`);
  assert.deepEqual(take,{draft:true,durationMs:2500,bytes:clip.length,workId:'',sessionId:null});
  assert.deepEqual(errors,[]);
  if(folder)await writeFile(folder+'/verification.json',JSON.stringify({kind:'Responsive browser with simulated Android bridge',frames,take},null,2));
});
