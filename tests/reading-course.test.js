import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacentPage, afterReading, courseStudy, readingCourse } from '../src/reading/course.js';
import { concepts } from '../src/reading/lessons.js';
import { variantsFor, studyFingerprint, pitchToMidi } from '../src/reading/studies.js';
import { tunesFor } from '../src/reading/tunes.js';
import { validReadingBlock } from '../src/reading/records.js';
import { evaluatePerformance } from '../src/reading/assessment.js';
import { signTitle, writtenScore } from '../src/reading/sign-studies.js';
import { drillStudy } from '../src/reading/drill.js';
import { scoreLayout, performanceLayout } from '../src/reading/notation-layout.js';

test('the book visits every concept and every piece in both directions without wrapping', () => {
  const course=readingCourse('en'), pages=course.flat();
  assert.equal(course.length,28);
  assert.deepEqual(pages.flatMap(p=>p.sign?[p.sign.id]:p.intro?[p.intro.id]:[]),concepts().map(c=>c.id));
  for (const [i,page] of pages.entries()) {
    assert.equal(adjacentPage(course,page,-1),pages[i-1]);
    assert.equal(adjacentPage(course,page,1),pages[i+1]);
    assert.equal(course[page.level-1][page.index],page);
  }
  for(const lang of ['es','ca','hu','de']){
    const translated=readingCourse(lang).flat();
    assert.deepEqual(translated.map(p=>p.seed??p.sign.id),pages.map(p=>p.seed??p.sign.id));
    assert.ok(translated.every(p=>p.title));
  }
  for(const [i,section] of course.entries()){
    assert.ok(section[0].intro);
    const playable=section.filter(p=>!p.sign&&!p.practice&&p.kind!=='preparation');
    const lengths=playable.map(p=>courseStudy(p.seed).bars.length);
    assert.deepEqual(lengths,lengths.slice().sort((a,b)=>a-b));
    assert.ok(lengths[0]<lengths.at(-1));
    assert.deepEqual(playable.slice(1).map(p=>p.seed).sort(),tunesFor(i+1).map(p=>p.seed).sort());
  }
});

test('each introduction is a reproducible guided performance with a valid notebook recipe',()=>{
  for(const [page] of readingCourse('es')){
    const {seed,level,variant}=page;
    const study=courseStudy(seed);
    assert.equal(seed,-9000-level);
    assert.equal(study.fingerprint,studyFingerprint(study));
    assert.ok(variantsFor(level).includes(variant));
    assert.ok(study.bars.length && study.beats>0 && Object.keys(study.windows).length);
    assert.equal(scoreLayout(study,{size:14,width:760,paged:true}).bars.length,study.bars.length);
    const readingPath={level, variant, source:'midi'};
    const readingResume={seed,phase:'guided',aid:'focus',seen:true,started:true,assisted:true,beat:1};
    assert.ok(validReadingBlock({type:'reading',bpm:60,readingPath,readingResume}));
    const scores=evaluatePerformance(study,{bpm:60,events:[],completed:true,click:true});
    assert.ok(scores.total>0);
    study.bars[0].events[0].notes.push('C6');
    assert.equal(studyFingerprint(courseStudy(seed)),study.fingerprint);
  }
});

test('sheet edges include gutters and reject control taps, pinches, drift and vertical scrolling',async()=>{
  const {bindPageTurns}=await import('../src/reading/page-turns.js');
  const handlers={}, turns=[];
  const paper={isConnected:true,scrollLeft:0,querySelector:()=>null,getBoundingClientRect:()=>({top:80,bottom:400})};
  const book={scrollTop:0,querySelector:()=>paper,getBoundingClientRect:()=>({left:300,width:800}),
    addEventListener:(name,fn)=>{handlers[name]=fn;}};
  bindPageTurns(book,delta=>turns.push(delta));
  const send=(type,x,params={})=>handlers['pointer'+type]({button:0,isPrimary:true,pointerId:1,clientX:x,clientY:100,
    target:{closest:()=>false},timeStamp:type==='down'?100:220,...params});
  for(const x of [301,700,1099]){send('down',x);send('up',x);}
  assert.deepEqual(turns,[-1,1]);
  send('down',1000,{target:{closest:()=>true}});send('up',1000);
  send('down',1000,{clientY:410});send('up',1000);
  send('down',1000);send('move',970);send('up',1000);
  send('down',1000);send('down',980,{isPrimary:false,pointerId:2});send('up',1000);send('up',980,{pointerId:2});
  send('down',1000);book.scrollTop=5;send('up',1000);
  send('down',1000);paper.scrollLeft=7;send('up',1000);
  send('down',1000);send('cancel',1000);send('up',1000);
  assert.deepEqual(turns,[-1,1]);
  send('down',710);send('up',600);
  handlers.keydown({key:'PageUp',target:{closest:()=>false},preventDefault(){}});
  assert.deepEqual(turns,[-1,1,1,-1]);
});

test('ordinary results follow the book and checks return to the bookmarked system',()=>{
  const course=readingCourse('es');
  for(const [i,chapter] of course.entries()){
    const level=i+1;
    for(const page of chapter){
      const bookmark={page,anchor:4};
      assert.deepEqual(afterReading(course,{level,bookmark}),{target:page,back:true,anchor:4});
      assert.equal(afterReading(course,{page,level}).target,adjacentPage(course,page,1));
      assert.deepEqual(afterReading(course,{page,level,drill:true}),{target:page,back:true});
      assert.equal(afterReading(course,{level,bookmark,confirmed:true}).target,course[level]?.[0]??page);
    }
    assert.equal(afterReading(course,{level}).target,chapter[0]);
  }
  assert.equal(afterReading(course,{level:1,bookmark:{page:course[1][0]}}).target,course[0][0]);
  assert.equal(afterReading(course,{level:28,page:course.at(-1).at(-1)}).target,undefined);
});

test('all playable examples teach from the actual written music in every locale',async()=>{
  const {examplePrompt}=await import('../src/reading/example-prompts.js');
  const {tuneGuidance}=await import('../src/reading/harmony-lessons.js');
  for(const lang of ['en','es','ca','de','hu']){
    const course=readingCourse(lang);
    for(const [i,[intro,...pieces]] of course.entries()){
      if(i<20)assert.ok(examplePrompt(i+1,lang).length>42);
      else{
        assert.ok(intro.intro.tip.length>80);
        assert.equal(pieces.filter(p=>p.kind==='original').length,3);
        assert.ok(pieces.every(p=>tuneGuidance(p.seed,lang)?.length>44));
      }
    }
  }
  const {triadLabel}=await import('../src/reading/harmony.js');
  const {pitchLabel}=await import('../src/reading/flow.js');
  const names=level=>courseStudy(-9000-level).bars.flatMap(b=>b.events.filter(e=>e.notes.length===3)
    .map(e=>triadLabel(e.notes,n=>pitchLabel(n,'es'))));
  assert.deepEqual(names(21),['Do','Rem']);
  assert.deepEqual(names(22),['Do','Do/Mi','Do/Sol']);
  assert.deepEqual(names(23),['Do','Fa/Do']);
  assert.equal(courseStudy(-2803).bars.length,32);
});

test('dance phrases return where the annotations say and use a playable left hand',()=>{
  for(const [seed,start] of [[-2503,16],[-2603,16],[-2703,16],[-2803,16]]){
    const {bars}=courseStudy(seed);
    const melody=bar=>bar.events.filter(e=>e.hand==='R').map(e=>[e.notes,e.dur]);
    assert.deepEqual(melody(bars[0]),melody(bars[start]));
  }
  for(const level of [26,28]){
    for(const tune of tunesFor(level)){
      const study=courseStudy(tune.seed);
      for(const b of study.bars.slice(0,-1)){
        const bass=b.events.filter(e=>e.hand==='L');
        assert.deepEqual(bass.map(e=>e.notes.length),[1,2,2]);
        assert.deepEqual(bass[1].notes,bass[2].notes);
      }
    }
  }
  for(const item of tunesFor(27)){
    const study=courseStudy(item.seed);
    const f=study.bars.flatMap(b=>b.events.flatMap(e=>e.notes)).filter(n=>n.startsWith('F'));
    assert.ok(f.length&&f.every(n=>n.startsWith('F#')));
  }
});

test('every sign leads straight to new playable music using that sign, with distinct notebook IDs', () => {
  const book=readingCourse('es').flat();
  assert.equal(new Set(book.map(p => p.seed)).size,book.length);
  for (const [i,page] of book.entries()) {
    if (page.sign) {
      assert.equal(book[i+1].practice.id,page.sign.id);
      assert.notEqual(courseStudy(book[i+1].seed).fingerprint,courseStudy(page.seed).fingerprint);
    }
    const sign=page.practice||page.sign;
    if (!sign) continue;
    const { level,seed,variant }=page;
    const s=courseStudy(seed);
    assert.equal(s.sign,sign.id);
    assert.equal(s.level,level);
    assert.equal(s.variant,variant);
    assert.equal(signTitle(seed,'es'),page.title);
    assert.ok(validReadingBlock({ type:'reading',bpm:60,readingPath:{ level,variant,source:'midi' },
      readingResume:{ seed,phase:'guided',aid:'focus',seen:true,started:true,assisted:true,beat:1 } }));
    const events=[];
    let beat=0;
    for(const bar of s.bars){
      for(const event of bar.events)for(const note of event.notes){
        events.push({midi:pitchToMidi(note),time:(beat+event.at)*1000,duration:event.dur*1000});
      }
      beat+=bar.beats;
    }
    const result=evaluatePerformance(s,{bpm:60,events,completed:true,click:true});
    assert.ok(result.total>=4);
    assert.equal(result.correct,events.length);
    assert.equal(result.focusBar,null,page.title);
    assert.equal(result.onTime,result.groups);
    assert.equal(beat,s.beats);
    assert.equal(s.fingerprint,studyFingerprint(s));
    if(!s.route)continue;
    const written=writtenScore(s);
    assert.equal(written.bars.length,Math.max(...s.route));
    for(const width of [280,820,1280]){
      const plan=scoreLayout(written,{width,size:14,paged:true});
      const {visits,points}=performanceLayout(plan,written);
      assert.deepEqual(visits.map(v=>v.number),s.route);
      assert.equal(points.at(-1).end,beat);
      assert.equal(points.length,beat);
      assert.equal(new Set(points.map(p=>[p.x,p.y].join())).size,written.bars.length*written.bars[0].beats);
      for(const v of visits) {
        assert.deepEqual(s.bars[v.index],written.bars[v.written]);
        const drill=drillStudy(s,v.index);
        assert.equal(drill.firstBarNumber,v.number);
        assert.equal(drill.route,undefined);
        const point=points.find(p=>p.at===v.start);
        assert.ok(point.downbeat);
        assert.ok(Math.abs(point.x-plan.bars[v.written].runs[0].x*plan.scale)<1e-6);
        assert.equal(point.y,(plan.rows[v.row].top+plan.beatY)*plan.scale);
      }
    }
  }
  const relay=courseStudy(-9300);
  assert.deepEqual(relay.bars.map(b=>b.events.find(e=>e.notes.length).hand),[...'RLRLRLRL']);
  assert.deepEqual(relay.route,[1,2,3,4,1,2,3,4]);
  assert.equal(writtenScore(courseStudy(-9112)).bars[0].events.length,4);
  assert.equal(courseStudy(-9112).bars[0].events.length,5);
});
