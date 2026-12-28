import test from 'node:test';
import assert from 'node:assert/strict';
import { lesson, concepts, renderConcept, variantTitle } from '../src/reading/lessons.js';
import { chapters, lessons } from '../src/reading/lessons-copy.js';
import { variants, supplemental } from '../src/reading/lessons-terms.js';
import { conceptStudy } from '../src/reading/lessons-illustrations.js';
import { routes } from '../src/reading/sign-studies.js';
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
      assert.ok(Object.values(ties).every(value => value === undefined), id);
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

// VexFlow needs both a detached SVG tree and a canvas for measuring glyphs.
class PreviewNode {
  constructor(nodeName) {
    this.nodeName = nodeName;
    this.attrs = {};
    this.style = {};
    this.children = [];
  }
  get firstElementChild() { return this.children[0]; }
  setAttributeNS(_, key, value) { this.setAttribute(key, value); }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return this.attrs[key]; }
  appendChild(node) {
    this.children = this.children.filter(child => child !== node);
    this.children.push(node);
  }
  replaceChildren(...nodes) { this.children = nodes; }
  flat() { return [this, ...this.children.flatMap(n => n.flat())]; }
  querySelector(name) { return this.flat().find(n => n.nodeName === name); }
}

test('Removing cues keeps all printed score symbols, geometry and written directions', t => {
  const prior = globalThis.document;
  t.after(() => {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  });
  const ctx = { measureText:s => ({ width:s.length * 11, actualBoundingBoxAscent:12, actualBoundingBoxDescent:4 }) };
  globalThis.document = {
    createElementNS:(_, name) => new PreviewNode(name),
    createElement:name => name === 'canvas' ? { getContext:() => ctx } : new PreviewNode(name),
  };

  function draw(host, id, lang, help) {
    renderConcept(host, id, {lang, help});
    const svg = host.querySelector('svg');
    const route = host.children.find(n => n.className === 'rp-route')?.textContent;
    const captions = [], ink = [];
    for (const {nodeName, attrs, textContent, style} of svg.flat()) {
      if (nodeName === 'text' && attrs.fill === '#174da6') captions.push(textContent);
      else {
        // VexFlow increments its generated element IDs on every render.
        const {id, 'aria-label':description, ...geometry} = attrs;
        ink.push({ nodeName, geometry, style, textContent });
      }
    }
    assert.ok(ink.some(n => n.geometry.class === 'vf-stavenote'));
    assert.doesNotMatch(JSON.stringify(ink), /NaN|Infinity/);
    return { ink, captions, route, text:ink.map(node => node.textContent).join(''), name:svg.getAttribute('aria-label') };
  }
  for (const id of Object.keys(supplemental)) {
    for (const width of [280, 360, 760]) {
      const host = Object.assign(new PreviewNode('div'), {
        clientWidth:width, ownerDocument:{ defaultView:{ innerWidth:width, innerHeight:920 } },
      });
      for (const lang of locales) {
        const label = [id, width, lang].join(' ');
        const guided = draw(host, id, lang, true);
        const plain = draw(host, id, lang, false);
        assert.deepEqual(plain.ink, guided.ink, label);
        assert.deepEqual(plain.captions, [], label);
        assert.equal(plain.route, undefined, label);
        if (routes[id]) assert.equal(guided.route, routes[id].join(' → '), label);
        else assert.ok(guided.captions.some(c => c.trim()), label);
        if (id === 'coda') assert.match(plain.text,/To Coda.*D\.S\. al Coda/);
        if (id === 'tremolo') assert.ok(plain.text.includes('\ue220'));
        if (id === 'dynamics') assert.match(plain.text,/\ue520.*\ue522/);
        const tip = concepts(lang).find(c => c.id === id).tip;
        assert.ok(guided.name.includes(tip), label);
        assert.ok(!plain.name.includes(tip), label);
      }
    }
  }
  assert.deepEqual(routes.coda, [1,2,3,4,5,2,3,6]);
  assert.deepEqual(routes.endings, [1,2,3,1,2,4]);
});
