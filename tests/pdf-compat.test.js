import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const compat = readFileSync(new URL('../src/companion/pdf-compat.js', import.meta.url), 'utf8');

test('PDF loading supports WebViews without Promise.withResolvers', async () => {
  const P = runInNewContext('delete Promise.withResolvers;\n' + compat + '\nPromise');
  const first = P.withResolvers();
  first.resolve(42);
  assert.equal(await first.promise, 42);
  const second = P.withResolvers();
  second.reject(new Error('Invalid PDF'));
  await assert.rejects(second.promise, /Invalid PDF/);
  assert.equal(Object.keys(P).includes('withResolvers'), false);
});

test('PDF compatibility leaves existing Promise.withResolvers intact', () => {
  const existing = () => {};
  const method = runInNewContext('Promise.withResolvers = existing;\n' + compat + '\nPromise.withResolvers', { existing });
  assert.equal(method, existing);
});

test('PDF font metadata transfers to a fixed buffer in older WebViews', () => {
  const BufferType = runInNewContext('delete ArrayBuffer.prototype.transferToFixedLength;\n' + compat + '\nArrayBuffer', { structuredClone });
  const source = new BufferType(3);
  new Uint8Array(source).set([7, 8, 9]);
  const trimmed = source.transferToFixedLength(2);
  assert.equal(source.byteLength, 0);
  assert.deepEqual([...new Uint8Array(trimmed)], [7, 8]);
  assert.deepEqual([...new Uint8Array(trimmed.transferToFixedLength(4))], [7, 8, 0, 0]);
});
