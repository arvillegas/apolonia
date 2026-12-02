-- =============================================================================
-- Migración 012: Clasificación de Medicamentos Actuales + Hábitos + Signos Vitales
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. CATÁLOGO DE CLASIFICACIÓN GENERAL DE MEDICAMENTOS ACTUALES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalogo_clasificacion_medicamentos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    descripcion     TEXT,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_clasificacion_medicamentos IS 'Catálogo de clasificación general para registrar medicamentos actuales del paciente.';

DROP TRIGGER IF EXISTS trg_catalogo_clasif_med_actualizado ON catalogo_clasificacion_medicamentos;
CREATE TRIGGER trg_catalogo_clasif_med_actualizado
    BEFORE UPDATE ON catalogo_clasificacion_medicamentos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

INSERT INTO catalogo_clasificacion_medicamentos (codigo, nombre, descripcion) VALUES
('CMED-ANT', 'Antibiótico', 'Terapia antimicrobiana activa o reciente'),
('CMED-ANA', 'Analgésico', 'Analgésicos o antiinflamatorios de uso habitual'),
('CMED-CAN', 'Cáncer', 'Quimioterapia, terapia hormonal, inmunoterapia o bifosfonatos'),
('CMED-DIA', 'Diabetes', 'Insulina o hipoglucemiantes orales'),
('CMED-HIP', 'Hipertensión', 'Antihipertensivos o control cardiovascular'),
('CMED-PSI', 'Psiquiátricos', 'Antidepresivos, ansiolíticos o estabilizadores del ánimo')
ON CONFLICT (codigo) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. NUEVAS COLUMNAS EN HISTORIALES CLÍNICOS (Primera vez, Hábitos, Signos Vitales)
-- -----------------------------------------------------------------------------
ALTER TABLE historiales_clinicos
    ADD COLUMN IF NOT EXISTS primera_vez_odontologia BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS habitos_personales JSONB,
    ADD COLUMN IF NOT EXISTS habitos_bucales JSONB,
    ADD COLUMN IF NOT EXISTS signos_vitales_iniciales JSONB;

COMMIT;
