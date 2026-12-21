import test from 'node:test';
import assert from 'node:assert/strict';
import { generateStudy, variantsFor } from '../src/reading/studies.js';
import { scoreLayout, writtenInterval, beatMarks, guidePath, cursorX } from '../src/reading/notation-layout.js';
import { renderScore } from '../src/reading/notation.js';

test('diatonic movement uses spelling, octave, direction and inclusive distance', () => {
  assert.equal(writtenInterval('C4', 'E4'), '↑3');
  assert.equal(writtenInterval('D4', 'F4'), '↑3');
  assert.equal(writtenInterval('G4', 'D4'), '↓4');
  assert.equal(writtenInterval('C4', 'G4'), '↑5');
  assert.equal(writtenInterval('C4', 'B3'), '↓2');
  assert.equal(writtenInterval('F4', 'F#4'), null);
  assert.equal(writtenInterval('F#4', 'F#4'), '=');
});

test('each variant keeps its printed size and all simultaneous onsets share a column', () => {
  for (let level = 1; level <= 28; level++) {
    for (const variant of variantsFor(level)) {
      const study = generateStudy(level, 912, { variant });
      for (const width of [284, 360, 702, 1024]) {
        for (const size of [10, 12, 14]) {
          const layout = scoreLayout(study, { width, size });
          assert.equal(layout.scale * 10, size);
          assert.equal(layout.bars.length, study.bars.length);
          assert.equal(layout.bars.at(-1).end, study.beats);
          for (const row of layout.rows) {
            assert(row.bars.length <= ({10:4, 12:3, 14:2})[size]);
            assert(row.bars.at(-1).left + row.bars.at(-1).width < layout.logicalWidth);
          }
          for (const bar of layout.bars) {
            const xs = study.bars[bar.index].events.map(event => bar.xAt(event.at));
            assert(xs.every(x => x >= bar.left + 15 && x <= bar.left + bar.width - 15));
            for (let i = 1; i < xs.length; i++) {
              const same = study.bars[bar.index].events[i].at === study.bars[bar.index].events[i - 1].at;
              if (same) assert.equal(xs[i], xs[i - 1]);
              else assert(xs[i] - xs[i - 1] > 28);
            }
          }
        }
      }
    }
  }
});

test('note size and bar spacing are independent even with identical line breaks', () => {
  const study = generateStudy(8, 24);
  const normal = scoreLayout(study, { width:940, size:14 });
  const wide = scoreLayout(study, { width:940, size:14, wide:true });
  assert.equal(normal.scale, wide.scale);
  assert.equal(normal.rows.length, wide.rows.length);
  assert(wide.bars[0].width > normal.bars[0].width);
  assert.equal(scoreLayout(study,{ width:940, size:10 }).rows.length, 1);
  assert.equal(scoreLayout(study,{ width:340, size:14 }).rows.length, 4);
});

test('the approach and a planned landing share a system when both fit', () => {
  for (const variant of variantsFor(12)) {
    const study = generateStudy(12, 451, { variant });
    const plan = scoreLayout(study, { width:900, size:12 });
    for (const move of study.moves) {
      const rowAt = t => plan.bars.find(bar => t >= bar.start && t < bar.end).row;
      assert.equal(rowAt(move.prepare), rowAt(move.at));
    }
  }
});

test('counts preserve partial measures, subdivisions and compound pulse', () => {
  const counts = (study, i) => beatMarks(study, scoreLayout(study, { width:750 }).bars[i]).map(m => m.label);
  const pickup = generateStudy(19, 30, { variant:'pickup' });
  assert.deepEqual(counts(pickup,0), ['4']);
  assert.deepEqual(counts(pickup,1), ['1','2','3','4']);
  assert.deepEqual(counts(pickup,pickup.bars.length - 1), ['1','2','3']);
  assert.deepEqual(counts(generateStudy(18,9),0), ['1','·','·','2','·','·']);
  assert.deepEqual(counts(generateStudy(4,9,{ variant:'rests' }),0), ['1','2','3','4']);
  const eighths = generateStudy(10,11);
  const i = eighths.bars.findIndex(bar => bar.events.length === 5);
  assert(counts(eighths,i).includes('+'));
});

// VexFlow draws into a detached SVG. This minimal tree checks the generated
// notation, cue changes and cursor behaviour without needing a browser font.
class SvgNode {
  constructor(nodeName) {
    this.nodeName = nodeName;
    this.style = {};
    this.attrs = {};
    this.children = [];
    this.scrollTop = this.scrollLeft = 0;
  }
  setAttributeNS(_, key, value) { this.setAttribute(key, value); }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return this.attrs[key]; }
  appendChild(node) {
    this.children = this.children.filter(n => n !== node);
    this.children.push(node);
  }
  replaceChildren(...nodes) { this.children = nodes; }
  querySelector(name) { return this.children.find(n => n.nodeName === name); }
  flat() { return [this,...this.children.flatMap(n => n.flat())]; }
}

test('real engraving keeps the written score stable and retires movement hints', t => {
  const prior = globalThis.document;
  t.after(() => {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  });
  const ctx = { measureText:s => ({ width:s.length * 11, actualBoundingBoxAscent:12, actualBoundingBoxDescent:4 }) };
  globalThis.document = {
    createElementNS:(_,name) => new SvgNode(name),
    createElement:name => name === 'canvas' ? { getContext:() => ctx } : new SvgNode(name),
  };
  const host = Object.assign(new SvgNode('div'), { clientHeight:305, clientWidth:360 });
  const draw = (level, variant, aid = 'focus') => {
    const study = generateStudy(level, 314, { variant });
    const control = renderScore(host, study, { size:14, aid, lang:'es', mark:1 });
    const nodes = host.flat();
    const text = nodes.filter(n => n.nodeName === 'text');
    const glyphs = text.filter(n => String(n.textContent).charCodeAt(0) >= 0xe000);
    const labels = text.filter(n => !glyphs.includes(n)).map(n => n.textContent);
    return { control,nodes,labels,glyphs:glyphs.map(n => [n.attrs.x,n.attrs.y,n.textContent]) };
  };
  const marked = draw(12,'twoRests');
  assert(marked.labels.includes('Mueve'));
  // Hints may highlight the paper, but even a focused note keeps black ink.
  assert.doesNotMatch(host.children[0].style.cssText, /background/);
  assert(marked.nodes.some(n => n.nodeName === 'rect' && n.attrs.fill === '#d6e5ff'));
  const notes = marked.nodes.filter(n => n.attrs.class === 'vf-stavenote');
  assert(notes.length > 0);
  for (const note of notes) {
    for (const node of note.flat()) {
      for (const color of [node.attrs.fill, node.attrs.stroke]) {
        if (color) assert.match(color, /^(black|#000(?:000)?|none)$/);
      }
    }
  }
  const plain = draw(12,'twoRests','none');
  assert(!plain.labels.includes('Mueve'));
  assert.deepEqual(marked.glyphs,plain.glyphs);
  assert(!draw(12,'unmarked').labels.includes('Mueve'));
  assert.equal(draw(8,'changes').labels.filter(t => t === 'C3' || t === 'G3').length,2);
  assert.equal(draw(8,'changes','start').labels.filter(t => t === 'C3' || t === 'G3').length,1);
  assert(draw(17,'barTie').nodes.some(n => n.attrs.class === 'vf-stavetie'));
  assert(draw(18,'groups').nodes.some(n => n.attrs.class === 'vf-beam'));
  const { control,nodes } = draw(20,'march');
  const line = nodes.at(-1);
  assert.equal(line.hidden,true);
  control.highlight(0);
  assert.equal(line.hidden,false);
  control.clear();
  control.follow(17);
  assert(host.scrollTop > 0);
  assert.equal(line.hidden,true);
  control.showBar(0);
  assert.equal(host.scrollTop,0);
});

test('phone engraving reduces both clefs and the metre and keeps the key and cursor aligned',async t=>{
  const prior=globalThis.document;
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;});
  const ctx={measureText:s=>({width:s.length*11,actualBoundingBoxAscent:12,actualBoundingBoxDescent:4})};
  globalThis.document={
    createElementNS:(_,name)=>new SvgNode(name),
    createElement:name=>name==='canvas'?{getContext:()=>ctx}:new SvgNode(name),
  };
  const {tuneStudy}=await import('../src/reading/tunes.js');
  const {phoneScore}=await import('../src/reading/notation-layout.js');
  const study=tuneStudy(-2704);
  for(const [innerWidth,innerHeight,mobile] of [[390,844,true],[844,390,true],[768,1024,false],[1024,768,false]]){
    assert.equal(phoneScore(innerWidth,innerHeight),mobile);
    const host=Object.assign(new SvgNode('div'),{
      clientWidth:innerWidth-24,clientHeight:innerHeight-200,ownerDocument:{defaultView:{innerWidth,innerHeight}}
    });
    const control=renderScore(host,study,{size:10,paged:true,aid:'focus',onBar:()=>{}});
    const all=host.flat();
    const groups=name=>all.filter(n=>n.attrs.class==='vf-'+name);
    assert.equal(groups('timesignature').length,2);
    assert.equal(groups('clef').length,control.rows.length*2);
    assert.equal(groups('keysignature').length,control.rows.length*2);
    assert.equal(groups('timesignature').every(g=>!!g.attrs.transform),mobile);
    assert.equal(control.rows[1].bars[0].left<control.rows[0].bars[0].left,mobile);
    assert.ok(control.rows[0].bars[0].left < (mobile ? 65 : 130));
    control.highlight(0);
    const x=control.rows[0].bars[0].xAt(0);
    assert.equal(all.at(-1).style.transform,'translate3d('+x*(mobile ? .8 : 1)+'px,0px,0)');
  }
});

test('the guide approaches beat one, crosses bar lines evenly and changes lines without a diagonal',()=>{
  const study={meter:'4/4',bars:Array.from({length:4},()=>({beats:4,events:[]}))};
  const {rows,bars}=scoreLayout(study,{width:800,size:14});
  const points=guidePath(rows);
  const stride=bars[0].width/4;
  assert.equal(points[0].beat,-.5);
  assert.equal(points[0].x,bars[0].left);
  for(let i=0;i<8;i++){
    assert.equal(points[i+1].beat,i);
    assert.ok(Math.abs(points[i+1].x-points[1].x-i*stride)<1e-6);
  }
  assert.ok(Math.abs(cursorX(bars,bars[1],7.25)-points[1].x-7.25*stride)<1e-6);
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i];
    if(a.top!==b.top)assert.equal(a.beat,b.beat);
    else assert.ok(a.x<=b.x && a.beat<b.beat);
  }
});
