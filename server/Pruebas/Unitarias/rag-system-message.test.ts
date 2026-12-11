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
  assert.match(messages[0].content, /220-350 palabras/);
  assert.match(messages[0].content, /de 2 a 4 subtítulos Markdown breves y descriptivos/);
  assert.match(messages[0].content, /Evita párrafos corridos en respuestas de varios temas/);
  assert.match(messages[0].content, /No uses una plantilla fija/);
  assert.match(messages[0].content, /Distingue lo confirmado por las fuentes, la interpretación y las recomendaciones prácticas/);
  assert.match(messages[0].content, /no presentes el caso como resuelto/);
  assert.match(messages[0].content, /prioriza normativa boliviana vigente respaldada/);
  assert.match(messages[0].content, /la interfaz muestra las referencias legales debajo/);
  assert.match(messages[0].content, /ni termines preguntando por costumbre/);
  assert.ok(messages[0].content.indexOf('No uses una plantilla fija') > messages[0].content.indexOf('Responde en español.'));
  assert.deepEqual(messages[1], { role: 'user', content: '¿Qué establece la norma?' });
});

test('incluye la pauta de recuperación y aplicación del Decreto Ley 16187', () => {
  assert.match(LEGAL_SYSTEM_PROMPT, /Decreto Ley N\.º 16187, artículo 2/);
  assert.match(LEGAL_SYSTEM_PROMPT, /contrataciones sucesivas/);
  assert.match(LEGAL_SYSTEM_PROMPT, /conversión a contrato por tiempo indefinido/);
  assert.match(LEGAL_SYSTEM_PROMPT, /no concluyas automáticamente/);
});

test('fija la extensión detallada y aplica el límite técnico en las instrucciones del modelo', () => {
  const messages = buildChatMessages(
    'Responde en español.',
    'Resume la consulta.',
    'gpt-6-luna',
    256
  );

  assert.match(messages[0].content, /NIVEL DE EXTENSIÓN FIJO: DETALLADA/);
  assert.match(messages[0].content, /no superes 204 tokens de salida/);
});

test('las reglas adaptativas prevalecen sobre una plantilla guardada en el prompt', () => {
  const savedPrompt = '## Estructura general de respuestas\n1. Respuesta directa\n7. Fuentes';
  const messages = buildChatMessages(savedPrompt, '¿Qué establece la norma?', 'gpt-6-luna');
  const content = messages[0].content;

  assert.ok(content.indexOf('No uses una plantilla fija') > content.indexOf('7. Fuentes'));
  assert.match(content, /no agregues una sección de "Fuentes" o "Referencias"/);
  assert.match(content, /la interfaz muestra las referencias legales debajo de la respuesta/);
});
