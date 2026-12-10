import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {openBrowser} from './browser.js';
import {driveNotebookBootstrap} from '../scripts/review/drive-notebook-fixture.mjs';

test('native recording keeps the take through errors and commits the selected trim before sharing',{timeout:45000},async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'en'});
  const clip=await readFile('tests/fixtures/media/bookends-portrait.webm');
  const original=Buffer.concat([clip,Buffer.alloc(64)]);
  await send('Page.addScriptToEvaluateOnNewDocument',{source:driveNotebookBootstrap({language:'en'})+`
    window.cameraActions=[];window.cameraListeners={};window.trimCalls=[];window.shareCalls=[];
    const originalPromise=Capacitor.nativePromise;
    Capacitor.PluginHeaders.push({name:'MediaCamera',methods:[
      ...['open','start','close','flip','layout','zoom','exposure','pause','stop'].map(name=>({name,rtype:'promise'})),
      {name:'addListener',rtype:'callback'}
    ]});
    for(const [name,methods] of [['MediaTrim',['begin','trim','progress','cancel']],['MediaShare',['begin','writeChunk','share','abort']]]){
      Capacitor.PluginHeaders.push({name,methods:methods.map(name=>({name,rtype:'promise'}))});
    }
    Capacitor.nativeCallback=(plugin,method,args,callback)=>{
      cameraListeners[args.eventName]=callback;
      return args.eventName;
    };
    Capacitor.nativePromise=async(plugin,method,args)=>{
      if(plugin==='MediaTrim'){
        trimCalls.push({method,args});
        if(method==='begin')return {token:'synthetic-trim',ready:true};
        if(method==='trim')return {mimeType:'video/mp4',bytes:${clip.length},path:'data:video/mp4;base64,${clip.toString('base64')}'};
        return {};
      }
      if(plugin==='MediaShare'){
        shareCalls.push({method,args});
        if(method==='begin')return {token:'synthetic-share'};
        if(method==='share')return {cancelled:true};
        return {};
      }
      if(plugin!=='MediaCamera')return originalPromise(plugin,method,args);
      cameraActions.push({method,args});
      if(method==='open'||method==='flip')return {front:method==='open',canSwitch:true,minZoom:1,maxZoom:4,zoom:1,exposureMin:-3,exposureMax:3,exposure:0,exposureStep:1/3};
      if(method==='exposure')return {index:args.index};
      if(method==='start')window.currentCameraTake=args.token;
      if(method==='stop'){
        const file={token:window.currentCameraTake,durationMs:2500,bytes:${original.length},path:'data:video/webm;base64,${original.toString('base64')}'};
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
  const layout='cameraActions.findLast(action=>action.method==="layout")?.args';
  const overlayPanelCount=layout+'?.controls?.filter(rect=>rect[4]).length';
  await wait(el('[data-action=record-media]'));
  await click('[data-action=record-media]');
  await click('[data-media=video]');
  await wait(el('[data-native-preview]'));
  await click('[data-media=native-grid]');
  await wait('cameraActions.some(a=>a.method==="layout"&&a.args.grid)');
  assert.equal(await evaluate(`${el('[data-media=native-grid]')}.getAttribute('aria-pressed')`),'true');
  await click('[data-media=flip-camera]');
  await wait('cameraActions.some(a=>a.method==="flip")');
  await wait(`!${el('[data-media=start-video]')}.disabled`);
  await wait(overlayPanelCount+'===0');
  await click('[data-camera-toggle=brightness]');
  await wait(overlayPanelCount+'===1');
  await evaluate(`(()=>{
    const input=document.querySelector('[data-camera-brightness]');
    input.value='2';input.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  await wait('cameraActions.some(a=>a.method==="exposure"&&a.args.index===2)');
  assert.equal(await evaluate(`${el('[data-brightness-value]')}.textContent`),'+0.7 EV');
  await click('[data-camera-toggle=brightness]');
  const folder=process.env.SPINO_NATIVE_CAMERA_SIMULATED_CAPTURE,frames=[];
  if(folder)await mkdir(folder,{recursive:true});
  for(const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
    await wait(layout+'?.viewport===innerWidth');
    const geometry=await evaluate(`(()=>{
      const view=${el('[data-native-preview]')},p=view.getBoundingClientRect();
      const controls=['[data-media=start-video]','[data-media=camera-settings]','[data-media=native-grid]','[data-media=flip-camera]','[data-media=close]','[data-camera-toggle=zoom]','[data-camera-toggle=brightness]'];
      const sliders=view.querySelectorAll('.cp-viewfinder-slider:not([hidden])');
      const shutter=view.querySelector('[data-media=start-video]').getBoundingClientRect();
      const flip=view.querySelector('[data-media=flip-camera]').getBoundingClientRect();
      const aligned=innerWidth>innerHeight ? Math.abs(shutter.x+shutter.width/2-flip.x-flip.width/2)<1 : Math.abs(shutter.y+shutter.height/2-flip.y-flip.height/2)<1;
      return {previewHeight:p.height,aligned,visibleSliders:sliders.length,controls:controls.every(selector=>{
        const button=view.querySelector(selector),b=button.getBoundingClientRect();
        const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
        return b.left>=p.left&&b.top>=p.top&&b.right<=p.right&&b.bottom<=p.bottom&&button.contains(hit);
      })};
    })()`);
    const filename='preview-'+width+'x'+height+'.png';
    if(folder)await writeFile(folder+'/'+filename,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    frames.push({filename,width,height,geometry});
    assert.ok(geometry.previewHeight>height/2,JSON.stringify({height,...geometry}));
    assert.equal(geometry.controls,true);assert.equal(geometry.visibleSliders,0);assert.equal(geometry.aligned,true);
  }
  await click('[data-media=camera-settings]');
  await wait(overlayPanelCount+'===1');
  assert.equal(await evaluate(`${el('#cp-camera-adjustments')}.closest('[data-native-preview]')!==null`),true);
  await click('[data-media=camera-settings]');
  await wait(overlayPanelCount+'===0');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:1});
  await click('[data-media=start-video]');
  await wait(el('[data-native-level]'));
  await wait(overlayPanelCount+'===0');
  await click('[data-camera-toggle=zoom]');
  await wait(overlayPanelCount+'===1');
  assert.equal(await evaluate(`${el('[data-camera-toggle=zoom]')}.getAttribute('aria-expanded')`),'true');
  await click('[data-camera-toggle=brightness]');
  assert.equal(await evaluate(`${el('#cp-camera-slider-zoom')}.hidden&&!${el('#cp-camera-slider-brightness')}.hidden`),true);
  assert.equal(await evaluate(`${el('[data-brightness-value]')}.textContent`),'+0.7 EV');
  await click('[data-camera-toggle=brightness]');
  await wait(overlayPanelCount+'===0');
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
  await evaluate(`window.recordingPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,...args){
    if(this.name==='recordings'&&value.kind==='video'&&!value.draft)throw new DOMException('Synthetic quota failure','QuotaExceededError');
    return recordingPut.call(this,value,...args);
  };`);
  await click('[data-media=stop]');
  await wait(`${el('.cp-media-trim')}&&!${el('[data-media=retry-video-save]')}.hidden`);
  assert.equal(await evaluate(`!!${el('[data-media=save]')}`),false);
  await evaluate(`window.editorBeforeRetry=${el('.cp-media-trim')};window.playerBeforeRetry=${el('#cp-media-capture video')};
    const input=${el('.cp-media-trim input')};input.value='600';input.dispatchEvent(new Event('input',{bubbles:true}));`);
  await click('[data-media=close]');
  assert.equal(await evaluate(`!${el('#cp-media-capture')}.hidden`),true);
  await evaluate(`IDBObjectStore.prototype.put=recordingPut`);
  await click('[data-media=retry-video-save]');
  await wait(`!${el('[data-media=share]')}.disabled`);
  assert.equal(await evaluate(`editorBeforeRetry===${el('.cp-media-trim')}&&playerBeforeRetry===${el('#cp-media-capture video')}&&${el('.cp-media-trim input')}.value==='600'`),true);
  await click('[data-media=edit-title]');
  await evaluate(`${el('#media-title')}.value='Synthetic camera sample'`);
  await click('[data-media=save-title]');
  await wait(`${el('.cp-media-title span')}?.textContent==='Synthetic camera sample'`);
  assert.equal(await evaluate(`editorBeforeRetry===${el('.cp-media-trim')}&&playerBeforeRetry===${el('#cp-media-capture video')}&&${el('.cp-media-trim input')}.value==='600'`),true);
  const take=await evaluate(`new Promise(resolve=>{const q=indexedDB.open('spino-local-media');q.onsuccess=()=>{const db=q.result,r=db.transaction('recordings').objectStore('recordings').get(currentCameraTake);r.onsuccess=()=>{const take=r.result;db.close();resolve({title:take.title,draft:take.draft,durationMs:take.durationMs,bytes:take.blob.size,workId:take.workId,sessionId:take.sessionId});};}})`);
  assert.deepEqual(take,{title:'Synthetic camera sample',draft:false,durationMs:2500,bytes:original.length,workId:'',sessionId:null});

  await evaluate(`IDBObjectStore.prototype.put=function(value,...args){
    if(this.name==='recordings'&&value.trimmedFrom)throw new DOMException('Synthetic trim quota failure','QuotaExceededError');
    return recordingPut.call(this,value,...args);
  };`);
  await click('[data-media=share]');
  await wait(`${el('.cp-media-trim [role=status]')}.textContent.includes('Could not save the trim')`);
  assert.equal(await evaluate(`!!${el('[data-media-export]')}||shareCalls.length>0`),false);
  assert.equal(await evaluate(`${el('[data-trim-bound=start]')}.value`),'600');
  await evaluate('IDBObjectStore.prototype.put=recordingPut');
  await click('[data-media=share]');
  await wait(el('[data-export-choice=original]'));
  assert.match(await evaluate(`${el('[data-export-choice=original]')}.textContent`),/Share trimmed video/);
  const committed=await evaluate(`new Promise(resolve=>{const q=indexedDB.open('spino-local-media');q.onsuccess=()=>{const db=q.result,r=db.transaction('recordings').objectStore('recordings').get(currentCameraTake);r.onsuccess=()=>{const take=r.result;db.close();resolve({id:take.id,source:take.trimmedFrom,mediaTakeId:take.mediaTakeId,durationMs:take.durationMs,bytes:take.blob.size});};}})`);
  assert.equal(committed.id,committed.source);
  assert.notEqual(committed.id,committed.mediaTakeId);
  assert.equal(committed.durationMs,1900);
  assert.equal(committed.bytes,clip.length);
  assert.deepEqual(await evaluate('trimCalls.filter(call=>call.method==="trim").at(-1).args'),{token:'synthetic-trim',startMs:600,endMs:2500});
  await click('[data-export-choice=original]');
  await wait('shareCalls.some(call=>call.method==="share")');
  assert.equal(await evaluate('shareCalls.find(call=>call.method==="writeChunk").args.base64'),clip.toString('base64'));
  await click('[data-media=close]');
  await wait(`${el('#cp-media-capture')}.hidden`);
  assert.deepEqual(errors,[]);
  if(folder)await writeFile(folder+'/verification.json',JSON.stringify({kind:'Responsive browser with simulated Android bridge',frames,take,committed,saveRetryPreservedSelection:true,sharedTrimmedBytes:true},null,2));
});
