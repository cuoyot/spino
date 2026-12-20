// Use the built app in a disposable iframe. Isolate both notebook and preferences
// from the local preview open in the owner's tab.
import html from '/dist/index.html?raw';

function isolate(language,dbName){
  const values=new Map();
  Object.defineProperty(window,'localStorage',{value:{
    getItem:key=>values.get(key)??null,
    setItem:(key,value)=>values.set(key,String(value)),
    removeItem:key=>values.delete(key),
    clear:()=>values.clear(),
  }});
  const factory=window.indexedDB;
  Object.defineProperty(window,'indexedDB',{value:{open:(_,version)=>factory.open(dbName,version)}});
  Object.defineProperty(navigator,'language',{value:language});
  Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined});
  window.__SPINO_DISABLE_TOUR=true;
}
export async function openPractice(frame,lang){
  const name='reading-layout-'+crypto.randomUUID();
  const bootstrap='<base href="/dist/"><script>('+isolate.toString()+')('+JSON.stringify(lang)+','+JSON.stringify(name)+')</script>';
  await new Promise(resolve=>{
    frame.onload=resolve;
    frame.srcdoc=html.replace('<head>','<head>'+bootstrap);
  });
  const doc=frame.contentDocument;
  async function find(selector){
    for(let i=0;i<300;i++){
      const el=doc.querySelector(selector);
      if(el)return el;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing '+selector);
  }
  (await find('.cp-nav [data-action=practice]')).click();
  (await find('[data-action=reading-path]')).click();
  await find('.rp[open] [data-paper] svg');
  await doc.fonts.ready;
  // Deletion completes when navigation releases the disposable connection.
  indexedDB.deleteDatabase(name);
}
