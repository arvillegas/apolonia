-- =============================================================================
-- Migración 004: Recordatorios Automáticos por WhatsApp (Meta Cloud API)
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. CONFIGURACIÓN DE WHATSAPP CLOUD API (Singleton por consultorio)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS integracion_whatsapp (
    id                          SMALLINT PRIMARY KEY DEFAULT 1,
    habilitado                  BOOLEAN NOT NULL DEFAULT FALSE,
    phone_number_id             VARCHAR(80),
    access_token                TEXT,
    api_version                 VARCHAR(20) NOT NULL DEFAULT 'v21.0',
    nombre_plantilla            VARCHAR(120) NOT NULL DEFAULT 'recordatorio_cita_dental',
    idioma_plantilla            VARCHAR(20) NOT NULL DEFAULT 'es_MX',
    usar_plantilla_hola_mundo   BOOLEAN NOT NULL DEFAULT FALSE,
    horas_anticipacion          INTEGER NOT NULL DEFAULT 24,
    enviar_al_agendar           BOOLEAN NOT NULL DEFAULT FALSE,
    codigo_pais_default         VARCHAR(6) NOT NULL DEFAULT '52',
    zona_horaria                VARCHAR(80) NOT NULL DEFAULT 'America/Mexico_City',
    ultimo_error                TEXT,
    actualizado_por             UUID REFERENCES personal(id) ON DELETE SET NULL,
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_whatsapp_singleton CHECK (id = 1),
    CONSTRAINT chk_whatsapp_horas CHECK (horas_anticipacion BETWEEN 1 AND 168)
);

COMMENT ON TABLE integracion_whatsapp IS 'Configuración de WhatsApp Cloud API (Meta) para recordatorios automáticos de citas.';

INSERT INTO integracion_whatsapp (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_integracion_whatsapp_actualizado ON integracion_whatsapp;
CREATE TRIGGER trg_integracion_whatsapp_actualizado
    BEFORE UPDATE ON integracion_whatsapp
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

-- -----------------------------------------------------------------------------
-- 2. BITÁCORA DE NOTIFICACIONES WHATSAPP
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notificaciones_whatsapp (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cita_id             UUID REFERENCES citas(id) ON DELETE SET NULL,
    paciente_id         UUID REFERENCES pacientes(id) ON DELETE SET NULL,
    telefono_destino    VARCHAR(30) NOT NULL,
    tipo                VARCHAR(30) NOT NULL,
    estado              VARCHAR(20) NOT NULL,
    whatsapp_message_id VARCHAR(150),
    detalle_error       TEXT,
    enviado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE notificaciones_whatsapp IS 'Historial y auditoría de mensajes de WhatsApp enviados por el sistema.';

CREATE INDEX IF NOT EXISTS idx_notif_whatsapp_fecha
    ON notificaciones_whatsapp (enviado_en DESC);

CREATE INDEX IF NOT EXISTS idx_notif_whatsapp_cita
    ON notificaciones_whatsapp (cita_id)
    WHERE cita_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. COLUMNAS COMPLEMENTARIAS EN CITAS
-- -----------------------------------------------------------------------------
ALTER TABLE citas
    ADD COLUMN IF NOT EXISTS recordatorio_enviado_en TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS whatsapp_sync_error TEXT;

COMMIT;
