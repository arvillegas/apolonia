-- =============================================================================
-- Migración 008: Atención de Urgencia y Síntoma en Historial Clínico
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

BEGIN;

ALTER TABLE historiales_clinicos
    ADD COLUMN IF NOT EXISTS atencion_urgencia BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS sintoma_urgencia VARCHAR(30);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_historial_sintoma_urgencia'
    ) THEN
        ALTER TABLE historiales_clinicos
            ADD CONSTRAINT chk_historial_sintoma_urgencia
            CHECK (
                sintoma_urgencia IS NULL
                OR sintoma_urgencia IN ('Dolor', 'Molestia', 'Asintomatico', 'Asintomático')
            );
    END IF;
END $$;

COMMIT;
