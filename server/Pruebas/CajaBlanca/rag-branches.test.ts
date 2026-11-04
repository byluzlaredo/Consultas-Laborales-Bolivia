import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeQuery } from '../../services/ragChatService.js';

test('caja blanca cubre ramas de calculo y denuncia del analizador RAG', () => {
  // Arrange
  const calculation = analyzeQuery('me despidieron despues de trabajar 5 anos', '');
  const complaint = analyzeQuery('mi jefe me amenaza con quitarme horas pagadas', '');

  // Act
  const intents = [calculation.intent, complaint.intent];

  // Assert
  assert.deepEqual(intents, ['calculo', 'denuncia']);
  assert.equal(calculation.facts.despido, true);
  assert.equal(complaint.facts.posibleConflicto, true);
});

test('la consulta semantica incorpora terminos laborales segun la intención detectada', () => {
  const analysis = analyzeQuery('¿Cuánto es la indemnización por despido injustificado en Bolivia?', '');

  assert.match(analysis.retrievalQuery, /despido/);
  assert.match(analysis.retrievalQuery, /indemnización/);
  assert.match(analysis.retrievalQuery, /finiquito/);
});