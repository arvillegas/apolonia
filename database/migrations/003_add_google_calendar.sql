-- =============================================================================
-- Migración 003: Integración con Google Calendar (OAuth 2.0 + Sincronización de Citas)
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. TABLA DE CONFIGURACIÓN DE GOOGLE CALENDAR (Singleton por consultorio)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS integracion_google_calendar (
    id                          SMALLINT PRIMARY KEY DEFAULT 1,
    habilitado                  BOOLEAN NOT NULL DEFAULT FALSE,
    google_client_id            TEXT,
    google_client_secret        TEXT,
    google_email                VARCHAR(150),
    calendar_id                 VARCHAR(200) NOT NULL DEFAULT 'primary',
    calendar_nombre             VARCHAR(180),
    zona_horaria                VARCHAR(80) NOT NULL DEFAULT 'America/Mexico_City',
    enviar_invitacion_paciente  BOOLEAN NOT NULL DEFAULT TRUE,
    access_token                TEXT,
    refresh_token               TEXT,
    token_expira_en             TIMESTAMPTZ,
    conectado_en                TIMESTAMPTZ,
    ultimo_error                TEXT,
    actualizado_por             UUID REFERENCES personal(id) ON DELETE SET NULL,
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_gcal_singleton CHECK (id = 1)
);

COMMENT ON TABLE integracion_google_calendar IS 'Configuración OAuth 2.0 y tokens de la cuenta de Google Calendar del consultorio.';

INSERT INTO integracion_google_calendar (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_integracion_gcal_actualizado ON integracion_google_calendar;
CREATE TRIGGER trg_integracion_gcal_actualizado
    BEFORE UPDATE ON integracion_google_calendar
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

-- -----------------------------------------------------------------------------
-- 2. COLUMNAS DE SINCRONIZACIÓN EN CITAS
-- -----------------------------------------------------------------------------
ALTER TABLE citas
    ADD COLUMN IF NOT EXISTS google_event_id VARCHAR(200),
    ADD COLUMN IF NOT EXISTS google_event_link TEXT,
    ADD COLUMN IF NOT EXISTS google_sync_status VARCHAR(30),
    ADD COLUMN IF NOT EXISTS google_sync_error TEXT;

CREATE INDEX IF NOT EXISTS idx_citas_google_event_id
    ON citas (google_event_id)
    WHERE google_event_id IS NOT NULL;

COMMIT;
