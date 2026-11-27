import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import { config } from '../config/index.js';
import {
  askLegalQuestion,
  closeRagConnections,
  type RagEvaluationTrace,
} from '../services/ragChatService.js';
import {
  OPENAI_EMBEDDING_DIMENSIONS,
  OPENAI_EMBEDDING_MODEL,
} from '../services/openAIEmbeddings.js';
import {
  MAX_TOKENS,
  OVERLAP_TOKENS,
} from '../services/textChunkerService.js';

interface EvaluationCase {
  id: string;
  question: string;
}

interface FragmentReview {
  fragmentId: string;
  topicalRelevance: boolean | null;
  legallySufficient: boolean | null;
  redundant: boolean | null;
  notes: string;
}

interface EvaluationResult {
  id: string;
  question: string;
  status: 'completed' | 'error' | 'skipped';
  serviceConfiguration: RagEvaluationTrace['configuration'] | null;
  answer: string | null;
  retrievalQuery: string | null;
  citations: unknown[];
  context: string | null;
  hasContext: boolean | null;
  candidateCount: number;
  recoveredFragmentCount: number;
  candidates: NonNullable<RagEvaluationTrace['candidates']>;
  retrievedFragments: NonNullable<RagEvaluationTrace['retrievedFragments']>;
  timingsMs: {
    embedding: number | null;
    retrieval: number | null;
    generation: number | null;
    total: number | null;
  };
  usage: {
    embeddingRequests: number;
    embeddingPromptTokens: number | null;
    embeddingTotalTokens: number | null;
    generationPromptTokens: number | null;
    generationCompletionTokens: number | null;
    generationTotalTokens: number | null;
    generationRequests: number;
    generationResponsesWithUsage: number;
  };
  usedBenefitsTool: boolean | null;
  error: string | null;
  manualReview: {
    retrievalStatus: 'pending';
    fragmentReviews: FragmentReview[];
    answerStatus: 'pending';
    supportedClaims: string[];
    unsupportedClaims: string[];
    referencesUsed: string[];
    importantOmissions: string[];
    inconsistencies: string[];
    notes: string;
  };
}

const datasetPath = path.resolve('server/evaluations/legal-rag-suite.json');
const outputRoot = path.resolve(process.env.RAG_EVAL_DIR || 'server/evaluations/results');
const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`;
const runDirectory = path.join(outputRoot, runId);

const asFiniteNumber = (value: unknown): number | null => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const safeError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : 'Error desconocido durante la evaluación.';
  return message
    .replace(/sk-[A-Za-z0-9_-]+/g, '[REDACTED]')
    .replace(/Bearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, 'postgresql://[REDACTED]@');
};

const loadDataset = async (): Promise<EvaluationCase[]> => {
  const dataset = JSON.parse(await readFile(datasetPath, 'utf8')) as unknown;
  if (!Array.isArray(dataset) || dataset.length !== 6) {
    throw new Error('El conjunto técnico debe contener exactamente seis casos.');
  }
  for (const item of dataset) {
    if (
      !item
      || typeof item.id !== 'string'
      || typeof item.question !== 'string'
      || item.question.trim().length === 0
    ) {
      throw new Error('El conjunto técnico contiene un caso inválido.');
    }
  }
  return dataset as EvaluationCase[];
};

const csvValue = (value: unknown): string => {
  const text = value === null || value === undefined
    ? ''
    : typeof value === 'string'
      ? value
      : JSON.stringify(value);
  return `"${text.replace(/"/g, '""')}"`;
};

const toCsv = (headers: string[], rows: Array<Record<string, unknown>>): string =>
  [
    headers.map(csvValue).join(','),
    ...rows.map((row) => headers.map((header) => csvValue(row[header])).join(',')),
  ].join('\r\n') + '\r\n';

const average = (values: Array<number | null>): number | null => {
  const available = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (available.length === 0) return null;
  return available.reduce((sum, value) => sum + value, 0) / available.length;
};

const sumMeasured = (values: Array<number | null>): { total: number | null; measuredValues: number } => {
  const available = values.filter((value): value is number => value !== null && Number.isFinite(value));
  return {
    total: available.length ? available.reduce((sum, value) => sum + value, 0) : null,
    measuredValues: available.length,
  };
};

const inspectDatabase = async (): Promise<{
  system: Record<string, unknown> | null;
  vectorial: Record<string, unknown> | null;
  errors: string[];
}> => {
  const errors: string[] = [];
  const systemPool = new Pool({
    connectionString: config.database.sistema,
    connectionTimeoutMillis: 5000,
  });
  const vectorPool = new Pool({
    connectionString: config.database.vectorial,
    connectionTimeoutMillis: 5000,
  });

  const [system, vectorial] = await Promise.all([
    (async () => {
      try {
        const client = await systemPool.connect();
        try {
          const database = await client.query<{ database: string; version: string }>(
            'SELECT current_database() AS database, current_setting(\'server_version\') AS version'
          );
          const settings = await client.query<{
            temperatura: string | number;
            max_tokens: string | number;
            k_chunks: string | number;
            min_relevance: string | number;
            has_custom_prompt: boolean;
          }>(
            `SELECT temperatura, max_tokens, k_chunks, min_relevance,
                    (system_prompt IS NOT NULL AND btrim(system_prompt) <> '') AS has_custom_prompt
             FROM configuracion_sistema
             WHERE id_configuracion = 1`
          );
          const row = settings.rows[0];
          return {
            database: database.rows[0].database,
            serverVersion: database.rows[0].version,
            storedConfiguration: row
              ? {
                temperature: asFiniteNumber(row.temperatura),
                maxTokens: asFiniteNumber(row.max_tokens),
                topK: asFiniteNumber(row.k_chunks),
                minRelevance: asFiniteNumber(row.min_relevance),
                customPromptStored: row.has_custom_prompt,
              }
              : null,
          };
        } finally {
          client.release();
        }
      } catch (error) {
        errors.push(`Base de datos de sistema: ${safeError(error)}`);
        return null;
      }
    })(),
    (async () => {
      try {
        const client = await vectorPool.connect();
        try {
          const database = await client.query<{ database: string; version: string }>(
            'SELECT current_database() AS database, current_setting(\'server_version\') AS version'
          );
          const dimensions = await client.query<{
            model: string;
            dimensions: number;
            embeddings: string;
          }>(
            `SELECT modelo_embedding AS model, vector_dims(embedding)::int AS dimensions,
                    count(*)::text AS embeddings
             FROM embedding
             GROUP BY modelo_embedding, vector_dims(embedding)
             ORDER BY modelo_embedding, dimensions`
          );
          const extension = await client.query<{ version: string | null }>(
            `SELECT extversion AS version FROM pg_extension WHERE extname = 'vector'`
          );
          const indexes = await client.query<{ name: string; definition: string }>(
            `SELECT indexname AS name, indexdef AS definition
             FROM pg_indexes
             WHERE tablename = 'embedding'
               AND indexdef ILIKE '%vector_cosine_ops%'
             ORDER BY indexname`
          );
          return {
            database: database.rows[0].database,
            serverVersion: database.rows[0].version,
            vectorExtensionVersion: extension.rows[0]?.version ?? null,
            embeddingDimensions: dimensions.rows.map((row) => ({
              model: row.model,
              dimensions: Number(row.dimensions),
              embeddings: Number(row.embeddings),
            })),
            cosineIndexes: indexes.rows,
          };
        } finally {
          client.release();
        }
      } catch (error) {
        errors.push(`Base de datos vectorial: ${safeError(error)}`);
        return null;
      }
    })(),
  ]);

  await Promise.all([systemPool.end(), vectorPool.end()]);
  return { system, vectorial, errors };
};

const evaluateCase = async (testCase: EvaluationCase, databasesReady: boolean): Promise<EvaluationResult> => {
  const trace: RagEvaluationTrace = {};
  const startedAt = performance.now();
  let status: EvaluationResult['status'] = 'completed';
  let answer: string | null = null;
  let citations: unknown[] = [];
  let error: string | null = null;

  if (!databasesReady) {
    status = 'skipped';
    error = 'No se ejecutó: una o ambas bases de datos no estuvieron disponibles durante la inspección previa.';
  } else if (!process.env.OPENAI_API_KEY) {
    status = 'skipped';
    error = 'No se ejecutó: OPENAI_API_KEY no está configurada en el entorno local.';
  } else {
    try {
      const result = await askLegalQuestion(testCase.question, '', trace);
      answer = result.answer;
      citations = result.citations;
    } catch (evaluationError) {
      status = 'error';
      error = safeError(evaluationError);
    }
  }

  const fragments = trace.retrievedFragments ?? [];
  return {
    id: testCase.id,
    question: testCase.question,
    status,
    serviceConfiguration: trace.configuration ?? null,
    answer: answer ?? trace.answer ?? null,
    retrievalQuery: trace.retrievalQuery ?? null,
    citations,
    context: trace.context ?? null,
    hasContext: trace.hasContext ?? null,
    candidateCount: trace.candidateCount ?? 0,
    recoveredFragmentCount: fragments.length,
    candidates: trace.candidates ?? [],
    retrievedFragments: fragments,
    timingsMs: {
      embedding: trace.embeddingMs ?? null,
      retrieval: trace.retrievalMs ?? null,
      generation: trace.generationMs ?? null,
      total: trace.totalMs ?? performance.now() - startedAt,
    },
    usage: {
      embeddingRequests: trace.embeddingRequests ?? 0,
      embeddingPromptTokens: trace.embeddingUsage?.promptTokens ?? null,
      embeddingTotalTokens: trace.embeddingUsage?.totalTokens ?? null,
      generationPromptTokens: trace.generationUsage?.promptTokens ?? null,
      generationCompletionTokens: trace.generationUsage?.completionTokens ?? null,
      generationTotalTokens: trace.generationUsage?.totalTokens ?? null,
      generationRequests: trace.generationRequests ?? 0,
      generationResponsesWithUsage: trace.generationUsage?.responsesWithUsage ?? 0,
    },
    usedBenefitsTool: trace.usedBenefitsTool ?? null,
    error,
    manualReview: {
      retrievalStatus: 'pending',
      fragmentReviews: fragments.map((fragment) => ({
        fragmentId: fragment.fragmentId,
        topicalRelevance: null,
        legallySufficient: null,
        redundant: null,
        notes: '',
      })),
      answerStatus: 'pending',
      supportedClaims: [],
      unsupportedClaims: [],
      referencesUsed: [],
      importantOmissions: [],
      inconsistencies: [],
      notes: '',
    },
  };
};

const writeReports = async (
  cases: EvaluationResult[],
  runtime: Awaited<ReturnType<typeof inspectDatabase>>,
  datasetSize: number
): Promise<void> => {
  const recoveredFragments = cases.reduce((sum, testCase) => sum + testCase.recoveredFragmentCount, 0);
  const completedCases = cases.filter((testCase) => testCase.status === 'completed');
  const usage = {
    embeddingRequests: cases.reduce((sum, testCase) => sum + testCase.usage.embeddingRequests, 0),
    embeddingPromptTokens: sumMeasured(cases.map((testCase) => testCase.usage.embeddingPromptTokens)),
    embeddingTotalTokens: sumMeasured(cases.map((testCase) => testCase.usage.embeddingTotalTokens)),
    generationRequests: cases.reduce((sum, testCase) => sum + testCase.usage.generationRequests, 0),
    generationPromptTokens: sumMeasured(cases.map((testCase) => testCase.usage.generationPromptTokens)),
    generationCompletionTokens: sumMeasured(cases.map((testCase) => testCase.usage.generationCompletionTokens)),
    generationTotalTokens: sumMeasured(cases.map((testCase) => testCase.usage.generationTotalTokens)),
  };
  const summary = {
    totalCases: datasetSize,
    completedCases: cases.filter((testCase) => testCase.status === 'completed').length,
    erroredCases: cases.filter((testCase) => testCase.status === 'error').length,
    skippedCases: cases.filter((testCase) => testCase.status === 'skipped').length,
    totalRetrievedFragments: recoveredFragments,
    casesWithAtLeastOneRetrievedFragment: cases.filter((testCase) => testCase.recoveredFragmentCount > 0).length,
    casesReturningNoContext: cases.filter((testCase) => testCase.hasContext === false).length,
    averageRetrievalMs: average(completedCases.map((testCase) => testCase.timingsMs.retrieval)),
    averageGenerationMs: average(completedCases
      .filter((testCase) => testCase.usage.generationRequests > 0)
      .map((testCase) => testCase.timingsMs.generation)),
    averageTotalMs: average(completedCases.map((testCase) => testCase.timingsMs.total)),
    usage,
    queriesWithAtLeastOnePertinentFragment: null,
    percentQueriesWithAtLeastOnePertinentFragment: null,
    precisionAtK: null,
    recallAtK: null,
    meanReciprocalRank: null,
    note: 'Las métricas de pertinencia, Precision@K, Recall@K y MRR requieren clasificación humana o un conjunto de relevancia verificado; no se calcularon.',
  };

  const report = {
    reportType: 'technical-rag-evaluation',
    runId,
    evaluatedAt: new Date().toISOString(),
    procedure: {
      execution: 'Llamada local directa a askLegalQuestion; no utiliza el endpoint del chat ni escribe en el historial.',
      queryOrder: 'Secuencial, sin historial conversacional entre consultas.',
      apiCalls: 'Se utilizan las credenciales locales existentes. Los reportes no incluyen claves, contraseñas ni tokens de autenticación.',
      modelUsage: 'Se registran tiempos y los contadores de uso que devuelvan las APIs. No se calcula costo monetario.',
    },
    codeConfiguration: {
      embeddingModel: OPENAI_EMBEDDING_MODEL,
      embeddingDimensionsConfigured: OPENAI_EMBEDDING_DIMENSIONS,
      embeddingGeneration: 'OpenAI embeddings API con el modelo y dimensión configurados; el resultado esperado se valida contra la dimensión configurada.',
      chunking: {
        maximumTokens: MAX_TOKENS,
        overlapTokens: OVERLAP_TOKENS,
        tokenCounting: 'Separación por espacios en blanco; el encabezado del artículo cuenta dentro del límite.',
      },
      vectorSearch: {
        database: 'PostgreSQL con pgvector',
        similarity: 'Similitud coseno = 1 - distancia coseno',
        distanceOperator: '<=>',
        candidateLimitFormula: 'min(max(k_chunks * 8, 30), 80)',
        finalTopK: 'Valor k_chunks cargado por el servicio, limitado a 1..10',
      },
      sourceRelations: 'fragmento_legal -> articulo -> documento_legal -> normativa',
      contextConstruction: 'buildContext: metadatos de norma, versión, documento, página y texto truncado a 700 caracteres por fragmento; contexto completo limitado a 9000 caracteres.',
      groundingGuards: [
        'SQL descarta documentos inactivos, versiones no actuales, documentos no procesados, modelos de embedding distintos y similitud bajo min_relevance.',
        'Re-ranking con umbral absoluto/relativo, coincidencia léxica y límite K.',
        'Sin contexto recuperado, el servicio puede devolver el mensaje explícito de falta de fragmentos aplicables.',
        'El prompt instruye no inventar citas y fundamentar afirmaciones jurídicas en el contexto.',
      ],
      declaredSchemaDimensionConflict: {
        'schema_vectorial.sql': 768,
        'init.sql': 1536,
        note: 'Se informa la diferencia encontrada en los archivos; la dimensión real se consulta en la base vectorial del reporte.',
      },
    },
    runtimeConfiguration: runtime,
    actualServiceConfiguration: cases
      .filter((testCase) => testCase.serviceConfiguration !== null)
      .map((testCase) => ({ caseId: testCase.id, ...testCase.serviceConfiguration! })),
    summary,
    manualReviewCriteria: {
      topicalRelevance: 'El fragmento trata directamente el derecho o concepto preguntado.',
      legalSufficiency: 'El fragmento contiene información normativa suficiente para responder sin completar con supuestos.',
      redundancy: 'El fragmento repite sustancialmente otro resultado sin añadir información útil.',
      ordering: 'Revisar el orden recuperado contra la pertinencia jurídica, no solo el puntaje de similitud.',
      responseGrounding: 'Desglosar afirmaciones sustantivas y marcar cada una como respaldada/no respaldada por el contexto incluido.',
      legalValidity: 'Requiere revisión de una persona con criterio jurídico; el puntaje vectorial no demuestra corrección legal.',
    },
    cases,
  };

  await mkdir(runDirectory, { recursive: true });
  await writeFile(path.join(runDirectory, 'report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  const caseHeaders = [
    'id',
    'status',
    'question',
    'serviceConfiguration',
    'retrievalQuery',
    'candidateCount',
    'recoveredFragmentCount',
    'hasContext',
    'timingsMs',
    'usage',
    'context',
    'answer',
    'citations',
    'error',
    'manualReview',
  ];
  await writeFile(
    path.join(runDirectory, 'cases.csv'),
    `\uFEFF${toCsv(caseHeaders, cases.map((testCase) => ({ ...testCase })))}`,
    'utf8'
  );

  const fragmentHeaders = [
    'caseId',
    'caseQuestion',
    'rank',
    'fragmentId',
    'normativa',
    'tipo',
    'numero',
    'articulo',
    'fuente',
    'fecha',
    'version',
    'documentId',
    'pagina',
    'relevance',
    'rerankScore',
    'meetsConfiguredThreshold',
    'texto',
  ];
  const fragmentRows = cases.flatMap((testCase) => testCase.retrievedFragments.map((fragment) => ({
    caseId: testCase.id,
    caseQuestion: testCase.question,
    ...fragment,
  })));
  await writeFile(path.join(runDirectory, 'fragments.csv'), `\uFEFF${toCsv(fragmentHeaders, fragmentRows)}`, 'utf8');
};

const main = async (): Promise<void> => {
  const cases = await loadDataset();
  const runtime = await inspectDatabase();
  const databasesReady = runtime.system !== null && runtime.vectorial !== null;
  const results: EvaluationResult[] = [];

  console.log(`Evaluación técnica del RAG: ${cases.length} consultas secuenciales.`);
  console.log('Ejecución directa del servicio; no se crean conversaciones ni se modifican datos normativos.');
  console.log('La pertinencia y fidelidad jurídicas quedan pendientes de revisión manual.');

  for (const testCase of cases) {
    const result = await evaluateCase(testCase, databasesReady);
    results.push(result);
    console.log(`[${result.status.toUpperCase()}] ${result.id}: candidatos=${result.candidateCount}, fragmentos finales=${result.recoveredFragmentCount}, recuperación=${result.timingsMs.retrieval ?? 'N/D'} ms, generación=${result.timingsMs.generation ?? 'N/D'} ms`);
    if (result.error) console.error(`  ${result.error}`);
  }

  try {
    await writeReports(results, runtime, cases.length);
  } finally {
    await closeRagConnections();
  }

  console.log(`Reportes JSON/CSV: ${runDirectory}`);
  if (runtime.errors.length) {
    console.error(`Inspección de base de datos incompleta: ${runtime.errors.join(' | ')}`);
  }
  if (results.some((result) => result.status === 'error' || result.status === 'skipped')) {
    process.exitCode = 1;
  }
};

void main().catch((error: unknown) => {
  console.error(safeError(error));
  process.exitCode = 1;
});
