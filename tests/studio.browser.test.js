import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {openBrowser} from './browser.js';
import {emptyData} from '../src/companion/model.js';

test('Studio saves maps offline without modifying notebook data', {timeout:60000}, async t => {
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
  assert.equal(await evaluate("!!document.querySelector('[data-action=open-studio]')"),true);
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
  // The next standalone block would start at 106. The selected section ends at 81.
  await act('add');
  await submit({name:'Section B',start:59,end:81});
  const section = await evaluate("document.querySelector('button.st-track').dataset.id");
  await act('add');
  await submit({name:'Section C',start:82,end:105});
  await click('button.st-track[data-id="' + section + '"]');
  await act('add');
  const edit = changes => evaluate(`(() => {
    const f = document.querySelector('#cp-dialog .studio-editor').elements;
    for (const [name,value] of Object.entries(${JSON.stringify(changes)})) {
      f[name].value = value;
      f[name].dispatchEvent(new Event('change'));
    }
    return [f.movement.valueAsNumber, f.start.valueAsNumber, f.end.valueAsNumber];
  })()`);
  assert.deepEqual(await edit({}),[1,106,106]);
  assert.deepEqual(await edit({kind:'phrase'}),[1,59,81]);
  assert.equal(await evaluate("document.querySelector('#cp-dialog [name=parent]').value"),section);
  const dir = process.env.STUDIO_PHRASE_CAPTURE;
  if (dir) {
    await mkdir(dir,{recursive:true});
    for (const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
      await delay(250);
      await evaluate("document.querySelector('#cp-dialog [name=parent]').scrollIntoView({block:'center'})");
      await writeFile(dir+'/phrase-'+width+'x'+height+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    await send('Emulation.clearDeviceMetricsOverride');
  }
  assert.deepEqual(await edit({end:64,kind:'passage'}),[1,106,106]);
  assert.deepEqual(await edit({kind:'phrase'}),[1,59,64]);
  await submit({name:'Question'});
  await act('edit');
  assert.deepEqual(await edit({}),[1,59,64]);
  await submit({name:'First phrase'});
  await click('button.st-track[data-id="' + section + '"]');
  await act('phrase');
  assert.deepEqual(await edit({}),[1,65,81]);
  await submit({name:'Answer',start:75});
  await act('add');
  await submit({name:'New movement',movement:2,start:0,end:4});
  await act('add');
  assert.deepEqual(await edit({kind:'phrase'}),[2,0,4]);
  assert.deepEqual(await edit({parent:section}),[1,65,74]);
  await submit({name:'Middle phrase'});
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
