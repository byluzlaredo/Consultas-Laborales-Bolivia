import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPdfMetadata } from '../../modules/normativa/normativa.controller.js';

test('registra las cargas PDF como locales con fecha actual de Bolivia', () => {
  const metadata = createLocalPdfMetadata(new Date('2026-12-10T16:00:00.000Z'));

  assert.deepEqual(metadata, {
    fuente: 'PDF local',
    fecha_publicacion: '2026-12-10',
  });
});
