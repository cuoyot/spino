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

test('PDF text streams yield all chunks and release the reader on completion or early exit', async () => {
  const Stream = runInNewContext('class ReadableStream extends Base {}\n' +
    'Object.defineProperty(ReadableStream.prototype, Symbol.asyncIterator, { value: undefined, configurable: true });\n' +
    compat + '\nReadableStream', { Base: ReadableStream });
  const stream = new Stream({ start(c) { c.enqueue('2'); c.enqueue('4'); c.close(); } });
  const labels = [];
  for await (const number of stream) labels.push(number);
  assert.deepEqual(labels, ['2', '4']);
  assert.equal(stream.locked, false);
  let cancelled = false;
  const partial = new Stream({ start(c) { c.enqueue('6'); }, cancel() { cancelled = true; } });
  for await (const number of partial) { assert.equal(number, '6'); break; }
  assert.ok(cancelled);
  assert.equal(partial.locked, false);
});
