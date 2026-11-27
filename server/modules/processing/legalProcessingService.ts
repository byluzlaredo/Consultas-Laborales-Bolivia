import { Pool, type PoolClient } from 'pg';
import { chunkLegalDocument } from '../../services/textChunkerService.js';
import { vectorizeLegalDocument } from '../../services/embeddingService.js';

const MAX_ATTEMPTS = 3;
const STALE_AFTER_MINUTES = 15;
const pool = new Pool({
  connectionString:
    process.env.DATABASE_VECTORIAL_URL ||
    '******127.0.0.1:55433/db_vectorial',
});

export interface PendingDocument {
  id_documento: string;
  id_normativa: string;
  titulo: string;
  tipo: string;
  numero: string;
  fuente: string;
  fecha_publicacion: string | null;
  url_fuente: string | null;
  nombre: string;
  estado_procesamiento: string;
}

interface ClaimedDocument extends PendingDocument {
  processing_attempts: number;
}

export const formatProcessingError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error ?? '');

  if (/Fallo en la extracción o fragmentación del texto normativo/i.test(message)) {
    return 'Fallo en la extracción o fragmentación del texto normativo';
  }

  if (/Error de conexión con la API de IA al generar embeddings/i.test(message)) {
    return 'Error de conexión con la API de IA al generar embeddings';
  }

  if (/Fallo al indexar en la base de datos vectorial/i.test(message)) {
    return 'Fallo al indexar en la base de datos vectorial';
  }

  return 'Fallo en la extracción o fragmentación del texto normativo';
};

export const formatEmbeddingError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/vectorial|database|indexar|pgvector/i.test(message)) {
    return 'Fallo al indexar en la base de datos vectorial';
  }
  return 'Error de conexión con la API de IA al generar embeddings';
};

const isQueueMigrationInstalled = async (client: PoolClient): Promise<boolean> => {
  const result = await client.query<{ installed: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name = 'documento_legal'
         AND column_name = 'processing_attempts'
     ) AS installed`
  );
  return result.rows[0]?.installed === true;
};

export const detectPendingLegalDocuments = async (): Promise<PendingDocument[]> => {
  const client = await pool.connect();
  try {
    if (!(await isQueueMigrationInstalled(client))) {
      const migration = await client.query<{ installed: boolean }>(
        `SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = current_schema()
             AND table_name = 'normativa'
             AND column_name = 'estado_procesamiento'
         ) AS installed`
      );
      if (!migration.rows[0]?.installed) {
        return [];
      }

      const legacy = await client.query<PendingDocument>(
        `SELECT d.id_documento, d.id_normativa, n.titulo, n.tipo, n.numero, n.fuente,
                n.fecha_publicacion, d.url_fuente, d.nombre, d.estado_procesamiento
         FROM documento_legal d
         JOIN normativa n ON n.id_normativa = d.id_normativa
         WHERE n.estado_procesamiento = 'PENDIENTE'
           AND d.es_version_actual = TRUE
         ORDER BY d.fecha_creacion`
      );
      return legacy.rows;
    }

    const result = await client.query<PendingDocument>(
      `SELECT d.id_documento, d.id_normativa, n.titulo, n.tipo, n.numero, n.fuente,
              n.fecha_publicacion, d.url_fuente, d.nombre, d.estado_procesamiento
       FROM documento_legal d
       JOIN normativa n ON n.id_normativa = d.id_normativa
       WHERE d.es_version_actual = TRUE
         AND (
           d.estado_procesamiento = 'PENDIENTE'
           OR (d.estado_procesamiento = 'ERROR' AND d.processing_attempts < $1)
           OR (
             d.estado_procesamiento = 'PROCESANDO'
             AND d.processing_attempts < $1
             AND COALESCE(d.processing_heartbeat_at, d.processing_started_at, 'epoch'::timestamptz)
                 < NOW() - ($2 * INTERVAL '1 minute')
           )
         )
       ORDER BY d.fecha_creacion`,
      [MAX_ATTEMPTS, STALE_AFTER_MINUTES]
    );
    return result.rows;
  } finally {
    client.release();
  }
};

const claimNextDocument = async (
  documentId?: string,
  excludeIds: string[] = []
): Promise<ClaimedDocument | null> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (!(await isQueueMigrationInstalled(client))) {
      throw new Error('Aplica la migración 003_legal_processing_worker.sql para habilitar el trabajador.');
    }

    await client.query(
      `WITH exhausted AS (
         UPDATE documento_legal
         SET estado_procesamiento = 'ERROR',
             error_procesamiento = 'El procesamiento se interrumpió y agotó los reintentos.',
             processing_step = COALESCE(processing_step, 'RECUPERACION'),
             processing_finished_at = NOW()
         WHERE es_version_actual = TRUE
           AND estado_procesamiento = 'PROCESANDO'
           AND processing_attempts >= $1
           AND COALESCE(processing_heartbeat_at, processing_started_at, 'epoch'::timestamptz)
               < NOW() - ($2 * INTERVAL '1 minute')
         RETURNING id_documento, id_normativa, error_procesamiento
       )
       UPDATE normativa n
       SET estado_procesamiento = 'ERROR',
           error_procesamiento = exhausted.error_procesamiento
       FROM exhausted
       WHERE n.id_normativa = exhausted.id_normativa
         AND EXISTS (
           SELECT 1 FROM documento_legal
           WHERE id_documento = exhausted.id_documento AND es_version_actual = TRUE
         )`,
      [MAX_ATTEMPTS, STALE_AFTER_MINUTES]
    );

    const candidate = await client.query<ClaimedDocument>(
      `SELECT d.id_documento, d.id_normativa, n.titulo, n.tipo, n.numero, n.fuente,
              n.fecha_publicacion, d.url_fuente, d.nombre, d.estado_procesamiento,
              d.processing_attempts
       FROM documento_legal d
       JOIN normativa n ON n.id_normativa = d.id_normativa
       WHERE d.es_version_actual = TRUE
         AND ($3::uuid IS NULL OR d.id_documento = $3)
         AND NOT (d.id_documento = ANY($4::uuid[]))
         AND (
           d.estado_procesamiento = 'PENDIENTE'
           OR (d.estado_procesamiento = 'ERROR' AND d.processing_attempts < $1)
           OR (
             d.estado_procesamiento = 'PROCESANDO'
             AND d.processing_attempts < $1
             AND COALESCE(d.processing_heartbeat_at, d.processing_started_at, 'epoch'::timestamptz)
                 < NOW() - ($2 * INTERVAL '1 minute')
           )
         )
       ORDER BY d.fecha_creacion
       FOR UPDATE OF d SKIP LOCKED
       LIMIT 1`,
      [MAX_ATTEMPTS, STALE_AFTER_MINUTES, documentId ?? null, excludeIds]
    );

    const selected = candidate.rows[0];
    if (!selected) {
      await client.query('COMMIT');
      return null;
    }

    const claimed = await client.query<ClaimedDocument>(
      `UPDATE documento_legal
       SET estado_procesamiento = 'PROCESANDO',
           error_procesamiento = NULL,
           processing_attempts = processing_attempts + 1,
           processing_started_at = NOW(),
           processing_heartbeat_at = NOW(),
           processing_finished_at = NULL,
           processing_step = 'EXTRACCION'
       WHERE id_documento = $1
       RETURNING id_documento, id_normativa, url_fuente, nombre,
                 estado_procesamiento, processing_attempts`,
      [selected.id_documento]
    );
    await client.query(
      `UPDATE normativa
       SET estado_procesamiento = 'PROCESANDO', error_procesamiento = NULL
       WHERE id_normativa = $1
         AND EXISTS (
           SELECT 1 FROM documento_legal
           WHERE id_documento = $2 AND es_version_actual = TRUE
         )`,
      [selected.id_normativa, selected.id_documento]
    );
    await client.query('COMMIT');

    return { ...selected, ...claimed.rows[0] };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
};

const updateStep = async (documentId: string, step: string): Promise<void> => {
  await pool.query(
    `UPDATE documento_legal
     SET processing_step = $2
     WHERE id_documento = $1 AND estado_procesamiento = 'PROCESANDO'`,
    [documentId, step]
  );
};

const failDocument = async (document: ClaimedDocument, error: unknown): Promise<string> => {
  const message = formatProcessingError(error);
  try {
    await pool.query(
      `UPDATE documento_legal
       SET estado_procesamiento = 'ERROR',
           error_procesamiento = $2,
           processing_finished_at = NOW()
       WHERE id_documento = $1`,
      [document.id_documento, message]
    );
    await pool.query(
      `UPDATE normativa
       SET estado_procesamiento = 'ERROR', error_procesamiento = $2
       WHERE id_normativa = $1
         AND EXISTS (
           SELECT 1 FROM documento_legal
           WHERE id_documento = $3 AND es_version_actual = TRUE
         )`,
      [document.id_normativa, message, document.id_documento]
    );
  } catch (statusError) {
    console.error('No se pudo persistir el error del procesamiento normativo:', statusError);
  }
  console.error(`Error al procesar el documento ${document.id_documento}: ${message}`, {
    errorName: error instanceof Error ? error.name : 'UnknownError',
  });
  return message;
};

const processClaimedDocument = async (document: ClaimedDocument): Promise<void> => {
  let heartbeatInProgress = false;
  const heartbeat = setInterval(() => {
    if (heartbeatInProgress) return;
    heartbeatInProgress = true;
    void pool.query(
      `UPDATE documento_legal
       SET processing_heartbeat_at = NOW()
       WHERE id_documento = $1 AND estado_procesamiento = 'PROCESANDO'`,
      [document.id_documento]
    ).catch((error: unknown) => {
      console.error('No se pudo renovar el bloqueo del trabajo normativo.', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }).finally(() => {
      heartbeatInProgress = false;
    });
  }, 60_000);
  heartbeat.unref();

  try {
    await updateStep(document.id_documento, 'FRAGMENTACION');
    const chunking = await chunkLegalDocument(document.id_documento);
    if (!chunking.hasLaborContent) {
      await pool.query(
        `UPDATE documento_legal
         SET estado_procesamiento = 'PROCESADO',
             error_procesamiento = NULL,
             processing_step = 'SIN_CONTENIDO_LABORAL',
             processing_finished_at = NOW()
         WHERE id_documento = $1`,
        [document.id_documento]
      );
      await pool.query(
        `UPDATE normativa
         SET estado_procesamiento = 'PROCESADO', error_procesamiento = NULL
         WHERE id_normativa = $1
           AND EXISTS (
             SELECT 1 FROM documento_legal
             WHERE id_documento = $2 AND es_version_actual = TRUE
           )`,
        [document.id_normativa, document.id_documento]
      );
      return;
    }
    await updateStep(document.id_documento, 'VECTORIZACION');
    await vectorizeLegalDocument(document.id_documento);
    await pool.query(
      `UPDATE documento_legal
       SET processing_step = 'COMPLETADO', processing_finished_at = NOW()
       WHERE id_documento = $1 AND estado_procesamiento = 'PROCESADO'`,
      [document.id_documento]
    );
  } catch (error) {
    await failDocument(document, error);
    throw error;
  } finally {
    clearInterval(heartbeat);
  }
};

export const processClaimedLegalDocument = async (documentId: string): Promise<void> => {
  const document = await claimNextDocument(documentId);
  if (!document) {
    throw new Error('El documento no está pendiente, no es la versión seleccionada o ya está siendo procesado.');
  }
  await processClaimedDocument(document);
};

export const processPendingLegalDocuments = async (): Promise<{
  processed: string[];
  errors: Array<{ documentId: string; normaId: string; error: string }>;
}> => {
  const processed: string[] = [];
  const errors: Array<{ documentId: string; normaId: string; error: string }> = [];
  const attemptedIds: string[] = [];

  for (;;) {
    const document = await claimNextDocument(undefined, attemptedIds);
    if (!document) break;
    attemptedIds.push(document.id_documento);

    try {
      await processClaimedDocument(document);
      processed.push(document.id_documento);
    } catch (error) {
      errors.push({
        documentId: document.id_documento,
        normaId: document.id_normativa,
        error: formatProcessingError(error),
      });
    }
  }

  return { processed, errors };
};

export { MAX_ATTEMPTS, STALE_AFTER_MINUTES };
