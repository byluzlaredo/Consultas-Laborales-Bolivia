import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateRagCitations } from '../../services/ragEvaluation.js';

test('evalúa recuperación de norma y artículo ignorando mayúsculas y tildes', () => {
  const result = evaluateRagCitations(
    [{ normativaContains: 'Ley General del Trabajo', articuloContains: 'Artículo 46' }],
    [{ normativa: 'LEY GENERAL DEL TRABAJO', articulo: 'CAPÍTULO III / Artículo 46: Jornada' }]
  );

  assert.equal(result.precision, 1);
  assert.equal(result.recall, 1);
});

test('no cuenta citas irrelevantes como fuentes esperadas recuperadas', () => {
  const result = evaluateRagCitations(
    [{ normativaContains: 'Decreto Supremo 4709' }],
    [{ normativa: 'Ley General del Trabajo', articulo: 'Artículo 46' }]
  );

  assert.equal(result.precision, 0);
  assert.equal(result.recall, 0);
});

test('penaliza citas adicionales y fuentes esperadas ausentes', () => {
  const result = evaluateRagCitations(
    [
      { normativaContains: 'Ley General del Trabajo', articuloContains: 'Artículo 46' },
      { normativaContains: 'Decreto Supremo 1802' },
    ],
    [
      { normativa: 'Ley General del Trabajo', articulo: 'Artículo 46' },
      { normativa: 'Norma no esperada', articulo: 'Artículo 1' },
    ]
  );

  assert.equal(result.precision, 0.5);
  assert.equal(result.recall, 0.5);
});

test('devuelve cero para precisión y cobertura cuando no hay citas', () => {
  const result = evaluateRagCitations(
    [{ normativaContains: 'Ley General del Trabajo' }],
    []
  );

  assert.equal(result.precision, 0);
  assert.equal(result.recall, 0);
});
