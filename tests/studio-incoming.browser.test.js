import test from 'node:test';
import assert from 'node:assert/strict';
import {openBrowser} from './browser.js';
import {emptyData} from '../src/companion/model.js';
import {makeRequest} from '../src/companion/studio/exchange.js';
import {emptyMap} from '../src/companion/studio/map.js';

test('Android share opens the matching Studio review and only saves selected changes', {timeout:60000},async t=>{
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true});
  const data=emptyData();
  data.preferences.language='es';
  data.works=['one','two'].map(id=>({id,title:'Work '+id,composer:'',stage:'En estudio',
    onStand:true,notes:'',passage:'',bpm:80,target:null}));
  const request=await makeRequest({map:emptyMap(),studyKey:['study-v1','test','two',''],revision:0},'structure');
  const {format,token,scope}=request;
  const section={type:'section',movement:1,start:1,end:4,name:'Opening',reason:'Theme',cue:'Bass',like:0,relation:''};
  const json=JSON.stringify({format,token,scope,limitations:[],proposals:[section,{...section,name:'Return',start:5,end:8}]});
  const wait=condition=>evaluate(`new Promise((resolve,reject)=>{
    let n=0;const timer=setInterval(()=>{
      if (${condition}) {clearInterval(timer);resolve()}
      else if(++n>500){clearInterval(timer);reject(Error(${JSON.stringify(condition)}))}
    },20)
  })`);
  await send('Page.navigate',{url});
  await wait("document.querySelector('.cp-today')");
  await evaluate(`new Promise(resolve=>{
    const open=indexedDB.open('cuaderno-piano');
    open.onsuccess=()=>{
      const tx=open.result.transaction('state','readwrite');
      tx.objectStore('state').put(${JSON.stringify(data)},'current');
      tx.objectStore('state').put('test','study-generation');
      tx.oncomplete=()=>{open.result.close();resolve()};
    }
  })`);
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.Capacitor={
      PluginHeaders:[{name:'Notebook',methods:[{name:'addListener'},...['studioAvailable','networkStatus','practiceScreenAwake'].map(name=>({name,rtype:'promise'}))]}],
      nativePromise:async()=>({enabled:true}),
      nativeCallback:(plugin,method,options,cb)=>{
        if(options.eventName==='studioAnalysis'){
          window.deliver=cb;window.shareReply=()=>cb({json:${JSON.stringify(json)}});
          window.shareReply();
        }
      }
    };
  `});
  await send('Page.reload');
  await wait("document.querySelector('.st-proposals')");
  assert.equal(await evaluate("document.querySelector('.st-proposals strong').textContent"),'Work two');
  assert.equal(await evaluate("document.querySelectorAll('.st-proposals input:checked').length"),0);
  await evaluate("document.querySelector('[data-select-all]').click()");
  assert.equal(await evaluate("document.querySelectorAll('[name=accept]:enabled:not(:checked),[name=accept]:disabled:checked').length"),0);
  await evaluate("document.querySelector('[data-select-all]').click()");
  assert.equal(await evaluate("document.querySelectorAll('[name=accept]:checked').length"),0);
  await evaluate("document.querySelector('#cp-dialog [data-action=close-dialog]').click()");
  assert.equal(await evaluate("document.querySelectorAll('button.st-track').length"),0);
  await evaluate('window.shareReply()');
  await wait("document.querySelector('#cp-dialog[open] .st-proposals')");
  await evaluate("document.querySelector('.st-proposals [name=accept]').click();document.querySelector('.st-proposals').requestSubmit()");
  await wait("document.querySelector('button.st-track')");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('button.st-track b')].map(e=>e.textContent)"),['Opening']);
  await evaluate('window.shareReply()');
  await wait("document.querySelector('#cp-toast').textContent.includes('esquema actual')");
  assert.equal(await evaluate("document.querySelector('#cp-dialog').open"),false);
  await evaluate("document.querySelector('[data-study=analyze]').click()");
  await wait("document.querySelector('.st-chat textarea')?.value");
  const prompt=await evaluate("document.querySelector('.st-chat textarea').value");
  const token2=prompt.match(/"token":\s*"([a-f0-9]+)"/)[1];
  const reply={format,scope:'b1',token:token2,limitations:[],proposals:[
    {type:'cue',text:'Bass',target:'b1',reason:'Already there'},
    {type:'cue',text:'Listen for the return',target:'b1',reason:'Contrast'}
  ]};
  await evaluate(`window.deliver({json:${JSON.stringify(JSON.stringify(reply))}})`);
  await wait("document.querySelector('#cp-dialog[open] .st-proposals')");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.st-proposals [name=accept]')].map(e=>e.disabled)"),[true,false]);
  await evaluate("document.querySelector('[data-select-all]').click()");
  assert.equal(await evaluate("document.querySelectorAll('[name=accept]:enabled:not(:checked),[name=accept]:disabled:checked').length"),0);
  await evaluate("document.querySelector('[data-select-all]').click()");
  assert.equal(await evaluate("document.querySelectorAll('[name=accept]:checked').length"),0);
  const diff=await evaluate("document.querySelector('.st-proposals').innerText");
  for (const label of ['Actual','Bass','Ya está en el esquema','Se añadirá','Listen for the return']) assert.ok(diff.includes(label),diff);
  assert.deepEqual(errors,[]);
});
