BEGIN;

ALTER TABLE configuracion_sistema
  ALTER COLUMN response_length SET DEFAULT 'detailed';

UPDATE configuracion_sistema
SET response_length = 'detailed'
WHERE id_configuracion = 1;

COMMIT;
