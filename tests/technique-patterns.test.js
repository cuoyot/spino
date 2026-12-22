import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTargetBars, TARGETS } from '../src/companion/curriculum.js';
import { scalePianoKeys } from '../src/companion/scale-preview.js';
import { SCALE_PATTERNS, scaleStep } from '../src/companion/scale-patterns.js';
import { emptyData, beginSession, block, validateData } from '../src/companion/model.js';
import { editSession } from '../src/companion/session-edit.js';

test('diatonic pairs ascend to the octave and return in reverse order',()=>{
  const up = {
    scale:[0,1,2,3,4,5,6,7], thirds:[0,2,1,3,2,4,3,5,4,6,5,7],
    fourths:[0,3,1,4,2,5,3,6,4,7], fifths:[0,4,1,5,2,6,3,7],
    sixths:[0,5,1,6,2,7], arpeggios:[0,2,4,7],
  };
  let start=0;
  for (const [pattern,degrees] of Object.entries(up)) {
    const phrase=[...degrees,...degrees.slice().reverse()];
    const expected=[...phrase,...phrase,...phrase,...phrase];
    expected.forEach((degree,i)=>{
      const step=scaleStep('cycle',start+i);
      assert.equal(step.pattern,pattern);
      assert.equal(step.run,1+Math.floor(i/phrase.length));
      assert.deepEqual(scaleStep(undefined,start+i),step);
      assert.equal(step.degree,degree);
      assert.equal(scaleStep(pattern,i+expected.length).degree,degree);
    });
    start+=expected.length;
  }
  assert.equal(scaleStep('cycle',start).pattern,'scale');
});

test('each key and mode uses the displayed pitches on both hands across chunk boundaries',()=>{
  for (const target of TARGETS) {
    const keys=scalePianoKeys(target.id).filter(k=>k.marked);
    assert.equal(keys.length,8);
    for(const scalePattern of SCALE_PATTERNS) {
      const opts={timeSig:'4/4',clef:'grand',scalePattern};
      const notes=[0,2,4].flatMap(phase=>generateTargetBars(opts,target.id,true,phase));
      for(let i=0;i<notes.length;i+=2){
        const [right,left]=notes.slice(i,i+2);
        const {degree,pattern}=scaleStep(scalePattern,i/2);
        assert.equal(right.degree,degree);
        assert.equal(right.pattern,pattern);
        assert.equal(right.midi,left.midi+12);
        assert.equal(right.start,left.start);
        assert.equal(right.midi%12,keys[degree].midi%12);
        assert.equal(right.acc,target.notes[degree%7].acc);
        assert.ok([right,left].every(n=>n.finger>=1 && n.finger<=5));
      }
    }
    for (const clef of ['treble','bass']) {
      const [first]=generateTargetBars({clef},target.id,true);
      assert.equal(first.letter,target.notes[0].letter);
      assert.equal(first.acc,target.notes[0].acc);
    }
  }
});

test('old sessions and new pattern selections round trip, invalid patterns fail validation',()=>{
  const data=emptyData(), original=block('technique');
  data.active=beginSession({title:'Technique',context:'piano',blocks:[original]});
  validateData(data);
  const update=values=>editSession(data.active,{type:'update',blockId:original.id,values}).active;
  data.active=update({scalePattern:'fifths'});
  assert.equal(data.active.blocks[0].scalePattern,'fifths');
  validateData(JSON.parse(JSON.stringify(data)));
  assert.throws(()=>update({scalePattern:'bad'}));
  assert.equal(update({type:'reading'}).blocks[0].scalePattern,undefined);
});
