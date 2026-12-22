import test from 'node:test';
import assert from 'node:assert/strict';
import {deliverAndroid} from '../src/companion/social-share-android.js';

test('Android delivers the reviewed selection in order without passing private filenames', async () => {
  const files = [new File(['jpeg'], 'personal.jpg', {type:'image/jpeg'}),
    new File([new Uint8Array(270000).fill(44), 'abc'], 'other.mp4', {type:'video/mp4;codecs=avc1'})];
  const parts = [[], []];
  const plugin = {
    begin:async ({files}) => {
      assert.deepEqual(files, [{type:'image/jpeg', size:4}, {type:'video/mp4', size:270003}]);
      return {token:'batch'};
    },
    append:async ({token, index, offset, base64}) => {
      assert.equal(token, 'batch');
      assert.equal(offset, Buffer.concat(parts[index]).length);
      parts[index].push(Buffer.from(base64, 'base64'));
    },
    deliver:async data => {
      assert.deepEqual(data, {token:'batch', action:'share', title:'Compartir'});
      assert.equal(parts[0].length, 1);
      assert.equal(parts[1].length, 2);
      for (const [i, file] of files.entries()) {
        assert.deepEqual(Buffer.concat(parts[i]), Buffer.from(await file.arrayBuffer()));
      }
      return {completed:true};
    }
  };
  assert.equal(await deliverAndroid(files, 'share', 'es', plugin), true);
});

test('Chooser cancellation, ambiguous results and failed uploads never count as completed', async () => {
  const files = [new File(['jpeg'], 'private.jpg', {type:'image/jpeg'})];
  const plugin = {
    begin:async () => ({token:'batch'}),
    append:async () => {},
    deliver:async () => ({completed:false})
  };
  assert.equal(await deliverAndroid(files, 'share', 'en', plugin), false);
  plugin.deliver = async () => ({});
  assert.equal(await deliverAndroid(files, 'share', 'en', plugin), false);
  let aborted;
  plugin.abort = async data => { aborted = data.token; };
  plugin.append = async () => { throw Error('Disk full'); };
  await assert.rejects(deliverAndroid(files, 'save', 'en', plugin), /Disk full/);
  assert.equal(aborted, 'batch');
});
