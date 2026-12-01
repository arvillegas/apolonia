-- =============================================================================
-- Migración 010: Catálogo de Antecedentes Patológicos
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

CREATE TABLE IF NOT EXISTS catalogo_antecedentes_patologicos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    descripcion     TEXT,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_antecedentes_patologicos IS 'Catálogo maestro de antecedentes patológicos seleccionables en el registro y datos del paciente.';

DROP TRIGGER IF EXISTS trg_catalogo_ant_patologicos_actualizado ON catalogo_antecedentes_patologicos;
CREATE TRIGGER trg_catalogo_ant_patologicos_actualizado
    BEFORE UPDATE ON catalogo_antecedentes_patologicos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

INSERT INTO catalogo_antecedentes_patologicos (codigo, nombre, descripcion) VALUES
('PAT-DIAB', 'Diabetes', 'Diabetes mellitus tipo 1 o tipo 2'),
('PAT-HIP', 'Hipertensión', 'Hipertensión arterial sistémica'),
('PAT-CANC', 'Cáncer', 'Antecedente oncológico o en tratamiento activo'),
('PAT-CIR', 'Cirugía', 'Antecedentes quirúrgicos previos relevantes'),
('PAT-EMB', 'Embarazo', 'Paciente en periodo de gestación')
ON CONFLICT (codigo) DO NOTHING;

COMMIT;
