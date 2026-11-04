-- Additive job lifecycle fields for the RF08/RF09 background worker.
BEGIN;

ALTER TABLE documento_legal
  ADD COLUMN IF NOT EXISTS processing_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS processing_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_heartbeat_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_finished_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_step VARCHAR(40);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'documento_legal_processing_attempts_check'
  ) THEN
    ALTER TABLE documento_legal
      ADD CONSTRAINT documento_legal_processing_attempts_check
      CHECK (processing_attempts >= 0) NOT VALID;
  END IF;
END $$;

ALTER TABLE documento_legal
  VALIDATE CONSTRAINT documento_legal_processing_attempts_check;

CREATE INDEX IF NOT EXISTS idx_documento_legal_processing_queue
  ON documento_legal (estado_procesamiento, processing_started_at, fecha_creacion)
  WHERE es_version_actual = TRUE;

CREATE INDEX IF NOT EXISTS idx_embedding_text_embedding_3_small_cosine
  ON embedding USING hnsw (embedding vector_cosine_ops)
  WHERE modelo_embedding = 'text-embedding-3-small';

COMMIT;
