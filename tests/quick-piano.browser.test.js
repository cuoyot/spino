import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

async function quick(t, width, height, {muted=false, delaySamples=false}={}) {
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es'});
  await send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    if (${muted}) localStorage.setItem('sr.settings',JSON.stringify({soundMode:'off'}));
    if (${delaySamples}) {
      const gate=new Promise(resolve=>{window.releaseSamples=resolve;});
      window.decoded=0;
      const decode=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=async function(...args){
        await gate;
        const buffer=await decode.apply(this,args);
        window.decoded++;
        return buffer;
      };
      window.tones=0;
      const tone=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(...args){
        window.tones++;
        return tone.apply(this,args);
      };
    }
    window.voices=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      voices.push(this);
      return start.apply(this,args);
    };
    window.find=s=>document.querySelector(s);
    window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.until=async fn=>{
      for(let i=0;i<500;i++){if(fn())return true;await sleep(20);}
      throw Error(String(fn));
    };
    window.hit=(type,id,midi=__sr.line.notes[__sr.line.idx].midi)=>{
      const key=find('#piano [data-midi="'+midi+'"]');
      if(!key)throw Error('Missing key '+midi);
      key.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id}));
    };
    window.tap=async(id=1)=>{
      hit('pointerdown',id);
      await sleep(12);
      hit('pointerup',id);
    };
  `});
  await send('Page.navigate',{url});
  const click=selector=>evaluate(`(async()=>{
    await until(()=>find('${selector}'));
    find('${selector}').click();
  })()`);
  await click('.cp-nav [data-action=practice]');
  await click('.cp-practice-options [data-action=quick-practice]');
  await evaluate("until(()=>window.__sr?.waiting && !__sr.waiting.paused && __sr.layout?.page)");
  return {send,evaluate,click,errors};
}

test('a short tap sounds immediately while the piano sample is loading and never replays',async t=>{
  const {evaluate,errors}=await quick(t,390,844,{delaySamples:true});
  const result=await evaluate(`(async()=>{
    const before=tones;
    hit('pointerdown',1);
    const immediate=tones>before;
    hit('pointerup',1);
    releaseSamples();
    await until(()=>decoded>0);
    await sleep(100);
    return {immediate,late:voices.length,answered:__sr.line.idx};
  })()`);
  assert.deepEqual(result,{immediate:true,late:0,answered:1});
  assert.deepEqual(errors,[]);
});

test('quick practice follows overlapping taps, turns the page and saves the displayed score', {timeout:30000}, async t=>{
  const {evaluate,click,errors}=await quick(t,820,1180);
  const result=await evaluate(`(async()=>{
    await sleep(350);
    const {line,layout}=__sr;
    const first=find('#staff svg');
    hit('pointerdown',1);
    const immediate=line.idx;
    const moving=find('#staff .beat-highlight').getAnimations().length;
    hit('pointerdown',2);
    const legato=line.idx;
    await until(()=>voices.length===2);
    hit('pointerup',1);
    hit('pointerup',2);
    await sleep(200);
    const head=find('#staff .beat-highlight').getBoundingClientRect();
    const error=head.left+head.width/2-find('#staff').getBoundingClientRect().left-layout.xOfNote(line.idx);
    const stable=first===find('#staff svg');
    let turns=0;
    while(line.idx<layout.to){
      const index=line.idx, row=layout.systemOf(line.onsets[index]);
      await tap();
      if(line.idx!==index+1)throw Error('Skipped or delayed note '+index);
      if(layout!==__sr.layout || layout.systemOf(line.onsets[line.idx])!==row){
        if(find('#staff .beat-highlight').getAnimations().length)throw Error('Glide across systems');
        turns++;
      }
    }
    await sleep(190);
    const score=Number(find('#practice-quick-score').textContent);
    return {immediate,legato,moving,error,stable,turns,score,
      count:layout.to,answered:line.idx,page:line.pageStart,end:layout.endBeat,
      samples:voices.filter(v=>v.buffer?.duration>1 && v.buffer.getChannelData(0).some(x=>Math.abs(x)>.01)).length,
      heading:find('#practice-floating-heading').textContent};
  })()`);
  assert.equal(result.immediate,1);
  assert.equal(result.legato,2);
  assert.equal(result.moving,0);
  assert.ok(Math.abs(result.error)<1);
  assert.ok(result.stable && result.turns>1);
  assert.equal(result.count,result.answered);
  assert.equal(result.samples,result.count);
  assert.equal(result.page,result.end);
  assert.ok(result.score>0 && result.heading.includes(String(result.score)));
  await click('[data-managed=stop]');
  await evaluate("until(()=>find('#cp-dialog[open] .quick-exit'))");
  assert.deepEqual(await evaluate("[...find('#cp-dialog').querySelectorAll('button')].map(b=>b.textContent)"),['Cerrar','Terminar y ver puntuación','Continuar más tarde']);
  await click('#cp-dialog [data-action=close-dialog]');
  await evaluate("until(()=>!__sr.waiting.paused)");
  assert.equal(await evaluate('__sr.line.idx'),result.count);
  await click('#practice-return');
  await click('[data-action=quick-finish]');
  await evaluate("until(()=>find('#cp-dialog[open] .quick-result-score'))");
  assert.equal(await evaluate("Number(find('.quick-result-score').textContent)"),result.score);
  assert.deepEqual(await evaluate("[...find('#cp-dialog').querySelectorAll('button')].map(b=>b.textContent)"),['Cerrar']);
  await click('#cp-dialog [data-action=close-dialog]');
  assert.equal(await evaluate("find('#cp-dialog').open"),false);
  assert.deepEqual(errors,[]);
});

test('quick practice respects mute, reduced motion and a paused exit',async t=>{
  const {send,evaluate,click,errors}=await quick(t,844,390,{muted:true});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate('tap()');
  assert.equal(await evaluate("find('#staff .beat-highlight').getAnimations().length"),0);
  await evaluate(`(async()=>{
    const wrong=[...document.querySelectorAll('#piano .key[data-midi]')].find(k=>+k.dataset.midi!==__sr.line.notes[1].midi);
    hit('pointerdown',3,+wrong.dataset.midi);
    hit('pointerup',3,+wrong.dataset.midi);
    await sleep(200);
  })()`);
  assert.deepEqual(await evaluate("[__sr.line.idx,Number(find('#s-wrong').textContent),voices.length]"),[1,1,0]);
  await click('[data-managed=timer]');
  await click('[data-managed=stop]');
  await click('#cp-dialog[open] [data-action=close-dialog]');
  await evaluate('sleep(100)');
  assert.equal(await evaluate('__sr.waiting.paused'),true);
  await click('#practice-return');
  await click('[data-action=quick-later]');
  await click('[data-action=resume-session]');
  await click('[data-action=open-reader]');
  await evaluate("until(()=>!__sr.waiting.paused)");
  assert.equal(await evaluate('__sr.line.idx'),1);
  assert.deepEqual(errors,[]);
});

test('a fast correction never awards the next note for an earlier wrong key',async t=>{
  const {evaluate,errors}=await quick(t,390,844);
  const result=await evaluate(`(async()=>{
    await sleep(350);
    const {line}=__sr;
    while(line.idx<10 && line.notes[line.idx].midi===line.notes[line.idx+1].midi)await tap();
    const before=line.idx, wrong=line.notes[before+1].midi;
    if(wrong===line.notes[before].midi)throw Error('Missing pitch change');
    hit('pointerdown',1,wrong);
    hit('pointerup',1,wrong);
    hit('pointerdown',2);
    hit('pointerup',2);
    await sleep(220);
    return [line.idx-before,Number(find('#s-wrong').textContent),voices.length-before];
  })()`);
  assert.deepEqual(result,[1,1,1]);
  assert.deepEqual(errors,[]);
});
