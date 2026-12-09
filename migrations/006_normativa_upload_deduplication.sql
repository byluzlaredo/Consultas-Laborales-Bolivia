BEGIN;

ALTER TABLE documento_legal
  ADD COLUMN IF NOT EXISTS contenido_sha256 VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS idx_documento_legal_contenido_sha256_unique
  ON documento_legal (contenido_sha256)
  WHERE contenido_sha256 IS NOT NULL;

COMMIT;
