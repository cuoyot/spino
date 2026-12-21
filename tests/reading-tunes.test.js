import test from 'node:test';
import assert from 'node:assert/strict';
import { tunesFor, tuneStudy, tuneTitle } from '../src/reading/tunes.js';
import { pitchToMidi, studyFingerprint, validateStudy, variantsFor } from '../src/reading/studies.js';
import { evaluatePerformance } from '../src/reading/assessment.js';
import { clockFor } from '../src/reading/flow.js';

const levels = Array.from({length:28}, (_, i) => i + 1);

test('the reading library has stable, distinct, playable scores in every level and language', () => {
  const ids = new Set(), fingerprints = new Set(), titles = new Set();
  for (const level of levels) {
    const list = tunesFor(level);
    assert.deepEqual(new Set(list.map(t => t.variant)), new Set(variantsFor(level)), 'Level ' + level);
    for (const {seed, title, kind, variant} of list) {
      assert.ok(Number.isSafeInteger(seed) && seed < 0 && !ids.has(seed), title);
      ids.add(seed);
      assert.ok(!titles.has(title), title);
      titles.add(title);
      assert.ok(['original','traditional','classical'].includes(kind));
      const study = tuneStudy(seed);
      assert.equal(study.seed, seed);
      assert.equal(study.level, level);
      assert.equal(study.variant, variant);
      assert.equal(validateStudy(study), true);
      assert.equal(studyFingerprint(study), study.fingerprint);
      assert.ok(!fingerprints.has(study.fingerprint), title);
      fingerprints.add(study.fingerprint);
      for (const lang of ['en','es','ca','de','hu']) {
        const label = tuneTitle(seed, lang);
        assert.ok(label.trim());
        assert.equal(tunesFor(level, lang).find(t => t.seed === seed).title, label);
      }
    }
  }
  assert.equal(tuneTitle(123), '');
  assert.throws(() => tuneStudy(-999999), RangeError);
});

test('different arrangements of the same melody do not inflate the catalogue', () => {
  const tunes = new Map();
  for (const {seed, title} of levels.flatMap(level => tunesFor(level))) {
    const score = tuneStudy(seed);
    const lead = score.bars.flatMap(b => b.events.filter(e =>
      e.notes.length && (!score.windows.R || e.hand === 'R' || score.level === 5)));
    const degree = note => 7 * Number(note.at(-1)) + 'CDEFGAB'.indexOf(note[0]);
    const reference = degree(lead[0].notes[0]);
    // Ignore transposition, key signatures, the bass pattern and all labels.
    const contour = JSON.stringify(lead.map(e => [degree(e.notes[0]) - reference, e.dur]));
    assert.ok(!tunes.has(contour), title + ' repeats ' + tunes.get(contour));
    tunes.set(contour, title);
  }
});

test('the two familiar hand relays keep their tune and never require a position change', () => {
  for (const [seed, name, notes] of [
    [-501, 'Estrellita', 'C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4'],
    [-502, 'En la granja', 'C4 C4 C4 G3 A3 A3 G3 E4 E4 D4 D4 C4'],
  ]) {
    const score = tuneStudy(seed);
    assert.ok(tuneTitle(seed,'es').startsWith(name));
    assert.equal(score.level, 5);
    assert.deepEqual(score.moves, []);
    const sounding = score.bars.flatMap(b => b.events.filter(e => e.notes.length));
    assert.equal(sounding.flatMap(e => e.notes).join(' '), notes);
    assert.equal(sounding.reduce((n, e) => n + e.dur, 0), score.beats);
    assert.deepEqual(sounding.filter(e => e.target), sounding.filter((e,i) => i && e.hand !== sounding[i-1].hand));
  }
});

test('restoring a guided tune rebuilds fresh events and hand positions from its seed', () => {
  const copy = tuneStudy(-1203);
  const original = structuredClone(copy);
  copy.bars[0].events[0].notes[0] = 'D5';
  copy.moves[0].to[0] = 'C5';
  copy.windows.R[0] = 'D5';
  assert.deepEqual(tuneStudy(copy.seed), original);
  assert.deepEqual(original.moves.map(m => m.distance), [1,-1]);
  assert.deepEqual(original.moves[1].to, original.windows.R);
});

test('the tarantellas each group six eighths into two pulses per bar', () => {
  for (const seed of [-1801, -1802]) {
    const study = tuneStudy(seed);
    assert.ok(tuneTitle(seed,'es').startsWith('Tarantela'));
    assert.equal(study.meter, '6/8');
    assert.equal(clockFor(study, 60).duration, study.bars.length * 2000);
    for (const bar of study.bars) assert.ok(bar.events.some(e => e.target && e.at === 1.5));
  }
});

test('playing the written notes matches all targets, including pickups, ties, shifts and bass notes', () => {
  for (const {seed,title} of levels.flatMap(level => tunesFor(level))) {
    const study = tuneStudy(seed);
    const bpm = 72;
    const {quarterMs} = clockFor(study, bpm);
    const events = [], previous = new Map();
    let beat = 0;
    for (const bar of study.bars) {
      for (const e of bar.events) {
        for (const pitch of e.notes) {
          const midi = pitchToMidi(pitch);
          if (e.tieIn) previous.get(midi).duration += e.dur * quarterMs;
          else {
            const note = {midi, time:(beat + e.at) * quarterMs, duration:e.dur * quarterMs * (e.detached ? .5 : 1)};
            previous.set(midi, note);
            events.push(note);
          }
        }
      }
      beat += bar.beats;
    }
    const result = evaluatePerformance(study, {bpm,events,completed:true});
    assert.equal(result.correct, events.length, title);
    assert.equal(result.onTime, result.groups, title);
    assert.equal(result.targetsHit, result.targets, title);
    assert.equal(result.holdsCorrect, true, title);
    assert.equal(result.focusBar, null, title);
  }
});

test('beginner position series use three ranges, a steady clock and distinct eight-bar phrases',()=>{
  for(let level=1;level<=6;level++){
    const pieces=tunesFor(level).filter(t=>t.position).map(t=>tuneStudy(t.seed));
    assert.deepEqual(pieces.map(s=>s.position),[1,2,3]);
    assert.equal(new Set(pieces.map(s=>JSON.stringify(s.windows))).size,3);
    for(const s of pieces){
      assert.equal(s.bars.length,8);
      assert.equal(clockFor(s,60).duration,32000);
      assert.deepEqual(s.moves,[]);
      for(const [hand,keys] of Object.entries(s.windows)){
        const played=s.bars.flatMap(b=>b.events.filter(e=>e.hand===hand).flatMap(e=>e.notes));
        assert.ok(keys.every(k=>played.includes(k)));
      }
    }
  }
  assert.equal(tuneStudy(-101).bars.length,2);
});

test('Bach preserves the two eight-note cells per source bar with no reattack on a tie',()=>{
  const score=tuneStudy(-2404);
  assert.equal(score.beats,32);
  for(const [i,bar] of score.bars.entries()){
    const attacks=bar.events.filter(e=>e.notes.length&&!e.tieIn);
    assert.deepEqual(attacks.map(e=>e.at),[0,.5,1,1.5,2,2.5,3,3.5]);
    assert.deepEqual(attacks.map(e=>e.hand),['L','L','R','R','R','R','R','R']);
    assert.equal(attacks.flatMap(e=>e.notes).join(' '),[
      'C4 E4 G4 C5 E5 G4 C5 E5','C4 D4 A4 D5 F5 A4 D5 F5',
      'B3 D4 G4 D5 F5 G4 D5 F5','C4 E4 G4 C5 E5 G4 C5 E5',
    ][Math.floor(i/2)]);
  }
});

test('Chopin preserves the chromatic descent while holding repeated harmonies',async()=>{
  const score=tuneStudy(-2304);
  const {studySettings}=await import('../src/reading/recommend.js');
  assert.equal(studySettings(score).target,'E-natural');
  assert.equal(score.key,'Em');
  assert.equal(score.bars.length,6);
  assert.deepEqual(score.bars[1].events.filter(e=>e.hand==='L').map(e=>[e.at,...e.notes]),[
    [0,'F#3','A3','E4'],[2,'F#3','A3','Eb4'],
  ]);
  assert.equal(score.bars[3].events.find(e=>e.hand==='R'&&e.at===3).notes[0],'Bb4');
  assert.deepEqual(score.bars.at(-1).events.find(e=>e.hand==='L'&&e.at===2).notes,['D#3','F#3','C4']);
});

test('both strains of the Petzold minuet are played once in the written register',()=>{
  const study=tuneStudy(-2704);
  const upper=i=>study.bars[i-1].events.filter(e=>e.hand==='R').flatMap(e=>e.notes);
  assert.equal(study.beats,96);
  assert.deepEqual(upper(1),['D5','G4','A4','B4','C5']);
  assert.deepEqual(upper(8),['A4']);
  assert.deepEqual(upper(16),['G4']);
  assert.equal(upper(17)[0],'B5');
  assert.equal(upper(20)[0],'C#5');
  assert.deepEqual(upper(32),['B3','D4','G4']);
  for(const seed of [-2304,-2404,-2704]){
    for(const bar of tuneStudy(seed).bars){
      for(const event of bar.events.filter(e=>e.notes.length)){
        const other=bar.events.find(e=>e.hand!==event.hand && e.at<=event.at && e.at+e.dur>event.at);
        assert.ok(!event.notes.some(n=>other.notes.includes(n)),'Shared piano key');
      }
    }
  }
});
