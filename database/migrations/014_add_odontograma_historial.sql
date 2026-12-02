-- =============================================================================
-- Migración 014: Historial de Odontogramas por Consulta
-- Guarda cada versión del odontograma ligada a la consulta / cita para
-- consultar la evolución clínica de piezas dentales a través del tiempo.
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

CREATE TABLE IF NOT EXISTS odontograma_historial (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id         UUID NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    consulta_id         UUID REFERENCES consultas_evolucion(id) ON DELETE SET NULL,
    cita_id             UUID REFERENCES citas(id) ON DELETE SET NULL,
    motivo_consulta     VARCHAR(255),
    tipo_denticion      VARCHAR(20) NOT NULL DEFAULT 'adulto',
    piezas              JSONB NOT NULL DEFAULT '{}'::JSONB,
    observaciones       TEXT,
    registrado_por      UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_odontograma_hist_tipo_denticion
        CHECK (tipo_denticion IN ('adulto', 'infantil', 'mixta'))
);

COMMENT ON TABLE odontograma_historial IS 'Historial de versiones del odontograma guardadas en cada consulta del paciente.';

CREATE INDEX IF NOT EXISTS idx_odontograma_hist_paciente_fecha
    ON odontograma_historial (paciente_id, creado_en DESC);

CREATE INDEX IF NOT EXISTS idx_odontograma_hist_consulta
    ON odontograma_historial (consulta_id);

-- Respaldar odontogramas actuales existentes como versión base si aún no tienen historial
INSERT INTO odontograma_historial (
    paciente_id, tipo_denticion, piezas, observaciones, registrado_por, motivo_consulta, creado_en
)
SELECT
    o.paciente_id,
    o.tipo_denticion,
    o.piezas,
    o.observaciones,
    o.actualizado_por,
    'Odontograma inicial registrado',
    o.actualizado_en
FROM odontogramas o
WHERE NOT EXISTS (
    SELECT 1 FROM odontograma_historial oh WHERE oh.paciente_id = o.paciente_id
);

COMMIT;
