import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ATTEMPTS, STALE_AFTER_MINUTES } from '../../modules/processing/legalProcessingService.js';

test('RF08/RF09: limita reintentos y recupera trabajos interrumpidos', () => {
  assert.equal(MAX_ATTEMPTS, 3);
  assert.equal(STALE_AFTER_MINUTES, 15);
});