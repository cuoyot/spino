import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMImplementation } from '@xmldom/xmldom';
import { lesson, concepts, renderConcept, variantTitle } from '../src/reading/lessons.js';
import { chapters, lessons } from '../src/reading/lessons-copy.js';
import { variants, supplemental } from '../src/reading/lessons-terms.js';
import { conceptStudy, routes } from '../src/reading/lessons-illustrations.js';
import { variantsFor } from '../src/reading/studies.js';
import { scoreLayout, beatMarks } from '../src/reading/notation-layout.js';

const locales = ['en', 'es', 'ca', 'de', 'hu'];

test('Every exercise and sign has a complete translation and the same stable identity', () => {
  const ids = concepts().map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 28 + Object.keys(supplemental).length);
  for (const [j, lang] of locales.entries()) {
    assert.equal(lessons[lang].length, 28);
    assert.equal(chapters[lang].length, 7);
    assert.deepEqual(concepts(lang).map(x => x.id), ids);
    for (let level = 1; level <= 28; level++) {
      const row = lesson(level, lang);
      assert.equal(row.chapter, chapters[lang][Math.floor((level - 1) / 4)]);
      assert.ok(concepts(lang).find(x => x.level === level));
      for (const key of ['title','objective','goal','tip']) assert.ok(row[key].trim());
      for (const v of variantsFor(level)) {
        const name = variantTitle(level, lang, v);
        assert.equal(name, variants[v][j]);
        assert.ok(name.trim() && lesson(level, lang, v).tip.trim());
      }
    }
    for (const [id, value] of Object.entries(supplemental)) {
      const item = concepts(lang).find(x => x.id === id);
      for (const key of ['title', 'tip', 'goal']) {
        assert.equal(item[key], value[key][j]);
        assert.ok(item[key].trim());
      }
    }
  }
  assert.deepEqual(lesson(1, 'es-ES'), lesson(1, 'es'));
  assert.deepEqual(lesson(1, 'eo'), lesson(1, 'en'));
  assert.throws(() => lesson(29), RangeError);
  assert.throws(() => renderConcept(null, 'unknown'), RangeError);
});

test('Original score samples fill each staff, preserve ties and isolate the position change', () => {
  for (const { id, level } of concepts()) {
    if (supplemental[id]) continue;
    for (const compact of [false, true]) {
      const score = conceptStudy(id, level, compact);
      const ties = {};
      let changes = 0;
      for (const bar of score.bars) {
        const end = {};
        for (const e of bar.events) {
          assert.equal(e.at, end[e.hand] || 0);
          end[e.hand] = e.at + e.dur;
          if (e.tieIn) assert.deepEqual(ties[e.hand], e.notes);
          else assert.equal(ties[e.hand], undefined);
          ties[e.hand] = e.tieOut ? e.notes : undefined;
          if (e.move) {
            assert.equal(level, 12);
            assert.deepEqual(e.notes, ['A4']);
            assert.equal(e.finger, 5);
            changes++;
          }
        }
        assert.ok(Object.values(end).every(length => length === bar.beats), id);
      }
      assert.ok(Object.values(ties).every(value => value === undefined));
      assert.equal(changes, !compact && level === 12 ? 1 : 0);
      assert.equal(score.beats, score.bars.reduce((sum, b) => sum + b.beats, 0));
      for (const width of [280, 768]) {
        const plan = scoreLayout(score, {width, size: 12});
        if (id === 'pickup') assert.equal(beatMarks(score, plan.bars[0])[0].label,'4');
        if (id === 'compound') assert.deepEqual(beatMarks(score, plan.bars[0]).map(b => b.label),['1','·','·','2','·','·']);
      }
    }
  }
});

test('Removing cues keeps all printed score symbols, geometry and written directions', () => {
  const xml = new DOMImplementation().createDocument(null, 'div', null);
  const old = globalThis.document;
  globalThis.document = {
    createElement() { return { style: {}, appendChild(node) { this.node = node; } }; },
    createElementNS: xml.createElementNS.bind(xml),
  };
  try {
    for (const id of Object.keys(supplemental)) {
      for (const width of [280, 360, 760]) {
        const container = { clientWidth: width, replaceChildren(host) { this.svg = host.node; } };
        for (const lang of locales) {
          renderConcept(container, id, {lang, help:true});
          const guided = container.svg;
          const name = guided.getAttribute('aria-label');
          assert.ok(name.includes(concepts(lang).find(c => c.id === id).tip));
          assert.ok(guided.lastChild.textContent.trim());
          if (routes[id]) assert.ok(guided.lastChild.textContent.includes(routes[id].join('  →  ')));
          renderConcept(container, id, {lang, help:false});
          const plain = container.svg;
          assert.equal(plain.getAttribute('viewBox'), guided.getAttribute('viewBox'));
          assert.equal(plain.lastChild.textContent, '');
          assert.equal(plain.firstChild.toString(), guided.firstChild.toString());
          assert.ok(!plain.toString().includes('NaN'));
          if (id === 'coda') assert.match(plain.textContent,/To Coda.*D\.S\. al Coda/);
          if (id === 'tremolo') assert.ok(plain.textContent.includes('\ue220'));
          if (id === 'dynamics') assert.match(plain.textContent,/\ue520.*\ue522/);
        }
      }
    }
    assert.deepEqual(routes.coda, [1,2,3,4,5,2,3,6]);
    assert.deepEqual(routes.endings, [1,2,3,1,2,4]);
  } finally {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  }
});
