import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialNotebookLanguage } from '../src/companion/store.js';

test('new notebooks use the primary language and preserve the Galician fallback', () => {
  for (const [language, expected] of [
    ['ca-ES-valencia', 'ca'], ['es-MX', 'es'], ['gl-ES', 'es'],
    ['en-GB', 'en'], ['DE-at', 'de'], ['hu_HU', 'hu'], ['hu', 'hu'],
  ]) {
    assert.equal(initialNotebookLanguage({ language }), expected);
    assert.equal(initialNotebookLanguage({ language, languages: ['en-US', 'de'] }), expected);
  }
});

test('unsupported primary languages use the first supported alternative in device order', () => {
  assert.equal(initialNotebookLanguage({ language: 'fr', languages: ['fr', 'it', 'hu-HU', 'de'] }), 'hu');
  assert.equal(initialNotebookLanguage({ languages: ['pt', 'de-CH', 'es'] }), 'de');
  assert.equal(initialNotebookLanguage({ languages: ['fr', 'gl', 'ca'] }), 'es');
});

test('missing or unsupported preferences default to English', () => {
  assert.equal(initialNotebookLanguage(), 'en');
  assert.equal(initialNotebookLanguage({ language: 'fr-CA', languages: ['fr', 'it', 'deu'] }), 'en');
  assert.equal(initialNotebookLanguage({ language: '', languages: [null, ''] }), 'en');
});
