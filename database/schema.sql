-- =============================================================================
-- Base de Datos: Consultorio Dental
-- Motor: PostgreSQL 14+
-- Descripción: Esquema relacional para gestión de pacientes, historial clínico,
--              citas, planes de tratamiento, presupuestos, pagos, recetas
--              médicas y archivos clínicos adjuntos.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONES
-- -----------------------------------------------------------------------------
-- Necesaria para restricciones de exclusión que evitan solapamiento de citas.
CREATE EXTENSION IF NOT EXISTS btree_gist;
-- Necesaria para generación de hashes BCrypt en seeds y soporte criptográfico.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 2. TIPOS ENUM
-- -----------------------------------------------------------------------------
CREATE TYPE rol_personal AS ENUM (
    'odontologo',
    'especialista',
    'asistente',
    'recepcionista',
    'administrador'
);

CREATE TYPE tipo_sexo AS ENUM (
    'masculino',
    'femenino',
    'otro',
    'no_especificado'
);

CREATE TYPE tipo_alergia AS ENUM (
    'medicamento',
    'material_dental',
    'anestesia',
    'alimento',
    'latex',
    'otro'
);

CREATE TYPE severidad_alergia AS ENUM (
    'leve',
    'moderada',
    'severa'
);

CREATE TYPE estado_cita AS ENUM (
    'programada',
    'confirmada',
    'en_sala',
    'en_atencion',
    'completada',
    'cancelada',
    'no_asistio'
);

CREATE TYPE estado_plan_tratamiento AS ENUM (
    'borrador',
    'presupuestado',
    'aprobado',
    'en_progreso',
    'completado',
    'cancelado'
);

CREATE TYPE estado_tratamiento_item AS ENUM (
    'pendiente',
    'en_progreso',
    'completado',
    'cancelado'
);

CREATE TYPE estado_presupuesto AS ENUM (
    'borrador',
    'enviado',
    'aprobado',
    'rechazado',
    'vencido'
);

CREATE TYPE metodo_pago AS ENUM (
    'efectivo',
    'tarjeta_credito',
    'tarjeta_debito',
    'transferencia',
    'cheque',
    'seguro',
    'otro'
);

CREATE TYPE estado_pago AS ENUM (
    'completado',
    'pendiente',
    'reembolsado',
    'anulado'
);

CREATE TYPE tipo_archivo_clinico AS ENUM (
    'radiografia_periapical',
    'radiografia_panoramica',
    'tomografia_cbct',
    'fotografia_intraoral',
    'fotografia_extraoral',
    'consentimiento_informado',
    'estudio_laboratorio',
    'receta_escaneada',
    'otro'
);

-- -----------------------------------------------------------------------------
-- 3. FUNCIONES UTILITARIAS PARA TRIGGERS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_actualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.actualizado_en = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 4. TABLAS
-- -----------------------------------------------------------------------------

-- 4.1 Personal del consultorio (odontólogos y personal de apoyo)
CREATE TABLE personal (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre                  VARCHAR(100) NOT NULL,
    apellidos               VARCHAR(120) NOT NULL,
    rol                     rol_personal NOT NULL DEFAULT 'odontologo',
    especialidad            VARCHAR(120),
    cedula_profesional      VARCHAR(50) UNIQUE,
    institucion_educativa   VARCHAR(180),
    profesion               VARCHAR(120),
    fecha_expedicion_cedula DATE,
    telefono                VARCHAR(25),
    email                   VARCHAR(150) NOT NULL UNIQUE,
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE personal IS 'Odontólogos, especialistas y personal administrativo del consultorio.';

-- 4.2 Pacientes
CREATE TABLE pacientes (
    id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    numero_expediente               VARCHAR(30) NOT NULL UNIQUE,
    nombre                          VARCHAR(100) NOT NULL,
    apellidos                       VARCHAR(120) NOT NULL,
    fecha_nacimiento                DATE NOT NULL,
    sexo                            tipo_sexo NOT NULL DEFAULT 'no_especificado',
    documento_identidad             VARCHAR(40) UNIQUE,
    telefono_principal              VARCHAR(25) NOT NULL,
    telefono_secundario             VARCHAR(25),
    email                           VARCHAR(150),
    direccion                       TEXT,
    ciudad                          VARCHAR(100),
    codigo_postal                   VARCHAR(15),
    ocupacion                       VARCHAR(100),
    grupo_sanguineo                 VARCHAR(5),
    contacto_emergencia_nombre      VARCHAR(150),
    contacto_emergencia_relacion    VARCHAR(60),
    contacto_emergencia_telefono    VARCHAR(25),
    aseguradora                     VARCHAR(120),
    numero_poliza                   VARCHAR(80),
    notas_administrativas           TEXT,
    activo                          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    eliminado_en                    TIMESTAMPTZ,
    CONSTRAINT chk_pacientes_fecha_nacimiento
        CHECK (fecha_nacimiento <= CURRENT_DATE),
    CONSTRAINT chk_pacientes_grupo_sanguineo
        CHECK (grupo_sanguineo IS NULL OR grupo_sanguineo IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'))
);

COMMENT ON TABLE pacientes IS 'Registro demográfico y administrativo de pacientes. Usa borrado lógico (eliminado_en).';

-- 4.3 Historial clínico base (anamnesis general 1:1 con paciente)
CREATE TABLE historiales_clinicos (
    id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id                     UUID NOT NULL UNIQUE REFERENCES pacientes(id) ON DELETE RESTRICT,
    motivo_consulta_inicial         TEXT,
    antecedentes_medicos            TEXT,
    antecedentes_familiares         TEXT,
    antecedentes_odontologicos      TEXT,
    medicamentos_actuales           TEXT,
    es_diabetico                    BOOLEAN NOT NULL DEFAULT FALSE,
    detalle_atencion_diabetes       TEXT,
    en_atencion_cancer              BOOLEAN NOT NULL DEFAULT FALSE,
    detalle_atencion_cancer         TEXT,
    es_hipertenso                   BOOLEAN NOT NULL DEFAULT FALSE,
    tiene_cardiopatia               BOOLEAN NOT NULL DEFAULT FALSE,
    tiene_problemas_coagulacion     BOOLEAN NOT NULL DEFAULT FALSE,
    esta_embarazada                 BOOLEAN NOT NULL DEFAULT FALSE,
    fuma                            BOOLEAN NOT NULL DEFAULT FALSE,
    consume_alcohol                 BOOLEAN NOT NULL DEFAULT FALSE,
    frecuencia_cepillado_diario     SMALLINT,
    usa_hilo_dental                 BOOLEAN NOT NULL DEFAULT FALSE,
    ultima_visita_dental            DATE,
    primera_vez_odontologia         BOOLEAN NOT NULL DEFAULT FALSE,
    habitos_personales              JSONB,
    habitos_bucales                 JSONB,
    signos_vitales_iniciales        JSONB,
    atencion_urgencia               BOOLEAN NOT NULL DEFAULT FALSE,
    sintoma_urgencia                VARCHAR(30),
    alerta_medica                   TEXT,
    observaciones_generales         TEXT,
    actualizado_por                 UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_historial_cepillado
        CHECK (frecuencia_cepillado_diario IS NULL OR frecuencia_cepillado_diario BETWEEN 0 AND 10)
);

COMMENT ON TABLE historiales_clinicos IS 'Anamnesis médica y odontológica general del paciente, incluyendo banderas de alerta clínica.';

-- 4.4 Alergias del paciente
CREATE TABLE alergias_paciente (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id         UUID NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    tipo                tipo_alergia NOT NULL,
    medicamento_id      UUID,
    sustancia           VARCHAR(150) NOT NULL,
    reaccion            TEXT,
    severidad           severidad_alergia NOT NULL DEFAULT 'moderada',
    activa              BOOLEAN NOT NULL DEFAULT TRUE,
    registrado_por      UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE alergias_paciente IS 'Alergias a medicamentos, anestésicos, látex o materiales dentales.';

-- 4.5 Citas
CREATE TABLE citas (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id             UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    odontologo_id           UUID NOT NULL REFERENCES personal(id) ON DELETE RESTRICT,
    fecha_hora_inicio       TIMESTAMPTZ NOT NULL,
    fecha_hora_fin          TIMESTAMPTZ NOT NULL,
    motivo                  VARCHAR(255) NOT NULL,
    estado                  estado_cita NOT NULL DEFAULT 'programada',
    consultorio_sala        VARCHAR(120),
    es_primera_vez          BOOLEAN NOT NULL DEFAULT FALSE,
    recordatorio_enviado    BOOLEAN NOT NULL DEFAULT FALSE,
    recordatorio_enviado_en TIMESTAMPTZ,
    whatsapp_sync_error     TEXT,
    confirmada_en           TIMESTAMPTZ,
    motivo_cancelacion      TEXT,
    notas                   TEXT,
    google_event_id         VARCHAR(200),
    google_event_link       TEXT,
    google_sync_status      VARCHAR(30),
    google_sync_error       TEXT,
    origen                  VARCHAR(30) NOT NULL DEFAULT 'interno',
    creado_por              UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_citas_rango_valido
        CHECK (fecha_hora_fin > fecha_hora_inicio),
    CONSTRAINT excl_citas_solapadas_odontologo
        EXCLUDE USING gist (
            odontologo_id WITH =,
            tstzrange(fecha_hora_inicio, fecha_hora_fin, '[)') WITH &&
        )
        WHERE (estado NOT IN ('cancelada', 'no_asistio'))
);

COMMENT ON TABLE citas IS 'Agenda de citas del consultorio con restricción a nivel de BD contra solapamientos por odontólogo.';

-- 4.6 Consultas / Notas de evolución clínica
CREATE TABLE consultas_evolucion (
    id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id                     UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    cita_id                         UUID UNIQUE REFERENCES citas(id) ON DELETE SET NULL,
    odontologo_id                   UUID NOT NULL REFERENCES personal(id) ON DELETE RESTRICT,
    fecha_consulta                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    motivo_consulta                 TEXT NOT NULL,
    signos_vitales                  JSONB,
    exploracion_clinica             TEXT,
    diagnostico                     TEXT NOT NULL,
    codigo_cie10                    VARCHAR(20),
    procedimiento_realizado         TEXT,
    piezas_dentales                 VARCHAR(100),
    indicaciones_postoperatorias    TEXT,
    notas_privadas                  TEXT,
    creado_en                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_consultas_signos_vitales_obj
        CHECK (signos_vitales IS NULL OR jsonb_typeof(signos_vitales) = 'object')
);

COMMENT ON TABLE consultas_evolucion IS 'Registro cronológico de cada atención clínica, diagnóstico y evolución del paciente.';

-- 4.7 Catálogo de tratamientos y servicios dentales
CREATE TABLE catalogo_tratamientos (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo                  VARCHAR(30) NOT NULL UNIQUE,
    nombre                  VARCHAR(150) NOT NULL,
    categoria               VARCHAR(80) NOT NULL,
    herramienta_activa      VARCHAR(40),
    descripcion             TEXT,
    precio_base             NUMERIC(12, 2) NOT NULL,
    duracion_estimada_min   INTEGER NOT NULL DEFAULT 30,
    activo                  BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_catalogo_precio_no_negativo CHECK (precio_base >= 0),
    CONSTRAINT chk_catalogo_duracion_positiva CHECK (duracion_estimada_min > 0)
);

COMMENT ON TABLE catalogo_tratamientos IS 'Catálogo maestro de procedimientos odontológicos y sus tarifas base.';

-- 4.7b Catálogo de consultorios / sillones disponibles
CREATE TABLE catalogo_consultorios (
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

-- 4.7b2 Catálogo configurable de clasificación de medicamentos
CREATE TABLE catalogo_clasificacion_medicamentos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    descripcion     TEXT,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_clasificacion_medicamentos IS 'Catálogo de clasificación de medicamentos (antibióticos, analgésicos, antisépticos, crónicos, etc.).';

-- 4.7c Catálogo de medicamentos
CREATE TABLE catalogo_medicamentos (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo                  VARCHAR(30) NOT NULL UNIQUE,
    nombre                  VARCHAR(150) NOT NULL,
    clasificacion_id        UUID REFERENCES catalogo_clasificacion_medicamentos(id) ON DELETE SET NULL,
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

COMMENT ON TABLE catalogo_medicamentos IS 'Catálogo de medicamentos y posologías sugeridas vinculados a su clasificación farmacológica.';

ALTER TABLE alergias_paciente
    ADD CONSTRAINT fk_alergias_paciente_medicamento
    FOREIGN KEY (medicamento_id)
    REFERENCES catalogo_medicamentos(id)
    ON DELETE SET NULL;

-- 4.7d Catálogo de tipos de archivo clínico
CREATE TABLE catalogo_tipos_archivo (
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

-- 4.8 Planes de tratamiento
CREATE TABLE planes_tratamiento (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio               VARCHAR(30) NOT NULL UNIQUE,
    paciente_id         UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    odontologo_id       UUID NOT NULL REFERENCES personal(id) ON DELETE RESTRICT,
    nombre              VARCHAR(180) NOT NULL,
    descripcion         TEXT,
    estado              estado_plan_tratamiento NOT NULL DEFAULT 'borrador',
    fecha_inicio        DATE,
    fecha_fin_estimada  DATE,
    fecha_fin_real      DATE,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_plan_fechas_estimadas
        CHECK (fecha_fin_estimada IS NULL OR fecha_inicio IS NULL OR fecha_fin_estimada >= fecha_inicio)
);

COMMENT ON TABLE planes_tratamiento IS 'Planes integrales de tratamiento propuestos o en curso para un paciente.';

-- 4.9 Ítems del plan de tratamiento
CREATE TABLE plan_tratamiento_items (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id                     UUID NOT NULL REFERENCES planes_tratamiento(id) ON DELETE CASCADE,
    tratamiento_id              UUID NOT NULL REFERENCES catalogo_tratamientos(id) ON DELETE RESTRICT,
    consulta_id                 UUID REFERENCES consultas_evolucion(id) ON DELETE SET NULL,
    pieza_dental                VARCHAR(10),
    descripcion_personalizada   TEXT,
    cantidad                    INTEGER NOT NULL DEFAULT 1,
    precio_unitario             NUMERIC(12, 2) NOT NULL,
    descuento_porcentaje        NUMERIC(5, 2) NOT NULL DEFAULT 0,
    subtotal                    NUMERIC(12, 2) GENERATED ALWAYS AS (
                                    ROUND(cantidad * precio_unitario * (1 - descuento_porcentaje / 100.0), 2)
                                ) STORED,
    orden                       SMALLINT NOT NULL DEFAULT 1,
    estado                      estado_tratamiento_item NOT NULL DEFAULT 'pendiente',
    fecha_realizacion           DATE,
    creado_en                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_plan_item_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_plan_item_precio CHECK (precio_unitario >= 0),
    CONSTRAINT chk_plan_item_descuento CHECK (descuento_porcentaje BETWEEN 0 AND 100)
);

COMMENT ON TABLE plan_tratamiento_items IS 'Detalle de procedimientos de un plan de tratamiento con snapshot de precios y avance.';

-- 4.10 Presupuestos / Cotizaciones
CREATE TABLE presupuestos (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio                   VARCHAR(30) NOT NULL UNIQUE,
    plan_id                 UUID NOT NULL REFERENCES planes_tratamiento(id) ON DELETE RESTRICT,
    paciente_id             UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    emitido_por             UUID NOT NULL REFERENCES personal(id) ON DELETE RESTRICT,
    estado                  estado_presupuesto NOT NULL DEFAULT 'borrador',
    fecha_emision           DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_vigencia          DATE NOT NULL,
    subtotal                NUMERIC(12, 2) NOT NULL DEFAULT 0,
    descuento_adicional     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    impuesto                NUMERIC(12, 2) NOT NULL DEFAULT 0,
    total                   NUMERIC(12, 2) GENERATED ALWAYS AS (
                                GREATEST(ROUND(subtotal - descuento_adicional + impuesto, 2), 0)
                            ) STORED,
    condiciones_pago        TEXT,
    aprobado_en             TIMESTAMPTZ,
    notas                   TEXT,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_presupuesto_vigencia CHECK (fecha_vigencia >= fecha_emision),
    CONSTRAINT chk_presupuesto_subtotal CHECK (subtotal >= 0),
    CONSTRAINT chk_presupuesto_descuento CHECK (descuento_adicional >= 0),
    CONSTRAINT chk_presupuesto_impuesto CHECK (impuesto >= 0)
);

COMMENT ON TABLE presupuestos IS 'Presupuestos formales emitidos al paciente a partir de un plan de tratamiento.';

-- 4.11 Pagos y abonos
CREATE TABLE pagos (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_recibo            VARCHAR(30) NOT NULL UNIQUE,
    paciente_id             UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    presupuesto_id          UUID REFERENCES presupuestos(id) ON DELETE RESTRICT,
    cita_id                 UUID REFERENCES citas(id) ON DELETE SET NULL,
    monto                   NUMERIC(12, 2) NOT NULL,
    metodo_pago             metodo_pago NOT NULL,
    estado                  estado_pago NOT NULL DEFAULT 'completado',
    fecha_pago              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    referencia_transaccion  VARCHAR(100),
    concepto                VARCHAR(255) NOT NULL,
    registrado_por          UUID REFERENCES personal(id) ON DELETE SET NULL,
    notas                   TEXT,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_pagos_monto_positivo CHECK (monto > 0)
);

COMMENT ON TABLE pagos IS 'Registro de pagos totales o abonos realizados por el paciente, ligados a presupuestos o citas.';

-- 4.12 Recetas médicas (encabezado)
CREATE TABLE recetas_medicas (
    id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio                           VARCHAR(30) NOT NULL UNIQUE,
    paciente_id                     UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    consulta_id                     UUID REFERENCES consultas_evolucion(id) ON DELETE SET NULL,
    odontologo_id                   UUID NOT NULL REFERENCES personal(id) ON DELETE RESTRICT,
    fecha_emision                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diagnostico_resumen             VARCHAR(255),
    indicaciones_generales          TEXT,
    vigencia_dias                   SMALLINT NOT NULL DEFAULT 7,
    doctor_institucion_educativa    VARCHAR(180),
    doctor_profesion                VARCHAR(120),
    doctor_fecha_expedicion_cedula  DATE,
    domicilio_establecimiento       TEXT,
    doctor_firma                    VARCHAR(200),
    paciente_edad                   SMALLINT,
    paciente_peso                   VARCHAR(40),
    instrucciones_administracion    TEXT,
    advertencias_relevantes         TEXT,
    indicaciones_alimentos          TEXT,
    indicaciones_adicionales        TEXT,
    recomendacion_postoperatoria    TEXT,
    recomendacion_general           TEXT,
    creado_en                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_receta_vigencia CHECK (vigencia_dias > 0)
);

COMMENT ON TABLE recetas_medicas IS 'Prescripciones médicas emitidas por el odontólogo durante o después de una consulta.';

-- 4.13 Detalle de medicamentos en receta
CREATE TABLE receta_medicamentos (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receta_id                   UUID NOT NULL REFERENCES recetas_medicas(id) ON DELETE CASCADE,
    medicamento                 VARCHAR(150) NOT NULL,
    presentacion                VARCHAR(100),
    dosis                       VARCHAR(100) NOT NULL,
    frecuencia                  VARCHAR(100) NOT NULL,
    duracion                    VARCHAR(100) NOT NULL,
    via_administracion          VARCHAR(60) NOT NULL DEFAULT 'Oral',
    indicaciones_especificas    TEXT,
    orden                       SMALLINT NOT NULL DEFAULT 1
);

COMMENT ON TABLE receta_medicamentos IS 'Medicamentos, posología y duración incluidos en una receta médica.';

-- 4.14 Archivos clínicos adjuntos (radiografías, fotos, consentimientos, estudios)
CREATE TABLE archivos_clinicos (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id             UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    consulta_id             UUID REFERENCES consultas_evolucion(id) ON DELETE SET NULL,
    plan_id                 UUID REFERENCES planes_tratamiento(id) ON DELETE SET NULL,
    tipo                    VARCHAR(60) NOT NULL REFERENCES catalogo_tipos_archivo(codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    titulo                  VARCHAR(180) NOT NULL,
    descripcion             TEXT,
    piezas_dentales         VARCHAR(100),
    fecha_toma              DATE NOT NULL DEFAULT CURRENT_DATE,
    nombre_archivo_original VARCHAR(255) NOT NULL,
    ruta_almacenamiento     TEXT NOT NULL,
    mime_type               VARCHAR(100) NOT NULL,
    tamano_bytes            BIGINT NOT NULL,
    checksum_sha256         CHAR(64),
    subido_por              UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    eliminado_en            TIMESTAMPTZ,
    CONSTRAINT chk_archivos_tamano_positivo CHECK (tamano_bytes > 0)
);

COMMENT ON TABLE archivos_clinicos IS 'Metadatos de radiografías, fotografías clínicas y documentos almacenados en Object Storage.';

-- 4.15 Usuarios del sistema (credenciales 1:1 con personal)
CREATE TABLE usuarios_sistema (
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

-- 4.16 Sesiones de refresh token
CREATE TABLE sesiones_refresh_token (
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

-- 4.17 Auditoría de accesos
CREATE TABLE auditoria_accesos (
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

-- 4.18 Integración con Google Calendar (configuración singleton)
CREATE TABLE integracion_google_calendar (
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

INSERT INTO integracion_google_calendar (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4.19 Integración con WhatsApp Cloud API (configuración singleton)
CREATE TABLE integracion_whatsapp (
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

INSERT INTO integracion_whatsapp (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4.20 Bitácora de notificaciones WhatsApp
CREATE TABLE notificaciones_whatsapp (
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

-- 4.21 Configuración del portal público de auto-agendamiento y horario laboral
CREATE TABLE configuracion_agenda_publica (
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

INSERT INTO configuracion_agenda_publica (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4.22 Odontograma clínico editable por paciente (FDI adulto / infantil / mixta)
CREATE TABLE odontogramas (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id         UUID NOT NULL UNIQUE REFERENCES pacientes(id) ON DELETE CASCADE,
    tipo_denticion      VARCHAR(20) NOT NULL DEFAULT 'adulto',
    piezas              JSONB NOT NULL DEFAULT '{}'::JSONB,
    observaciones       TEXT,
    actualizado_por     UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_odontograma_tipo_denticion
        CHECK (tipo_denticion IN ('adulto', 'infantil', 'mixta'))
);

COMMENT ON TABLE odontogramas IS 'Odontograma clínico editable por paciente (notación FDI, estados por pieza y por las 5 superficies).';

-- 4.22b Historial de versiones del odontograma guardadas por consulta
CREATE TABLE odontograma_historial (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id         UUID NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    consulta_id         UUID REFERENCES consultas_evolucion(id) ON DELETE SET NULL,
    cita_id             UUID REFERENCES citas(id) ON DELETE SET NULL,
    motivo_consulta     VARCHAR(255),
    tipo_denticion      VARCHAR(20) NOT NULL DEFAULT 'adulto',
    piezas              JSONB NOT NULL DEFAULT '{}'::JSONB,
    observaciones       TEXT,
    registrado_por      UUID REFERENCES personal(id) ON DELETE SET NULL,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_odontograma_hist_tipo_denticion
        CHECK (tipo_denticion IN ('adulto', 'infantil', 'mixta'))
);

COMMENT ON TABLE odontograma_historial IS 'Historial de versiones del odontograma guardadas en cada consulta del paciente.';

-- 4.23 Catálogo configurable de recomendaciones postoperatorias para recetas
CREATE TABLE catalogo_recomendaciones_postop (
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

-- 4.24 Catálogo configurable de aseguradoras
CREATE TABLE catalogo_aseguradoras (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo              VARCHAR(30) NOT NULL UNIQUE,
    nombre              VARCHAR(120) NOT NULL,
    telefono_contacto   VARCHAR(40),
    notas               TEXT,
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_aseguradoras IS 'Catálogo maestro de aseguradoras y planes dentales para búsqueda y selección en expedientes.';

-- 4.25 Catálogo configurable de antecedentes patológicos
CREATE TABLE catalogo_antecedentes_patologicos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    descripcion     TEXT,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_antecedentes_patologicos IS 'Catálogo maestro de antecedentes patológicos seleccionables en el registro y datos del paciente.';

-- 4.27 Catálogo configurable de procedimientos realizados en notas de consulta
CREATE TABLE catalogo_procedimientos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    descripcion     TEXT,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_procedimientos IS 'Catálogo maestro de procedimientos realizados seleccionables en notas de consulta.';

-- 4.28 Configuración general del establecimiento (domicilio para recetas)
CREATE TABLE configuracion_clinica (
    id                          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    nombre_establecimiento      VARCHAR(180) NOT NULL DEFAULT 'Muluc Clinic EHR',
    domicilio_completo          TEXT,
    telefono_establecimiento    VARCHAR(40),
    logo_base64                 TEXT,
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE configuracion_clinica IS 'Datos generales y domicilio completo del establecimiento para auto-llenado de recetas médicas.';

-- 4.29 Catálogo configurable de CIE-10 (Resumen para Odontólogos)
CREATE TABLE catalogo_cie10 (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(20) NOT NULL UNIQUE,
    nombre          TEXT NOT NULL,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_cie10 IS 'Catálogo CIE-10 (Resumen para Odontólogos) para búsqueda por clave o descripción en consultas clínicas.';

-- 4.30 Catálogo configurable de plantillas de Consentimiento Informado
CREATE TABLE catalogo_plantillas_consentimiento (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo                      VARCHAR(30) NOT NULL UNIQUE,
    nombre                      VARCHAR(150) NOT NULL,
    procedimiento_relacionado   VARCHAR(80),
    cuerpo_plantilla            TEXT NOT NULL,
    riesgos_default             TEXT NOT NULL,
    beneficios_default          TEXT,
    alternativas_default        TEXT,
    cuidados_default            TEXT,
    requiere_testigos           BOOLEAN NOT NULL DEFAULT TRUE,
    activo                      BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_plantillas_consentimiento IS 'Catálogo maestro de plantillas de Consentimiento Informado con variables de autocompletado.';

-- 4.31 Consentimientos informados emitidos por paciente / consulta
CREATE TABLE consentimientos_informados (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio                   VARCHAR(30) NOT NULL UNIQUE,
    paciente_id             UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    consulta_id             UUID REFERENCES consultas_evolucion(id) ON DELETE SET NULL,
    plantilla_id            UUID REFERENCES catalogo_plantillas_consentimiento(id) ON DELETE SET NULL,
    odontologo_id           UUID NOT NULL REFERENCES personal(id) ON DELETE RESTRICT,
    titulo_documento        VARCHAR(200) NOT NULL,
    procedimiento           VARCHAR(120),
    diagnostico             TEXT,
    tratamiento_descripcion TEXT NOT NULL,
    piezas_dentales         VARCHAR(150),
    riesgos                 TEXT NOT NULL,
    beneficios              TEXT,
    alternativas            TEXT,
    cuidados                TEXT,
    texto_final_resuelto    TEXT NOT NULL,
    clinica_nombre          VARCHAR(200),
    clinica_domicilio       TEXT,
    doctor_nombre           VARCHAR(200),
    doctor_profesion        VARCHAR(150),
    doctor_cedula           VARCHAR(80),
    paciente_nombre         VARCHAR(220),
    paciente_edad           VARCHAR(40),
    paciente_alergias       TEXT,
    nombre_tutor_legal      VARCHAR(200),
    parentesco_tutor        VARCHAR(80),
    requiere_testigos       BOOLEAN NOT NULL DEFAULT TRUE,
    testigo_1_nombre        VARCHAR(200),
    testigo_2_nombre        VARCHAR(200),
    estado                  VARCHAR(20) NOT NULL DEFAULT 'emitido'
        CHECK (estado IN ('emitido', 'firmado', 'anulado')),
    fecha_emision           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE consentimientos_informados IS 'Registro inmutable de documentos de Consentimiento Informado emitidos para cada paciente.';

-- 4.32 Configuración de plantilla PDF para recetas médicas
CREATE TABLE configuracion_plantilla_receta (
    id                          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    color_primario              VARCHAR(16) NOT NULL DEFAULT '#0284c7',
    color_secundario            VARCHAR(16) NOT NULL DEFAULT '#0f172a',
    color_fondo_encabezado      VARCHAR(16) NOT NULL DEFAULT '#f1f5f9',
    titulo_documento            VARCHAR(140) NOT NULL DEFAULT 'RECETA MÉDICA ODONTOLÓGICA',
    subtitulo_encabezado        VARCHAR(200),
    mostrar_logo                BOOLEAN NOT NULL DEFAULT TRUE,
    posicion_logo               VARCHAR(16) NOT NULL DEFAULT 'IZQUIERDA'
        CHECK (posicion_logo IN ('IZQUIERDA', 'CENTRO', 'DERECHA')),
    mostrar_domicilio           BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_telefono            BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_folio               BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_fecha               BOOLEAN NOT NULL DEFAULT TRUE,
    tamano_papel                VARCHAR(20) NOT NULL DEFAULT 'LETTER'
        CHECK (tamano_papel IN ('LETTER', 'HALF_LETTER', 'A4', 'A5')),
    orientacion                 VARCHAR(16) NOT NULL DEFAULT 'PORTRAIT'
        CHECK (orientacion IN ('PORTRAIT', 'LANDSCAPE')),
    margen_mm                   SMALLINT NOT NULL DEFAULT 14
        CHECK (margen_mm BETWEEN 6 AND 30),
    mostrar_institucion_cedula  BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_alergias            BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_diagnostico         BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_peso_edad           BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_vigencia            BOOLEAN NOT NULL DEFAULT TRUE,
    texto_legal                 TEXT DEFAULT 'Este documento es personal e intransferible. No se automedique y respete las dosis, horarios y duración indicados por su odontólogo.',
    texto_pie_pagina            VARCHAR(240) DEFAULT 'Apolonia · Conserve esta receta para su seguimiento clínico',
    etiqueta_firma              VARCHAR(120) NOT NULL DEFAULT 'Firma del Médico Prescriptor',
    accion_al_emitir            VARCHAR(24) NOT NULL DEFAULT 'ABRIR'
        CHECK (accion_al_emitir IN ('ABRIR', 'DESCARGAR', 'ABRIR_Y_DESCARGAR', 'NINGUNA')),
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE configuracion_plantilla_receta IS 'Configuración personalizable de la plantilla PDF para recetas médicas odontológicas.';

-- -----------------------------------------------------------------------------
-- 5. TRIGGERS PARA ACTUALIZAR actualizado_en
-- -----------------------------------------------------------------------------
CREATE TRIGGER trg_personal_actualizado
    BEFORE UPDATE ON personal
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_pacientes_actualizado
    BEFORE UPDATE ON pacientes
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_historiales_actualizado
    BEFORE UPDATE ON historiales_clinicos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_alergias_actualizado
    BEFORE UPDATE ON alergias_paciente
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_citas_actualizado
    BEFORE UPDATE ON citas
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_consultas_actualizado
    BEFORE UPDATE ON consultas_evolucion
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_actualizado
    BEFORE UPDATE ON catalogo_tratamientos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_consultorios_actualizado
    BEFORE UPDATE ON catalogo_consultorios
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_medicamentos_actualizado
    BEFORE UPDATE ON catalogo_medicamentos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_tipos_archivo_actualizado
    BEFORE UPDATE ON catalogo_tipos_archivo
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_planes_actualizado
    BEFORE UPDATE ON planes_tratamiento
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_plan_items_actualizado
    BEFORE UPDATE ON plan_tratamiento_items
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_presupuestos_actualizado
    BEFORE UPDATE ON presupuestos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_pagos_actualizado
    BEFORE UPDATE ON pagos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_usuarios_sistema_actualizado
    BEFORE UPDATE ON usuarios_sistema
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_integracion_gcal_actualizado
    BEFORE UPDATE ON integracion_google_calendar
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_integracion_whatsapp_actualizado
    BEFORE UPDATE ON integracion_whatsapp
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_config_agenda_publica_actualizado
    BEFORE UPDATE ON configuracion_agenda_publica
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_odontogramas_actualizado
    BEFORE UPDATE ON odontogramas
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_cie10_actualizado
    BEFORE UPDATE ON catalogo_cie10
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_plantillas_consentimiento_actualizado
    BEFORE UPDATE ON catalogo_plantillas_consentimiento
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_consentimientos_informados_actualizado
    BEFORE UPDATE ON consentimientos_informados
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_postop_actualizado
    BEFORE UPDATE ON catalogo_recomendaciones_postop
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_aseguradoras_actualizado
    BEFORE UPDATE ON catalogo_aseguradoras
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_ant_patologicos_actualizado
    BEFORE UPDATE ON catalogo_antecedentes_patologicos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_clasif_med_actualizado
    BEFORE UPDATE ON catalogo_clasificacion_medicamentos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_catalogo_procedimientos_actualizado
    BEFORE UPDATE ON catalogo_procedimientos
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_configuracion_clinica_actualizado
    BEFORE UPDATE ON configuracion_clinica
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE TRIGGER trg_config_plantilla_receta_actualizado
    BEFORE UPDATE ON configuracion_plantilla_receta
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

-- -----------------------------------------------------------------------------
-- 6. ÍNDICES DE RENDIMIENTO
-- -----------------------------------------------------------------------------
-- Pacientes
CREATE INDEX idx_pacientes_apellidos_nombre
    ON pacientes (apellidos, nombre)
    WHERE eliminado_en IS NULL;

CREATE INDEX idx_pacientes_telefono
    ON pacientes (telefono_principal)
    WHERE eliminado_en IS NULL;

-- Alergias activas
CREATE INDEX idx_alergias_paciente_activas
    ON alergias_paciente (paciente_id)
    WHERE activa = TRUE;

-- Citas
CREATE INDEX idx_citas_odontologo_fecha
    ON citas (odontologo_id, fecha_hora_inicio);

CREATE INDEX idx_citas_paciente_fecha
    ON citas (paciente_id, fecha_hora_inicio DESC);

CREATE INDEX idx_citas_estado_fecha
    ON citas (estado, fecha_hora_inicio);

-- Consultas de evolución
CREATE INDEX idx_consultas_paciente_fecha
    ON consultas_evolucion (paciente_id, fecha_consulta DESC);

CREATE INDEX idx_consultas_odontologo_fecha
    ON consultas_evolucion (odontologo_id, fecha_consulta DESC);

-- Planes, ítems y presupuestos
CREATE INDEX idx_planes_paciente_estado
    ON planes_tratamiento (paciente_id, estado);

CREATE INDEX idx_plan_items_plan
    ON plan_tratamiento_items (plan_id, orden);

CREATE INDEX idx_presupuestos_paciente_estado
    ON presupuestos (paciente_id, estado);

CREATE INDEX idx_presupuestos_plan
    ON presupuestos (plan_id);

-- Pagos
CREATE INDEX idx_pagos_paciente_fecha
    ON pagos (paciente_id, fecha_pago DESC);

CREATE INDEX idx_pagos_presupuesto_estado
    ON pagos (presupuesto_id, estado);

-- Recetas y archivos clínicos
CREATE INDEX idx_recetas_paciente_fecha
    ON recetas_medicas (paciente_id, fecha_emision DESC);

CREATE INDEX idx_receta_medicamentos_receta
    ON receta_medicamentos (receta_id, orden);

CREATE INDEX idx_archivos_paciente_tipo
    ON archivos_clinicos (paciente_id, tipo, fecha_toma DESC)
    WHERE eliminado_en IS NULL;

CREATE INDEX idx_archivos_consulta
    ON archivos_clinicos (consulta_id)
    WHERE consulta_id IS NOT NULL AND eliminado_en IS NULL;

-- Seguridad, sesiones y auditoría
CREATE INDEX idx_usuarios_sistema_username
    ON usuarios_sistema (LOWER(username));

CREATE INDEX idx_sesiones_usuario_activas
    ON sesiones_refresh_token (usuario_id, expira_en DESC)
    WHERE revocado = FALSE;

CREATE INDEX idx_auditoria_accesos_fecha
    ON auditoria_accesos (creado_en DESC);

CREATE INDEX idx_auditoria_accesos_usuario
    ON auditoria_accesos (usuario_id, creado_en DESC);

CREATE INDEX idx_odontograma_hist_paciente_fecha
    ON odontograma_historial (paciente_id, creado_en DESC);

CREATE INDEX idx_odontograma_hist_consulta
    ON odontograma_historial (consulta_id);

CREATE INDEX idx_catalogo_cie10_codigo
    ON catalogo_cie10 (codigo);

CREATE INDEX idx_catalogo_medicamentos_clasificacion
    ON catalogo_medicamentos (clasificacion_id);

CREATE INDEX idx_alergias_paciente_medicamento
    ON alergias_paciente (medicamento_id)
    WHERE medicamento_id IS NOT NULL;

CREATE INDEX idx_consentimientos_paciente_fecha
    ON consentimientos_informados (paciente_id, fecha_emision DESC);

CREATE INDEX idx_consentimientos_consulta
    ON consentimientos_informados (consulta_id)
    WHERE consulta_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 7. VISTAS DE CONSULTA FRECUENTE
-- -----------------------------------------------------------------------------

-- Vista de agenda de citas enriquecida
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

-- Vista de estado financiero por presupuesto (total, pagado y saldo pendiente)
CREATE OR REPLACE VIEW v_resumen_financiero_presupuestos AS
SELECT
    pr.id AS presupuesto_id,
    pr.folio AS presupuesto_folio,
    pr.estado AS presupuesto_estado,
    pr.fecha_emision,
    pr.fecha_vigencia,
    pt.id AS plan_id,
    pt.folio AS plan_folio,
    pt.nombre AS plan_nombre,
    p.id AS paciente_id,
    p.numero_expediente,
    p.nombre || ' ' || p.apellidos AS paciente_nombre,
    pr.total AS total_presupuestado,
    COALESCE(SUM(pg.monto) FILTER (WHERE pg.estado = 'completado'), 0.00) AS total_pagado,
    GREATEST(
        pr.total - COALESCE(SUM(pg.monto) FILTER (WHERE pg.estado = 'completado'), 0.00),
        0.00
    ) AS saldo_pendiente,
    CASE
        WHEN pr.total = 0 THEN 100.00
        ELSE ROUND(
            (COALESCE(SUM(pg.monto) FILTER (WHERE pg.estado = 'completado'), 0.00) / pr.total) * 100,
            2
        )
    END AS porcentaje_pagado
FROM presupuestos pr
JOIN planes_tratamiento pt ON pt.id = pr.plan_id
JOIN pacientes p ON p.id = pr.paciente_id
LEFT JOIN pagos pg ON pg.presupuesto_id = pr.id
GROUP BY
    pr.id, pr.folio, pr.estado, pr.fecha_emision, pr.fecha_vigencia,
    pt.id, pt.folio, pt.nombre,
    p.id, p.numero_expediente, p.nombre, p.apellidos, pr.total;

-- Vista de resumen clínico rápido de pacientes activos
CREATE OR REPLACE VIEW v_resumen_clinico_pacientes AS
SELECT
    p.id AS paciente_id,
    p.numero_expediente,
    p.nombre || ' ' || p.apellidos AS paciente_nombre,
    DATE_PART('year', AGE(CURRENT_DATE, p.fecha_nacimiento))::INTEGER AS edad,
    p.telefono_principal,
    hc.alerta_medica,
    hc.es_diabetico,
    hc.es_hipertenso,
    hc.tiene_problemas_coagulacion,
    hc.esta_embarazada,
    COALESCE(
        STRING_AGG(DISTINCT (a.sustancia || ' (' || a.severidad::TEXT || ')'), ', ')
        FILTER (WHERE a.activa = TRUE),
        'Sin alergias registradas'
    ) AS alergias_activas,
    MAX(ce.fecha_consulta) AS ultima_consulta,
    COUNT(DISTINCT ce.id) AS total_consultas
FROM pacientes p
LEFT JOIN historiales_clinicos hc ON hc.paciente_id = p.id
LEFT JOIN alergias_paciente a ON a.paciente_id = p.id
LEFT JOIN consultas_evolucion ce ON ce.paciente_id = p.id
WHERE p.eliminado_en IS NULL
GROUP BY
    p.id, p.numero_expediente, p.nombre, p.apellidos, p.fecha_nacimiento,
    p.telefono_principal, hc.alerta_medica, hc.es_diabetico, hc.es_hipertenso,
    hc.tiene_problemas_coagulacion, hc.esta_embarazada;

COMMIT;
