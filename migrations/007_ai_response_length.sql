BEGIN;

ALTER TABLE configuracion_sistema
  ADD COLUMN IF NOT EXISTS response_length VARCHAR(8) NOT NULL DEFAULT 'balanced';

ALTER TABLE configuracion_sistema
  DROP CONSTRAINT IF EXISTS configuracion_sistema_response_length_check;

ALTER TABLE configuracion_sistema
  ADD CONSTRAINT configuracion_sistema_response_length_check
    CHECK (response_length IN ('brief', 'balanced', 'detailed'));

COMMIT;
