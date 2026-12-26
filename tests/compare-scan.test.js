import test from 'node:test';
import assert from 'node:assert/strict';
import {compareScan} from '../scripts/review/compare-scan.mjs';
import {mxlFixture} from './musicxml-fixture.js';

const note = (step='C',duration=1,chord=false) => `<note>${chord?'<chord/>':''}
  <pitch><step>${step}</step><octave>4</octave></pitch><duration>${duration}</duration></note>`;
const xml = (...bars) => `<score-partwise>
  <part-list><score-part id="P"><part-name>Piano</part-name></score-part></part-list>
  <part id="P">${bars.map((bar,i)=>`<measure number="${i+1}">
    <attributes><divisions>1</divisions></attributes>${bar}</measure>`).join('')}</part></score-partwise>`;
const score = (...bars) => ({format:'musicxml',bytes:Buffer.from(xml(...bars))});
const start='<barline location="left"><repeat direction="forward"/></barline>';
const end='<barline location="right"><repeat direction="backward"/></barline>';

test('a pitch substitution in MXL lowers note agreement but preserves the attack positions',()=>{
  const reference=score(note()+note()+note('E'));
  const scan={format:'mxl',bytes:mxlFixture(xml(note()+note('D')+note('E')))};
  const {agreement:a}=compareScan(reference,scan);
  assert.deepEqual(a.pitchInBar,{reference:3,scan:3,matched:2,missing:1,extra:1,f1:2/3});
  assert.equal(a.pitchAtPosition.matched,2);
  assert.equal(a.attackPositions.f1,1);
});

test('chords share one attack and a displaced pitch is distinct from a substitution',()=>{
  const chord=note('C')+note('G',1,true);
  const a=compareScan(score(chord+note('D')),score(chord+'<forward><duration>1</duration></forward>'+note('D'))).agreement;
  assert.equal(a.pitchInBar.matched,3);
  assert.equal(a.attackPositions.reference,2);
  assert.equal(a.attackPositions.matched,1);
  assert.equal(a.pitchAtPosition.matched,2);
});

test('duration and staff have separate checks even when the pitch and onset match',()=>{
  const staff2=note('C',2).replace('</note>','<staff>2</staff></note>');
  const a=compareScan(score(note()),score(staff2)).agreement;
  assert.equal(a.pitchAtPosition.matched,1);
  assert.equal(a.withStaff.matched,0);
  assert.equal(a.withDuration.matched,0);
});

test('lost repeats affect the route without changing written notes or numbered endings',()=>{
  const ref=score(start+note(),note('D')+end);
  const r=compareScan(ref,score(note(),note('D')));
  assert.equal(r.agreement.pitchAtPosition.f1,1);
  assert.equal(r.repeatSigns.missing,2);
  assert.equal(r.numberedEndings.f1,null);
  assert.deepEqual(r.playbackOrder,{equal:false,referenceVisits:4,scanVisits:2,
    firstDifference:{visit:3,referenceBar:1,scanBar:null}});
  // An implicit start preserves the route while changing the printed structure.
  const implicit=compareScan(ref,score(note(),note('D')+end));
  assert.equal(implicit.playbackOrder.equal,true);
  assert.equal(implicit.repeatSigns.missing,1);
});

test('numbered endings and repeat boundaries have separate comparisons',()=>{
  const bracket=n=>`<barline location="left"><ending number="${n}" type="start"/></barline>
    ${note()}<barline location="right"><ending number="${n}" type="${n===1?'stop':'discontinue'}"/>
    ${n===1?'<repeat direction="backward"/>':''}</barline>`;
  const r=compareScan(score(start+note(),bracket(1),bracket(2)),score(start+note(),note()+end,note()));
  assert.equal(r.repeatSigns.f1,1);
  assert.equal(r.numberedEndings.missing,4);
  assert.equal(r.playbackOrder.equal,false);
});

test('different dynamic values can have the same raw element count',()=>{
  const mark=x=>`<direction><direction-type><dynamics><${x}/></dynamics><pedal type="start"/></direction-type></direction>`;
  const r=compareScan(score(mark('p')+note()),score(mark('f')+note()));
  assert.equal(r.symbolCountsOnly.reference.dynamics,1);
  assert.equal(r.symbolCountsOnly.scan.pedal,1);
  assert.match(r.symbolCountsOnly.description,/do not measure symbol accuracy/);
});

test('unsupported jumps and incomplete repeat structures fail instead of silently linearizing',()=>{
  for (const jump of ['<sound dacapo="yes"/>','<direction><direction-type><words>D.S. al Coda</words></direction-type></direction>',start]) {
    assert.throws(()=>compareScan(score(note()),score(jump+note())),/Unsupported or invalid score navigation/);
  }
});
