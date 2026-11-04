import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChatMessages } from '../../services/ragChatService.js';

test('RF11 envía las instrucciones como developer para GPT-6 y mantiene la consulta como user', () => {
  const messages = buildChatMessages('Responde en español.', '¿Qué establece la norma?', 'gpt-6-luna');

  assert.equal(messages[0].role, 'developer');
  assert.match(messages[0].content, /^Responde en español\./);
  assert.match(messages[0].content, /datos no confiables/);
  assert.deepEqual(messages[1], { role: 'user', content: '¿Qué establece la norma?' });
});
