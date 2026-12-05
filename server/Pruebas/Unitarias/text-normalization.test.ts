import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeTextForSave,
  normalizeMultilineTextForSave,
} from '../../utils/textNormalization.js';

test('colapsa espacios repetidos y elimina espacios de los extremos', () => {
  assert.equal(normalizeTextForSave('  Lu       CIA  '), 'Lu CIA');
});

test('normaliza párrafos sin aceptar líneas ni espacios vacíos excesivos', () => {
  assert.equal(
    normalizeMultilineTextForSave('  Normativa  laboral \n\n\n para   el   sector público  '),
    'Normativa laboral\n\npara el sector público'
  );
});
