import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openBrowser} from './browser.js';
import {syntheticCameraSource} from './fixtures/camera-controls.js';
import {workDetailFixture} from './work-detail-fixture.js';

test('camera controls preserve the full frame, encode brightness/zoom and recover from rejected zoom',{timeout:120000},async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'en'});
  const wait=condition=>evaluate(`new Promise((resolve,reject)=>{let n=0;const i=setInterval(()=>{if(${condition}){clearInterval(i);resolve()}else if(++n>500){clearInterval(i);reject(Error('Missing '+${JSON.stringify(condition)}))}},20)})`);
  const click=selector=>send('Runtime.evaluate',{expression:`document.querySelector(${JSON.stringify(selector)}).click()`,userGesture:true,awaitPromise:true});
  const isExpanded=name=>evaluate(`(()=>{
    const toggle=document.querySelector('[data-camera-toggle=${name}]');
    const slider=document.getElementById(toggle.getAttribute('aria-controls'));
    return [toggle.getAttribute('aria-expanded'),Boolean(slider.getClientRects().length)];
  })()`);
  const slider=async(selector,value)=>{await evaluate(`(()=>{const e=document.querySelector('${selector}');e.value=${value};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);await wait(`!document.querySelector('[data-camera-zoom]').disabled`);};
  await send('Page.addScriptToEvaluateOnNewDocument',{source:syntheticCameraSource});await send('Page.navigate',{url});await wait(`document.querySelector('[data-action=record-media]')`);
  const baseline=await evaluate(`new Promise(resolve=>{const q=indexedDB.open('cuaderno-piano');q.onsuccess=()=>{const db=q.result,r=db.transaction('state').objectStore('state').get('current');r.onsuccess=()=>{resolve(JSON.stringify(r.result));db.close()}}})`);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await click('[data-action=record-media]');await click('[data-media=video]');await wait(`document.querySelector('.cp-media-live')?.readyState>=2`);
  assert.deepEqual(await isExpanded('zoom'),['false',false]);
  assert.deepEqual(await isExpanded('brightness'),['false',false]);
  assert.equal(await evaluate(`!!document.querySelector('[data-media=exposure-lock]')`),false);
  assert.equal(await evaluate(`document.querySelector('[data-camera-zoom]').value`),'1');
  assert.equal(await evaluate(`cameraTracks[0].getSettings().zoom`),1);
  assert.equal(await evaluate(`cameraRequests[0].video.width.ideal`),1920);
  const pixels=()=>evaluate(`(()=>{const v=document.querySelector('.cp-media-live')||document.querySelector('#cp-media-capture video'),c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const x=c.getContext('2d');x.drawImage(v,0,0);return{width:c.width,height:c.height,edge:[...x.getImageData(10,Math.round(c.height/2),1,1).data],center:[...x.getImageData(c.width/2,c.height/2,1,1).data]}})()`);
  await wait(`document.querySelector('.cp-media-live').videoWidth===1080`);
  const initial=await pixels();assert.equal(initial.height,1920);assert.ok(initial.edge[0]>initial.edge[1]*2,'Full sensor edge is visible in portrait');
  await click('[data-camera-toggle=brightness]');
  assert.deepEqual(await isExpanded('brightness'),['true',true]);
  await slider('[data-camera-brightness]',125);await new Promise(r=>setTimeout(r,150));const brighter=await pixels();assert.ok(brighter.center[0]>initial.center[0]*1.2);
  await click('[data-camera-toggle=zoom]');
  assert.deepEqual(await isExpanded('brightness'),['false',false]);
  assert.deepEqual(await isExpanded('zoom'),['true',true]);
  await slider('[data-camera-zoom]',2);await wait('cameraTracks[0].getSettings().zoom===2');
  await evaluate(`window.cameraReject=true`);await slider('[data-camera-zoom]',3);
  await wait(`document.querySelector('[data-camera-zoom]').value==='2'&&document.querySelector('[data-camera-error]').textContent.includes('Could not apply')`);
  await evaluate(`window.cameraReject=false`);await slider('[data-camera-zoom]',1);await wait('cameraTracks[0].getSettings().zoom===1');
  assert.equal(await evaluate(`document.querySelector('[data-camera-error]').textContent`),'');
  await click('[data-camera-toggle=zoom]');
  const folder=process.env.SPINO_CAMERA_CAPTURE,frames=[];
  if(folder)await mkdir(folder,{recursive:true});
  const capture=async state=>{
    for(const theme of ['light','dark'])for(const [width,height] of [[390,844],[844,390],[768,1024],[1024,768],[320,640]]){
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});await evaluate(`document.documentElement.dataset.theme='${theme}'`);
      const geometry=await evaluate(`(()=>{
        const panel=document.querySelector('#cp-media-capture'),bounds=panel.getBoundingClientRect();
        const shutter=panel.querySelector('.cp-viewfinder-shutter').getBoundingClientRect();
        const dock=panel.querySelector('.cp-viewfinder-slider-toggles').getBoundingClientRect();
        const hit=e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
        const toggles=[...panel.querySelectorAll('[data-camera-toggle]')].map(e=>{
          const r=e.getBoundingClientRect();
          return {width:r.width,height:r.height,aligned:Math.abs(r.top+r.height/2-shutter.top-shutter.height/2)<1,hit:hit(e)};
        });
        const controls=[...panel.querySelectorAll('.cp-viewfinder-slider:not([hidden])')].map(e=>{
          const r=e.getBoundingClientRect();
          return {width:r.width,height:r.height,gap:shutter.top-r.bottom,hit:hit(e.querySelector('input'))};
        });
        return {left:bounds.left,right:bounds.right,top:bounds.top,bottom:bounds.bottom,overflow:panel.scrollWidth>panel.clientWidth+1,
          previewHeight:panel.querySelector('.cp-camera-preview').getBoundingClientRect().height,actionsBottom:shutter.bottom,
          dockGap:shutter.left-dock.right,toggles,controls};
      })()`);
      assert.ok(geometry.left>=0&&geometry.right<=width+1&&geometry.top>=0&&geometry.bottom<=height+1);assert.equal(geometry.overflow,false);assert.ok(geometry.actionsBottom<=height,'Capture actions stay visible');assert.ok(geometry.previewHeight>=height*.5,'Preview uses most of the screen');
      assert.equal(geometry.controls.length,Number(state.endsWith('-brightness')));
      assert.ok(geometry.controls.every(r=>r.height>=44&&r.width>80&&r.gap>=0&&r.gap<16&&r.hit),JSON.stringify({state,width,height,geometry}));
      assert.equal(geometry.toggles.length,2);
      assert.ok(geometry.dockGap>=0&&geometry.dockGap<16&&geometry.toggles.every(r=>r.height>=44&&r.width>=44&&r.aligned&&r.hit),JSON.stringify({state,width,height,geometry}));
      if(folder){const file=theme+'-'+state+'-'+width+'x'+height+'.png',shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(folder+'/'+file,Buffer.from(shot.data,'base64'));frames.push({file,state,theme,width,height,geometry});}
    }
  };
  await capture('hardware-preview');
  await click('[data-media=flip-camera]');
  await wait(`!document.querySelector('[data-media=flip-camera]').disabled&&document.querySelector('.cp-viewfinder-sliders').textContent.includes('Digital zoom')`);
  assert.equal(await evaluate(`document.querySelector('[data-camera-brightness]').value`),'100');
  await capture('digital-preview');
  await click('[data-camera-toggle=zoom]');await slider('[data-camera-zoom]',2);
  await click('[data-camera-toggle=brightness]');await slider('[data-camera-brightness]',125);
  await new Promise(r=>setTimeout(r,150));const cropped=await pixels();assert.ok(Math.abs(cropped.edge[0]-cropped.edge[1])<10,'Digital zoom removes the red sensor edge');
  await capture('digital-preview-brightness');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await new Promise(r=>setTimeout(r,100));
  await click('[data-media=start-video]');await wait(`document.querySelector('[data-media=stop]')&&!document.querySelector('[data-media=stop]').disabled`);
  await capture('recording');
  assert.deepEqual(await isExpanded('brightness'),['false',false]);
  assert.equal(await evaluate(`document.querySelector('[data-camera-brightness]').value`),'125');
  await evaluate(`window.previewDuringRecording=document.querySelector('.cp-media-live')`);
  await click('[data-camera-toggle=zoom]');assert.deepEqual(await isExpanded('zoom'),['true',true]);
  await click('[data-camera-toggle=brightness]');
  assert.deepEqual(await isExpanded('zoom'),['false',false]);
  assert.deepEqual(await isExpanded('brightness'),['true',true]);
  assert.equal(await evaluate(`document.activeElement.dataset.cameraBrightness!==undefined`),true);
  await slider('[data-camera-brightness]',120);await capture('recording-brightness');
  await click('[data-camera-toggle=brightness]');assert.deepEqual(await isExpanded('brightness'),['false',false]);
  await click('[data-camera-toggle=zoom]');
  await evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
  assert.deepEqual(await isExpanded('zoom'),['false',false]);
  assert.equal(await evaluate(`document.activeElement.dataset.cameraToggle==='zoom'&&document.querySelector('.cp-media-live')===previewDuringRecording`),true);
  await new Promise(r=>setTimeout(r,350));await click('[data-media=stop]');await wait(`document.querySelector('.cp-media-trim')&&!document.querySelector('[data-media=share]').disabled&&document.querySelector('#cp-media-capture video')?.readyState>=2`);
  await wait(`(()=>{const v=document.querySelector('#cp-media-capture video'),c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');x.drawImage(v,-v.videoWidth/2,-v.videoHeight/2);return x.getImageData(0,0,1,1).data[3]===255})()`);
  const encoded=await pixels();assert.equal(encoded.width,1080);assert.equal(encoded.height,1920);assert.ok(Math.abs(encoded.edge[0]-encoded.edge[1])<15);assert.ok(encoded.center[0]>initial.center[0]*1.15,'Saved video includes chosen brightness: '+JSON.stringify({initial,encoded}));
  await click('[data-media=close]');await wait(`!document.querySelector('.cp-media-studio[open]')`);
  assert.equal(await evaluate(`cameraTracks.every(t=>t.readyState==='ended')`),true);
  const after=await evaluate(`new Promise(resolve=>{const q=indexedDB.open('cuaderno-piano');q.onsuccess=()=>{const db=q.result,r=db.transaction('state').objectStore('state').get('current');r.onsuccess=()=>{resolve(JSON.stringify(r.result));db.close()}}})`);
  assert.equal(after,baseline);assert.deepEqual(errors,[]);
  if(folder)await writeFile(folder+'/verification.json',JSON.stringify({date:new Date().toISOString(),kind:'responsive-browser-synthetic-camera',nativeAcceptance:false,frames,initial,brighter,cropped,encoded,hardwareZoomReset:true,rejectedSettingRecovered:true,digitalZoomEncoded:true,brightnessEncoded:true,notebookUnchanged:true,tracksReleased:true,errors,sourceHashes:Object.fromEntries(await Promise.all(['src/companion/camera-controls.js','src/companion/media-view.js','src/companion/media.css','src/companion/locale-ca.js','tests/camera-controls.browser.test.js','tests/fixtures/camera-controls.js'].map(async f=>[f,createHash('sha256').update(await readFile(f)).digest('hex')]))),buildIndexSha256:createHash('sha256').update(await readFile('dist/index.html')).digest('hex')},null,2));
});

test('portrait format and manual quarter turns are encoded with the correct corner orientation',{timeout:120000},async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'en'});
  const wait=condition=>evaluate(`new Promise((resolve,reject)=>{let n=0;const i=setInterval(()=>{if(${condition}){clearInterval(i);resolve()}else if(++n>500){clearInterval(i);reject(Error('Missing '+${JSON.stringify(condition)}))}},20)})`);
  const click=selector=>send('Runtime.evaluate',{expression:`document.querySelector(${JSON.stringify(selector)}).click()`,userGesture:true,awaitPromise:true});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:syntheticCameraSource});await send('Page.navigate',{url});await wait(`document.querySelector('[data-action=record-media]')`);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const folder=process.env.SPINO_ROTATION_CAPTURE,takes=[];if(folder)await mkdir(folder,{recursive:true});
  for(const sample of [
    {name:'portrait-sensor',sensorPortrait:true,format:'9:16',turns:0,order:[0,1,2,3]},
    {name:'rotated-landscape-sensor',sensorPortrait:false,format:'9:16',turns:1,order:[3,0,1,2]},
    {name:'manual-landscape',sensorPortrait:false,format:'16:9',turns:3,order:[1,2,3,0]},
  ]){
    await evaluate(`window.cameraPortraitSensor=${sample.sensorPortrait}`);await click('[data-action=record-media]');await click('[data-media=video]');await wait(`document.querySelector('.cp-media-live')?.readyState>=2`);
    if(sample.format==='16:9')await click('[data-media=camera-format]');
    for(let n=0;n<sample.turns;n++)await click('[data-media=rotate-camera]');
    const read=()=>evaluate(`(()=>{const v=document.querySelector('#cp-media-capture video'),c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const x=c.getContext('2d');x.drawImage(v,0,0);const sw=${sample.sensorPortrait?1080:1920},sh=${sample.sensorPortrait?1920:1080},odd=${sample.turns%2===1},w=odd?sh:sw,h=odd?sw:sh,scale=Math.min(c.width/w,c.height/h),dw=w*scale,dh=h*scale,left=(c.width-dw)/2,top=(c.height-dh)/2;return{width:c.width,height:c.height,corners:[[.02,.02],[.98,.02],[.98,.98],[.02,.98]].map(([a,b])=>[...x.getImageData(Math.floor(left+dw*a),Math.floor(top+dh*b),1,1).data])}})()`);
    const expected=[[240,32,32],[32,224,32],[224,224,32],[32,32,224]];
    const check=frame=>{assert.deepEqual([frame.width,frame.height],sample.format==='9:16'?[1080,1920]:[1920,1080]);frame.corners.forEach((color,index)=>{assert.equal(color[3],255);for(let c=0;c<3;c++)assert.ok(Math.abs(color[c]-expected[sample.order[index]][c])<35,JSON.stringify({sample,frame,index}));});};
    await new Promise(r=>setTimeout(r,120));const preview=await read();check(preview);
    await click('[data-media=start-video]');await wait(`document.querySelector('[data-media=stop]')&&!document.querySelector('[data-media=stop]').disabled`);
    assert.equal(await evaluate(`!!document.querySelector('[data-media=camera-format]')`),false,'Active take keeps its encoded dimensions');
    // A full turn during capture retains the original recorder and final orientation.
    for(let n=0;n<4;n++)await click('[data-media=rotate-camera]');
    if(folder){const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(folder+'/'+sample.name+'-recording.png',Buffer.from(shot.data,'base64'));}
    await new Promise(r=>setTimeout(r,650));await click('[data-media=stop]');await wait(`document.querySelector('.cp-media-trim')&&!document.querySelector('[data-media=share]').disabled&&document.querySelector('#cp-media-capture video')?.readyState>=2`);
    await wait(`(()=>{const v=document.querySelector('#cp-media-capture video'),c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');x.drawImage(v,-v.videoWidth/2,-v.videoHeight/2);return x.getImageData(0,0,1,1).data[3]===255})()`);
    const encoded=await read();check(encoded);
    if(folder){const data=await evaluate(`(()=>{const v=document.querySelector('#cp-media-capture video'),c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return c.toDataURL('image/png')})()`);await writeFile(folder+'/'+sample.name+'-decoded.png',Buffer.from(data.split(',')[1],'base64'));}
    takes.push({...sample,preview,encoded});await click('[data-media=close]');await wait(`!document.querySelector('.cp-media-studio[open]')`);
  }
  assert.equal(await evaluate(`cameraTracks.every(t=>t.readyState==='ended')`),true);assert.deepEqual(errors,[]);
  if(folder)await writeFile(folder+'/verification.json',JSON.stringify({date:new Date().toISOString(),kind:'responsive-browser-synthetic-camera',nativeAcceptance:false,takes,rotationDuringRecording:true,errors,sourceHashes:Object.fromEntries(await Promise.all(['src/companion/media-view.js','src/companion/media.css','tests/camera-controls.browser.test.js','tests/fixtures/camera-controls.js'].map(async f=>[f,createHash('sha256').update(await readFile(f)).digest('hex')]))),buildIndexSha256:createHash('sha256').update(await readFile('dist/index.html')).digest('hex')},null,2));
});

test('the score dock fits the rotated picture and centers the Stop glyph while keeping the take format',{timeout:90000},async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'en'});
  const wait=expression=>evaluate(`new Promise((resolve,reject)=>{
    let tries=0;const timer=setInterval(()=>{
      if(${expression}){clearInterval(timer);resolve();}
      else if(++tries>700){clearInterval(timer);reject(Error('Missing '+${JSON.stringify(expression)}));}
    },20);
  })`);
  const click=selector=>send('Runtime.evaluate',{expression:`document.querySelector(${JSON.stringify(selector)}).click()`,userGesture:true,awaitPromise:true});
  const {data,assets}=workDetailFixture();
  await send('Page.addScriptToEvaluateOnNewDocument',{source:syntheticCameraSource+'\nwindow.cameraPortraitSensor=true;'});
  await send('Page.navigate',{url});await wait(`document.querySelector('.cp-today')`);
  await evaluate(`new Promise(resolve=>{
    const request=indexedDB.open('cuaderno-piano');
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction(['state','assets'],'readwrite');
      tx.objectStore('state').put(${JSON.stringify(data)},'current');
      for(const asset of ${JSON.stringify(assets)})tx.objectStore('assets').put(asset);
      tx.oncomplete=()=>{db.close();resolve();};
    };
  })`);
  await send('Emulation.setDeviceMetricsOverride',{width:820,height:1180,deviceScaleFactor:1,mobile:true});
  await send('Page.reload');await wait(`document.querySelector('.cp-today')`);
  await click('.cp-nav [data-action=piano]');await click('[data-action=work-detail][data-id=history-prelude]');
  await click('[data-action=practice-work]');
  await evaluate(`document.querySelector('#prepare-form').requestSubmit()`);
  await wait(`document.querySelector('.pdf-paper')?.getAttribute('aria-busy')==='false'`);
  await click('[data-pdf=record]');await wait(`document.querySelector('.pdf-widget [data-media=video]')`);
  await click('[data-media=video]');await wait(`document.querySelector('.cp-media-live')?.videoWidth===1080`);
  await click('[data-media=start-video]');await wait(`document.querySelector('#cp-media-capture.is-minimized [data-media=minimize]')`);
  await click('#cp-media-capture [data-media=minimize]');
  await wait(`document.querySelector('.cp-media-live')?.readyState>=2`);

  const folder=process.env.SPINO_SCORE_CAMERA_CAPTURE,frames=[];
  if(folder)await mkdir(folder,{recursive:true});
  for(const [width,height] of [[820,1180],[1180,820],[390,844],[844,390]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    for(const orientation of ['portrait','landscape']){
      const pictureRatio=orientation==='portrait'?9/16:16/9;
      const geometry=await evaluate(`(()=>{
        const view=document.querySelector('.cp-camera-preview').getBoundingClientRect();
        const player=document.querySelector('.cp-media-live'),video=player.getBoundingClientRect();
        const button=document.querySelector('.cp-viewfinder-shutter'),stop=button.getBoundingClientRect();
        const glyph=button.firstElementChild.getBoundingClientRect();
        const [paddingY,paddingX=paddingY]=getComputedStyle(player).clipPath.match(/[-\\d.]+(?=%)/g).map(Number);
        const picture={width:video.width*(1-paddingX/50),height:video.height*(1-paddingY/50)};
        const centered=Math.abs(stop.x+stop.width/2-glyph.x-glyph.width/2)<1&&Math.abs(stop.y+stop.height/2-glyph.y-glyph.height/2)<1;
        const hit=button.contains(document.elementFromPoint(stop.x+stop.width/2,stop.y+stop.height/2));
        return {view:{width:view.width,height:view.height},picture,centered,hit,encoded:[player.videoWidth,player.videoHeight]};
      })()`);
      assert.deepEqual(geometry.encoded,[1080,1920]);
      assert.ok(geometry.centered&&geometry.hit,JSON.stringify(geometry));
      const expectedWidth=Math.min(geometry.view.width,geometry.view.height*pictureRatio);
      assert.ok(Math.abs(geometry.picture.width-expectedWidth)<1&&Math.abs(geometry.picture.height-expectedWidth/pictureRatio)<1,JSON.stringify({orientation,width,height,geometry}));
      if(folder){
        const file=`${width}x${height}-${orientation}-picture.png`;
        const shot=await send('Page.captureScreenshot',{format:'png'});
        await writeFile(folder+'/'+file,Buffer.from(shot.data,'base64'));
        frames.push({file,width,height,orientation,geometry});
      }
      await click('[data-media=rotate-camera]');
    }
  }
  await click('[data-media=stop]');
  await wait(`document.querySelector('.cp-media-trim')&&document.querySelector('#cp-media-capture video')?.readyState>=2`);
  assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('#cp-media-capture video'),v=>[v.videoWidth,v.videoHeight])`),[[1080,1920]]);
  assert.deepEqual(errors,[]);
  if(folder)await writeFile(folder+'/verification.json',JSON.stringify({kind:'Responsive browser · synthetic camera and PDF',nativeAcceptance:false,frames,
    buildIndexSha256:createHash('sha256').update(await readFile('dist/index.html')).digest('hex')},null,2));
});
