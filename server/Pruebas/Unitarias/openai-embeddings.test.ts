import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOpenAIEmbeddings,
  OPENAI_EMBEDDING_DIMENSIONS,
} from '../../services/openAIEmbeddings.js';

test('RF09: valida dimensión y conserva la correspondencia por índice', async () => {
  const oldKey = process.env.OPENAI_API_KEY;
  const oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-key-not-sent';
  const first = Array.from({ length: OPENAI_EMBEDDING_DIMENSIONS }, () => 1);
  const second = Array.from({ length: OPENAI_EMBEDDING_DIMENSIONS }, () => 2);
  globalThis.fetch = async () => new Response(JSON.stringify({
    data: [
      { index: 1, embedding: second },
      { index: 0, embedding: first },
    ],
  }), { status: 200 });

  try {
    const vectors = await createOpenAIEmbeddings(['texto uno', 'texto dos']);
    assert.equal(vectors.length, 2);
    assert.equal(vectors[0][0], 1);
    assert.equal(vectors[1][0], 2);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('RF09: rechaza índice duplicado o ausente en la respuesta del proveedor', async () => {
  const oldKey = process.env.OPENAI_API_KEY;
  const oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-key-not-sent';
  const vector = Array.from({ length: OPENAI_EMBEDDING_DIMENSIONS }, () => 0);
  globalThis.fetch = async () => new Response(JSON.stringify({
    data: [
      { index: 0, embedding: vector },
      { index: 0, embedding: vector },
    ],
  }), { status: 200 });

  try {
    await assert.rejects(
      createOpenAIEmbeddings(['texto uno', 'texto dos']),
      /vectores incompletos o de dimensión incorrecta/
    );
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('RF09: no envía fragmentos vacíos al proveedor', async () => {
  const oldKey = process.env.OPENAI_API_KEY;
  const oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-key-not-sent';
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response('{}', { status: 200 });
  };

  try {
    await assert.rejects(createOpenAIEmbeddings([' \n\t ']), /fragmentos vacíos/);
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldKey;
  }
});
