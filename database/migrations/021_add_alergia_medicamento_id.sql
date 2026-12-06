-- =============================================================================
-- Migración 021: Vincular alergias_paciente con catalogo_medicamentos (medicamento_id)
-- Solo agrega medicamento_id (la clasificación se obtiene desde catalogo_medicamentos.clasificacion_id)
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

ALTER TABLE alergias_paciente
    ADD COLUMN IF NOT EXISTS medicamento_id UUID;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_alergias_paciente_medicamento'
    ) THEN
        ALTER TABLE alergias_paciente
            ADD CONSTRAINT fk_alergias_paciente_medicamento
            FOREIGN KEY (medicamento_id)
            REFERENCES catalogo_medicamentos(id)
            ON DELETE SET NULL;
    END IF;
END $$;

COMMENT ON COLUMN alergias_paciente.medicamento_id IS 'Referencia al catálogo maestro de medicamentos cuando tipo = medicamento (su clasificación se deriva de catalogo_medicamentos.clasificacion_id).';

CREATE INDEX IF NOT EXISTS idx_alergias_paciente_medicamento
    ON alergias_paciente (medicamento_id)
    WHERE medicamento_id IS NOT NULL;

-- Backfill opcional para registros previos de tipo medicamento que coincidan por nombre con el catálogo
UPDATE alergias_paciente a
SET medicamento_id = m.id
FROM catalogo_medicamentos m
WHERE a.tipo = 'medicamento'
  AND a.medicamento_id IS NULL
  AND (
      LOWER(TRIM(a.sustancia)) = LOWER(TRIM(m.nombre))
      OR LOWER(TRIM(a.sustancia)) LIKE LOWER(TRIM(m.nombre)) || ' (%'
  );

COMMIT;
