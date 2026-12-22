import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';
import { TARGETS } from '../src/companion/curriculum.js';
import { scalePreviewMarkup, scalePianoKeys } from '../src/companion/scale-preview.js';
import { setAppLanguage } from '../src/companion/locale.js';

test('both Blender banks show the expected eight keys, with inlaid names and degrees, on every scale',async t=>{
  const {evaluate,send,url,errors}=await openBrowser(t,{companion:true,language:'es'});
  const cases=[];
  for(const lang of ['en','es','de','ca','hu']){
    setAppLanguage(lang);
    const bank=['ca','es'].includes(lang)?'solfege':'letters';
    for (const {id} of TARGETS) {
      const file='./scale-keys/'+bank+'/'+id.replace('#','s')+'.webp';
      const markup=scalePreviewMarkup(id);
      assert.ok(markup.includes('href="'+file+'"'));
      if(lang==='es'||lang==='en')cases.push({file,keys:scalePianoKeys(id)});
    }
  }
  await send('Page.navigate',{url});
  const count=await evaluate(`(async()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1150; canvas.height=460;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    let count=0;
    for(const {file,keys} of ${JSON.stringify(cases)}){
      const image=new Image();
      image.src=file;
      await image.decode();
      if(image.naturalWidth!==canvas.width||image.naturalHeight!==canvas.height)throw Error(file);
      context.drawImage(image,0,0);
      let white=0, black=0;
      for(const key of keys){
        const x=key.black ? [27,63,115,150,185][black++%5]+(key.midi>=72?210:0) : 15+30*white++;
        const px=Math.round((x+5)*2.5);
        const [r,g,b]=context.getImageData(px,key.black?100:310,1,1).data;
        if((b-r>45)!==key.marked)throw Error(file+' wrong highlight '+key.midi);
        if(key.black){
          // A reflected white-key gap produces a dark vertical stripe across
          // the front. Average down each column to ignore the bevel gradient.
          const front=context.getImageData(px-16,268,32,9).data;
          const columns=Array.from({length:32},(_,col)=>{
            let sum=0;
            for(let row=0;row<9;row++)sum+=front[4*(row*32+col)+1];
            return sum/9;
          });
          if(Math.max(...columns)-Math.min(...columns)>8)throw Error(file+' striped front '+key.midi);
        }
        // The black key is 50px across. Keep the note name off both bevels.
        if(key.black && key.marked){
          const band=context.getImageData(px-22,212,44,32).data;
          for(let offset=0;offset<band.length;offset+=4){
            const column=(offset/4)%44;
            if((column<3 || column>=41) && band[offset]>170)throw Error(file+' label too wide '+key.midi);
          }
        }
        // High-contrast lettering must be visible in both bands of a marked key.
        for(const y of (key.black?[178,228]:[350,400])){
          const pixels=context.getImageData(px-18,y-12,36,24).data;
          let ink=0;
          for(let i=0;i<pixels.length;i+=4) if(key.black?pixels[i]>170:pixels[i+1]<110)ink++;
          if((ink>20)!==key.marked)throw Error(file+' lettering '+key.midi+' at '+y);
        }
      }
      count++;
    }
    return count;
  })()`);
  assert.equal(count,TARGETS.length*2);
  assert.deepEqual(errors,[]);
});
