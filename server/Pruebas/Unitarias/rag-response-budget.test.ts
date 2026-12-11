import test from 'node:test';
import assert from 'node:assert/strict';
import { getResponseBudget, getResponseLengthInstruction } from '../../services/ragChatService.js';

test('adapta la instruccion de respuesta al presupuesto de tokens', () => {
  // Arrange
  const shortBudget = getResponseBudget(256);
  const detailedBudget = getResponseBudget(2048);

  // Act
  const shortInstruction = getResponseLengthInstruction(256);
  const detailedInstruction = getResponseLengthInstruction(2048);

  // Assert
  assert.equal(shortBudget, 204);
  assert.equal(detailedBudget, 1638);
  assert.match(shortInstruction, /204 tokens/);
  assert.match(detailedInstruction, /1638 tokens/);
  assert.match(shortInstruction, /NIVEL DE EXTENSIÓN FIJO: DETALLADA/);
  assert.match(detailedInstruction, /220-350 palabras/);
  assert.match(shortInstruction, /El límite es un máximo/);
});

test('mantiene el nivel detallado y trata el límite de tokens como máximo técnico', () => {
  const instruction = getResponseLengthInstruction(2048);

  assert.match(instruction, /DETALLADA/);
  assert.doesNotMatch(instruction, /BREVE|NORMAL/);
  assert.match(instruction, /El límite es un máximo, no una orden de llenarlo/);
});