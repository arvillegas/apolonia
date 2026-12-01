-- =============================================================================
-- Migración 005: Portal Público de Auto-Agendamiento + Horario Laboral Configurable
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. TABLA DE CONFIGURACIÓN DEL PORTAL PÚBLICO Y HORARIO LABORAL (Singleton)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion_agenda_publica (
    id                          SMALLINT PRIMARY KEY DEFAULT 1,
    habilitada                  BOOLEAN NOT NULL DEFAULT TRUE,
    duracion_cita_min           INTEGER NOT NULL DEFAULT 45,
    anticipacion_min_horas      INTEGER NOT NULL DEFAULT 2,
    dias_anticipacion_max       INTEGER NOT NULL DEFAULT 30,
    consultar_google_freebusy   BOOLEAN NOT NULL DEFAULT TRUE,
    consultorio_default         VARCHAR(120) NOT NULL DEFAULT 'Sillón 1',
    zona_horaria                VARCHAR(80) NOT NULL DEFAULT 'America/Mexico_City',
    mensaje_bienvenida          TEXT NOT NULL DEFAULT 'Agenda tu cita dental en línea en menos de 1 minuto. Selecciona el día y horario que mejor se adapte a ti.',
    horario_semanal             JSONB NOT NULL DEFAULT '[
        {"dia":"MONDAY","etiqueta":"Lunes","activo":true,"horaInicio":"09:00","horaFin":"19:00","descansoInicio":"14:00","descansoFin":"16:00"},
        {"dia":"TUESDAY","etiqueta":"Martes","activo":true,"horaInicio":"09:00","horaFin":"19:00","descansoInicio":"14:00","descansoFin":"16:00"},
        {"dia":"WEDNESDAY","etiqueta":"Miércoles","activo":true,"horaInicio":"09:00","horaFin":"19:00","descansoInicio":"14:00","descansoFin":"16:00"},
        {"dia":"THURSDAY","etiqueta":"Jueves","activo":true,"horaInicio":"09:00","horaFin":"19:00","descansoInicio":"14:00","descansoFin":"16:00"},
        {"dia":"FRIDAY","etiqueta":"Viernes","activo":true,"horaInicio":"09:00","horaFin":"19:00","descansoInicio":"14:00","descansoFin":"16:00"},
        {"dia":"SATURDAY","etiqueta":"Sábado","activo":true,"horaInicio":"09:00","horaFin":"14:00","descansoInicio":"","descansoFin":""},
        {"dia":"SUNDAY","etiqueta":"Domingo","activo":false,"horaInicio":"09:00","horaFin":"14:00","descansoInicio":"","descansoFin":""}
    ]'::JSONB,
    actualizado_por             UUID REFERENCES personal(id) ON DELETE SET NULL,
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_agenda_pub_singleton CHECK (id = 1),
    CONSTRAINT chk_agenda_pub_duracion CHECK (duracion_cita_min BETWEEN 15 AND 180),
    CONSTRAINT chk_agenda_pub_anticipacion CHECK (anticipacion_min_horas BETWEEN 0 AND 168),
    CONSTRAINT chk_agenda_pub_dias_max CHECK (dias_anticipacion_max BETWEEN 1 AND 180)
);

COMMENT ON TABLE configuracion_agenda_publica IS 'Horario laboral configurable y reglas del portal público de auto-agendamiento para pacientes.';

INSERT INTO configuracion_agenda_publica (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_config_agenda_publica_actualizado ON configuracion_agenda_publica;
CREATE TRIGGER trg_config_agenda_publica_actualizado
    BEFORE UPDATE ON configuracion_agenda_publica
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

-- -----------------------------------------------------------------------------
-- 2. COLUMNA ORIGEN EN CITAS (interno vs portal_publico)
-- -----------------------------------------------------------------------------
ALTER TABLE citas
    ADD COLUMN IF NOT EXISTS origen VARCHAR(30) NOT NULL DEFAULT 'interno';

COMMIT;
