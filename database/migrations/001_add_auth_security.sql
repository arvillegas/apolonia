-- =============================================================================
-- Migración 001: Autenticación Multi-Odontólogo, Sesiones JWT y Auditoría
-- Ejecutar sobre una base de datos existente que ya tenga database/schema.sql
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLA DE USUARIOS DEL SISTEMA (1:1 con personal)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios_sistema (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    personal_id             UUID NOT NULL UNIQUE REFERENCES personal(id) ON DELETE CASCADE,
    username                VARCHAR(80) NOT NULL UNIQUE,
    password_hash           VARCHAR(255) NOT NULL,
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    debe_cambiar_password   BOOLEAN NOT NULL DEFAULT FALSE,
    intentos_fallidos       SMALLINT NOT NULL DEFAULT 0,
    bloqueado_hasta         TIMESTAMPTZ,
    ultimo_acceso           TIMESTAMPTZ,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_usuarios_intentos_no_negativos CHECK (intentos_fallidos >= 0)
);

COMMENT ON TABLE usuarios_sistema IS 'Credenciales de acceso (BCrypt) vinculadas 1:1 con el personal del consultorio.';

-- -----------------------------------------------------------------------------
-- 2. TABLA DE REFRESH TOKENS / SESIONES ACTIVAS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sesiones_refresh_token (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id      UUID NOT NULL REFERENCES usuarios_sistema(id) ON DELETE CASCADE,
    token_hash      CHAR(64) NOT NULL UNIQUE,
    user_agent      TEXT,
    ip_address      VARCHAR(45),
    expira_en       TIMESTAMPTZ NOT NULL,
    revocado        BOOLEAN NOT NULL DEFAULT FALSE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE sesiones_refresh_token IS 'Sesiones activas con hash SHA-256 del refresh token para renovación y revocación segura.';

-- -----------------------------------------------------------------------------
-- 3. BITÁCORA DE AUDITORÍA DE ACCESOS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auditoria_accesos (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id              UUID REFERENCES usuarios_sistema(id) ON DELETE SET NULL,
    identificador_intentado VARCHAR(150) NOT NULL,
    evento                  VARCHAR(50) NOT NULL,
    ip_address              VARCHAR(45),
    user_agent              TEXT,
    detalle                 TEXT,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE auditoria_accesos IS 'Bitácora de auditoría de inicios de sesión, intentos fallidos, bloqueos y cambios de contraseña.';

-- -----------------------------------------------------------------------------
-- 4. TRIGGER E ÍNDICES DE SEGURIDAD
-- -----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_usuarios_sistema_actualizado ON usuarios_sistema;
CREATE TRIGGER trg_usuarios_sistema_actualizado
    BEFORE UPDATE ON usuarios_sistema
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE INDEX IF NOT EXISTS idx_usuarios_sistema_username
    ON usuarios_sistema (LOWER(username));

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario_activas
    ON sesiones_refresh_token (usuario_id, expira_en DESC)
    WHERE revocado = FALSE;

CREATE INDEX IF NOT EXISTS idx_auditoria_accesos_fecha
    ON auditoria_accesos (creado_en DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_accesos_usuario
    ON auditoria_accesos (usuario_id, creado_en DESC);

-- -----------------------------------------------------------------------------
-- 5. PERSONAL ADMINISTRADOR + CUENTAS DE ACCESO INICIALES (Contraseña: Muluc2026!)
-- -----------------------------------------------------------------------------
INSERT INTO personal (id, nombre, apellidos, rol, especialidad, cedula_profesional, telefono, email)
VALUES (
    '10000000-0000-0000-0000-000000000004',
    'Administrador', 'Muluc Clinic', 'administrador', 'Dirección Clínica', NULL,
    '+52 55 4100 1000', 'admin@consultorio.local'
)
ON CONFLICT (email) DO NOTHING;

-- Crea cuentas de acceso para el personal de prueba existente (contraseña inicial: Muluc2026!)
INSERT INTO usuarios_sistema (personal_id, username, password_hash, activo, debe_cambiar_password)
SELECT p.id, v.username, crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE
FROM (VALUES
    ('dra.mendoza@consultorio.local', 'dra.mendoza'),
    ('dr.herrera@consultorio.local',  'dr.herrera'),
    ('recepcion@consultorio.local',   'recepcion'),
    ('admin@consultorio.local',       'admin')
) AS v(email, username)
JOIN personal p ON p.email = v.email
ON CONFLICT (personal_id) DO NOTHING;

COMMIT;
