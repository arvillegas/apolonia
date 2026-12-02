-- =============================================================================
-- Migración 013: Catálogo configurable de Procedimientos Realizados (Notas)
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

CREATE TABLE IF NOT EXISTS catalogo_procedimientos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    descripcion     TEXT,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_procedimientos IS 'Catálogo maestro de procedimientos realizados seleccionables en notas de consulta.';

DROP TRIGGER IF EXISTS trg_catalogo_procedimientos_actualizado ON catalogo_procedimientos;
CREATE TRIGGER trg_catalogo_procedimientos_actualizado
    BEFORE UPDATE ON catalogo_procedimientos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

INSERT INTO catalogo_procedimientos (codigo, nombre, descripcion) VALUES
    ('PROC-PREV', 'Preventivo', 'Profilaxis, selladores, fluoración y control preventivo'),
    ('PROC-CIR',  'Cirugía', 'Extracciones, cirugía bucal e implantología'),
    ('PROC-PROT', 'Prótesis', 'Prótesis fija, removible, coronas y rehabilitación oral'),
    ('PROC-ENDO', 'Endodoncia', 'Tratamientos de conductos, pulpotomías y retratamientos'),
    ('PROC-PERI', 'Periodoncia', 'Raspado, alisado radicular y mantenimiento periodontal'),
    ('PROC-OPER', 'Operatoria', 'Resinas, obturaciones y odontología restauradora directa')
ON CONFLICT (codigo) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    descripcion = EXCLUDED.descripcion;

COMMIT;
