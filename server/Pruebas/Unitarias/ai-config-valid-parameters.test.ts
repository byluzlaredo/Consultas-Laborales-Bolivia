import test from 'node:test';
import assert from 'node:assert/strict';
import { getModelMaxOutputTokens, validateModelParameters } from '../../controllers/aiConfigController.js';

test('RF09 acepta temperatura y max_tokens dentro del rango permitido', () => {
  // Arrange
  const validParameters = [[0.2, 500], [0.0, 256], [2.0, 128000]] as const;

  // Act
  const results = validParameters.map(([temperature, maxTokens]) => validateModelParameters(temperature, maxTokens));

  // Assert
  assert.deepEqual(results, [true, true, true]);
  assert.equal(getModelMaxOutputTokens('gpt-6-luna'), 128000);
  assert.equal(getModelMaxOutputTokens('gpt-4o-mini'), 16384);
  assert.equal(validateModelParameters(0.2, 16385, getModelMaxOutputTokens('gpt-4o-mini')), false);
});