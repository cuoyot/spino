import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePerformance } from '../src/reading/assessment.js';
import { courseStudy, readingCourse } from '../src/reading/course.js';
import { handStudiesFor, handStudy, handStudyTitle } from '../src/reading/hand-studies.js';
import { openingKeys, positionPrompt } from '../src/reading/hand-position.js';
import { examplePrompt } from '../src/reading/example-prompts.js';
import { pitchLabel } from '../src/reading/flow.js';
import { validReadingBlock } from '../src/reading/records.js';
import { pitchToMidi, validateStudy, studyFingerprint } from '../src/reading/studies.js';
import { tunesFor, tuneStudy } from '../src/reading/tunes.js';

const locales = ['en','es','ca','de','hu'];
const attacks = bar => bar.events.filter(e => e.notes.length);
const keys = seed => openingKeys({seed}).filter(key => key.hand).map(k => k.hand + k.finger + '-' + k.note);

test('the first hand positions distinguish the bass clef, the hand relay and the two Cs', () => {
  assert.deepEqual(keys(-9002), ['L3-F3','L2-G3','L1-A3']);
  assert.deepEqual(keys(-9005), ['L3-G3','L2-A3','L1-B3','R1-C4','R2-D4','R3-E4']);
  assert.deepEqual(keys(-9205), ['L1-C4','R1-D4','R2-E4','R3-F4','R4-G4','R5-A4']);
  assert.deepEqual(keys(-501), keys(-9205));
  assert.deepEqual(keys(-9007), ['L5-C3','R1-C4']);
  assert.deepEqual(keys(-9207), keys(-9007));
  for (const lang of locales) {
    assert.match(examplePrompt(2,lang), /3–2–1–2/);
    assert.match(examplePrompt(5,lang), /3–2–1–1.+1–2–3–3/);
    assert.match(positionPrompt(tuneStudy(-501), lang), /4/);
    for (const {seed} of tunesFor(5)) {
      if (seed === -501) continue;
      const study = tuneStudy(seed);
      const prompt = positionPrompt(study,lang);
      for (const pitch of [study.windows.L[1],study.windows.R[0]]) assert.ok(prompt.includes(pitchLabel(pitch,lang)));
    }
  }
  assert.equal(openingKeys({seed:-502}), undefined);
  assert.equal(positionPrompt(tuneStudy(-301),'es'), undefined);
});

test('both preparations restore the same study and use translated instructions in every language', () => {
  assert.deepEqual(handStudiesFor(4), []);
  assert.equal(handStudy(-501), undefined);
  const course = readingCourse('es');
  for (const [level,seed] of [[5,-9205],[7,-9207]]) {
    const study = handStudy(seed);
    assert.deepEqual(courseStudy(seed),study);
    assert.deepEqual(course[level-1].slice(0,3).map(p=>p.seed),[-9000-level,seed,level===5 ? -501 : -701]);
    assert.equal(validateStudy(study), true);
    assert.equal(study.fingerprint, studyFingerprint(study));
    assert.deepEqual(study.windows, tuneStudy(level === 5 ? -501 : -701).windows);
    for (const lang of locales) {
      const [page] = handStudiesFor(level,lang);
      assert.equal(page.seed,seed);
      assert.equal(page.variant,study.variant);
      assert.equal(page.title,handStudyTitle(seed,lang));
      assert.ok(page.title && page.instruction && page.prompt);
      if (lang !== 'en') assert.notEqual(page.prompt,handStudiesFor(level,'en')[0].prompt);
    }
    const readingPath = {level, variant:study.variant, source:'midi'};
    const readingResume = {seed, phase:'guided', aid:'focus', seen:true, started:true, assisted:true, beat:3};
    assert.ok(validReadingBlock({type:'reading', bpm:60, readingPath, readingResume}));
    study.bars[0].events[0].notes.push('G5');
    assert.equal(studyFingerprint(handStudy(seed)), study.fingerprint);
  }
});

test('the player can practise a left-only bar before the handoff or sustained accompaniment', () => {
  for (const seed of [-9205,-9207]) {
    const study = handStudy(seed);
    assert.ok(attacks(study.bars[0]).every(e => e.hand === 'L'));
    if (study.level === 5) {
      const handoff = bar => attacks(bar).map(e => [e.hand,e.at,e.notes[0]]);
      assert.deepEqual(handoff(study.bars[1]), handoff(tuneStudy(-501).bars[0]));
      assert.equal(attacks(study.bars.at(-1)).at(-1).hand,'L');
    } else {
      for (const bar of study.bars) {
        const bass = attacks(bar).find(e => e.hand === 'L');
        assert.deepEqual([bass.at,bass.dur,bass.notes[0]], [0,4,'C3']);
      }
      assert.equal(attacks(study.bars[1]).length,2);
    }
    const events = study.bars.flatMap((bar,i) => attacks(bar).map(e => ({
      time:1000*(i*4+e.at), duration:1000*e.dur, midi:pitchToMidi(e.notes[0]),
    })));
    const grade = () => evaluatePerformance(study,{bpm:60, events, completed:true, click:true});
    const result = grade();
    assert.equal(result.correct,events.length);
    assert.equal(result.targetsHit,result.targets);
    assert.ok(result.holdsCorrect);
    if (study.level === 7) {
      events[0].duration = 1000;
      assert.equal(grade().holdsCorrect,false);
    } else {
      events[6].midi = 65;
      assert.ok(grade().targetsHit < result.targets);
    }
  }
});
