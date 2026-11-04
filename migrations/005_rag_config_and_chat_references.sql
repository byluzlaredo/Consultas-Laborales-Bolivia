BEGIN;

ALTER TABLE configuracion_sistema
  ADD COLUMN IF NOT EXISTS min_relevance NUMERIC(3,2) NOT NULL DEFAULT 0.20;

ALTER TABLE configuracion_sistema
  DROP CONSTRAINT IF EXISTS configuracion_sistema_max_tokens_check,
  DROP CONSTRAINT IF EXISTS configuracion_sistema_min_relevance_check;

ALTER TABLE configuracion_sistema
  ADD CONSTRAINT configuracion_sistema_max_tokens_check
    CHECK (max_tokens BETWEEN 1 AND 128000),
  ADD CONSTRAINT configuracion_sistema_min_relevance_check
    CHECK (min_relevance BETWEEN 0.00 AND 1.00);

ALTER TABLE respuesta
  ADD COLUMN IF NOT EXISTS referencias JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE consulta
  ADD COLUMN IF NOT EXISTS request_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS idx_consulta_request_id_unique
  ON consulta (request_id);

COMMIT;
