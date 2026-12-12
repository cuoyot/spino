import test from 'node:test';
import assert from 'node:assert/strict';
import {openBrowser} from './browser.js';
import {emptyData} from '../src/companion/model.js';

const beta = process.env.SPINO_BROWSER_ROOT === 'dist-studio';
test(beta ? 'Studio saves maps offline without modifying notebook data' : 'regular work details have no Studio entry', {timeout:60000}, async t => {
  const {send, evaluate, url, errors} = await openBrowser(t,{companion:true});
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{
    let n=0; const timer=setInterval(()=>{
      if (${condition}) {clearInterval(timer);resolve()}
      else if (++n>300) {clearInterval(timer);reject(Error(${JSON.stringify(condition)}))}
    },20)
  })`);
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const act = name => click('[data-study='+name+']');
  const data = emptyData();
  data.preferences.language='es';
  data.works = ['one','two'].map(id=>({id,title:'Same title',composer:'',stage:'En estudio',
    onStand:true,notes:'',passage:'',bpm:80,target:null}));
  const state = expression => evaluate(`new Promise((resolve,reject)=>{
    const open=indexedDB.open('cuaderno-piano');
    open.onsuccess=()=>{
      const tx=open.result.transaction('state','readwrite');
      const store=tx.objectStore('state');
      const result=${expression};
      tx.oncomplete=()=>{open.result.close();resolve(result.result)};
      tx.onabort=()=>reject(tx.error);
    }
  })`);
  const work = async id => {
    await click('.cp-nav [data-action=piano]');
    await click('[data-action=work-detail][data-id='+id+']');
    await wait("document.querySelector('.cp-work-page')");
  };
  const open = async () => {
    await click('[data-action=open-studio]');
    await wait("document.querySelector('[data-study=add]')");
  };
  const submit = async (values,success=true) => {
    await evaluate(`(()=>{
      const f=document.querySelector('#cp-dialog form');
      for(const [key,value] of Object.entries(${JSON.stringify(values)})) {
        const field=f.elements.namedItem(key);
        field.value=value;
        field.dispatchEvent(new Event('change'));
      }
      f.requestSubmit();
    })()`);
    await wait(success ? "!document.querySelector('#cp-dialog').open" : "document.querySelector('#cp-form-error')?.textContent");
  };
  await send('Page.navigate',{url});
  await wait("document.querySelector('.cp-today')");
  await state(`store.put(${JSON.stringify(data)},'current')`);
  await send('Page.reload');
  await wait("document.querySelector('.cp-today')");
  await work('one');
  assert.equal(await evaluate("!!document.querySelector('[data-action=open-studio]')"),beta);
  if (!beta) return;
  const before = await state("store.get('current')");
  await send('Network.enable');
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await open();
  await act('add');
  await submit({name:'A',start:1,end:4});
  const id = await evaluate("document.querySelector('button.st-track').dataset.id");
  await act('phrase');
  await submit({name:'Question',start:1,end:5},false);
  assert.match(await evaluate("document.querySelector('#cp-form-error').textContent"),/sección/);
  await submit({end:2});
  await act('add');
  await submit({name:'A′',start:9,end:12,link:id,relation:'opening',cue:'<b>Listen</b>'});
  assert.equal(await evaluate("document.querySelector('.st-cue p').textContent"),'<b>Listen</b>');
  await act('compare');
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.st-pair h3')].map(e=>e.textContent)"),['A','A′']);
  await act('compare');
  await act('edit');
  await submit({name:'Return',end:13});
  await act('undo');
  await wait("document.querySelector('.st-info h3')?.textContent==='A′'");
  await act('redo');
  await wait("document.querySelector('.st-info h3')?.textContent==='Return'");
  await act('groups');
  const parts=await evaluate("[...document.querySelectorAll('input[name^=part-]')].map(e=>e.name)");
  await submit(Object.fromEntries(parts.map(key=>[key,'Exposición'])));
  await wait("document.querySelector('.st-part summary')?.textContent.includes('Exposición')");
  await click('.st-part summary');
  await wait("document.querySelector('.st-part[open] button.st-track')");
  await act('back');
  await wait("document.querySelector('[data-action=open-studio][data-id=one]')");
  await work('two');
  await open();
  assert.ok(await evaluate("!!document.querySelector('.st-empty')"));
  await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await send('Page.reload');
  await wait("document.querySelector('.cp-today')");
  await work('one');
  await open();
  assert.equal(await evaluate("document.querySelector('button.st-track:last-child b')?.textContent"),'Return');
  assert.equal(await evaluate("document.querySelector('.st-part')?.open"),false);
  assert.deepEqual(await state("store.get('current')"),before);
  await act('edit');
  await state("store.delete('study-generation')");
  await submit({name:'Stale'},false);
  assert.match(await evaluate("document.querySelector('#cp-form-error').textContent"),/ha cambiado/);
  assert.equal(await evaluate("document.querySelector('#cp-dialog input[name=name]').value"),'Stale');
  assert.deepEqual(errors,[]);
});
