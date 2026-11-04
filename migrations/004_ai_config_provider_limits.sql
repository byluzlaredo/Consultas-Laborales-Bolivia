BEGIN;

ALTER TABLE configuracion_sistema
  DROP CONSTRAINT IF EXISTS configuracion_sistema_temperatura_check,
  DROP CONSTRAINT IF EXISTS configuracion_sistema_max_tokens_check;

ALTER TABLE configuracion_sistema
  ADD CONSTRAINT configuracion_sistema_temperatura_check
    CHECK (temperatura BETWEEN 0.0 AND 2.0),
  ADD CONSTRAINT configuracion_sistema_max_tokens_check
    CHECK (max_tokens BETWEEN 1 AND 16384);

COMMIT;
