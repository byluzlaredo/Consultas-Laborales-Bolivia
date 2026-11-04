-- Safe, additive migration for the existing db_vectorial normative tables.
-- Run against the same PostgreSQL database configured by DATABASE_VECTORIAL_URL.
BEGIN;

ALTER TABLE normativa
  ADD COLUMN IF NOT EXISTS estado_vigencia VARCHAR(50),
  ADD COLUMN IF NOT EXISTS estado_procesamiento VARCHAR(40) NOT NULL DEFAULT 'PENDIENTE',
  ADD COLUMN IF NOT EXISTS error_procesamiento TEXT,
  ADD COLUMN IF NOT EXISTS actualizado_por INTEGER;

UPDATE normativa
SET estado_vigencia = CASE
  WHEN UPPER(COALESCE(estado, '')) IN ('ACTIVO', 'VIGENTE') THEN 'ACTIVO'
  WHEN UPPER(COALESCE(estado, '')) LIKE '%DEROGAD%' THEN 'DEROGADA'
  WHEN UPPER(COALESCE(estado, '')) LIKE '%MODIFICAD%' THEN 'MODIFICADA'
  WHEN UPPER(COALESCE(estado, '')) IN ('INACTIVO', 'NO_VIGENTE', 'DESACTIVADO') THEN 'INACTIVO'
  ELSE 'INACTIVO'
END,
estado_procesamiento = CASE
  WHEN UPPER(COALESCE(estado, '')) LIKE '%PROCESANDO%' THEN 'PROCESANDO'
  WHEN UPPER(COALESCE(estado, '')) LIKE '%ERROR%' THEN 'ERROR'
  WHEN UPPER(COALESCE(estado, '')) LIKE '%PROCES%' OR UPPER(COALESCE(estado, '')) LIKE '%VECTORIZ%' THEN 'PENDIENTE'
  WHEN UPPER(COALESCE(estado, '')) = 'ACTIVO' OR UPPER(COALESCE(estado, '')) = 'VIGENTE' THEN 'PROCESADO'
  ELSE 'PENDIENTE'
END
WHERE estado_vigencia IS NULL;

ALTER TABLE normativa
  ALTER COLUMN estado_vigencia SET DEFAULT 'INACTIVO',
  ALTER COLUMN estado_vigencia SET NOT NULL;

-- Keep the legacy state column aligned with juridical status for existing RAG queries.
UPDATE normativa SET estado = estado_vigencia;

ALTER TABLE documento_legal
  ADD COLUMN IF NOT EXISTS storage_bucket VARCHAR(100),
  ADD COLUMN IF NOT EXISTS storage_path TEXT,
  ADD COLUMN IF NOT EXISTS id_version_anterior UUID,
  ADD COLUMN IF NOT EXISTS es_version_actual BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS estado_procesamiento VARCHAR(40) NOT NULL DEFAULT 'PENDIENTE',
  ADD COLUMN IF NOT EXISTS error_procesamiento TEXT,
  ADD COLUMN IF NOT EXISTS subido_por INTEGER;

ALTER TABLE documento_legal
  DROP CONSTRAINT IF EXISTS documento_legal_id_version_anterior_fkey;
ALTER TABLE documento_legal
  ADD CONSTRAINT documento_legal_id_version_anterior_fkey
  FOREIGN KEY (id_version_anterior) REFERENCES documento_legal(id_documento) ON DELETE SET NULL;

WITH numbered_versions AS (
  SELECT id_documento,
         ROW_NUMBER() OVER (
           PARTITION BY id_normativa
           ORDER BY fecha_creacion NULLS FIRST, id_documento
         ) AS version_number
  FROM documento_legal
)
UPDATE documento_legal AS document
SET version = numbered_versions.version_number::TEXT
FROM numbered_versions
WHERE document.id_documento = numbered_versions.id_documento;

UPDATE documento_legal
SET storage_bucket = CASE
      WHEN url_fuente LIKE 'supabase://%' THEN split_part(SUBSTRING(url_fuente FROM 12), '/', 1)
      ELSE storage_bucket
    END,
    storage_path = CASE
      WHEN url_fuente LIKE 'supabase://%'
        THEN SUBSTRING(SUBSTRING(url_fuente FROM 12) FROM POSITION('/' IN SUBSTRING(url_fuente FROM 12)) + 1)
      ELSE NULL
    END,
    estado_procesamiento = COALESCE(
      (SELECT n.estado_procesamiento
       FROM normativa n
       WHERE n.id_normativa = documento_legal.id_normativa),
      'PENDIENTE'
    )
WHERE storage_path IS NULL
  AND storage_bucket IS NULL
  AND estado_procesamiento = 'PENDIENTE';

WITH latest_versions AS (
  SELECT id_documento,
         ROW_NUMBER() OVER (
           PARTITION BY id_normativa
           ORDER BY CASE WHEN version ~ '^[0-9]+$' THEN version::INTEGER ELSE 0 END DESC,
                    fecha_creacion DESC NULLS LAST
         ) AS row_number
  FROM documento_legal
)
UPDATE documento_legal AS document
SET es_version_actual = (latest_versions.row_number = 1)
FROM latest_versions
WHERE document.id_documento = latest_versions.id_documento
  AND NOT EXISTS (
    SELECT 1 FROM documento_legal selected
    WHERE selected.id_normativa = document.id_normativa
      AND selected.es_version_actual = TRUE
  );

WITH version_chain AS (
  SELECT id_documento,
         LAG(id_documento) OVER (
           PARTITION BY id_normativa
           ORDER BY CASE WHEN version ~ '^[0-9]+$' THEN version::INTEGER ELSE 0 END,
                    fecha_creacion NULLS FIRST,
                    id_documento
         ) AS previous_id
  FROM documento_legal
)
UPDATE documento_legal AS document
SET id_version_anterior = version_chain.previous_id
FROM version_chain
WHERE document.id_documento = version_chain.id_documento
  AND document.id_version_anterior IS NULL
  AND version_chain.previous_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS normativa_estado_historial (
  id_historial UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  id_normativa UUID NOT NULL REFERENCES normativa(id_normativa) ON DELETE CASCADE,
  estado_anterior VARCHAR(50) NOT NULL,
  estado_nuevo VARCHAR(50) NOT NULL,
  actualizado_por INTEGER,
  fecha_cambio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_normativa_estado_vigencia ON normativa (estado_vigencia);
CREATE INDEX IF NOT EXISTS idx_normativa_estado_procesamiento ON normativa (estado_procesamiento);
CREATE INDEX IF NOT EXISTS idx_documento_legal_normativa_version
  ON documento_legal (id_normativa, version);
CREATE INDEX IF NOT EXISTS idx_documento_legal_storage_path ON documento_legal (storage_path);
CREATE UNIQUE INDEX IF NOT EXISTS idx_documento_legal_current_version
  ON documento_legal (id_normativa) WHERE es_version_actual = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS idx_documento_legal_unique_version
  ON documento_legal (id_normativa, version);
CREATE INDEX IF NOT EXISTS idx_normativa_historial_fecha
  ON normativa_estado_historial (id_normativa, fecha_cambio DESC);

-- Direct PostgREST access remains denied by default; the authenticated backend
-- accesses these tables using its server-side PostgreSQL connection.
ALTER TABLE normativa ENABLE ROW LEVEL SECURITY;
ALTER TABLE documento_legal ENABLE ROW LEVEL SECURITY;
ALTER TABLE articulo ENABLE ROW LEVEL SECURITY;
ALTER TABLE fragmento_legal ENABLE ROW LEVEL SECURITY;
ALTER TABLE embedding ENABLE ROW LEVEL SECURITY;
ALTER TABLE normativa_estado_historial ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'normativa_estado_vigencia_check') THEN
    ALTER TABLE normativa ADD CONSTRAINT normativa_estado_vigencia_check
      CHECK (estado_vigencia IN ('ACTIVO', 'INACTIVO', 'DEROGADA', 'MODIFICADA')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'normativa_estado_procesamiento_check') THEN
    ALTER TABLE normativa ADD CONSTRAINT normativa_estado_procesamiento_check
      CHECK (estado_procesamiento IN ('PENDIENTE', 'PROCESANDO', 'PROCESADO', 'ERROR')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'documento_legal_estado_procesamiento_check') THEN
    ALTER TABLE documento_legal ADD CONSTRAINT documento_legal_estado_procesamiento_check
      CHECK (estado_procesamiento IN ('PENDIENTE', 'PROCESANDO', 'PROCESADO', 'ERROR')) NOT VALID;
  END IF;
END $$;
ALTER TABLE normativa VALIDATE CONSTRAINT normativa_estado_vigencia_check;
ALTER TABLE normativa VALIDATE CONSTRAINT normativa_estado_procesamiento_check;
ALTER TABLE documento_legal VALIDATE CONSTRAINT documento_legal_estado_procesamiento_check;

COMMIT;
