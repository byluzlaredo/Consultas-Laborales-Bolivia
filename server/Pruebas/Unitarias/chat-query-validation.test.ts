import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createChatRateLimiter,
  normalizeChatQuery,
  isValidLaborQuery,
  isValidFollowUp,
  isValidRequestId,
  INVALID_QUERY_MESSAGE,
} from '../../controllers/chatController.js';

test('RF12 limpia controles y espacios repetidos sin perder la pregunta', () => {
  const question = normalizeChatQuery('  ¿Cuánto\x00 me\ncorresponde\tpor despido?  ');

  assert.equal(question, '¿Cuánto me corresponde por despido?');
  assert.equal(isValidLaborQuery(question), true);
});

test('RF12 rechaza entradas vacías y solo controles con el mensaje obligatorio', () => {
  for (const input of ['', '   ', '\u0000\u0007']) {
    const question = normalizeChatQuery(input);
    assert.equal(isValidLaborQuery(question), false);
  }
  assert.equal(INVALID_QUERY_MESSAGE, 'Ingrese una consulta válida para procesar');
});

test('RF12 rechaza valores que no sean texto', () => {
  assert.equal(normalizeChatQuery(null), '');
  assert.equal(normalizeChatQuery({ question: 'consulta' }), '');
});

test('acepta respuestas breves como seguimiento de una conversación existente', () => {
  assert.equal(isValidFollowUp('ayer'), true);
  assert.equal(isValidFollowUp('sí'), true);
  assert.equal(isValidFollowUp('no'), true);
  assert.equal(isValidFollowUp('  '), false);
  assert.equal(isValidFollowUp('?'), false);
  assert.equal(isValidLaborQuery('ayer'), false);
});

test('RF15 valida identificadores idempotentes UUID', () => {
  assert.equal(isValidRequestId('915b9c68-4f4b-4b46-9e4b-3709f9e5805a'), true);
  assert.equal(isValidRequestId('not-a-uuid'), false);
});

test('seguridad limita consultas por usuario y libera el límite al terminar la ventana', () => {
  const checkLimit = createChatRateLimiter(2, 60_000);

  assert.equal(checkLimit(1, 1000).allowed, true);
  assert.equal(checkLimit(1, 2000).allowed, true);
  assert.deepEqual(checkLimit(1, 3000), { allowed: false, retryAfterSeconds: 58 });
  assert.equal(checkLimit(2, 3000).allowed, true);
  assert.equal(checkLimit(1, 61_001).allowed, true);
});
