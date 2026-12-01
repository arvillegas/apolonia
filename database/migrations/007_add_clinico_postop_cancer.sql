-- =============================================================================
-- Migración 007: Recomendaciones Postoperatorias Configurables + Alertas Cáncer/Diabetes
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. CATÁLOGO CONFIGURABLE DE RECOMENDACIONES POSTOPERATORIAS (Para Recetas)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalogo_recomendaciones_postop (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    titulo          VARCHAR(150) NOT NULL,
    categoria       VARCHAR(80) NOT NULL DEFAULT 'General',
    contenido       TEXT NOT NULL,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_recomendaciones_postop IS 'Plantillas configurables de recomendaciones postoperatorias para adjuntar en recetas médicas.';

DROP TRIGGER IF EXISTS trg_catalogo_postop_actualizado ON catalogo_recomendaciones_postop;
CREATE TRIGGER trg_catalogo_postop_actualizado
    BEFORE UPDATE ON catalogo_recomendaciones_postop
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

INSERT INTO catalogo_recomendaciones_postop (codigo, titulo, categoria, contenido) VALUES
('POST-CIR', 'Extracción Dental / Cirugía Oral', 'Cirugía',
 'Morder la gasa estéril durante 30-45 minutos. Aplicar compresa fría externa (15 min sí / 15 min descanso) las primeras 24 horas. No enjuagar con fuerza, no escupir ni usar popote durante 24 horas. Dieta blanda y fría las primeras 48 horas. Evitar fumar, alcohol y esfuerzo físico intenso por 72 horas. Mantener higiene suave evitando la zona de la herida.'),
('POST-END', 'Endodoncia (Tratamiento de Conductos)', 'Endodoncia',
 'Evitar masticar alimentos duros o pegajosos del lado tratado hasta colocar la restauración definitiva. Es normal presentar leve sensibilidad al morder durante 24-72 horas. Tomar analgésicos únicamente según prescripción. Acudir a cita de rehabilitación definitiva para proteger la pieza dental.'),
('POST-RES', 'Resina / Restauración Dental', 'Restauradora',
 'Evitar alimentos o bebidas muy pigmentantes (café, vino tinto, refrescos oscuros) durante las primeras 24 horas. No morder hielo ni objetos duros. Si percibe el contacto alto al morder una vez que pase el efecto de la anestesia, agendar ajuste oclusal sin costo.'),
('POST-IMP', 'Colocación de Implante Dental', 'Implantología',
 'Aplicar hielo local intermitente las primeras 24-48 horas. Dormir con la cabeza ligeramente elevada. Dieta blanda y tibia durante 7 días. Enjuagues suaves con clorhexidina 0.12% a partir de las 24 horas después de cada comida sin hacer buches vigorosos. Prohibido fumar durante el periodo de osteointegración.'),
('POST-LIM', 'Profilaxis / Raspado Periodontal', 'Periodoncia',
 'Puede presentarse ligera sensibilidad al frío durante 48 horas; usar pasta desensibilizante si se indicó. Cepillado suave con técnica de Bass y uso diario de hilo dental o cepillos interdentales. Evitar alimentos irritantes o muy ácidos el primer día.'),
('POST-BLA', 'Blanqueamiento Dental', 'Estética',
 'Mantener dieta blanca durante 48 horas (evitar café, té, vino tinto, salsas oscuras, frutos rojos y tabaco). Si se presenta sensibilidad pasajera, aplicar gel desensibilizante o pasta con nitrato de potasio.')
ON CONFLICT (codigo) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. ALERTAS CLÍNICAS: ATENCIÓN POR CÁNCER O DIABETES EN HISTORIALES CLÍNICOS
-- -----------------------------------------------------------------------------
ALTER TABLE historiales_clinicos
    ADD COLUMN IF NOT EXISTS en_atencion_cancer BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS detalle_atencion_cancer TEXT,
    ADD COLUMN IF NOT EXISTS detalle_atencion_diabetes TEXT;

COMMIT;
