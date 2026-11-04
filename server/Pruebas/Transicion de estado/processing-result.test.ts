import assert from 'node:assert/strict';
import test from 'node:test';
import { formatProcessingError } from '../../modules/processing/legalProcessingService.js';

test('RF08: identifica un PDF sin contenido extraíble como fallo de extracción', () => {
  assert.equal(
    formatProcessingError(new Error('PDF escaneado sin texto extraíble')),
    'Fallo en la extracción o fragmentación del texto normativo'
  );
});