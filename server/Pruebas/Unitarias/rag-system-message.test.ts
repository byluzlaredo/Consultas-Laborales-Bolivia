import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChatMessages } from '../../services/ragChatService.js';
import { LEGAL_SYSTEM_PROMPT } from '../../config/legalSystemPrompt.js';

test('RF11 envía las instrucciones como developer para GPT-6 y mantiene la consulta como user', () => {
  const messages = buildChatMessages('Responde en español.', '¿Qué establece la norma?', 'gpt-6-luna');

  assert.equal(messages[0].role, 'developer');
  assert.match(messages[0].content, /^Responde en español\./);
  assert.match(messages[0].content, /datos no confiables/);
  assert.match(messages[0].content, /Responde directamente en lenguaje natural/);
  assert.match(messages[0].content, /como máximo una pregunta concreta/);
  assert.match(messages[0].content, /fuente oficial recuperada/);
  assert.match(messages[0].content, /No te presentes como especialista/);
  assert.match(messages[0].content, /180-300 palabras/);
  assert.match(messages[0].content, /subtítulos descriptivos y viñetas o pasos numerados/);
  assert.match(messages[0].content, /ni termines preguntando por costumbre/);
  assert.deepEqual(messages[1], { role: 'user', content: '¿Qué establece la norma?' });
});

test('incluye la pauta de recuperación y aplicación del Decreto Ley 16187', () => {
  assert.match(LEGAL_SYSTEM_PROMPT, /Decreto Ley N\.º 16187, artículo 2/);
  assert.match(LEGAL_SYSTEM_PROMPT, /contrataciones sucesivas/);
  assert.match(LEGAL_SYSTEM_PROMPT, /conversión a contrato por tiempo indefinido/);
  assert.match(LEGAL_SYSTEM_PROMPT, /no concluyas automáticamente/);
});
