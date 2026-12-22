import {writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {build} from 'vite';
import {sample} from './fixture.mjs';
import {techniqueProgressMarkup} from '../../../../../src/companion/progress-learning.js';
import {setAppLanguage} from '../../../../../src/companion/locale.js';
import {icon} from '../../../../../src/companion/icons.js';
import {profileNavigation} from '../../../../../src/companion/profile-view.js';
import {syncIndicatorMarkup} from '../../../../../src/companion/sync-indicator.js';
import {midiIndicatorMarkup} from '../../../../../src/midi-indicator.js';
import {repertoireProgressMarkup} from '../../../../../src/companion/repertoire-progress.js';

async function launch(fixture) {
  window.__SPINO_DISABLE_TOUR=true;
  Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined});
  const params=new URLSearchParams(location.search);
  fixture.preferences.language=params.get('lang')||'es';
  fixture.preferences.theme=params.get('theme')||'dark';
  const storage=new Map();
  Object.defineProperty(window,'localStorage',{value:{
    getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)
  }});
  const factory=window.indexedDB, name='review-pieces-'+crypto.randomUUID();
  await new Promise((resolve,reject)=>{
    const req=factory.open(name,1);
    req.onerror=()=>reject(req.error);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('state');
      req.result.createObjectStore('assets',{keyPath:'id'});
    };
    req.onsuccess=()=>{
      const db=req.result, tx=db.transaction('state','readwrite');
      tx.objectStore('state').put(fixture,'current');
      tx.oncomplete=()=>{db.close();resolve();};
      tx.onerror=()=>reject(tx.error);
    };
  });
  Object.defineProperty(window,'indexedDB',{value:{open:(_,version)=>factory.open(name,version)}});
  const observer=new MutationObserver(()=>{
    const button=document.querySelector('.cp-nav [data-action=progress]');
    if (!button || document.querySelector('[data-initial-preview]')) return;
    observer.disconnect();
    button.click();
    const section=params.get('section')==='technique'?'technique':'repertoire';
    document.querySelector('[data-action=progress-section][data-id='+section+']').click();
    document.title=section==='technique'?'SPino · Progress · Technique':'SPino · Progress · Repertoire';
    factory.deleteDatabase(name);
  });
  observer.observe(document.documentElement,{childList:true,subtree:true});
}

// Keep startup imports (including Studio) available on a local file origin.
const {output}=await build({
  configFile:false, base:'./', logLevel:'error',
  build:{write:false,copyPublicDir:false,modulePreload:false,cssCodeSplit:false,
    rolldownOptions:{input:'index.html',output:{codeSplitting:false}}},
});
const html=output.find(asset=>asset.fileName==='index.html').source;
const css=output.find(asset=>asset.fileName.endsWith('.css')).source;
const bundle=output.find(asset=>asset.isEntry);
const fixture=process.argv[3] ? (await import(process.argv[3])).sample() : sample();
setAppLanguage('es');
// Render the initial layout even when a file viewer disables scripts or storage.
const nav=profileNavigation(icon,'','progress');
const avatar=nav.match(/<button[^>]+class="cp-profile-nav"[^>]*>.*?<\/button>/)[0];
const initial=`<header class="cp-app-header" data-initial-preview>
  <div class="cp-header-profile">${avatar}</div>
  <div class="cp-header-middle"><div class="cp-header-title"><h1 class="cp-page-heading">Progreso</h1></div></div>
  <div class="cp-header-status"><span data-sync-indicator>${syncIndicatorMarkup()}</span>
    <button class="cp-midi-status quiet">${midiIndicatorMarkup()}</button></div>
</header>
<div class="cp-page cp-browse-surface" data-view="progress">
  <div class="cp-page-navigation"><nav class="cp-progress-sections cp-section-tabs cp-choice-group cp-navigation-bar cp-navigation-tabs">
    <button>Actividad</button><button aria-current="page">Repertorio</button><button>Técnica</button>
  </nav></div>
  <div class="cp-content"><div class="cp-progress-page">${repertoireProgressMarkup(fixture)}</div></div>
</div>${nav.replace(avatar,'')}`;
const code='await ('+launch+')('+JSON.stringify(fixture).replaceAll('<','\\u003c')+');\n'+bundle.code;
const page=html.replace('<html lang="en">','<html lang="es" data-theme="dark">')
  .replace(/<div class="boot-loader"[^>]*>.*?<\/div>/,()=>initial)
  .replace(/<link [^>]+>/g,'').replace(/<script type="module" crossorigin src="[^"]+"><\/script>/,
  ()=>'<style>'+css+'</style><script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
const target=resolve(process.argv[2]);
await writeFile(target,page);
const tech=initial.replace('<button aria-current="page">Repertorio</button><button>Técnica</button>',
   '<button>Repertorio</button><button aria-current="page">Técnica</button>')
  .replace(repertoireProgressMarkup(fixture),()=>techniqueProgressMarkup(fixture));
const sizes=[[820,1180,0,0,.52],[390,844,437,0,.68],[1180,820,716,0,.43],[844,390,716,388,.60]];
const frames=src=>sizes.map(([w,h,x,y,k])=>`<section style="left:${x}px;top:${y}px">
  <h2>${w} × ${h}</h2><iframe title="${w} × ${h}" width="${w}" height="${h}" sandbox style="transform:scale(${k})" src="${src}"></iframe></section>`).join('');
const staticPage=content=>`<!doctype html><html lang="es" data-theme="dark"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><body><div id="app-shell">${content}</div></body></html>`;
await writeFile(resolve(dirname(target),'snapshot.html'),staticPage(initial));
if(process.argv[3])await writeFile(resolve(dirname(target),'technique.html'),staticPage(tech));
await writeFile(resolve(dirname(target),'layouts.html'),`<!doctype html><html lang="en"><meta charset="UTF-8"><title>SPino · Progress layouts</title>
  <style>body{background:#090f1d;color:#edf5ff;font:15px system-ui;margin:0;padding:10px 16px}iframe{border:2px solid #486284;border-radius:14px;transform-origin:top left}section{position:absolute}h2{font-size:13px;font-weight:500;line-height:24px;margin:0}main{position:relative;width:1230px;height:648px;overflow:hidden}a{color:#93bfff;margin-left:20px}header{line-height:30px;font-weight:600}</style>
  <header>SPino · Progress<a href="?section=repertoire">Repertoire</a>${process.argv[3]?'<a href="?section=technique">Technique</a>':''}<a href="./" id="live">Interactive build</a></header>
  <main>${frames('snapshot.html')}</main>
  ${process.argv[3]?`<template>${frames('technique.html')}</template><script>
    if(new URLSearchParams(location.search).get('section')==='technique'){
      document.querySelector('main').replaceChildren(document.querySelector('template').content);
      document.getElementById('live').href='./?section=technique';
    }
  </script>`:''}</html>`);
