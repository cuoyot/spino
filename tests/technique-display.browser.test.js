import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';

async function startTechnique(t,{width=820,height=1180,mode='piano',wait=false,midi=false,target='C-major',bpm=157,hand='both'}={}) {
  const {send,evaluate,url,errors}=await openBrowser(t,{companion:true,language:'es',manualPracticeMode:true});
  const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
  await size(width,height);
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.tracks=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      tracks.push({source:this,at:args[0]});
      return start.apply(this,args);
    };
    window.find=s=>document.querySelector(s);
    window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.until=async fn=>{
      for(let i=0;i<500;i++){if(fn())return true;await sleep(20);}
      throw Error(String(fn));
    };
    window.click=async s=>{await until(()=>find(s));find(s).click();};
    window.choose=(name,value)=>{
      const el=find('[name="'+name+'"]');
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    };
    window.setScale=(name,value)=>{
      const el=find('[data-scale-setting="'+name+'"]');
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    };
    window.setView=(action)=>find('[data-technique="'+action+'"]').click();
    window.beat=()=>{const {timed,settings}=__sr;return ((timed.suspendedAt??timed.now())-timed.t0)*settings.bpm/60000};
  `});
  await send('Page.navigate',{url});
  await evaluate(`(async()=>{
    await click('.cp-nav [data-action=practice]');
    if(${midi}) __sr.midi.simulateDevices(['USB test']);
    await click('[data-action=prepare][data-id=technique]');
    await click('[data-action=prepare-mode][data-id=${mode}]');
    if(find('[name=include-warmup]')?.checked) find('[name=include-warmup]').click();
    document.documentElement.dataset.theme='dark';
    choose('target-0','${target}');
    const staff=find('#prepare-form .cp-scale-staff');
    window.preparation=[find('#prepare-form .cp-scale-preview h3').textContent,getComputedStyle(staff).backgroundColor,
      getComputedStyle(staff.querySelector('ellipse')).fill,getComputedStyle(staff.querySelector('path')).stroke];
    if(find('#prepare-form [name^=scalePattern],.cp-technique-fields + .cp-details,#prepare-form [name=presentation-0],#prepare-form [name=passage-0],#prepare-form [name=level-0],#prepare-form [name=figures-0]'))throw Error('Unexpected technique option');
    if(${wait}) choose('timing-0','wait');
    else choose('bpm-0','${bpm}');
    if('${mode}'==='piano') choose('hand-0','${hand}');
    find('#prepare-form').requestSubmit();
    await until(()=>find('[data-action=open-reader]'));
  })()`);
  // User activation is required to start the audio clock in Chromium.
  const point=await evaluate(`(async()=>{
    const button=find('[data-action=open-reader]');
    button.scrollIntoView({block:'center',behavior:'instant'});
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const r=button.getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2};
  })()`);
  for (const type of ['mousePressed','mouseReleased'])
    await send('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...point});
  await evaluate('until(()=>__sr.waiting || __sr.timed)');
  return {evaluate,errors,size,click:selector=>evaluate('click('+JSON.stringify(selector)+')')};
}

test('two-hand technique reflows a paused page, preserving position, BPM and orientation preferences',async t=>{
  const {evaluate,size,errors,click}=await startTechnique(t);
  await click('[data-managed=options]');
  const check=await evaluate(`(()=>{
    const {line}=__sr;
    const before=beat(), first=line.notes[0], count=line.notes.length;
    const sizes=[10,12,14].map(n=>{setView('size:'+n);return __sr.layout.zoom;});
    const step=()=>__sr.layout.xAtBeat(1)-__sr.layout.xAtBeat(0);
    const normal=step();
    setView('wide:1');
    return {sizes,normal,wide:step(),bpm:__sr.settings.bpm,frozen:beat()===before,
      stable:line===__sr.line && line.notes[0]===first && line.notes.length>=count,
      hands:line.notes.slice(0,2).map(n=>n.clef),reading:localStorage.getItem('spino.reading.layout.portrait')};
  })()`);
  assert.deepEqual(check.sizes,[1,1.2,1.4]);
  assert.ok(check.wide>check.normal && check.frozen && check.stable);
  assert.equal(check.bpm,157);
  assert.deepEqual(check.hands,['treble','bass']);
  assert.equal(check.reading,null);
  await size(1180,820);
  await evaluate("until(()=>find('[data-technique=\"wide:0\"]').ariaPressed==='true' && __sr.layout.zoom===1.2)");
  await evaluate("setView('size:10')");
  await size(820,1180);
  await evaluate("until(()=>find('[data-technique=\"wide:1\"]').ariaPressed==='true' && __sr.layout.zoom===1.4)");
  await click('[data-managed=return]');
  await click('[data-action=open-reader]');
  await evaluate("until(()=>__sr.timed && __sr.timed.suspendedAt==null)");
  assert.deepEqual(await evaluate('[__sr.settings.bpm,__sr.layout.zoom]'),[157,1.4]);
  assert.deepEqual(errors,[]);
});

test('scrolling technique uses one continuous pulse and tracks audible time through a delayed frame',async t=>{
  const {evaluate,errors,click}=await startTechnique(t,{mode:'mobile',width:844,height:390});
  await click('[data-managed=options]');
  const fit=await evaluate(`(()=>{
    const sizes=[10,12,14].map(n=>{setView('size:'+n);return __sr.layout.zoom});
    const step=()=>__sr.layout.xOf(1)-__sr.layout.xOf(0);
    const normal=step(); setView('wide:1');
    return {sizes,ratio:step()/normal,box:find('.managed-practice-widget .pdf-panel').getBoundingClientRect().toJSON()};
  })()`);
  assert.ok(fit.sizes[0]<fit.sizes[1] && fit.sizes[1]<fit.sizes[2]);
  assert.ok(Math.abs(fit.ratio-1.36)<.001 && fit.box.top>=0 && fit.box.bottom<=390);
  await click('[data-managed=timer]');
  const metrics=await evaluate(`(async()=>{
    await until(()=>beat()>0);
    const track=tracks.at(-1), src=track.source, n=tracks.length;
    const before=beat(), deadline=performance.now()+850;
    while(performance.now()<deadline){}
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const {layout}=__sr;
    const delta=beat()-before, x=new DOMMatrix(layout.strip.style.transform).m41;
    const expected=layout.readX-layout.xOf(beat());
    return {delta,error:Math.abs(expected-x),loop:src.loop,same:n===tracks.length,
      duration:src.buffer.duration/src.playbackRate.value,hidden:find('.managed-practice-widget .pdf-panel').hidden};
  })()`);
  assert.ok(metrics.hidden && metrics.loop && metrics.same && metrics.delta>2);
  assert.ok(metrics.error<10,JSON.stringify(metrics));
  assert.ok(Math.abs(metrics.duration-240/157)<.00001);
  assert.deepEqual(errors,[]);
});

test('Technique can mute the count-in or hide the entire metronome without losing position',async t=>{
  const {evaluate,errors,click}=await startTechnique(t,{hand:'right',bpm:90});
  await click('[data-managed=options]');
  const controls=()=>evaluate(`['metronome','sound'].map(id=>{
    const el=find('[data-managed="'+id+'"]');
    return [el.type,el.checked,el.disabled,el.checkVisibility()];
  })`);
  const enabled=['checkbox',true,false,true];
  assert.deepEqual(await controls(),[enabled,enabled]);
  const initial=await evaluate('tracks.length');
  assert.ok(initial>0);
  await evaluate(`window.visible=s=>!!find(s)?.checkVisibility({opacityProperty:true,visibilityProperty:true});
    window.cues=()=>['#staff .beat-track .beat-cell','#staff .beat-highlight','#count-in'].map(visible);
    setScale('aid','fingers')`);
  await click('[data-managed=sound]');
  await click('[data-managed=timer]');
  await evaluate('until(()=>visible("#count-in"))');
  assert.deepEqual(await evaluate('cues()'),[true,false,true]);
  assert.equal(await evaluate('tracks.length'),initial,'Silent count-in creates no click track');

  await click('[data-managed=options]');
  await click('[data-managed=sound]');
  const countPosition=await evaluate('[beat(),__sr.line.idx]');
  assert.ok(countPosition[0]<0);
  await click('[data-managed=metronome]');
  assert.ok(await evaluate(`find('[data-managed=sound]').disabled`));
  assert.deepEqual(await evaluate('[beat(),__sr.line.idx]'),countPosition);
  await click('[data-managed=timer]');
  assert.ok(await evaluate('beat()>=0 && __sr.line.idx===0'),'Resume skips the remaining count-in and starts on the first note');
  assert.deepEqual(await evaluate('cues()'),[false,false,false]);
  await evaluate('until(()=>beat()>1.2)');
  assert.deepEqual(await evaluate('cues()'),[false,false,false]);
  assert.equal(await evaluate('tracks.length'),initial);

  await click('[data-managed=options]');
  await click('[data-managed=return]');
  await click('[data-action=open-reader]');
  await evaluate("until(()=>__sr.timed && __sr.timed.suspendedAt==null)");
  await click('[data-managed=options]');
  assert.deepEqual(await controls(),[['checkbox',false,false,true],['checkbox',false,true,true]]);
  assert.deepEqual(await evaluate('cues()'),[false,false,false]);
  assert.equal(await evaluate('tracks.length'),initial);
  const position=()=>evaluate('[beat(),__sr.line.idx,__sr.settings.bpm]');
  const paused=await position();
  assert.ok(paused[1]>0 && paused[2]===90);
  await click('[data-managed=metronome]');
  assert.deepEqual(await controls(),[enabled,enabled]);
  assert.deepEqual(await position(),paused);
  await click('[data-managed=timer]');
  await evaluate('until(()=>visible("#staff .beat-highlight"))');
  assert.deepEqual(await evaluate('cues()'),[true,true,false]);
  assert.equal(await evaluate('tracks.length'),initial+1);
  assert.ok(await evaluate(`visible('#staff .vf-annotation text') && !visible('#read-window') &&
    (!visible('#staff .st-current .note-feedback') || getComputedStyle(find('#staff .st-current .note-feedback')).stroke==='none')`));
  assert.deepEqual(errors,[]);
});

test('untimed technique plays the sampled piano and preserves the note during layout changes',async t=>{
  const {evaluate,click,errors}=await startTechnique(t,{mode:'mobile',wait:true});
  const result=await evaluate(`(async()=>{
    await sleep(350);
    const {line}=__sr;
    for(let i=0;i<6;i++){
      const key=find('#piano [data-midi="'+line.notes[line.idx].midi+'"]');
      key.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:i+1}));
      if(line.idx!==i+1)throw Error('Delayed attack');
      key.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:i+1}));
    }
    await click('[data-managed=options]');
    const note=line.notes[line.idx];
    setView('size:14');setView('wide:1');
    const marker=find('#staff .beat-highlight').getBoundingClientRect();
    const x=marker.left+marker.width/2-find('#staff').getBoundingClientRect().left;
    return {idx:line.idx,same:note===__sr.line.notes[__sr.line.idx],paused:__sr.waiting.paused,
      delta:Math.abs(x-__sr.layout.xOfNote(line.idx)),samples:tracks.filter(t=>!t.source.loop&&t.source.buffer.duration>1).length,
      tempo:find('.managed-tempo').hidden};
  })()`);
  assert.equal(result.idx,6);
  assert.equal(result.samples,6);
  assert.ok(result.same && result.paused && result.delta<1 && result.tempo,JSON.stringify(result));
  assert.equal(await evaluate(`[...document.querySelectorAll('[data-managed=metronome],[data-managed=sound]')].some(el=>el.checkVisibility())`),false);
  await click('[data-managed=timer]');
  assert.equal(await evaluate('__sr.waiting.paused'),false);
  assert.deepEqual(errors,[]);
});

test('dark preparation and the in-practice reference use black on white and the engraved keyboard for the selected scale',async t=>{
  const {evaluate,errors,click}=await startTechnique(t,{mode:'mobile',wait:true,width:390,height:844,target:'G#-harmonic'});
  const result=await evaluate(`(async()=>{
    document.documentElement.dataset.theme='dark';
    const {line}=__sr, first=line.notes[0];
    const button=find('#key-scale'), box=button.getBoundingClientRect();
    const visible=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===button;
    button.click();
    await until(()=>find('#cp-dialog[open] .cp-scale-piano'));
    const img=find('#cp-dialog .cp-scale-piano image');
    const keyboard=new Image();keyboard.src=img.getAttribute('href');await keyboard.decode();
    const frame=img.closest('.cp-scale-window').getBoundingClientRect();
    const complete=[...find('#cp-dialog').querySelectorAll('[data-marked=true] rect')].every(el=>{
      const r=el.getBoundingClientRect();return r.left>=frame.left-1 && r.right<=frame.right+1;
    });
    const paper=find('#cp-dialog .cp-scale-staff');
    const colours=[getComputedStyle(paper).backgroundColor,getComputedStyle(paper.querySelector('path')).stroke,
      getComputedStyle(paper.querySelector('ellipse')).fill,getComputedStyle(paper.querySelector('text')).fill];
    const marked=[...find('#cp-dialog').querySelectorAll('[data-marked=true]')].map(e=>+e.dataset.scaleKey).sort((a,b)=>a-b);
    await click('#cp-dialog [data-action=close-dialog]');
    return {heading:find('#key-name').textContent,visible,colours,marked,complete,src:img.getAttribute('href'),width:keyboard.naturalWidth,
      stable:__sr.waiting.paused && __sr.line.notes[0]===first};
  })()`);
  assert.deepEqual(await evaluate('preparation'),['Sol♯ menor armónica','rgb(255, 255, 255)','rgb(0, 0, 0)','rgb(0, 0, 0)']);
  assert.equal(result.heading,'Segundas · 1/4 · Sol♯ menor armónica');
  assert.ok(result.visible && result.stable);
  assert.deepEqual(result.colours,['rgb(255, 255, 255)',...Array(3).fill('rgb(0, 0, 0)')]);
  assert.deepEqual(result.marked,[68,70,71,73,75,76,79,80]);
  assert.ok(result.complete);
  assert.equal(result.src,'./scale-keys/solfege/Gs-harmonic.webp');
  assert.equal(result.width,1150);
  await click('[data-managed=timer]');
  assert.equal(await evaluate('__sr.waiting.paused'),false);
  assert.deepEqual(errors,[]);
});

test('changing aids keeps the current interval, answers and position on return',async t=>{
  const {evaluate,errors,click}=await startTechnique(t,{mode:'mobile',wait:true});
  const result=await evaluate(`(async()=>{
    const {line}=__sr;
    window.tapNote=i=>{
      const key=find('#piano [data-midi="'+line.notes[line.idx].midi+'"]');
      for(const type of ['pointerdown','pointerup'])key.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:i+1}));
    };
    for(let i=0;i<64;i++) tapNote(i);
    const old=line.notes.slice(0,5);
    if(![...document.querySelectorAll('.technique-change')].some(el=>el.textContent==='Terceras'))throw Error('Missing change at bar 17');
    await click('[data-managed=options]');
    if(find('[data-scale-setting=pattern],[data-scale-setting=presentation]'))throw Error('Unexpected self-paced setting');
    const hints={};
    for (const aid of ['none','fingers','pulse','startNote','focus','intervals','names']){
      setScale('aid',aid);
      hints[aid]=[...document.querySelectorAll('#staff text')].map(e=>e.textContent);
    }
    return {idx:line.idx,stable:old.every((n,i)=>n===line.notes[i] && line.states[i]==='correct'),
      next:line.notes.slice(64,72).map(n=>n.degree),heading:find('#key-name').textContent,hints};
  })()`);
  assert.equal(result.idx,64);
  assert.ok(result.stable);
  assert.deepEqual(result.next,[0,2,1,3,2,4,3,5]);
  assert.equal(result.heading,'Terceras · 1/4 · Do mayor');
  const h=result.hints;
  assert.ok(h.names.includes('Do') && h.intervals.includes('↑3') && h.fingers.includes('5') && h.pulse.includes('4'));
  assert.ok(h.startNote.length>h.none.length && h.startNote.length<h.names.length && h.focus.length>h.none.length);
  await click('[data-managed=return]');
  await click('[data-action=open-reader]');
  await click('[data-managed=options]');
  assert.deepEqual(await evaluate(`[__sr.line.idx,find('[data-scale-setting=aid]').value,find('#key-name').textContent]`),[64,'names','Terceras · 1/4 · Do mayor']);
  assert.deepEqual(errors,[]);
});

test('alternating patterns change the heading at the first note of each phrase, across page turns',async t=>{
  const {evaluate,errors}=await startTechnique(t,{mode:'mobile',wait:true,width:390,height:844});
  const result=await evaluate(`(()=>{
    const {line}=__sr,titles=[];
    for(let i=0;i<=384;i++){
      const title=find('#key-name').textContent;
      if(titles.at(-1)?.[1]!==title)titles.push([i,title]);
      const n=line.notes[line.idx],key=find('#piano [data-midi="'+n.midi+'"]');
      for(const type of ['pointerdown','pointerup'])key.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:i+1}));
      if(line.idx!==i+1)throw Error('Failed to advance at '+i);
    }
    return titles;
  })()`);
  const expected=[];
  let beat=0;
  for(const [name,beats] of [['Segundas',16],['Terceras',24],['Cuartas',20],['Quintas',16],['Sextas',12],['Arpegios',8]]){
    for(let run=1;run<=4;run++){
      expected.push([beat,name+' · '+run+'/4 · Do mayor']);
      beat+=beats;
    }
  }
  expected.push([384,'Segundas · 1/4 · Do mayor']);
  assert.deepEqual(result,expected);
  assert.deepEqual(errors,[]);
});

test('MIDI grades both hands on the same beat and freezes while consulting the reference',async t=>{
  const {evaluate,errors}=await startTechnique(t,{midi:true});
  const check=await evaluate(`(async()=>{
    const {line,midi}=__sr;
    await until(()=>beat()>=0);
    for(const n of line.notes.slice(0,2)) {midi.simulateNote(n.midi);midi.simulateNote(n.midi,false);}
    const feedback=[...document.querySelectorAll('#staff .st-correct .note-feedback')].filter(el=>el.checkVisibility() && getComputedStyle(el).stroke!=='none').length;
    await click('#key-scale');
    const frozen=beat();
    await sleep(450);
    return {feedback,status:line.states.slice(0,2),degrees:line.notes.slice(0,4).map(n=>n.degree),same:frozen===beat(),mode:document.body.dataset.context};
  })()`);
  assert.equal(check.mode,'midi');
  assert.deepEqual(check.status,['correct','correct']);
  assert.equal(check.feedback,2);
  assert.deepEqual(check.degrees,[0,0,1,1]);
  assert.ok(check.same);
  assert.deepEqual(errors,[]);
});

test('timed score switches between page and scroll without restarting the automatic sequence',async t=>{
  const {evaluate,errors,click}=await startTechnique(t);
  await click('[data-managed=options]');
  const check=await evaluate(`(()=>{
    const {line}=__sr, pos=beat(), first=line.notes[0];
    const views=['scroll','page','auto'].map(view=>{
      setScale('presentation',view);
      return [!!__sr.layout.page,beat()===pos,line===__sr.line && first===line.notes[0]];
    });
    return {views,pattern:!!find('[data-scale-setting=pattern]')};
  })()`);
  assert.deepEqual(check,{views:[[false,true,true],[true,true,true],[true,true,true]],pattern:false});
  assert.deepEqual(errors,[]);
});

test('A natural minor at 60 BPM holds one rectangle per audible beat, including across delayed frames', async t=>{
  const {evaluate,errors,click}=await startTechnique(t,{target:'A-natural',bpm:60,hand:'right'});
  const data=await evaluate(`(async()=>{
    const marker=find('#staff .beat-highlight');
    const cells=[...document.querySelectorAll('#staff .beat-cell')];
    const current=()=>{
      const active=marker.getBoundingClientRect();
      if(getComputedStyle(marker).opacity==='0')return -1;
      return cells.findIndex(cell=>{
        const r=cell.getBoundingClientRect();
        return Math.abs(r.left-active.left)<1 && Math.abs(r.right-active.right)<1 &&
          r.top>active.top && r.bottom<active.bottom;
      });
    };
    const intro=current();
    await until(()=>beat()>=.62);
    const firstNote=__sr.line.idx;
    const frame=requestAnimationFrame.bind(window);
    const next=()=>new Promise(frame);
    const samples=[];
    // Keep measuring the painted score while withholding the app's callbacks.
    const original=requestAnimationFrame;
    window.requestAnimationFrame=fn=>frame(function hold(now){
      if(beat()<2.3)frame(hold);
      else fn(now);
    });
    try {
      while(beat()<2.35) {
        await next();
        const pos=beat();
        if(Math.abs(pos-Math.round(pos))>.09)samples.push([Math.floor(pos),current()]);
      }
    } finally {window.requestAnimationFrame=original}
    const {layout}=__sr;
    return {intro,firstNote,samples,beats:layout.endBeat-layout.startBeat,total:cells.length,
      strong:cells.map((c,i)=>c.dataset.beat==='1'?i:null).filter(n=>n!=null)};
  })()`);
  assert.equal(data.intro,-1);
  assert.equal(data.firstNote,0);
  assert.equal(data.total,data.beats);
  assert.deepEqual(data.strong,Array.from({length:data.beats/4},(_,i)=>4*i));
  assert.deepEqual([...new Set(data.samples.map(([beat])=>beat))],[0,1,2]);
  assert.ok(data.samples.every(([beat,index])=>beat===index),JSON.stringify(data.samples));
  await click('[data-managed=options]');
  const frozen=await evaluate(`(async()=>{
    const marker=find('#staff .beat-highlight'), rect=marker.getBoundingClientRect();
    await sleep(1150);
    return !marker.getAnimations().length && marker.getBoundingClientRect().left===rect.left;
  })()`);
  assert.ok(frozen);
  await click('[data-managed=faster]');
  await click('[data-managed=timer]');
  await evaluate("until(()=>beat()>3.15)");
  assert.ok(await evaluate(`(()=>{
    const marker=find('#staff .beat-highlight'), cells=document.querySelectorAll('#staff .beat-cell');
    const active=marker.getBoundingClientRect();
    return __sr.settings.bpm>60 && marker.getAnimations().length===1 &&
      Math.abs(cells[Math.floor(beat())].getBoundingClientRect().left-active.left)<1;
  })()`));
  assert.deepEqual(errors,[]);
});
