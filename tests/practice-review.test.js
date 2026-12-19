import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestPracticeReview } from '../src/companion/practice-review.js';

const practice = (date, overrides = {}) => ({date, elapsedMs: 120000, ...overrides});
const first = practice('2026-11-29');
const second = practice('2026-12-01');
const third = practice('2026-12-12', {mood: 1, status: 'partial'});

function fixture() {
  const values = new Map(), requests = [];
  const options = {
    saved: third,
    sessions: [third, second, first],
    storage: {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)},
    notebook: {playInstallSource: async () => ({installedByPlay: true})},
    ready: () => true,
    request: async (...args) => { requests.push(args); },
  };
  return {run: overrides => requestPracticeReview({...options, ...overrides}), requests, values};
}

test('three distinct practice dates trigger one neutral Play request with no notebook payload', async () => {
  const {run, requests, values} = fixture();
  await run({sessions: [third, {...third, mood: 5}, second, practice(first.date, {elapsedMs: 0}), practice(first.date, {manual: true})]});
  await run({saved: practice('2026-12-13', {elapsedMs: 0})});
  await run({saved: practice('2026-12-13', {manual: true})});
  assert.equal(values.size, 0);
  assert.equal(requests.length, 0);
  await Promise.all([run(), run()]);
  await run({saved: practice('2026-12-13', {quickScore: {points: 0}})});
  assert.deepEqual(requests, [[]]);
  assert.deepEqual([...values.values()], ['requested']);
});

test('sideloads, unsupported installers and busy screens do not consume the request', async () => {
  const {run, requests, values} = fixture();
  await run({notebook: {playInstallSource: async () => ({installedByPlay: false})}});
  await run({notebook: {playInstallSource: async () => { throw Error('Unavailable'); }}});
  await run({ready: () => false});
  let ready = true;
  await run({ready: () => ready, notebook: {playInstallSource: async () => {
    ready = false;
    return {installedByPlay: true};
  }}});
  assert.equal(values.size, 0);
  assert.equal(requests.length, 0);
  await run();
  assert.equal(requests.length, 1);
});

test('a failed local write prevents a prompt and a failed native request never loops', async () => {
  const {run, requests, values} = fixture();
  await run({storage: {getItem: () => null, setItem() { throw Error('Full'); }}});
  assert.equal(values.size, 0);
  let attempts = 0;
  await run({request: async () => { attempts++; throw Error('Unavailable'); }});
  await run();
  assert.equal(attempts, 1);
  assert.equal(requests.length, 0);
});
