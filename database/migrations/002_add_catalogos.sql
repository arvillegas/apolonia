-- =============================================================================
-- Migración 002: Catálogos Dinámicos del Consultorio Dental
--   1. catalogo_tratamientos (ya existente — se asegura compatibilidad)
--   2. catalogo_consultorios (para Agendar Nueva Cita)
--   3. catalogo_medicamentos (para Recetas Médicas)
--   4. catalogo_tipos_archivo (para Archivos Clínicos dinámicos)
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. CATÁLOGO DE CONSULTORIOS / SILLONES DISPONIBLES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalogo_consultorios (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL UNIQUE,
    ubicacion       VARCHAR(120),
    equipamiento    TEXT,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_consultorios IS 'Consultorios, cubículos o sillones dentales disponibles para agendar citas.';

-- Ampliar longitud de consultorio_sala en citas (recreando temporalmente v_agenda_citas)
DROP VIEW IF EXISTS v_agenda_citas;

ALTER TABLE citas
    ALTER COLUMN consultorio_sala TYPE VARCHAR(120);

CREATE OR REPLACE VIEW v_agenda_citas AS
SELECT
    c.id AS cita_id,
    c.fecha_hora_inicio,
    c.fecha_hora_fin,
    (EXTRACT(EPOCH FROM (c.fecha_hora_fin - c.fecha_hora_inicio)) / 60)::INTEGER AS duracion_minutos,
    c.estado,
    c.motivo,
    c.consultorio_sala,
    c.es_primera_vez,
    c.recordatorio_enviado,
    p.id AS paciente_id,
    p.numero_expediente,
    p.nombre || ' ' || p.apellidos AS paciente_nombre,
    p.telefono_principal AS paciente_telefono,
    o.id AS odontologo_id,
    o.nombre || ' ' || o.apellidos AS odontologo_nombre,
    o.especialidad
FROM citas c
JOIN pacientes p ON p.id = c.paciente_id
JOIN personal o ON o.id = c.odontologo_id;

-- -----------------------------------------------------------------------------
-- 2. CATÁLOGO DE MEDICAMENTOS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalogo_medicamentos (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo                  VARCHAR(30) NOT NULL UNIQUE,
    nombre                  VARCHAR(150) NOT NULL,
    principio_activo        VARCHAR(150),
    presentacion            VARCHAR(120),
    dosis_sugerida          VARCHAR(100),
    frecuencia_sugerida     VARCHAR(100),
    duracion_sugerida       VARCHAR(100),
    via_administracion      VARCHAR(60) NOT NULL DEFAULT 'Oral',
    indicaciones_default    TEXT,
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_medicamentos IS 'Catálogo de medicamentos y posologías sugeridas para agilizar recetas odontológicas.';

-- -----------------------------------------------------------------------------
-- 3. CATÁLOGO DE TIPOS DE ARCHIVO CLÍNICO
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalogo_tipos_archivo (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo                  VARCHAR(60) NOT NULL UNIQUE,
    nombre                  VARCHAR(120) NOT NULL,
    descripcion             TEXT,
    extensiones_permitidas  VARCHAR(120) NOT NULL DEFAULT 'image/*,.pdf',
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_tipos_archivo IS 'Tipos configurables de archivos clínicos (radiografías, fotos, tomografías, consentimientos).';

-- Sembrar los tipos de archivo base antes de vincular la llave foránea desde archivos_clinicos
INSERT INTO catalogo_tipos_archivo (codigo, nombre, descripcion, extensiones_permitidas)
VALUES
    ('radiografia_periapical',   'Radiografía periapical',    'Toma radiográfica intraoral enfocada en piezas específicas.', 'image/*,.pdf,.dcm'),
    ('radiografia_panoramica',   'Radiografía panorámica',    'Ortopantomografía general de ambas arcadas.', 'image/*,.pdf,.dcm'),
    ('tomografia_cbct',          'Tomografía CBCT',           'Estudio tomográfico tridimensional de haz cónico.', 'image/*,.pdf,.dcm,.zip'),
    ('fotografia_intraoral',     'Fotografía intraoral',      'Registro fotográfico clínico dentro de cavidad oral.', 'image/*'),
    ('fotografia_extraoral',     'Fotografía extraoral',      'Registro fotográfico facial o de sonrisa.', 'image/*'),
    ('consentimiento_informado', 'Consentimiento informado',  'Documento legal firmado por el paciente.', '.pdf,image/*'),
    ('estudio_laboratorio',      'Estudio de laboratorio',    'Resultados de química sanguínea, coagulación o biopsias.', '.pdf,image/*'),
    ('receta_escaneada',         'Receta escaneada',          'Copia digitalizada de receta externa o firmada.', '.pdf,image/*'),
    ('otro',                     'Otro documento clínico',    'Cualquier archivo clínico complementario.', 'image/*,.pdf')
ON CONFLICT (codigo) DO NOTHING;

-- Migrar archivos_clinicos.tipo de ENUM cerrado a VARCHAR(60) con FK a catalogo_tipos_archivo(codigo)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'archivos_clinicos'
          AND column_name = 'tipo'
          AND udt_name = 'tipo_archivo_clinico'
    ) THEN
        ALTER TABLE archivos_clinicos
            ALTER COLUMN tipo TYPE VARCHAR(60) USING tipo::TEXT;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_archivos_clinicos_tipo'
    ) THEN
        ALTER TABLE archivos_clinicos
            ADD CONSTRAINT fk_archivos_clinicos_tipo
            FOREIGN KEY (tipo) REFERENCES catalogo_tipos_archivo(codigo) ON UPDATE CASCADE ON DELETE RESTRICT;
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 4. TRIGGERS E ÍNDICES
-- -----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_catalogo_consultorios_actualizado ON catalogo_consultorios;
CREATE TRIGGER trg_catalogo_consultorios_actualizado
    BEFORE UPDATE ON catalogo_consultorios
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_medicamentos_actualizado ON catalogo_medicamentos;
CREATE TRIGGER trg_catalogo_medicamentos_actualizado
    BEFORE UPDATE ON catalogo_medicamentos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_tipos_archivo_actualizado ON catalogo_tipos_archivo;
CREATE TRIGGER trg_catalogo_tipos_archivo_actualizado
    BEFORE UPDATE ON catalogo_tipos_archivo
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE INDEX IF NOT EXISTS idx_catalogo_consultorios_activo
    ON catalogo_consultorios (activo, nombre);

CREATE INDEX IF NOT EXISTS idx_catalogo_medicamentos_activo
    ON catalogo_medicamentos (activo, nombre);

CREATE INDEX IF NOT EXISTS idx_catalogo_tipos_archivo_activo
    ON catalogo_tipos_archivo (activo, nombre);

-- -----------------------------------------------------------------------------
-- 5. DATOS INICIALES PARA CONSULTORIOS Y MEDICAMENTOS
-- -----------------------------------------------------------------------------
INSERT INTO catalogo_consultorios (codigo, nombre, ubicacion, equipamiento)
VALUES
    ('CONS-01', 'Sillón 1', 'Planta Baja - Cubículo A', 'Unidad dental completa, lámpara LED y cámara intraoral'),
    ('CONS-02', 'Sillón 2', 'Planta Baja - Cubículo B', 'Unidad de endodoncia con localizador apical y rayos X periapical'),
    ('CONS-03', 'Sillón 3 - Ortodoncia', 'Primer Piso - Cubículo C', 'Unidad ergonómica para ortodoncia y escáner intraoral'),
    ('CONS-04', 'Quirófano Dental', 'Primer Piso - Sala Estéril', 'Equipamiento quirúrgico para implantes y extracciones complejas')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO catalogo_medicamentos (
    codigo, nombre, principio_activo, presentacion,
    dosis_sugerida, frecuencia_sugerida, duracion_sugerida,
    via_administracion, indicaciones_default
)
VALUES
    ('MED-001', 'Amoxicilina + Ácido Clavulánico', 'Amoxicilina / Ácido Clavulánico', 'Tabletas 875/125 mg', '1 tableta', 'Cada 12 horas', 'Durante 7 días', 'Oral', 'Tomar con alimentos. Verificar alergia a penicilina antes de prescribir.'),
    ('MED-002', 'Clindamicina', 'Clindamicina', 'Cápsulas 300 mg', '1 cápsula', 'Cada 8 horas', 'Durante 7 días', 'Oral', 'Alternativa segura para pacientes alérgicos a penicilina.'),
    ('MED-003', 'Ibuprofeno', 'Ibuprofeno', 'Tabletas 600 mg', '1 tableta', 'Cada 8 horas', 'Durante 3 a 5 días', 'Oral', 'Tomar después de los alimentos. Evitar en embarazo.'),
    ('MED-004', 'Paracetamol', 'Paracetamol', 'Tabletas 500 mg', '1 tableta', 'Cada 8 horas', 'Durante 3 días', 'Oral', 'No exceder 3 gramos al día.'),
    ('MED-005', 'Ketorolaco', 'Ketorolaco trometamina', 'Tabletas sublinguales 30 mg', '1 tableta', 'Cada 8 horas', 'Máximo 3 días', 'Sublingual', 'Uso exclusivo para dolor agudo postoperatorio.'),
    ('MED-006', 'Enjuague de Clorhexidina 0.12%', 'Gluconato de Clorhexidina', 'Solución bucal 250 ml', '15 ml sin diluir', 'Cada 12 horas', 'Durante 10 días', 'Tópica bucal', 'Realizar colutorio por 30 segundos después del cepillado; no enjuagar con agua.')
ON CONFLICT (codigo) DO NOTHING;

COMMIT;
