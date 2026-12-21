// The same measurements run on the bundled app and in the responsive review.
export const settingsViews = [
  [390,844], [844,390], [320,568], [740,360],
  [768,1024], [820,1180], [1024,1366], [1024,768],
  [1080,810,true], [1180,820,true], [1180,820,false],
  [1366,1024,true], [1366,1024,false], [1440,900,true], [1536,1024,true],
];

// Keep this function self-contained so tests/browser.js can run it in the app.
export function inspectSettings(doc) {
  const panel=doc.querySelector('.rp-setup');
  if(!panel)throw Error('Settings did not open');
  const box=el=>el.getBoundingClientRect();
  const control=name=>panel.querySelector('[data-rp="'+name+'"]');
  const issues=[];
  const check=(ok,message)=>{if(!ok)issues.push(message);};
  const frame=box(panel), book=box(doc.querySelector('.rp-notebook'));
  const minus=box(control('minus')), plus=box(control('plus')), value=box(panel.querySelector('[data-tempo]'));
  const unit=box(panel.querySelector('.rp-stepper label'));
  const controls=unit.width?[minus,unit,value,plus]:[minus,value,plus];
  const gaps=controls.slice(1).map((r,i)=>Math.round(r.left-controls[i].right));
  const mid=r=>r.top+r.height/2;
  const metro=control('metro'), label=metro?.closest('label');
  check(!panel.querySelector('[data-tune],[data-variant],[data-page],[data-rp^="source:"]'),'Music, exercise or instrument picker in settings');
  check(panel.querySelectorAll('select').length===1 && panel.querySelector('select[data-aid]'),'Expected just the visual aid picker');
  for(const [dimension,options] of [['height',['size:10','size:12','size:14']],['width',['wide:0','wide:1']]]){
    const buttons=options.map(control);
    check(buttons[0].closest('[role=group]')?.getAttribute('aria-label')?.trim(),'Missing group name for '+options.join('/'));
    check(buttons.filter(button=>button.getAttribute('aria-pressed')==='true').length===1,'Expected one selection in '+options.join('/'));
    let previous=0;
    for(const button of buttons){
      const svg=button.querySelector('svg');
      const current=svg?box(svg)[dimension]:0;
      check(current>previous,button.dataset.rp+' needs a larger illustration');
      previous=current;
      check(button.getAttribute('aria-label')?.trim() && button.title.trim(),button.dataset.rp+' missing accessible name or tooltip');
      check(['true','false'].includes(button.getAttribute('aria-pressed')),button.dataset.rp+' missing selected state');
    }
  }
  check(metro?.matches('input[type=checkbox]') && label && label.innerText.trim(),'Missing labelled metronome checkbox');
  check(metro && Math.abs(mid(box(metro))-mid(value))<=4,'Metronome is not beside the tempo');
  check(gaps.every(n=>n>=0&&n<=16),'Tempo gaps '+gaps.join('/')+' px (max 16)');
  check(Math.max(Math.abs(mid(minus)-mid(value)),Math.abs(mid(plus)-mid(value)))<=2,'Tempo controls misaligned');
  // The full label toggles the native checkbox and defines its touch target.
  const elements=[...panel.querySelectorAll('button,select,input')].map(el=>el===metro&&label?label:el);
  const name=el=>el.dataset.rp||el.getAttribute('aria-label')||el.tagName;
  check(frame.width>0&&frame.left>=book.left-1&&frame.right<=book.right+1&&panel.scrollWidth<=panel.clientWidth+1,'Panel outside notebook');
  for(const [i,el] of elements.entries()){
    const r=box(el);
    check(r.width>=44&&r.height>=44,name(el)+' smaller than 44 px');
    check(r.left>=frame.left-1&&r.right<=frame.right+1&&r.top>=frame.top-1&&r.bottom<=frame.bottom+1,name(el)+' outside settings');
    if(el.tagName==='BUTTON'||el===label)check(el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1,name(el)+' clipped');
    for(const other of elements.slice(i+1)){
      const s=box(other);
      check(Math.min(r.right,s.right)-Math.max(r.left,s.left)<=1||Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)<=1,name(el)+' overlaps '+name(other));
    }
  }
  for(const picker of panel.querySelectorAll('select')){
    const title=picker.selectedOptions[0].textContent;
    const visible=picker.parentNode.querySelector('[aria-hidden=true]');
    check(visible?.innerText===title&&box(visible).width>0&&visible.scrollWidth<=visible.clientWidth+1&&visible.scrollHeight<=visible.clientHeight+1,'Unreadable selection: '+title);
  }
  const stepper=panel.querySelector('.rp-stepper');
  if(stepper)check(box(stepper).width<=205 || frame.width<320,'Tempo is stretched');
  const size=box(control('size:10')), spacing=box(control('wide:0'));
  check(Math.abs(size.top-spacing.top)<=2,'Score settings on different rows');
  const rows=[];
  for(const r of elements.map(box).sort((a,b)=>a.top-b.top)){
    if(!rows.some(y=>r.top<=y && y<=r.bottom))rows.push(mid(r));
  }
  const maxRows=frame.width>=921?1:frame.width>=580?2:3;
  check(rows.length<=maxRows,'Settings need '+rows.length+' rows (max '+maxRows+')');
  if(frame.width>=621)check(frame.height<=(frame.width>=921?235:330),'Settings too tall');
  if(doc.defaultView.innerHeight>=740&&frame.width>=621){
    check(frame.top>=book.top-1&&frame.bottom<=book.bottom+1,'Settings not fully visible');
    const paper=box(doc.querySelector('[data-paper]'));
    check(Math.min(paper.bottom,book.bottom)-Math.max(paper.top,book.top)>=Math.min(96,paper.height)-1 && paper.height>0,'No room for the first staff');
  }
  return {width:Math.round(frame.width),height:Math.round(frame.height),rows:rows.length,gaps,issues};
}

// Exercise the actual router, session card and persisted reading, never a return stub.
export async function inspectSessionReturn(doc,level=1){
  const one=selector=>doc.querySelector(selector);
  async function wait(selector){
    for(let i=0;i<300;i++){
      const target=one(selector);
      if(target&&target.getClientRects().length&&!target.disabled)return target;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('Missing visible control: '+selector);
  }
  async function click(selector){
    (await wait(selector)).click();
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  const action=name=>click('[data-rp="'+name+'"]');
  const score=()=>one('.rp-sheet svg')?.getAttribute('aria-label');
  const before=score();
  if(!before)throw Error('Missing score');
  await action('prepare');
  const tempo=Number(one('[data-tempo]').value)+4;
  await action('plus');
  if(Number(one('[data-tempo]').value)!==tempo)throw Error('Tempo unchanged');
  await action('done');
  await action('play');
  await wait('[data-rp=play].is-playing');
  await action('play');
  await wait('[data-rp=play]:not(.is-playing)');
  if(one('#rp-nav').hidden)await action('map');
  await action('session');
  await wait('.cp-page[data-view=session] [data-action=open-reader]');
  await wait('.cp-session-card [data-block-clock]');
  if(one('.rp[open]')||!one('#session-current-title').textContent.includes('Nivel '+level)||
     !one('.cp-session-card').innerText.includes('En pausa'))throw Error('Expected a paused session at level '+level);
  await click('[data-action=open-reader]');
  await wait('.rp[open] [data-paper] svg');
  if(score()!==before)throw Error('Score changed on return');
  await action('prepare');
  if(Number(one('[data-tempo]').value)!==tempo)throw Error('Tempo changed on return');
  return tempo;
}
