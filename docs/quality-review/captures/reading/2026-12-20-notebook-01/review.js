const frame=document.querySelector('iframe');
const sizes=[[390,844],[844,390],[768,1024],[1180,820],[320,568],[740,360],[1024,768],[820,1180],[1024,1366],[1366,1024],[1440,900]];
const report=document.querySelector('#report');
let current=sizes[3],theme='dark';
function resize([width,height]){
  current=[width,height];
  const scale=Math.min(1,innerWidth/width,(innerHeight-frame.parentElement.getBoundingClientRect().top-2)/height);
  frame.width=width;frame.height=height;
  frame.style.transform='scale('+scale+')';
  frame.parentElement.style.width=Math.floor(width*scale)+'px';
  frame.parentElement.style.height=Math.floor(height*scale)+'px';
}
for(const size of sizes){
  const button=document.createElement('button');
  button.textContent=size.join('×');button.onclick=()=>resize(size);
  document.querySelector('header').append(button);
}
function log(line){report.innerText+=line+'\n';report.scrollTop=report.scrollHeight;resize(current);}
const doc=()=>frame.contentDocument;
const $=s=>doc().querySelector(s);
const el=name=>$('[data-rp="'+name+'"]');
const verify=(ok,msg)=>{if(!ok)throw Error(msg);};
function load(lang=document.querySelector('#lang').value,test=false){
  return new Promise(resolve=>{
    frame.onload=()=>resolve(frame.contentWindow.journey);
    frame.src='./index.html?theme='+theme+'&lang='+lang+(test?'&test':'');
  });
}
window.onresize=()=>resize(current);
document.querySelector('#theme').onclick=()=>{theme=theme==='dark'?'light':'dark';doc().documentElement.dataset.theme=theme;};
document.querySelector('#lang').onchange=()=>load();
resize(current);
load();
async function journey(lang,wideCheck){
  const j=await load(lang,true);
  verify(j,'Module failed');
  const shell=$('.rp-notebook');
  const click=async name=>{
    const button=el(name);
    verify(button&&!button.disabled,'Missing or disabled '+name);
    button.click();await j.frame();
  };
  const showMenu=async()=>{if($('#rp-nav').hidden)await click('map');};
  const closeMenu=async()=>{if(!$('#rp-nav').hidden)await click('closeMenu');};
  const check=state=>verify($('.rp').dataset.screen===state,'Expected '+state+', got '+$('.rp').dataset.screen);
  const fit=()=>{
    for(const node of [shell,$('.rp-header'),$('.rp-controls'),$('.rp-frame'),$('.rp-strip'),$('.rp-nav-body')]){
      if(node?.clientWidth)verify(node.scrollWidth<=node.clientWidth+1,'Overflow '+node.className+' '+node.clientWidth+' / '+node.scrollWidth+' '+current);
    }
    verify(shell===$('.rp-notebook')&&!$('.rp [role=alert]'),'Replaced notebook or unexpected error');
  };
  const goto=async n=>{
    await showMenu();
    if(!el('level:'+n))await click('chapter:'+Math.floor((n-1)/4));
    await click('level:'+n);
    verify($('.rp-trail span').textContent.endsWith(' '+n),'Wrong level '+n);
    fit();
  };
  await j.frame();check('play');
  for(const size of sizes){
    resize(size);await j.frame();await showMenu();fit();await closeMenu();
    fit();
    verify($('.rp-intro').offsetTop>=0 && $('.rp-intro').getBoundingClientRect().top>=shell.getBoundingClientRect().top-1,'Clipped title '+size);
  }
  if(!wideCheck)return;
  for(const size of [sizes[7],sizes[9],sizes[8],sizes[2]]){
    resize(size);await j.frame();
    const latencies=[];
    let complete=0;
    for(let n=1;n<=20;n++){
      const start=performance.now();
      await goto(n);
      latencies.push(Math.round(performance.now()-start));
      const paper=$('[data-paper]'),controls=$('.rp-controls'),frame=$('.rp-frame');
      verify(paper.scrollWidth<=paper.clientWidth+1,'Side scroll L'+n+' '+size);
      verify(controls.getBoundingClientRect().bottom<=size[1],'Hidden Play '+n+' '+size);
      verify(frame.offsetHeight<=shell.clientHeight,'Oversized score L'+n+' '+size+' '+frame.offsetHeight+' vs '+shell.clientHeight);
      if($('.rp-pager').hidden)complete++;
    }
    verify(!j.state(),'Browsing created a session');
    latencies.sort((a,b)=>a-b);
    log(size.join('×')+' · 20 levels · '+complete+' on one page · median '+latencies[9]+' ms including menu and frame waits');
  }
  await showMenu();
  await click('locate');
  await click('working');
  verify($('.rp-probe button'),'Missing placement suggestion');
  $('.rp-probe button').click();await j.frame();
  await showMenu();
  $('.rp-concepts summary').click();await j.frame();
  verify($('.rp-fragment svg'),'Missing concept');
  await click('hint');
  await closeMenu();
  log('Placement and concept exploration passed');
  await goto(1);await closeMenu();
  resize(sizes[0]);await j.frame();
  await click('nextPage');
  const page=$('.rp-pager output').textContent;
  await showMenu();await click('chapter:4');await closeMenu();
  verify(page===$('.rp-pager output').textContent,'Page lost on menu toggle');
  await click('prepare');await click('plus');await click('minus');await click('source:touch');
  await click('prepare');
  await click('play');await j.advance(500);
  verify($('.rp-keys').getBoundingClientRect().bottom<=current[1]+1,'Touch keys below screen');
  await showMenu();
  verify(el('level:2').disabled,'Level changes during playback');
  await closeMenu();
  await click('play');
  const seed=j.state().readingResume.seed;
  await goto(4);
  await showMenu();await click('resume');
  verify(j.state().readingResume.seed===seed&&!j.state().readingAttempts?.length,'Saved study replaced');
  await click('exit');await click('stay');
  await click('exit');await click('later');j.open();await j.frame();
  verify(j.state().readingResume.seed===seed,'Lost seed on resume');
  log('Page, settings, touch start, pause, level preview, exit and resume passed');
  await click('prepare');await click('source:manual');await click('prepare');
  await click('play');await j.completeManual();check('result');
  await click('position:-8102');
  verify($('[data-past]'),'Missing log');
  await click('checkLevel');await click('play');await j.completeManual();check('questions');
  for(let i=0;i<3;i++)await click('answer:'+i+':yes');
  await click('grade');check('result');
  verify(!$('.rp-pager').inert,'Page navigation locked after result');
  verify(j.state().readingAttempts.at(-1).passed,'Manual check failed');
  log('Guided result, next position, log and acoustic self-assessment passed');
  await showMenu(); await click('position:-8101');
  j.midi(['Test piano']);await j.frame();
  await click('prepare');await click('source:midi');await click('prepare');
  await click('play');
  const pages=await j.perform();
  check('result');
  verify(pages.length>1,'Page did not turn');
  log('Auto turns through '+pages.join(', '));
  for(let i=0;i<4;i++){
    if(i===3)j.changeDay();
    const button=$('.rp-output [data-rp=checkLevel]');
    verify(button,'Missing result action');button.click();await j.frame();
    await j.advance(600);j.pedal();await j.frame();
    await j.perform(i===0);check('result');
    const event=j.state().readingAttempts.at(-1);
    verify(event.passed===(i!==0),'Check '+i+' '+JSON.stringify(event.scores));
    if(i===2)verify($('.rp-output [data-rp=previewLevel]'),'Missing preview');
  }
  verify($('.rp-output [data-rp=advance]'),'Level unconfirmed');
  await j.advance(600);j.pedal();await j.frame();check('play');
  verify($('.rp-trail span').textContent.endsWith(' 2'),'Pedal failed to advance');
  log('MIDI miss, two passes, next-day confirmation and pedal to level 2 passed');
  await goto(8);
  resize(sizes[7]);await j.frame();
  await click('play');await j.advance(5500);
  const cursor=()=>$('.reading-staves svg line[stroke="#d73b45"]');
  verify(cursor()?.getAttribute('visibility')!=='hidden'&&cursor(),'Missing cursor');
  for(const size of [sizes[9],sizes[2],sizes[7]]){
    resize(size);await j.advance(550);
    const r=cursor().getBoundingClientRect();
    verify(r.top>0&&r.bottom<=size[1]&&r.right<=size[0],'Cursor outside viewport '+size);
  }
  j.midi([]);await j.frame();
  verify(!el('play').classList.contains('is-playing'),'MIDI disconnect did not interrupt');
  log('Two-hand rotation, cursor visibility and MIDI interruption passed');
}
document.querySelector('#run').onclick=async e=>{
  const button=e.target;button.disabled=true;report.textContent='';
  try{
    for(const lang of ['es','ca','en','de','hu']){
      log('Testing '+lang);
      await journey(lang,lang==='es');
      log(lang+' · '+sizes.length+' viewport checks passed');
    }
    log('PASS');
  }catch(error){log(String(error)+' '+error.stack);}
  finally{button.disabled=false;}
};
