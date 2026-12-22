import test from 'node:test';
import assert from 'node:assert/strict';
import {openBrowser} from './browser.js';

// Exercise the bundled capture UI and its real Capacitor calls without camera hardware.
test('a second Android device keeps the screen on without a running practice', async t => {
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
  const wait=async expression=>{
    for(let i=0;i<100;i++){
      if(await evaluate('Boolean('+expression+')'))return;
      await new Promise(resolve=>setTimeout(resolve,40));
    }
    assert.fail(expression+' '+JSON.stringify(await evaluate('[screenCalls,document.body.innerText.slice(-250)]'))+' '+JSON.stringify(errors));
  };
  const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const button=action=>click('#cp-media-capture [data-media='+action+']');
  const status=()=>evaluate('screenCalls.at(-1)');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.androidBridge={};
    window.screenCalls=[];
    window.listeners={};
    const plugin=(name,methods)=>({name,methods:[{name:'addListener',rtype:'callback'},...methods.map(name=>({name,rtype:'promise'}))]});
    window.Capacitor={
      PluginHeaders:[plugin('Notebook',['practiceScreenAwake','applyAppearance','networkStatus','reminders']),
        plugin('MediaCamera',['open','layout','close','start','stop','pause'])],
      nativeCallback:(name,method,options,callback)=>{listeners[options.eventName]=callback;return '1'},
      nativePromise:async(name,method,options)=>{
        if(method==='practiceScreenAwake')screenCalls.push(options.enabled);
        if(method==='start')window.currentToken=options.token;
        if(method==='stop')window.stopped=true;
        return {};
      }
    };
  `});
  await send('Page.navigate',{url});
  await wait("document.querySelector('.cp-today [data-action=record-media]')");
  const preview=async()=>{
    await click('[data-action=record-media]');
    await wait("document.querySelector('[data-media=video]:not(:disabled)')");
    await button('video');
    await wait("document.querySelector('[data-native-preview]')");
  };
  await preview();
  assert.equal(await status(),true,'keep the viewfinder awake');
  await button('start-video');
  await wait('window.currentToken');
  assert.equal(await status(),true,'free video must inhibit automatic screen lock');
  await button('pause-video');
  await button('pause-video');
  assert.equal(await status(),true);
  await evaluate("window.dispatchEvent(new CustomEvent('spino:media-export',{detail:false}))");
  assert.equal(await status(),true,'finishing a different operation must not turn off capture protection');
  await evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))");
  await wait('window.stopped && screenCalls.at(-1)===false');
  await evaluate("listeners.finalized({token:currentToken,interrupted:true});delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");
  await wait("document.querySelector('[data-media=video]')");
  assert.equal(await status(),false);
  await button('close');
  await preview();
  await button('close');
  assert.equal(await status(),false,'leaving preview releases its request');
  assert.deepEqual(errors,[]);
});

test('free recording survives interruption and reopens after restart', {timeout:90000}, async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
  const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const wait=async expression=>{
    for(let i=0;i<200;i++){
      if(await evaluate('Boolean('+expression+')'))return;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    assert.fail(expression+' '+JSON.stringify(errors));
  };
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.screenCalls=[];
    window.androidBridge={};
    window.Capacitor={
      PluginHeaders:[{name:'Notebook',methods:[{name:'addListener',rtype:'callback'},...['practiceScreenAwake','applyAppearance','networkStatus','reminders'].map(name=>({name,rtype:'promise'}))]}],
      nativeCallback:()=> '1',
      nativePromise:async(name,method,options)=>{if(method==='practiceScreenAwake')screenCalls.push(options.enabled);return {}}
    };
  `});
  await send('Page.navigate',{url});
  await wait("document.querySelector('.cp-today [data-action=record-media]')");
  await evaluate(`Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=320;canvas.height=240;
    const paint=()=>{ctx.fillStyle='#174da6';ctx.fillRect(0,0,320,240);ctx.fillStyle='white';ctx.fillText(String(performance.now()),12,50)};
    paint();window.painter=setInterval(paint,100);
    const audio=new AudioContext(),oscillator=audio.createOscillator(),out=audio.createMediaStreamDestination();
    oscillator.connect(out);oscillator.start();await audio.resume();
    window.tracks=[...canvas.captureStream(10).getTracks(),...out.stream.getTracks()];
    return new MediaStream(tracks);
  }})`);
  await click('[data-action=record-media]');
  await click('[data-media=video]');
  await wait("document.querySelector('[data-media=start-video]')");
  await click('[data-media=start-video]');
  await wait("document.querySelector('[data-media=pause-video]')");
  const duration=process.env.SPINO_LONG_RECORDING ? 35000 : 1300;
  await new Promise(resolve=>setTimeout(resolve,duration));
  assert.equal(await evaluate('screenCalls.at(-1)'),true);
  await evaluate("clearInterval(painter);Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))");
  await wait("document.querySelector('[data-video-save-status]')?.textContent.includes('guardada')");
  assert.equal(await evaluate("tracks.every(t=>t.readyState==='ended') && screenCalls.at(-1)===false"),true);
  await evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");
  const saved=await evaluate(`new Promise(resolve=>{const q=indexedDB.open('spino-local-media');q.onsuccess=()=>{
    const query=q.result.transaction('recordings').objectStore('recordings').getAll();
    query.onsuccess=()=>{resolve(query.result.map(r=>[r.id,r.durationMs,r.blob.size,r.draft,r.workId]));q.result.close()};
  }})`);
  assert.equal(saved.length,1);
  const [[id,ms,bytes,draft,work]]=saved;
  assert.ok(ms>=duration-100 && bytes>0);
  assert.equal(draft,false);
  assert.equal(work,'');
  await click('#cp-media-capture [data-media=close]');
  await wait("!document.querySelector('.cp-media-studio[open]')");
  await send('Page.reload');
  await wait("document.querySelector('.cp-today')");
  await click('.cp-nav [data-action=piano]');
  await click('[data-action=multimedia]');
  const row=`[data-action=media-play][data-id="${id}"]`;
  await wait(`document.querySelector('${row}')`);
  await click(row);
  await wait("document.querySelector('#cp-media-capture video')?.readyState>=1");
  const seconds=await evaluate("document.querySelector('#cp-media-capture video').duration");
  assert.ok(Number.isFinite(seconds)&&seconds>=duration/1000-1);
  t.diagnostic(`Recovered ${bytes} bytes, ${ms} ms saved, ${seconds}s playable`);
  assert.deepEqual(errors,[]);
});
