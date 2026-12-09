import test from 'node:test';
import assert from 'node:assert/strict';
import { NormativaService } from '../../modules/normativa/normativa.service.js';

test('RF05: acepta PDF válido y rechaza formato no permitido', () => {
  // Arrange
  const ok = NormativaService.validateFile({ originalname: 'ley.pdf', mimetype: 'application/pdf', size: 10 * 1024 * 1024 });
  const badFormat = NormativaService.validateFile({ originalname: 'ley.jpg', mimetype: 'image/jpeg', size: 2 * 1024 * 1024 });

  // Act
  const validResult = ok;
  const invalidResult = badFormat;

  // Assert
  assert.equal(validResult.valid, true);
  assert.equal(invalidResult.valid, false);
  assert.equal(invalidResult.message, 'Formato de archivo no válido. Solo se permiten archivos PDF');
});

test('RF06: verifica la firma binaria PDF en el servidor', () => {
  const validPdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(32)]);
  const invalidPdf = Buffer.from('Esto no es un PDF aunque se llame norma.pdf');

  assert.deepEqual(NormativaService.validatePdfContent(validPdf), { valid: true });
  assert.equal(NormativaService.validatePdfContent(invalidPdf).valid, false);
});

test('RF06: permite exactamente 20 MB y valida fecha calendario', () => {
  const maximumFile = NormativaService.validateFile({
    originalname: 'norma.pdf',
    mimetype: 'application/pdf',
    size: 20 * 1024 * 1024,
  });
  const validDate = NormativaService.validateMetadata({
    titulo: 'Norma',
    tipo: 'Ley',
    numero: '1',
    fuente: 'Gaceta Oficial',
    fecha_publicacion: '2024-02-29',
  });
  const invalidDate = NormativaService.validateMetadata({
    titulo: 'Norma',
    tipo: 'Ley',
    numero: '1',
    fuente: 'Gaceta Oficial',
    fecha_publicacion: '2023-02-29',
  });

  assert.equal(maximumFile.valid, true);
  assert.equal(validDate.valid, true);
  assert.equal(invalidDate.valid, false);
});

test('acepta los tipos de documento usados por códigos, jurisprudencia e instructivos', () => {
  const types = ['Código', 'Decreto Ley', 'Jurisprudencia', 'Instructivo'] as const;

  for (const tipo of types) {
    const result = NormativaService.validateMetadata({
      titulo: 'Documento',
      tipo,
      numero: '1',
      fuente: 'PDF local',
      fecha_publicacion: '2024-01-01',
    });

    assert.equal(result.valid, true, `Debe aceptar el tipo ${tipo}`);
  }
});

test('normaliza el tipo y número legal para bloquear duplicados con formato distinto', () => {
  const firstKey = NormativaService.getNormativaDeduplicationKey({
    titulo: 'Decreto Supremo 4928',
    tipo: 'Decreto Supremo',
    numero: '4928',
  });
  const formattedDuplicateKey = NormativaService.getNormativaDeduplicationKey({
    titulo: 'Otra forma del mismo decreto',
    tipo: 'decreto supremo',
    numero: 'N° 4.928',
  });
  const differentNumberKey = NormativaService.getNormativaDeduplicationKey({
    titulo: 'Decreto Supremo 4929',
    tipo: 'Decreto Supremo',
    numero: '4929',
  });

  assert.equal(firstKey, formattedDuplicateKey);
  assert.notEqual(firstKey, differentNumberKey);
});