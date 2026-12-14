import test from 'node:test';
import assert from 'node:assert/strict';
import {featureDraft, featureLabel} from '../src/companion/feature-request.js';
import {releaseNoticeMarkup} from '../src/companion/release-notice.js';

test('feature request keeps user input in the email body',()=>{
  const text='¡Más! &bcc=test@example.com\n# 🎶';
  const draft=featureDraft('6.3.0-beta.4', text,'  ');
  const url=new URL(draft.url);
  assert.equal(url.pathname,'support@spinoapp.com');
  assert.deepEqual([...url.searchParams.keys()],['subject','body']);
  assert.equal(url.searchParams.get('body'),text+'\n\nSPino 6.3.0-beta.4');
  for(const lang of ['en','es','ca','de','hu']) assert.ok(releaseNoticeMarkup('6.3.0-beta.4',lang).includes(featureLabel(lang)));
});

test('draft includes the optional reason without changing the address',()=>{
  const {body,url}=featureDraft('6.3.0-beta.4','  Repeat bars  ','  Practise a transition ');
  assert.equal(body,'Repeat bars\n\nPractise a transition\n\nSPino 6.3.0-beta.4');
  assert.equal(new URL(url).pathname,'support@spinoapp.com');
});
