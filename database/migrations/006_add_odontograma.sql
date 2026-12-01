-- =============================================================================
-- Migración 006: Odontograma Editable por Paciente (FDI Adulto / Infantil / Mixta)
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS odontogramas (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id         UUID NOT NULL UNIQUE REFERENCES pacientes(id) ON DELETE CASCADE,
    tipo_denticion      VARCHAR(20) NOT NULL DEFAULT 'adulto',
    piezas              JSONB NOT NULL DEFAULT '{}'::JSONB,
    observaciones       TEXT,
    actualizado_por     UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_odontograma_tipo_denticion
        CHECK (tipo_denticion IN ('adulto', 'infantil', 'mixta'))
);

COMMENT ON TABLE odontogramas IS 'Odontograma clínico editable por paciente (notación FDI, estados por pieza y por las 5 superficies).';

DROP TRIGGER IF EXISTS trg_odontogramas_actualizado ON odontogramas;
CREATE TRIGGER trg_odontogramas_actualizado
    BEFORE UPDATE ON odontogramas
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE INDEX IF NOT EXISTS idx_odontogramas_paciente
    ON odontogramas (paciente_id);

COMMIT;
