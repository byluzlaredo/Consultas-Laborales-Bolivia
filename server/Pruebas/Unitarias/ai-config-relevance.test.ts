import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMinRelevance } from '../../controllers/aiConfigController.js';

test('RF13 acepta umbrales de relevancia dentro del máximo efectivo del RAG', () => {
  assert.equal(validateMinRelevance(0), true);
  assert.equal(validateMinRelevance(0.2), true);
  assert.equal(validateMinRelevance(0.45), true);
  assert.equal(validateMinRelevance(0.5), false);
  assert.equal(validateMinRelevance(1), false);
});

test('RF13 rechaza un umbral de relevancia fuera del intervalo o no numérico', () => {
  assert.equal(validateMinRelevance(-0.1), false);
  assert.equal(validateMinRelevance(0.451), false);
  assert.equal(validateMinRelevance(''), false);
});
