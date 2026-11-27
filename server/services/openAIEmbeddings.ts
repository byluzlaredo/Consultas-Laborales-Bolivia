export const OPENAI_EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small';
export const OPENAI_EMBEDDING_DIMENSIONS = Number(process.env.OPENAI_EMBEDDING_DIMENSIONS) || 768;

interface OpenAIEmbeddingResponse {
  data?: Array<{ index: number; embedding: number[] }>;
  error?: { message?: string };
  usage?: { prompt_tokens?: number; total_tokens?: number };
}

export interface OpenAIEmbeddingUsage {
  promptTokens: number | null;
  totalTokens: number | null;
}

export const createOpenAIEmbeddings = async (
  texts: string[],
  onUsage?: (usage: OpenAIEmbeddingUsage) => void
): Promise<number[][]> => {
  if (texts.length === 0) return [];
  if (!Number.isInteger(OPENAI_EMBEDDING_DIMENSIONS) || OPENAI_EMBEDDING_DIMENSIONS < 1) {
    throw new Error('OPENAI_EMBEDDING_DIMENSIONS debe ser un entero positivo.');
  }
  if (texts.some((text) => typeof text !== 'string' || text.trim().length === 0)) {
    throw new Error('No se pueden generar embeddings para fragmentos vacíos.');
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Configura OPENAI_API_KEY en el archivo .env para generar embeddings');

  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_EMBEDDING_MODEL,
      input: texts,
      dimensions: OPENAI_EMBEDDING_DIMENSIONS,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  const result = await response.json().catch(() => ({})) as OpenAIEmbeddingResponse;
  if (!response.ok) {
    throw new Error(result.error?.message || `OpenAI Embeddings respondió HTTP ${response.status}`);
  }
  const promptTokens = result.usage?.prompt_tokens;
  const totalTokens = result.usage?.total_tokens;
  onUsage?.({
    promptTokens: promptTokens !== undefined && Number.isFinite(promptTokens) ? promptTokens : null,
    totalTokens: totalTokens !== undefined && Number.isFinite(totalTokens) ? totalTokens : null,
  });

  const vectors = result.data?.slice().sort((left, right) => left.index - right.index);
  if (!vectors || vectors.length !== texts.length || vectors.some((item) =>
    !Array.isArray(item.embedding)
    || !Number.isInteger(item.index)
    || item.embedding.length !== OPENAI_EMBEDDING_DIMENSIONS
    || item.embedding.some((value) => !Number.isFinite(value))
  ) || vectors.some((item, index) => item.index !== index)) {
    throw new Error('OpenAI Embeddings devolvió vectores incompletos o de dimensión incorrecta');
  }

  return vectors.map((item) => item.embedding);
};
