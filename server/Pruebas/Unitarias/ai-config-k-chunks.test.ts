import test from 'node:test';
import assert from 'node:assert/strict';
import { validateKChunks } from '../../controllers/aiConfigController.js';

test('RF09 acepta entre uno y diez fragmentos enteros', () => {
  assert.equal(validateKChunks(1), true);
  assert.equal(validateKChunks(10), true);
});

test('RF09 rechaza cantidades de fragmentos inválidas', () => {
  assert.equal(validateKChunks(0), false);
  assert.equal(validateKChunks(11), false);
  assert.equal(validateKChunks(1.5), false);
  assert.equal(validateKChunks(''), false);
});
