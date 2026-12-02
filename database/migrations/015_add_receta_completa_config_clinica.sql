-- =============================================================================
-- Migración 015: Receta Médica Completa (4 Secciones) + Perfil Doctor + Config. Establecimiento
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- 1. Credenciales profesionales adicionales en personal (para auto-llenado de receta)
ALTER TABLE personal
    ADD COLUMN IF NOT EXISTS institucion_educativa VARCHAR(180),
    ADD COLUMN IF NOT EXISTS profesion VARCHAR(120),
    ADD COLUMN IF NOT EXISTS fecha_expedicion_cedula DATE;

COMMENT ON COLUMN personal.institucion_educativa IS 'Institución educativa que expidió el título profesional del doctor.';
COMMENT ON COLUMN personal.profesion IS 'Título / profesión del personal clínico (ej. Cirujano Dentista).';
COMMENT ON COLUMN personal.fecha_expedicion_cedula IS 'Fecha de expedición de la cédula profesional.';

-- Valores iniciales útiles para odontólogos de prueba si aún están vacíos
UPDATE personal
SET profesion = COALESCE(profesion, 'Cirujano Dentista'),
    institucion_educativa = COALESCE(institucion_educativa, 'Universidad Nacional Autónoma de México (UNAM)')
WHERE rol IN ('odontologo', 'especialista')
  AND (profesion IS NULL OR institucion_educativa IS NULL);

-- 2. Configuración del establecimiento (Domicilio Completo para recetas y documentos)
CREATE TABLE IF NOT EXISTS configuracion_clinica (
    id                          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    nombre_establecimiento      VARCHAR(180) NOT NULL DEFAULT 'Muluc Clinic EHR',
    domicilio_completo          TEXT,
    telefono_establecimiento    VARCHAR(40),
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE configuracion_clinica IS 'Datos generales y domicilio completo del establecimiento para auto-llenado de recetas médicas.';

DROP TRIGGER IF EXISTS trg_configuracion_clinica_actualizado ON configuracion_clinica;
CREATE TRIGGER trg_configuracion_clinica_actualizado
    BEFORE UPDATE ON configuracion_clinica
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

INSERT INTO configuracion_clinica (id, nombre_establecimiento, domicilio_completo, telefono_establecimiento)
VALUES (
    1,
    'Muluc Clinic EHR · Consultorio Dental',
    '',
    ''
)
ON CONFLICT (id) DO NOTHING;

-- 3. Campos completos en recetas_medicas (snapshot de Doctor, Paciente y Datos Adicionales)
ALTER TABLE recetas_medicas
    ADD COLUMN IF NOT EXISTS doctor_institucion_educativa VARCHAR(180),
    ADD COLUMN IF NOT EXISTS doctor_profesion VARCHAR(120),
    ADD COLUMN IF NOT EXISTS doctor_fecha_expedicion_cedula DATE,
    ADD COLUMN IF NOT EXISTS domicilio_establecimiento TEXT,
    ADD COLUMN IF NOT EXISTS doctor_firma VARCHAR(200),
    ADD COLUMN IF NOT EXISTS paciente_edad SMALLINT,
    ADD COLUMN IF NOT EXISTS paciente_peso VARCHAR(40),
    ADD COLUMN IF NOT EXISTS instrucciones_administracion TEXT,
    ADD COLUMN IF NOT EXISTS advertencias_relevantes TEXT,
    ADD COLUMN IF NOT EXISTS indicaciones_alimentos TEXT,
    ADD COLUMN IF NOT EXISTS indicaciones_adicionales TEXT,
    ADD COLUMN IF NOT EXISTS recomendacion_postoperatoria TEXT,
    ADD COLUMN IF NOT EXISTS recomendacion_general TEXT;

COMMIT;
