import test from 'node:test';
import assert from 'node:assert/strict';
import {recordingFile,shareNativeRecording} from '../src/companion/media-share.js';

test('sharing keeps original recording bytes, safe musical filenames and audio/video MIME types',async()=>{
  for(const [type,extension] of [['audio/midi','mid'],['audio/wav','wav'],['audio/webm;codecs=opus','webm'],['video/mp4','mp4'],['audio/mp4','m4a']]){
    const blob=new Blob(['original recording bytes'],{type}),record={title:'Prélude / étude: 🎹',createdAt:'2026-10-18T12:00:00Z',blob};
    const file=recordingFile(record);assert.equal(file.name,'Prélude - étude- 🎹 · 2026-10-18.'+extension);assert.equal(file.type,type.split(';')[0]);assert.deepEqual(await file.arrayBuffer(),await blob.arrayBuffer());assert.equal(record.title,'Prélude / étude: 🎹');
  }
});
test('native sharing transfers bounded sequential chunks before opening the system chooser',async()=>{
  const bytes=new Uint8Array(600003).map((_,i)=>i%251),file=new File([bytes],'take.webm',{type:'audio/webm'}),chunks=[];let opened=false;
  const plugin={begin:async value=>{assert.equal(value.size,file.size);assert.equal(value.mimeType,'audio/webm');return{token:'synthetic'};},writeChunk:async({offset,base64})=>{const part=Buffer.from(base64,'base64');assert.ok(part.length<=256*1024);assert.equal(offset,chunks.reduce((n,b)=>n+b.length,0));chunks.push(part);},share:async value=>{opened=true;assert.equal(value.token,'synthetic');assert.deepEqual(Buffer.concat(chunks),Buffer.from(bytes));return{cancelled:true};},abort:async()=>assert.fail('Successful preparation must remain available for the receiver')};
  const result=await shareNativeRecording(file,plugin,{title:'Take',dialogTitle:'Share recording'});assert.equal(opened,true);assert.equal(result.cancelled,true);assert.equal(chunks.length,3);
});
test('interrupted preparation releases its temporary copy without opening sharing',async()=>{
  let aborted=false;
  const plugin={begin:async()=>({token:'partial'}),writeChunk:async()=>{throw Error('Storage full');},abort:async value=>{assert.equal(value.token,'partial');aborted=true;},share:async()=>assert.fail('Partial files cannot be shared')};
  await assert.rejects(shareNativeRecording(new File(['take'],'take.webm',{type:'video/webm'}),plugin,{}),/Storage full/);assert.equal(aborted,true);
});

test('saving a ZIP uses a document destination after all chunks, without opening sharing',async()=>{
 const {saveNativeFile}=await import('../src/companion/media-share.js');
 const bytes=new Uint8Array(700003).map((_,i)=>i%251),parts=[];
 const plugin={begin:async()=>({token:'zip'}),writeChunk:async({base64})=>parts.push(Buffer.from(base64,'base64')),save:async({token})=>{assert.equal(token,'zip');assert.deepEqual(Buffer.concat(parts),Buffer.from(bytes));return {saved:true,bytes:bytes.length};},share:async()=>assert.fail('ZIP save must not open Android sharing')};
 assert.deepEqual(await saveNativeFile(new File([bytes],'SPino.zip',{type:'application/zip'}),plugin),{saved:true,bytes:bytes.length});
});
test('cancelled document save returns cancellation and provider failure releases the staged ZIP',async()=>{
 const {saveNativeFile}=await import('../src/companion/media-share.js');let aborted=0;
 const plugin={begin:async()=>({token:'zip'}),writeChunk:async()=>{},save:async()=>({cancelled:true}),abort:async()=>aborted++};
 assert.deepEqual(await saveNativeFile(new File(['zip'],'SPino.zip',{type:'application/zip'}),plugin),{cancelled:true});assert.equal(aborted,0);
 plugin.save=async()=>{throw Error('Provider unavailable');};await assert.rejects(saveNativeFile(new File(['zip'],'SPino.zip',{type:'application/zip'}),plugin),/Provider unavailable/);assert.equal(aborted,1);
});

test('native staging cancels safely and waits before presenting the chooser',async()=>{
 const controller=new AbortController();let discarded=false,presented=false;
 const plugin={begin:async()=>({token:'staged'}),writeChunk:async()=>{controller.abort();},abort:async()=>{discarded=true;},share:async()=>{presented=true;}};
 await assert.rejects(shareNativeRecording(new File(['file'],'take.webm',{type:'video/webm'}),plugin,{signal:controller.signal}),{name:'AbortError'});
 assert.equal(discarded,true);assert.equal(presented,false);
 let resume;const ready=new Promise(resolve=>{resume=resolve;});plugin.writeChunk=async()=>{};plugin.abort=async()=>{};
 const pending=shareNativeRecording(new File(['file'],'take.webm',{type:'video/webm'}),plugin,{beforeShare:()=>ready});
 await new Promise(resolve=>setTimeout(resolve,5));assert.equal(presented,false);resume();await pending;assert.equal(presented,true);
});

test('sharing a cached native video skips bridge chunks and preserves the chooser sequence',async()=>{
  const file=new File(['native bytes'],'take.mp4',{type:'video/mp4'});
  const calls=[];
  const plugin={
    begin:async request=>{
      assert.equal(request.nativeVideoToken,'cached-video');
      assert.equal(request.size,file.size);
      return {token:'native-link',ready:true};
    },
    writeChunk:async()=>assert.fail('Cached native files must not cross the bridge'),
    share:async ({token})=>{assert.equal(token,'native-link');calls.push('share');return {launched:true};},
    abort:async()=>assert.fail('Successful sharing must retain its file for the receiver')
  };
  await shareNativeRecording(file,plugin,{
    nativeToken:'cached-video',
    onProgress:(sent,total)=>assert.deepEqual([sent,total],[file.size,file.size]),
    beforeShare:async()=>calls.push('visible')
  });
  assert.deepEqual(calls,['visible','share']);
});
