import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openBrowser} from '../../tests/browser.js';
import {writeGallery} from './build-gallery.mjs';
const runId=process.argv[2];assert.match(runId||'',/^[a-z0-9-]+$/);
const folder='docs/quality-review/captures/profile/'+runId;await mkdir('docs/quality-review/captures/profile',{recursive:true});await mkdir(folder,{recursive:false});
const stateLabels={};
const cleanup=[],results=[],hash=bytes=>createHash('sha256').update(bytes).digest('hex');
try {
 const {send,evaluate,url,errors}=await openBrowser({after:fn=>cleanup.push(fn)},{companion:true,releaseNotice:true});
 const wait=exp=>evaluate(`new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(${exp}){clearInterval(timer);resolve();}else if(++n>1000){clearInterval(timer);reject(Error('Notice capture timeout'));}},20)})`);
 await send('Page.navigate',{url});await wait(`document.querySelector('.cp-today')`);
 for(const language of ['en','es','ca','de','hu'])for(const theme of ['dark','light']) {
  await evaluate(`new Promise(resolve=>{const r=indexedDB.open('cuaderno-piano',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('state','readwrite'),os=tx.objectStore('state'),q=os.get('current');q.onsuccess=()=>{q.result.preferences.language=${JSON.stringify(language)};q.result.preferences.theme=${JSON.stringify(theme)};os.put(q.result,'current');};tx.oncomplete=()=>{db.close();localStorage.setItem('spino.release-notice.v1','6.3');resolve();};};})`);
  await send('Page.reload');await wait(`document.querySelector('[data-release-notice]')`);
  stateLabels[language+'-'+theme] = new Intl.DisplayNames('en',{type:'language'}).of(language)+' · '+theme;
  await evaluate("Promise.all([...document.querySelectorAll('.cp-seven img,.cp-seven image')].map(img=>img.decode()))");
  for(const [width,height] of [[390,844],[844,390],[768,1024],[1024,768]]){
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
   await evaluate(`document.querySelector('.cp-dialog-body').scrollTop=0`);
   assert.equal(await evaluate(`document.documentElement.scrollWidth>innerWidth+1`),false);
   const overflow=await evaluate(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const body=document.querySelector('.cp-dialog-body');
    resolve(body.scrollHeight>body.clientHeight || body.scrollWidth>body.clientWidth);
   })))`);
   assert.equal(overflow,false,[language,theme,width,height].join(' '));
   const frames=[];
   const bytes=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64');
   const name=`${language}-${theme}-${width}x${height}-overview.png`;
   await writeFile(folder+'/'+name,bytes);
   frames.push({path:name,sha256:hash(bytes),scrollTop:0});
   results.push({state:language+'-'+theme,id:width+'x'+height,label:width+' × '+height,width,height,frames});
  }
  await evaluate(`document.querySelector('#cp-dialog .cp-dialog-head [data-action=close-dialog]').click()`);await wait(`!document.querySelector('#cp-dialog').open`);
 }
 assert.deepEqual(errors,[]);
 const files=['src/companion/welcome.js','src/reading/copy.js','src/companion/app.js','src/companion/release-notice.js','src/companion/release-notice.css',
   'src/companion/update-score.js','public/catalogue-previews/pdf/mutopia-75.png','public/brand/spino-7-piano.webp',...['social','midi','studio','journal'].map(id=>'public/brand/update-'+id+'.svg'),(process.env.SPINO_BROWSER_ROOT || 'dist')+'/index.html'];
 const metadata={
   runId,title:'SPino 7 · Optional sharing preview',date:runId.slice(0,10),stateLabels,languageLabel:'Five languages',
   surface:'Responsive production browser with a disposable synthetic notebook. Native review pending.',
   galleryDescription:'Choose a language and theme to see the full update screen on phones and tablets. Each image shows the first view of a synthetic upgrade from 6.3.',
   reviewHref:'README.md',fixture:'Empty notebook from first launch, preferences set per view, previous series 6.3',
   base:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
   version:JSON.parse(await readFile('package.json','utf8')).version,
   sha256:Object.fromEntries(await Promise.all(files.map(async file=>[file,hash(await readFile(file))]))),
   results,runtimeErrors:errors,
 };
 await writeFile(folder+'/capture.json',JSON.stringify(metadata,null,2));await writeGallery(folder,metadata);console.log(JSON.stringify({folder,views:results.length}));
}finally{for(const close of cleanup.reverse())await close();}
