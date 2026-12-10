-- =============================================================================
-- APOLONIA — SISTEMA INTEGRAL PARA CLÍNICAS DENTALES
-- Script Maestro de Inicialización Completa de Base de Datos (PostgreSQL 16–18)
-- =============================================================================
-- Consolida schema.sql + migraciones 001 a 021 + catálogos base de producción
-- + cuenta inicial de administrador (sin pacientes ficticios).
--
-- 100% IDEMPOTENTE: seguro para ejecutar en una base de datos vacía o repetir.
-- Uso rápido:
--   psql -U postgres -h localhost -p 5432 -d consultorio_dental -v ON_ERROR_STOP=1 -f database/init_complete.sql
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- =============================================================================
-- Base de Datos: Consultorio Dental
-- Motor: PostgreSQL 14+
-- Descripción: Esquema relacional para gestión de pacientes, historial clínico,
--              citas, planes de tratamiento, presupuestos, pagos, recetas
--              médicas y archivos clínicos adjuntos.
-- =============================================================================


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
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'rol_personal') THEN
        CREATE TYPE rol_personal AS ENUM (
    'odontologo',
    'especialista',
    'asistente',
    'recepcionista',
    'administrador'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_sexo') THEN
        CREATE TYPE tipo_sexo AS ENUM (
    'masculino',
    'femenino',
    'otro',
    'no_especificado'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_alergia') THEN
        CREATE TYPE tipo_alergia AS ENUM (
    'medicamento',
    'material_dental',
    'anestesia',
    'alimento',
    'latex',
    'otro'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'severidad_alergia') THEN
        CREATE TYPE severidad_alergia AS ENUM (
    'leve',
    'moderada',
    'severa'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_cita') THEN
        CREATE TYPE estado_cita AS ENUM (
    'programada',
    'confirmada',
    'en_sala',
    'en_atencion',
    'completada',
    'cancelada',
    'no_asistio'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_plan_tratamiento') THEN
        CREATE TYPE estado_plan_tratamiento AS ENUM (
    'borrador',
    'presupuestado',
    'aprobado',
    'en_progreso',
    'completado',
    'cancelado'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_tratamiento_item') THEN
        CREATE TYPE estado_tratamiento_item AS ENUM (
    'pendiente',
    'en_progreso',
    'completado',
    'cancelado'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_presupuesto') THEN
        CREATE TYPE estado_presupuesto AS ENUM (
    'borrador',
    'enviado',
    'aprobado',
    'rechazado',
    'vencido'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'metodo_pago') THEN
        CREATE TYPE metodo_pago AS ENUM (
    'efectivo',
    'tarjeta_credito',
    'tarjeta_debito',
    'transferencia',
    'cheque',
    'seguro',
    'otro'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_pago') THEN
        CREATE TYPE estado_pago AS ENUM (
    'completado',
    'pendiente',
    'reembolsado',
    'anulado'
);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_archivo_clinico') THEN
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
    END IF;
END $$;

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
CREATE TABLE IF NOT EXISTS personal (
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
CREATE TABLE IF NOT EXISTS pacientes (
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
CREATE TABLE IF NOT EXISTS historiales_clinicos (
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
CREATE TABLE IF NOT EXISTS alergias_paciente (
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
CREATE TABLE IF NOT EXISTS citas (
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
CREATE TABLE IF NOT EXISTS consultas_evolucion (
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
CREATE TABLE IF NOT EXISTS catalogo_tratamientos (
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

-- 4.7b2 Catálogo configurable de clasificación de medicamentos
CREATE TABLE IF NOT EXISTS catalogo_clasificacion_medicamentos (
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
CREATE TABLE IF NOT EXISTS catalogo_medicamentos (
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

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_alergias_paciente_medicamento') THEN
        ALTER TABLE alergias_paciente ADD CONSTRAINT fk_alergias_paciente_medicamento FOREIGN KEY (medicamento_id)
    REFERENCES catalogo_medicamentos(id)
    ON DELETE SET NULL;
    END IF;
END $$;

-- 4.7d Catálogo de tipos de archivo clínico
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

-- 4.8 Planes de tratamiento
CREATE TABLE IF NOT EXISTS planes_tratamiento (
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
CREATE TABLE IF NOT EXISTS plan_tratamiento_items (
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
CREATE TABLE IF NOT EXISTS presupuestos (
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
CREATE TABLE IF NOT EXISTS pagos (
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
CREATE TABLE IF NOT EXISTS recetas_medicas (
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
CREATE TABLE IF NOT EXISTS receta_medicamentos (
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
CREATE TABLE IF NOT EXISTS archivos_clinicos (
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

-- 4.16 Sesiones de refresh token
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

-- 4.17 Auditoría de accesos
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

-- 4.18 Integración con Google Calendar (configuración singleton)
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

INSERT INTO integracion_google_calendar (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4.19 Integración con WhatsApp Cloud API (configuración singleton)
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

INSERT INTO integracion_whatsapp (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4.20 Bitácora de notificaciones WhatsApp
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

-- 4.21 Configuración del portal público de auto-agendamiento y horario laboral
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

INSERT INTO configuracion_agenda_publica (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4.22 Odontograma clínico editable por paciente (FDI adulto / infantil / mixta)
CREATE TABLE IF NOT EXISTS odontogramas (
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
CREATE TABLE IF NOT EXISTS odontograma_historial (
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

-- 4.24 Catálogo configurable de aseguradoras
CREATE TABLE IF NOT EXISTS catalogo_aseguradoras (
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

-- 4.27 Catálogo configurable de procedimientos realizados en notas de consulta
CREATE TABLE IF NOT EXISTS catalogo_procedimientos (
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
CREATE TABLE IF NOT EXISTS configuracion_clinica (
    id                          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    nombre_establecimiento      VARCHAR(180) NOT NULL DEFAULT 'Apolonia · Clínica Dental',
    domicilio_completo          TEXT,
    telefono_establecimiento    VARCHAR(40),
    logo_base64                 TEXT,
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE configuracion_clinica IS 'Datos generales y domicilio completo del establecimiento para auto-llenado de recetas médicas.';

-- 4.29 Catálogo configurable de CIE-10 (Resumen para Odontólogos)
CREATE TABLE IF NOT EXISTS catalogo_cie10 (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(20) NOT NULL UNIQUE,
    nombre          TEXT NOT NULL,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE catalogo_cie10 IS 'Catálogo CIE-10 (Resumen para Odontólogos) para búsqueda por clave o descripción en consultas clínicas.';

-- 4.30 Catálogo configurable de plantillas de Consentimiento Informado
CREATE TABLE IF NOT EXISTS catalogo_plantillas_consentimiento (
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
CREATE TABLE IF NOT EXISTS consentimientos_informados (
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
CREATE TABLE IF NOT EXISTS configuracion_plantilla_receta (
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
DROP TRIGGER IF EXISTS trg_personal_actualizado ON personal;
CREATE TRIGGER trg_personal_actualizado BEFORE UPDATE ON personal FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_pacientes_actualizado ON pacientes;
CREATE TRIGGER trg_pacientes_actualizado BEFORE UPDATE ON pacientes FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_historiales_actualizado ON historiales_clinicos;
CREATE TRIGGER trg_historiales_actualizado BEFORE UPDATE ON historiales_clinicos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_alergias_actualizado ON alergias_paciente;
CREATE TRIGGER trg_alergias_actualizado BEFORE UPDATE ON alergias_paciente FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_citas_actualizado ON citas;
CREATE TRIGGER trg_citas_actualizado BEFORE UPDATE ON citas FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_consultas_actualizado ON consultas_evolucion;
CREATE TRIGGER trg_consultas_actualizado BEFORE UPDATE ON consultas_evolucion FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_actualizado ON catalogo_tratamientos;
CREATE TRIGGER trg_catalogo_actualizado BEFORE UPDATE ON catalogo_tratamientos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_consultorios_actualizado ON catalogo_consultorios;
CREATE TRIGGER trg_catalogo_consultorios_actualizado BEFORE UPDATE ON catalogo_consultorios FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_medicamentos_actualizado ON catalogo_medicamentos;
CREATE TRIGGER trg_catalogo_medicamentos_actualizado BEFORE UPDATE ON catalogo_medicamentos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_tipos_archivo_actualizado ON catalogo_tipos_archivo;
CREATE TRIGGER trg_catalogo_tipos_archivo_actualizado BEFORE UPDATE ON catalogo_tipos_archivo FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_planes_actualizado ON planes_tratamiento;
CREATE TRIGGER trg_planes_actualizado BEFORE UPDATE ON planes_tratamiento FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_plan_items_actualizado ON plan_tratamiento_items;
CREATE TRIGGER trg_plan_items_actualizado BEFORE UPDATE ON plan_tratamiento_items FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_presupuestos_actualizado ON presupuestos;
CREATE TRIGGER trg_presupuestos_actualizado BEFORE UPDATE ON presupuestos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_pagos_actualizado ON pagos;
CREATE TRIGGER trg_pagos_actualizado BEFORE UPDATE ON pagos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_usuarios_sistema_actualizado ON usuarios_sistema;
CREATE TRIGGER trg_usuarios_sistema_actualizado BEFORE UPDATE ON usuarios_sistema FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_integracion_gcal_actualizado ON integracion_google_calendar;
CREATE TRIGGER trg_integracion_gcal_actualizado BEFORE UPDATE ON integracion_google_calendar FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_integracion_whatsapp_actualizado ON integracion_whatsapp;
CREATE TRIGGER trg_integracion_whatsapp_actualizado BEFORE UPDATE ON integracion_whatsapp FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_config_agenda_publica_actualizado ON configuracion_agenda_publica;
CREATE TRIGGER trg_config_agenda_publica_actualizado BEFORE UPDATE ON configuracion_agenda_publica FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_odontogramas_actualizado ON odontogramas;
CREATE TRIGGER trg_odontogramas_actualizado BEFORE UPDATE ON odontogramas FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_cie10_actualizado ON catalogo_cie10;
CREATE TRIGGER trg_catalogo_cie10_actualizado BEFORE UPDATE ON catalogo_cie10 FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_plantillas_consentimiento_actualizado ON catalogo_plantillas_consentimiento;
CREATE TRIGGER trg_catalogo_plantillas_consentimiento_actualizado BEFORE UPDATE ON catalogo_plantillas_consentimiento FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_consentimientos_informados_actualizado ON consentimientos_informados;
CREATE TRIGGER trg_consentimientos_informados_actualizado BEFORE UPDATE ON consentimientos_informados FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_postop_actualizado ON catalogo_recomendaciones_postop;
CREATE TRIGGER trg_catalogo_postop_actualizado BEFORE UPDATE ON catalogo_recomendaciones_postop FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_aseguradoras_actualizado ON catalogo_aseguradoras;
CREATE TRIGGER trg_catalogo_aseguradoras_actualizado BEFORE UPDATE ON catalogo_aseguradoras FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_ant_patologicos_actualizado ON catalogo_antecedentes_patologicos;
CREATE TRIGGER trg_catalogo_ant_patologicos_actualizado BEFORE UPDATE ON catalogo_antecedentes_patologicos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_clasif_med_actualizado ON catalogo_clasificacion_medicamentos;
CREATE TRIGGER trg_catalogo_clasif_med_actualizado BEFORE UPDATE ON catalogo_clasificacion_medicamentos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_catalogo_procedimientos_actualizado ON catalogo_procedimientos;
CREATE TRIGGER trg_catalogo_procedimientos_actualizado BEFORE UPDATE ON catalogo_procedimientos FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_configuracion_clinica_actualizado ON configuracion_clinica;
CREATE TRIGGER trg_configuracion_clinica_actualizado BEFORE UPDATE ON configuracion_clinica FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_config_plantilla_receta_actualizado ON configuracion_plantilla_receta;
CREATE TRIGGER trg_config_plantilla_receta_actualizado BEFORE UPDATE ON configuracion_plantilla_receta FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

-- -----------------------------------------------------------------------------
-- 6. ÍNDICES DE RENDIMIENTO
-- -----------------------------------------------------------------------------
-- Pacientes
CREATE INDEX IF NOT EXISTS idx_pacientes_apellidos_nombre
    ON pacientes (apellidos, nombre)
    WHERE eliminado_en IS NULL;

CREATE INDEX IF NOT EXISTS idx_pacientes_telefono
    ON pacientes (telefono_principal)
    WHERE eliminado_en IS NULL;

-- Alergias activas
CREATE INDEX IF NOT EXISTS idx_alergias_paciente_activas
    ON alergias_paciente (paciente_id)
    WHERE activa = TRUE;

-- Citas
CREATE INDEX IF NOT EXISTS idx_citas_odontologo_fecha
    ON citas (odontologo_id, fecha_hora_inicio);

CREATE INDEX IF NOT EXISTS idx_citas_paciente_fecha
    ON citas (paciente_id, fecha_hora_inicio DESC);

CREATE INDEX IF NOT EXISTS idx_citas_estado_fecha
    ON citas (estado, fecha_hora_inicio);

-- Consultas de evolución
CREATE INDEX IF NOT EXISTS idx_consultas_paciente_fecha
    ON consultas_evolucion (paciente_id, fecha_consulta DESC);

CREATE INDEX IF NOT EXISTS idx_consultas_odontologo_fecha
    ON consultas_evolucion (odontologo_id, fecha_consulta DESC);

-- Planes, ítems y presupuestos
CREATE INDEX IF NOT EXISTS idx_planes_paciente_estado
    ON planes_tratamiento (paciente_id, estado);

CREATE INDEX IF NOT EXISTS idx_plan_items_plan
    ON plan_tratamiento_items (plan_id, orden);

CREATE INDEX IF NOT EXISTS idx_presupuestos_paciente_estado
    ON presupuestos (paciente_id, estado);

CREATE INDEX IF NOT EXISTS idx_presupuestos_plan
    ON presupuestos (plan_id);

-- Pagos
CREATE INDEX IF NOT EXISTS idx_pagos_paciente_fecha
    ON pagos (paciente_id, fecha_pago DESC);

CREATE INDEX IF NOT EXISTS idx_pagos_presupuesto_estado
    ON pagos (presupuesto_id, estado);

-- Recetas y archivos clínicos
CREATE INDEX IF NOT EXISTS idx_recetas_paciente_fecha
    ON recetas_medicas (paciente_id, fecha_emision DESC);

CREATE INDEX IF NOT EXISTS idx_receta_medicamentos_receta
    ON receta_medicamentos (receta_id, orden);

CREATE INDEX IF NOT EXISTS idx_archivos_paciente_tipo
    ON archivos_clinicos (paciente_id, tipo, fecha_toma DESC)
    WHERE eliminado_en IS NULL;

CREATE INDEX IF NOT EXISTS idx_archivos_consulta
    ON archivos_clinicos (consulta_id)
    WHERE consulta_id IS NOT NULL AND eliminado_en IS NULL;

-- Seguridad, sesiones y auditoría
CREATE INDEX IF NOT EXISTS idx_usuarios_sistema_username
    ON usuarios_sistema (LOWER(username));

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario_activas
    ON sesiones_refresh_token (usuario_id, expira_en DESC)
    WHERE revocado = FALSE;

CREATE INDEX IF NOT EXISTS idx_auditoria_accesos_fecha
    ON auditoria_accesos (creado_en DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_accesos_usuario
    ON auditoria_accesos (usuario_id, creado_en DESC);

CREATE INDEX IF NOT EXISTS idx_odontograma_hist_paciente_fecha
    ON odontograma_historial (paciente_id, creado_en DESC);

CREATE INDEX IF NOT EXISTS idx_odontograma_hist_consulta
    ON odontograma_historial (consulta_id);

CREATE INDEX IF NOT EXISTS idx_catalogo_cie10_codigo
    ON catalogo_cie10 (codigo);

CREATE INDEX IF NOT EXISTS idx_catalogo_medicamentos_clasificacion
    ON catalogo_medicamentos (clasificacion_id);

CREATE INDEX IF NOT EXISTS idx_alergias_paciente_medicamento
    ON alergias_paciente (medicamento_id)
    WHERE medicamento_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_consentimientos_paciente_fecha
    ON consentimientos_informados (paciente_id, fecha_emision DESC);

CREATE INDEX IF NOT EXISTS idx_consentimientos_consulta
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



-- =============================================================================
-- 8. DATOS MAESTROS DE PRODUCCIÓN (Catálogos Base, Configuraciones y Admin)
--    100% idempotente (seguro ejecutar múltiples veces). No incluye pacientes demo.
-- =============================================================================

-- 8.1 Configuraciones singleton del establecimiento e integraciones
INSERT INTO configuracion_clinica (id, nombre_establecimiento, domicilio_completo, telefono_establecimiento)
VALUES (1, 'Apolonia · Clínica Dental', '', '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO configuracion_plantilla_receta (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO integracion_google_calendar (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO integracion_whatsapp (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO configuracion_agenda_publica (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 8.2 Catálogo de Tipos de Archivo Clínico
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

-- 8.3 Catálogo de Consultorios / Sillones
INSERT INTO catalogo_consultorios (codigo, nombre, ubicacion, equipamiento)
VALUES
    ('CONS-01', 'Sillón 1', 'Planta Baja - Cubículo A', 'Unidad dental completa, lámpara LED y cámara intraoral'),
    ('CONS-02', 'Sillón 2', 'Planta Baja - Cubículo B', 'Unidad de endodoncia con localizador apical y rayos X periapical'),
    ('CONS-03', 'Sillón 3 - Ortodoncia', 'Primer Piso - Cubículo C', 'Unidad ergonómica para ortodoncia y escáner intraoral'),
    ('CONS-04', 'Quirófano Dental', 'Primer Piso - Sala Estéril', 'Equipamiento quirúrgico para implantes y extracciones complejas')
ON CONFLICT (codigo) DO NOTHING;

-- 8.4 Catálogo de Clasificación de Medicamentos
INSERT INTO catalogo_clasificacion_medicamentos (codigo, nombre, descripcion)
VALUES
    ('CMED-ANT', 'Antibiótico', 'Terapia antimicrobiana activa o reciente'),
    ('CMED-ANA', 'Analgésico', 'Analgésicos o antiinflamatorios de uso habitual'),
    ('CMED-ASE', 'Antiséptico bucal', 'Colutorios y antisépticos tópicos de uso odontológico'),
    ('CMED-CAN', 'Cáncer', 'Quimioterapia, terapia hormonal, inmunoterapia o bifosfonatos'),
    ('CMED-DIA', 'Diabetes', 'Insulina o hipoglucemiantes orales'),
    ('CMED-HIP', 'Hipertensión', 'Antihipertensivos o control cardiovascular'),
    ('CMED-PSI', 'Psiquiátricos', 'Antidepresivos, ansiolíticos o estabilizadores del ánimo')
ON CONFLICT (codigo) DO NOTHING;

-- 8.5 Catálogo de Medicamentos (vinculados a su clasificación farmacológica)
INSERT INTO catalogo_medicamentos (
    codigo, nombre, clasificacion_id, principio_activo, presentacion,
    dosis_sugerida, frecuencia_sugerida, duracion_sugerida,
    via_administracion, indicaciones_default
)
VALUES
    ('MED-001', 'Amoxicilina + Ácido Clavulánico', (SELECT id FROM catalogo_clasificacion_medicamentos WHERE codigo = 'CMED-ANT'), 'Amoxicilina / Ácido Clavulánico', 'Tabletas 875/125 mg', '1 tableta', 'Cada 12 horas', 'Durante 7 días', 'Oral', 'Tomar con alimentos. Verificar alergia a penicilina antes de prescribir.'),
    ('MED-002', 'Clindamicina', (SELECT id FROM catalogo_clasificacion_medicamentos WHERE codigo = 'CMED-ANT'), 'Clindamicina', 'Cápsulas 300 mg', '1 cápsula', 'Cada 8 horas', 'Durante 7 días', 'Oral', 'Alternativa segura para pacientes alérgicos a penicilina.'),
    ('MED-003', 'Ibuprofeno', (SELECT id FROM catalogo_clasificacion_medicamentos WHERE codigo = 'CMED-ANA'), 'Ibuprofeno', 'Tabletas 600 mg', '1 tableta', 'Cada 8 horas', 'Durante 3 a 5 días', 'Oral', 'Tomar después de los alimentos. Evitar en embarazo.'),
    ('MED-004', 'Paracetamol', (SELECT id FROM catalogo_clasificacion_medicamentos WHERE codigo = 'CMED-ANA'), 'Paracetamol', 'Tabletas 500 mg', '1 tableta', 'Cada 8 horas', 'Durante 3 días', 'Oral', 'No exceder 3 gramos al día.'),
    ('MED-005', 'Ketorolaco', (SELECT id FROM catalogo_clasificacion_medicamentos WHERE codigo = 'CMED-ANA'), 'Ketorolaco trometamina', 'Tabletas sublinguales 30 mg', '1 tableta', 'Cada 8 horas', 'Máximo 3 días', 'Sublingual', 'Uso exclusivo para dolor agudo postoperatorio.'),
    ('MED-006', 'Enjuague de Clorhexidina 0.12%', (SELECT id FROM catalogo_clasificacion_medicamentos WHERE codigo = 'CMED-ASE'), 'Gluconato de Clorhexidina', 'Solución bucal 250 ml', '15 ml sin diluir', 'Cada 12 horas', 'Durante 10 días', 'Tópica bucal', 'Realizar colutorio por 30 segundos después del cepillado; no enjuagar con agua.')
ON CONFLICT (codigo) DO NOTHING;

-- 8.6 Catálogo de Procedimientos Realizados
INSERT INTO catalogo_procedimientos (codigo, nombre, descripcion)
VALUES
    ('PROC-PREV', 'Preventivo', 'Profilaxis, selladores, fluoración y control preventivo'),
    ('PROC-CIR',  'Cirugía', 'Extracciones, cirugía bucal e implantología'),
    ('PROC-PROT', 'Prótesis', 'Prótesis fija, removible, coronas y rehabilitación oral'),
    ('PROC-ENDO', 'Endodoncia', 'Tratamientos de conductos, pulpotomías y retratamientos'),
    ('PROC-PERI', 'Periodoncia', 'Raspado, alisado radicular y mantenimiento periodontal'),
    ('PROC-OPER', 'Operatoria', 'Resinas, obturaciones y odontología restauradora directa')
ON CONFLICT (codigo) DO NOTHING;

-- 8.7 Catálogo de Tratamientos Base (con herramienta activa del odontograma)
INSERT INTO catalogo_tratamientos (
    codigo, nombre, categoria, herramienta_activa, descripcion, precio_base, duracion_estimada_min
)
VALUES
    ('PREV-001', 'Limpieza dental ultrasónica y profilaxis', 'Preventivo', NULL, 'Eliminación de sarro supragingival, pulido dental y aplicación de flúor.', 850.00, 45),
    ('PREV-002', 'Aplicación de sellador de fosetas y fisuras', 'Preventivo', 'sellante', 'Sellador fotopolimerizable preventivo por pieza dental.', 450.00, 20),
    ('REST-001', 'Resina compuesta fotopolimerizable', 'Operatoria', 'caries', 'Restauración estética con resina nano-híbrida de alta resistencia.', 1200.00, 45),
    ('OPER-002', 'Incrustación estética (Inlay / Onlay)', 'Operatoria', 'caries', 'Restauración indirecta para caries extensas o reconstrucción cuspídea.', 3200.00, 60),
    ('OPER-003', 'Reconstrucción estética de fractura dental', 'Operatoria', 'fractura', 'Reconstrucción anatómica con resina compuesta de alta resistencia.', 1650.00, 45),
    ('ENDO-001', 'Endodoncia unirradicular o multirradicular', 'Endodoncia', 'endodoncia', 'Tratamiento de conductos con instrumentación rotatoria y obturación termoplastificada.', 3800.00, 90),
    ('PROT-001', 'Corona libre de metal (Zirconia)', 'Prótesis', 'corona', 'Corona monolítica de zirconia estética de alta durabilidad.', 6500.00, 60),
    ('PROT-002', 'Prótesis parcial fija / puente dental', 'Prótesis', 'protesis', 'Rehabilitación protésica fija por unidad.', 5800.00, 60),
    ('CIRU-001', 'Extracción dental simple', 'Cirugía', 'extraccion_indicada', 'Exodoncia simple bajo anestesia local.', 1100.00, 30),
    ('CIRU-002', 'Extracción quirúrgica / tercer molar', 'Cirugía', 'extraccion_indicada', 'Extracción con colgajo y osteotomía según complejidad.', 2800.00, 60),
    ('CIRU-003', 'Colocación de implante dental de titanio', 'Cirugía', 'implante', 'Implante osteointegrado unitario (fase quirúrgica).', 14500.00, 90),
    ('IMAG-001', 'Radiografía periapical digital', 'Preventivo', NULL, 'Toma radiográfica digital intraoral por pieza.', 250.00, 15)
ON CONFLICT (codigo) DO NOTHING;

-- 8.8 Catálogo de Recomendaciones Postoperatorias
INSERT INTO catalogo_recomendaciones_postop (codigo, titulo, categoria, contenido)
VALUES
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

-- 8.9 Catálogo de Aseguradoras
INSERT INTO catalogo_aseguradoras (codigo, nombre, telefono_contacto, notas)
VALUES
    ('ASG-PART', 'Particular / Sin seguro', NULL, 'Paciente de pago directo sin póliza dental'),
    ('ASG-GNP', 'GNP Seguros', '55 5227 9000', 'Gastos médicos mayores y cobertura dental'),
    ('ASG-AXA', 'AXA Seguros', '800 900 1292', 'Red dental y reembolso'),
    ('ASG-MET', 'MetLife', '800 006 3854', 'Cobertura dental corporativa e individual'),
    ('ASG-SMNYL', 'Seguros Monterrey New York Life', '800 505 4000', 'Plan dental y reembolso'),
    ('ASG-DENT', 'Dentegra', '800 227 3368', 'Red especializada en seguros dentales'),
    ('ASG-CENT', 'Centauro Dental', '55 5093 0100', 'Planes dentales empresariales'),
    ('ASG-MAP', 'MAPFRE', '800 062 7373', 'Cobertura dental y accidentes'),
    ('ASG-ALL', 'Allianz', '800 111 1200', 'Seguros médicos y dentales'),
    ('ASG-BUPA', 'Bupa México', '55 5202 1701', 'Pólizas internacionales y nacionales'),
    ('ASG-DCP', 'DentalCare Plus', NULL, 'Plan dental preferente')
ON CONFLICT (codigo) DO NOTHING;

-- 8.10 Catálogo de Antecedentes Patológicos
INSERT INTO catalogo_antecedentes_patologicos (codigo, nombre, descripcion)
VALUES
    ('PAT-DIAB', 'Diabetes', 'Diabetes mellitus tipo 1 o tipo 2'),
    ('PAT-HIP',  'Hipertensión', 'Hipertensión arterial sistémica'),
    ('PAT-CANC', 'Cáncer', 'Antecedente oncológico o en tratamiento activo'),
    ('PAT-CIR',  'Cirugía', 'Antecedentes quirúrgicos previos relevantes'),
    ('PAT-EMB',  'Embarazo', 'Paciente en periodo de gestación'),
    ('PAT-OTRO', 'Otro', 'Otra condición médica relevante')
ON CONFLICT (codigo) DO NOTHING;

-- 8.11 Catálogo CIE-10 (Odontología)
INSERT INTO catalogo_cie10 (codigo, nombre) VALUES
    ('A422', 'ACTINOMICOSIS CERVICOFACIAL'),
    ('B002', 'GINGIVOESTOMATITIS Y FARINGOAMIGDALITIS HERPETICA'),
    ('B009', 'INFECCION DEBIDA A EL VIRUS DEL HERPES, NO ESPECIFICADA'),
    ('B084', 'ESTOMATITIS VESICULAR ENTEROVIRAL CON EXANTEMA'),
    ('B370', 'ESTOMATITIS CANDIDIASICA'),
    ('B378', 'CANDIDIASIS DE OTROS SITIOS'),
    ('B99',  'OTRAS ENFERMEDADES INFECCIOSAS Y LAS NO ESPECIFICADAS'),
    ('C000', 'TUMOR MALIGNO DEL LABIO SUPERIOR, CARA EXTERNA'),
    ('C001', 'TUMOR MALIGNO DEL LABIO INFERIOR, CARA EXTERNA'),
    ('C002', 'TUMOR MALIGNO DEL LABIO, CARA EXTERNA, SIN OTRA ESPECIFICACIÓN'),
    ('C003', 'TUMOR MALIGNO DEL LABIO SUPERIOR, CARA INTERNA'),
    ('C004', 'TUMOR MALIGNO DEL LABIO INFERIOR, CARA INTERNA'),
    ('C005', 'TUMOR MALIGNO DEL LABIO, CARA INTERNA, SIN OTRA ESPECIFICACION'),
    ('C006', 'TUMOR MALIGNO DE LA COMISURA LABIAL'),
    ('C008', 'LESION DE SITIOS CONTIGUOS DEL LABIO'),
    ('C009', 'TUMOR MALIGNO DEL LABIO, PARTE NO ESPECIFICADA'),
    ('C01',  'TUMOR MALIGNO DE LA BASE DE LA LENGUA'),
    ('C020', 'TUMOR MALIGNO DE LA CARA DORSAL DE LA LENGUA'),
    ('C021', 'TUMOR MALIGNO DEL BORDE DE LA LENGUA'),
    ('C022', 'TUMOR MALIGNO DE LA CARA VENTRAL DE LA LENGUA'),
    ('C023', 'TUMOR MALIGNO DE LOS DOS TERCIOS ANTERIORES DE LA LENGUA, PARTE NO ESPECIFICADA'),
    ('C024', 'TUMOR MALIGNO DE LA AMIGDALA LINGUAL'),
    ('C028', 'LESION DE SITIOS CONTIGUOS DE LA LENGUA'),
    ('C029', 'TUMOR MALIGNO DE LA LENGUA, PARTE NO ESPECIFICADA'),
    ('C030', 'TUMOR MALIGNO DE LA ENCIA SUPERIOR'),
    ('C031', 'TUMOR MALIGNO DE LA ENCIA INFERIOR'),
    ('C039', 'TUMOR MALIGNO DE LA ENCIA, PARTE NO ESPECIFICADA'),
    ('C040', 'TUMOR MALIGNO DE LA PARTE ANTERIOR DEL PISO DE LA BOCA'),
    ('C041', 'TUMOR MALIGNO DE LA PARTE LATERAL DEL PISO DE LA BOCA'),
    ('C048', 'LESION DE SITIOS CONTIGUOS DEL PISO DE LA BOCA'),
    ('C049', 'TUMOR MALIGNO DEL PISO DE LA BOCA, PARTE NO ESPECIFICADA'),
    ('C050', 'TUMOR MALIGNO DEL PALADAR DURO'),
    ('C051', 'TUMOR MALIGNO DEL PALADAR BLANDO'),
    ('C052', 'TUMOR MALIGNO DE LA UVULA'),
    ('C058', 'LESION DE SITIOS CONTIGUOS DEL PALADAR'),
    ('C059', 'TUMOR MALIGNO DEL PALADAR, PARTE NO ESPECIFICADA'),
    ('C060', 'TUMOR MALIGNO DE LA MUCOSA DE LA MEJILLA'),
    ('C061', 'TUMOR MALIGNO DEL VESTIBULO DE LA BOCA'),
    ('C062', 'TUMOR MALIGNO DEL AREA RETROMOLAR'),
    ('C068', 'LESION DE SITIOS CONTIGUOS DE OTRAS PARTES Y DE LAS NO ESPECIFICADAS DE LA BOCA'),
    ('C069', 'TUMOR MALIGNO DE LA BOCA, PARTE NO ESPECIFICADA'),
    ('C07',  'TUMOR MALIGNO DE LA GLANDULA PAROTIDA'),
    ('C080', 'TUMOR MALIGNO DE LA GLANDULA SUBMAXILAR'),
    ('C081', 'TUMOR MALIGNO DE LA GLANDULA SUBLINGUAL'),
    ('C088', 'LESION DE SITIOS CONTIGUOS DE LAS GLANDULAS SALIVALES MAYORES'),
    ('C089', 'TUMOR MALIGNO DE GLANDULA SALIVAL MAYOR, NO ESPECIFICADA'),
    ('C098', 'LESION DE SITIOS CONTIGUOS DE LA AMIGDALA'),
    ('C109', 'TUMOR MALIGNO DE LA OROFARINGE, PARTE NO ESPECIFICADA'),
    ('C148', 'LESION DE SITIOS CONTIGUOS DEL LABIO, DE LA CAVIDAD BUCAL Y DE LA LARINGE'),
    ('C310', 'TUMOR MALIGNO DEL SENO MAXILAR'),
    ('C318', 'LESION DE SITIOS CONTIGUOS DE LOS SENOS PARANASALES'),
    ('C319', 'TUMOR MALIGNO DEL SENO PARANASAL NO ESPECIFICADO'),
    ('C410', 'TUMOR MALIGNO DE LOS HUESOS DEL CRANEO Y DE LA CARA'),
    ('C411', 'TUMOR MALIGNO DEL HUESO DEL MAXILAR INFERIOR'),
    ('C430', 'MELANOMA MALIGNO DEL LABIO'),
    ('C440', 'TUMOR MALIGNO DE LA PIEL DEL LABIO'),
    ('C462', 'SARCOMA DE KAPOSI DEL PALADAR'),
    ('C760', 'TUMOR MALIGNO DE LA CABEZA, CARA Y CUELLO'),
    ('D030', 'MELANOMA IN SITU DEL LABIO'),
    ('D040', 'CARCINOMA IN SITU DE LA PIEL DEL LABIO'),
    ('D100', 'TUMOR BENIGNO DEL LABIO'),
    ('D101', 'TUMOR BENIGNO DE LA LENGUA'),
    ('D102', 'TUMOR BENIGNO DEL PISO DE LA BOCA'),
    ('D103', 'TUMOR BENIGNO DE OTRAS PARTES Y DE LAS NO ESPECIFICADAS DE LA BOCA'),
    ('D164', 'TUMOR BENIGNO DE LOS HUESOS DEL CRANEO Y DE LA CARA'),
    ('D165', 'TUMOR BENIGNO DEL MAXILAR INFERIOR'),
    ('D220', 'NEVO MELANOCITICO DEL LABIO'),
    ('D230', 'TUMOR BENIGNO DE LA PIEL DEL LABIO'),
    ('D370', 'TUMOR DE COMPORTAMIENTO INCIERTO O DESCONOCIDO DEL LABIO, DE LA CAVIDAD BUCAL Y DE LA FARINGE'),
    ('D433', 'TUMOR DE COMPORTAMIENTO INCIERTO O DESCONOCIDO DE LOS NERVIOS CRANEALES'),
    ('F808', 'OTROS TRASTORNOS DEL DESARROLLO DEL HABLA Y DEL LENGUAJE'),
    ('F809', 'TRASTORNO DEL DESARROLLO DEL HABLA Y DEL LENGUAJE NO ESPECIFICADO'),
    ('F988', 'OTROS TRASTORNOS EMOCIONALES Y DEL COMPORTAMIENTO QUE APARECEN HABITUALMENTE EN LA NIÑEZ Y EN LA ADOLESCENCIA'),
    ('G500', 'NEURALGIA DEL TRIGEMINO'),
    ('G501', 'DOLOR FACIAL ATIPICO'),
    ('G508', 'OTROS TRASTORNOS DEL TRIGEMINO'),
    ('G509', 'TRASTORNOS DEL TRIGEMINO, NO ESPECIFICADO'),
    ('G510', 'PARALISIS DE BELL'),
    ('G513', 'ESPASMO HEMIFACIAL CLONICO'),
    ('G518', 'OTROS TRASTORNOS DEL NERVIO FACIAL'),
    ('G519', 'TRASTORNOS DEL NERVIO FACIAL, NO ESPECIFICADO'),
    ('G530*', 'NEURALGIA POSTHERPES ZOSTER (B02.2†)'),
    ('J320', 'SINUSITIS MAXILAR CRONICA'),
    ('K000', 'ANODONCIA'),
    ('K001', 'DIENTES SUPERNUMERARIOS'),
    ('K002', 'ANOMALIAS DEL TAMAÑO Y DE LA FORMA DEL DIENTE'),
    ('K003', 'DIENTES MOTEADOS'),
    ('K004', 'ALTERACIONES EN LA FORMACION DENTARIA'),
    ('K005', 'ALTERACIONES HEREDITARIAS DE LA ESTRUCTURA DENTARIA, NO CLASIFICADAS EN OTRA PARTE'),
    ('K006', 'ALTERACIONES EN LA ERUPCION DENTARIA'),
    ('K007', 'SINDROME DE LA ERUPCION DENTARIA'),
    ('K008', 'OTROS TRASTORNOS DEL DESARROLLO DE LOS DIENTES'),
    ('K009', 'TRASTORNO DEL DESARROLLO DE LOS DIENTES, NO ESPECIFICADO'),
    ('K010', 'DIENTES INCLUIDOS'),
    ('K011', 'DIENTES IMPACTADOS'),
    ('K020', 'CARIES LIMITADA AL ESMALTE'),
    ('K021', 'CARIES DE LA DENTINA'),
    ('K022', 'CARIES DEL CEMENTO'),
    ('K023', 'CARIES DENTARIA DETENIDA'),
    ('K024', 'ODONTOCLASIA'),
    ('K028', 'OTRAS CARIES DENTALES'),
    ('K029', 'CARIES DENTAL, NO ESPECIFICADA'),
    ('K030', 'ATRICION EXCESIVA DE LOS DIENTES'),
    ('K031', 'ABRASION DE LOS DIENTES'),
    ('K032', 'EROSION DE LOS DIENTES'),
    ('K033', 'REABSORCION PATOLOGICA DE LOS DIENTES'),
    ('K034', 'HIPERCEMENTOSIS'),
    ('K035', 'ANQUILOSIS DENTAL'),
    ('K036', 'DEPOSITOS [ACRECIONES] EN LOS DIENTES'),
    ('K037', 'CAMBIOS POSTERUPTIVOS DEL COLOR DE LOS TEJIDOS DENTALES DUROS'),
    ('K038', 'OTRAS ENFERMEDADES ESPECIFICADAS DE LOS TEJIDOS DUROS DE LOS DIENTES'),
    ('K039', 'ENFERMEDAD NO ESPECIFICADA DE LOS TEJIDOS DENTALES DUROS'),
    ('K040', 'PULPITIS'),
    ('K041', 'NECROSIS DE LA PULPA'),
    ('K042', 'DEGENERACION DE LA PULPA'),
    ('K043', 'FORMACION ANORMAL DE TEJIDO DURO EN LA PULPA'),
    ('K044', 'PERIODONTITIS APICAL AGUDA ORIGINADA EN LA PULPA'),
    ('K045', 'PERIODONTITIS APICAL CRONICA'),
    ('K046', 'ABSCESO PERIAPICAL CON FISTULA'),
    ('K047', 'ABSCESO PERIAPICAL SIN FISTULA'),
    ('K048', 'QUISTE RADICULAR'),
    ('K049', 'OTRAS ENFERMEDADES Y LAS NO ESPECIFICADAS DE LA PULPA Y DEL TEJIDO PERIAPICAL'),
    ('K050', 'GINGIVITIS AGUDA'),
    ('K051', 'GINGIVITIS CRONICA'),
    ('K052', 'PERIODONTITIS AGUDA'),
    ('K053', 'PERIODONTITIS CRONICA'),
    ('K054', 'PERIODONTOSIS'),
    ('K055', 'OTRAS ENFERMEDADES PERIODONTALES'),
    ('K056', 'ENFERMEDAD DE PERIODONTO, NO ESPECIFICADA'),
    ('K060', 'RETRACCION GINGIVAL'),
    ('K061', 'HIPERPLASIA GINGIVAL'),
    ('K062', 'LESIONES DE LA ENCIA Y DE LA ZONA EDENTULA ASOCIADAS CON TRAUMATISMO'),
    ('K068', 'OTROS TRASTORNOS ESPECIFICADOS DE LA ENCIA Y DE LA ZONA EDENTULA'),
    ('K069', 'TRASTORNO NO ESPECIFICADO DE LA ENCIA Y DE LA ZONA EDENTULA'),
    ('K070', 'ANOMALIAS EVIDENTES DEL TAMAÑO DE LOS MAXILARES'),
    ('K071', 'ANOMALIAS DE LA RELACION MAXILOBASILAR'),
    ('K072', 'ANOMALIAS DE LA RELACION ENTRE LOS ARCOS DENTARIOS'),
    ('K073', 'ANOMALIAS DE LA POSICION DEL DIENTE'),
    ('K074', 'MALOCLUSION DE TIPO NO ESPECIFICADO'),
    ('K075', 'ANOMALIAS DENTOFACIALES FUNCIONALES'),
    ('K076', 'TRASTORNOS DE LA ARTICULACION TEMPOROMAXILAR'),
    ('K078', 'OTRAS ANOMALIAS DENTOFACIALES'),
    ('K079', 'ANOMALIA DENTOFACIAL, NO ESPECIFICADA'),
    ('K080', 'EXFOLIACION DE LOS DIENTES DEBIDA A CAUSAS SISTEMICAS'),
    ('K081', 'PERDIDA DE DIENTES DEBIDA A ACCIDENTE, EXTRACCION O ENFERMEDAD PERIODONTAL LOCAL'),
    ('K082', 'ATROFIA DE REBORDE ALVEOLAR DESDENTADO'),
    ('K083', 'RAIZ DENTAL RETENIDA'),
    ('K088', 'OTRAS AFECCIONES ESPECIFICADAS DE LOS DIENTES Y DE SUS ESTRUCTURAS DE SOSTEN'),
    ('K089', 'TRASTORNO DE LOS DIENTES Y DE SUS ESTRUCTURAS DE SOSTEN, NO ESPECIFICADO'),
    ('K090', 'QUISTES ORIGINADOS POR EL DESARROLLO DE LOS DIENTES'),
    ('K091', 'QUISTES DE LAS FISURAS (NO ODONTOGENICOS)'),
    ('K092', 'OTROS QUISTES DE LOS MAXILARES'),
    ('K098', 'OTROS QUISTES DE LA REGION BUCAL, NO CLASIFICADOS EN OTRA PARTE'),
    ('K099', 'QUISTE DE LA REGION BUCAL, SIN OTRA ESPECIFICACION'),
    ('K100', 'TRASTORNOS DEL DESARROLLO DE LOS MAXILARES'),
    ('K101', 'GRANULOMA CENTRAL DE CELULAS GIGANTES'),
    ('K102', 'AFECCIONES INFLAMATORIAS DE LOS MAXILARES'),
    ('K103', 'ALVEOLITIS DEL MAXILAR'),
    ('K108', 'OTRAS ENFERMEDADES ESPECIFICADAS DE LOS MAXILARES'),
    ('K109', 'ENFERMEDAD DE LOS MAXILARES, NO ESPECIFICADA'),
    ('K110', 'ATROFIA DE GLANDULA SALIVAL'),
    ('K111', 'HIPERTROFIA DE GLANDULA SALIVAL'),
    ('K112', 'SIALADENITIS'),
    ('K113', 'ABSCESO DE GLANDULA SALIVAL'),
    ('K114', 'FISTULA DE GLANDULA SALIVAL'),
    ('K115', 'SIALOLITIASIS'),
    ('K116', 'MUCOCELE DE GLANDULA SALIVAL'),
    ('K117', 'ALTERACIONES DE LA SECRECION SALIVAL'),
    ('K118', 'OTRAS ENFERMEDADES DE LAS GLANDULAS SALIVALES'),
    ('K119', 'ENFERMEDAD DE GLANDULA SALIVAL. NO ESPECIFICADA'),
    ('K120', 'ESTOMATITIS AFTOSA RECURRENTE'),
    ('K121', 'OTRAS FORMAS DE ESTOMATITIS'),
    ('K122', 'CELULITIS Y ABSCESO DE BOCA'),
    ('K130', 'ENFERMEDADES DE LOS LABIOS'),
    ('K131', 'MORDEDURA DEL LABIO Y DE LA MEJILLA'),
    ('K132', 'LEUCOPLASIA Y OTRAS ALTERACIONES DEL EPITELIO BUCAL, INCLUYENDO LA LENGUA'),
    ('K133', 'LEUCOPLASIA PILOSA'),
    ('K134', 'GRANULOMA Y LESIONES SEMEJANTES DE LA MUCOSA BUCAL'),
    ('K135', 'FIBROSIS DE LA SUBMUCOSA BUCAL'),
    ('K136', 'HIPERPLASIA IRRITATIVA DE LA MUCOSA BUCAL'),
    ('K137', 'OTRAS LESIONES Y LAS NO ESPECIFICADAS DE LA MUCOSA BUCAL'),
    ('K140', 'GLOSITIS'),
    ('K141', 'LENGUA GEOGRAFICA'),
    ('K142', 'GLOSITIS ROMBOIDEA MEDIANA'),
    ('K143', 'HIPERTROFIA DE LAS PAPILAS LINGUALES'),
    ('K144', 'ATROFIA DE LAS PAPILAS LINGUALES'),
    ('K145', 'LENGUA PLEGADA'),
    ('K146', 'GLOSODINIA'),
    ('K148', 'OTRAS ENFERMEDADES DE LA LENGUA'),
    ('K149', 'ENFERMEDAD DE LA LENGUA, NO ESPECIFICADA'),
    ('L032', 'CELULITIS DE LA CARA'),
    ('O293', 'REACCION TOXICA A LA ANESTESIA LOCAL ADMINISTRADA DURANTE EL EMBARAZO'),
    ('Q351', 'FISURA DEL PALADAR DURO'),
    ('Q353', 'FISURA DEL PALADAR BLANDO'),
    ('Q355', 'FISURA DEL PALADAR DURO Y DEL PALADAR BLANDO'),
    ('Q356', 'FISURA DEL PALADAR, LINEA MEDIA'),
    ('Q357', 'FISURA DE LA UVULA'),
    ('Q359', 'FISURA DEL PALADAR, SIN OTRA ESPECIFICACION'),
    ('Q360', 'LABIO LEPORINO, BILATERAL'),
    ('Q361', 'LABIO LEPORINO, LINEA MEDIA'),
    ('Q369', 'LABIO LEPORINO, UNILATERAL'),
    ('Q370', 'FISURA DEL PALADAR DURO CON LABIO LEPORINO BILATERAL'),
    ('Q371', 'FISURA DEL PALADAR DURO CON LABIO LEPORINO, UNILATERAL'),
    ('Q372', 'FISURA DEL PALADAR BLANDO CON LABIO LEPORINO BILATERAL'),
    ('Q373', 'FISURA DEL PALADAR BLANDO CON LABIO LEPORINO UNILATERAL'),
    ('Q374', 'FISURA DEL PALADAR DURO Y DEL PALADAR BLANDO CON LABIO LEPORINO BILATERAL'),
    ('Q375', 'FISURA DEL PALADAR DURO Y DEL PALADAR BLANDO CON LABIO LEPORINO UNILATERAL'),
    ('Q378', 'FISURA DEL PALADAR CON LABIO LEPORINO BILATERAL, SIN OTRA ESPECIFICACION'),
    ('Q379', 'FISURA DEL PALADAR CON LABIO LEPORINO UNILATERAL, SIN OTRA ESPECIFICACION'),
    ('Q380', 'MALFORMACIONES CONGENITAS DE LOS LABIOS, NO CLASIFICADAS EN OTRA PARTE'),
    ('Q381', 'ANQUILOGLOSIA'),
    ('Q382', 'MACROGLOSIA'),
    ('Q383', 'OTRAS MALFORMACIONES CONGENITAS DE LA LENGUA'),
    ('Q384', 'MALFORMACIONES CONGENITAS DE LAS GLANDULAS Y DE LOS CONDUCTOS SALIVALES'),
    ('Q385', 'MALFORMACIONES CONGENITAS DEL PALADAR, NO CLASIFICADAS EN OTRA PARTE'),
    ('Q386', 'OTRAS MALFORMACIONES CONGENITAS DE LA BOCA'),
    ('Q754', 'DISOSTOSIS MAXILOFACIAL'),
    ('Q758', 'OTRAS MALFORMACIONES CONGENITAS ESPECIFICADAS DE LOS HUESOS DEL CRANEO Y DE LA CARA'),
    ('Q759', 'MALFORMACION CONGENITA NO ESPECIFICADA DE LOS HUESOS DEL CRANEO Y DE LA CARA'),
    ('R040', 'EPISTAXIS'),
    ('S014', 'HERIDA DE LA MEJILLA Y DE LA REGION TEMPOROMANDIBULAR'),
    ('S015', 'HERIDA DEL LABIO Y DE LA CAVIDAD BUCAL'),
    ('S023', 'FRACTURA DEL SUELO DE LA ORBITA'),
    ('S024', 'FRACTURA DEL MALAR Y DEL HUESO MAXILAR SUPERIOR'),
    ('S025', 'FRACTURA DE LOS DIENTES'),
    ('S026', 'FRACTURA DEL MAXILAR INFERIOR'),
    ('S027', 'FRACTURAS MULTIPLES QUE COMPROMETEN EL CRANEO Y LOS HUESOS DE LA CARA'),
    ('S028', 'FRACTURA DE OTROS HUESOS DEL CRANEO Y DE LA CARA'),
    ('S030', 'LUXACION DEL MAXILAR'),
    ('S032', 'LUXACION DE DIENTE'),
    ('S034', 'ESGUINCES Y TORCEDURAS DEL MAXILAR'),
    ('S043', 'TRAUMATISMO DEL NERVIO TRIGEMINO [V PAR]'),
    ('S045', 'TRAUMATISMO DEL NERVIO FACIAL [VII PAR]'),
    ('S049', 'TRAUMATISMO DEL NERVIOS CRANEALES, NO ESPECIFICADO'),
    ('T170', 'CUERPO EXTRAÑO EN SENO PARANASAL'),
    ('T180', 'CUERPO EXTRAÑO EN LA BOCA'),
    ('T490', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: DROGAS LOCALES ANTIMICOTICAS, ANTIINFECCIOSAS Y ANTIINFLAMATORIAS, NO CLASIFICADAS EN OTRA PARTE'),
    ('T491', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: ANTIPRURITICOS'),
    ('T492', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: ASTRINGENTES Y DETERGENTES LOCALES'),
    ('T493', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: EMOLIENTES, DEMULCENTES Y PROTECTORES'),
    ('T494', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: QUERATOLITICOS, QUERATOPLASTICOS, DROGAS Y OTRAS PREPARACIONES PARA EL TRATAMIENTO DEL CABELLO'),
    ('T495', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: DROGAS Y PREPARACIONES OFTALMOLOGICAS'),
    ('T496', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: DROGAS Y PREPARACIONES OTORRINOLARINGOLOGICAS'),
    ('T497', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: DROGAS DENTALES, APLICADAS TOPICAMENTE'),
    ('T498', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: OTROS AGENTES TOPICOS'),
    ('T499', 'ENVENENAMIENTO POR AGENTES TOPICOS QUE AFECTAN PRINCIPALMENTE LA PIEL Y LAS MEMBRANAS MUCOSAS Y POR DROGAS OFTALMOLOGICAS, OTORRINOLARINGOLOGICAS Y DENTALES: AGENTES TOPICOS, NO ESPECIFICADOS'),
    ('T784', 'ALERGIA NO ESPECIFICADA'),
    ('T882', 'CHOQUE DEBIDA A ANESTESIA'),
    ('T883', 'HIPERTERMIA MALIGNA DEBIDA A ANESTESIA'),
    ('T885', 'OTRAS COMPLICACIONES DE LA ANESTESIA'),
    ('T886', 'CHOQUE ANAFILACTICO DEBIDO A EFECTO ADVERSO DE DROGA O MEDICAMENTO CORRECTO ADMINISTRADO APROPIADAMENTE'),
    ('Y400', 'EFECTOS ADVERSOS DE PENICILINAS'),
    ('Y401', 'EFECTOS ADVERSOS DE CEFALOSPORINAS Y OTROS ANTIBIOTICOS BETALACTAMICOS'),
    ('Y403', 'EFECTOS ADVERSOS DE LOS MACROLIDOS'),
    ('Y404', 'EFECTOS ADVERSOS DE TETRACICLINAS'),
    ('Y405', 'EFECTOS ADVERSOS DE AMINOGLICOSIDOS'),
    ('Y406', 'EFECTOS ADVERSOS DE RIFAMICINAS'),
    ('Y407', 'EFECTOS ADVERSOS DE ANTIBIOTICOS ANTIMICOTICOS USADOS SISTEMATICAMENTE'),
    ('Y408', 'EFECTOS ADVERSOS DE OTROS ANTIBIOTICOS SISTEMICOS'),
    ('Y409', 'EFECTOS ADVERSOS DE ANTIBIOTICO SISTEMICO NO ESPECIFICADO'),
    ('Y410', 'EFECTOS ADVERSOS DE SULFONAMIDAS'),
    ('Y411', 'EFECTOS ADVERSOS DE DROGAS ANTIMICOBACTERIANAS'),
    ('Y458', 'EFECTOS ADVERSOS DE OTROS ANALGESICOS Y ANTIPIRETICOS'),
    ('Y459', 'EFECTOS ADVERSOS DE DROGAS ANALGESICAS, ANTIPIRETICAS Y ANTIINFLAMATORIAS NO ESPECIFICADAS'),
    ('Y483', 'EFECTOS ADVERSOS DE GASES ANESTESICOS LOCALES'),
    ('Y484', 'EFECTOS ADVERSOS DE ANESTESICOS NO ESPECIFICADOS'),
    ('Y850', 'SECUELAS DE ACCIDENTE DE VEHICULO DE MOTOR'),
    ('Y859', 'SECUELAS DE OTROS ACCIDENTES DE TRANSPORTE, Y LOS NO ESPECIFICADOS'),
    ('Y86',  'SECUELAS DE OTROS ACCIDENTES'),
    ('Y870', 'SECUELAS DE LESIONES AUTOINFLIGIDAS'),
    ('Y871', 'SECUELAS DE AGRESIONES'),
    ('Y872', 'SECUELAS DE EVENTOS DE INTENCION NO DETERMINADA'),
    ('Y880', 'SECUELAS DE EFECTOS ADVERSOS CAUSADOS POR DROGAS, MEDICAMENTOS Y SUSTANCIAS BIOLOGICAS EN SU USO TERAPEUTICO'),
    ('Y881', 'SECUELAS DE INCIDENTES OCURRIDOS AL PACIENTE DURANTE PROCEDIMIENTOS MEDICOS Y QUIRURGICOS'),
    ('Y882', 'SECUELAS DE INCIDENTES ADVERSOS ASOCIADOS CON DISPOSITIVOS MEDICOS EN USO DIAGNOSTICO Y TERAPEUTICO'),
    ('Y883', 'SECUELAS DE PROCEDIMIENTOS MEDICOS Y QUIRURGICOS COMO LA CAUSA DE REACCION ANORMAL DEL PACIENTE O DE COMPLICACION POSTERIOR, SIN MENCION DE INCIDENTE EN EL MOMENTO DE EFECTUAR EL PROCEDIMIENTO'),
    ('Y890', 'SECUELAS DE INTERVENCION LEGAL'),
    ('Y891', 'SECUELAS DE OPERACIONES DE GUERRA'),
    ('Y899', 'SECUELAS DE CAUSA EXTERNA NO ESPECIFICADA'),
    ('Z012', 'EXAMEN ODONTOLOGICO'),
    ('Z463', 'PRUEBA Y AJUSTE DE PROTESIS DENTAL'),
    ('Z464', 'PRUEBA Y AJUSTE DE DISPOSITIVO ORTODONCICO'),
    ('Z965', 'PRESENCIA DE IMPLANTES DE RAIZ DE DIENTE Y DE MANDIBULA')
ON CONFLICT (codigo) DO UPDATE SET
    nombre = EXCLUDED.nombre;

-- 8.12 Catálogo de Plantillas de Consentimiento Informado
INSERT INTO catalogo_plantillas_consentimiento (
    codigo,
    nombre,
    procedimiento_relacionado,
    cuerpo_plantilla,
    riesgos_default,
    beneficios_default,
    alternativas_default,
    cuidados_default,
    requiere_testigos
) VALUES
(
    'CONS-OPER',
    'Consentimiento Informado para Operatoria y Restauración Dental',
    'Operatoria',
    'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), declaro que en {{CLINICA_NOMBRE}} ubicada en {{CLINICA_DOMICILIO}}, el/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) me ha explicado en términos claros y comprensibles mi diagnóstico actual: {{DIAGNOSTICO}}, así como la naturaleza del tratamiento propuesto: {{TRATAMIENTO}} en pieza(s) {{PIEZAS_FDI}}.' || E'\n\n' ||
    'Manifiesto que he proporcionado información veraz sobre mi estado de salud y alergias conocidas ({{PACIENTE_ALERGIAS}}). Comprendo los riesgos, beneficios y alternativas descritas en este documento, he podido hacer todas las preguntas que consideré pertinentes y autorizo voluntariamente la realización del procedimiento clínico señalado, así como la administración de anestesia local de ser necesaria.',
    E'• Sensibilidad dental temporal o persistente al frío, calor o masticación.\n• Irritación o inflamación pulpar que en caries profundas podría requerir tratamiento de conductos (endodoncia) posteriormente.\n• Fractura o desprendimiento parcial del material restaurador por fuerzas masticatorias o bruxismo.\n• Reacciones locales o sistémicas poco frecuentes a la anestesia local (hematoma, entumecimiento prolongado, taquicardia transitoria).',
    E'• Eliminación de tejido cariado y detención del avance de la lesión.\n• Recuperación de la anatomía, función masticatoria y estética dental.',
    E'• Restauración con otro material (resina, ionómero, incrustación o corona) o no realizar el tratamiento, asumiendo el riesgo de progresión de caries, dolor o infección.',
    E'• Evitar masticar alimentos muy duros o pegajosos durante las primeras 24 horas.\n• No morder labios o mejillas mientras persista el efecto de la anestesia.\n• Acudir a revisión si persiste molestia al morder o sensibilidad intensa.',
    TRUE
),
(
    'CONS-CIR',
    'Consentimiento Informado para Extracción Dental y Cirugía Oral',
    'Cirugía',
    'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), en pleno uso de mis facultades, autorizo al/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} ({{CLINICA_DOMICILIO}}) a realizar el procedimiento quirúrgico de: {{TRATAMIENTO}} en pieza(s) {{PIEZAS_FDI}}, derivado del diagnóstico: {{DIAGNOSTICO}}.' || E'\n\n' ||
    'Confirmo haber informado mis antecedentes médicos y alergias ({{PACIENTE_ALERGIAS}}). Entiendo que durante la intervención pueden presentarse hallazgos anatómicos imprevistos que requieran maniobras adicionales (osteotomía, odontosección o sutura) para resguardar mi salud, y otorgo mi consentimiento libre e informado con fecha {{FECHA_ACTUAL}}.',
    E'• Dolor, inflamación facial, equimosis (moretón) y dificultad temporal para abrir la boca (trismus).\n• Sangrado postoperatorio, infección local o alveolitis seca.\n• Lesión o compresión temporal o excepcionalmente prolongada de ramas nerviosas (parestesia en labio, mentón o lengua).\n• Comunicación bucosinusal en molares superiores cercanos al seno maxilar o fractura radicular/ósea menor.\n• Reacción adversa a anestésicos locales o medicamentos prescritos.',
    E'• Eliminación del foco infeccioso, dolor o pieza sin viabilidad restauradora.\n• Prevención de quistes, abscesos o daño a piezas vecinas.',
    E'• En casos seleccionados: tratamiento de endodoncia, cirugía periapical o vigilancia clínica (asumiendo riesgo de infección grave si no se extrae).',
    E'• Morder gasa estéril 30 a 45 minutos; no escupir, no enjuagar con fuerza ni usar popote las primeras 24 horas.\n• Aplicar compresa fría intermitente las primeras 24 horas y seguir dieta blanda y fría.\n• No fumar ni ingerir alcohol durante al menos 72 horas y tomar los medicamentos exactamente como se receten.',
    TRUE
),
(
    'CONS-ENDO',
    'Consentimiento Informado para Tratamiento de Endodoncia',
    'Endodoncia',
    'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), autorizo al/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} a efectuar el tratamiento endodóntico: {{TRATAMIENTO}} en pieza(s) {{PIEZAS_FDI}}, bajo el diagnóstico: {{DIAGNOSTICO}}.' || E'\n\n' ||
    'He informado mis antecedentes médicos y alergias ({{PACIENTE_ALERGIAS}}). Comprendo que la endodoncia busca conservar la pieza dental en boca, pero no garantiza un 100% de éxito biológico, y que al concluirla será indispensable colocar una restauración definitiva (resina, incrustación o corona) para evitar fractura o reinfección.',
    E'• Dolor o inflamación temporal posterior a las citas de instrumentación u obturación.\n• Variaciones anatómicas (conductos calcificados, curvos o accesorios) que dificulten la instrumentación completa.\n• Fractura de instrumento endodóntico dentro del conducto, perforación radicular o sobreobturación.\n• Persistencia o recidiva de lesión periapical que pueda requerir retratamiento, cirugía apical o extracción.\n• Mayor fragilidad estructural de la pieza dental si no se rehabilita oportunamente.',
    E'• Conservación de la pieza dental natural en la arcada.\n• Eliminación del dolor pulpar y control de la infección radicular.',
    E'• Extracción de la pieza dental y posterior sustitución mediante prótesis o implante.',
    E'• Evitar masticar alimentos duros sobre la pieza tratada hasta contar con su restauración definitiva.\n• Cumplir puntualmente con las citas programadas y con el esquema analgésico/antibiótico indicado.',
    TRUE
),
(
    'CONS-PROT',
    'Consentimiento Informado para Prótesis y Rehabilitación Oral',
    'Prótesis',
    'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), declaro haber recibido explicación detallada por parte del/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} sobre el plan de rehabilitación protésica: {{TRATAMIENTO}} en pieza(s) {{PIEZAS_FDI}}, por el diagnóstico: {{DIAGNOSTICO}}.' || E'\n\n' ||
    'He declarado mis alergias conocidas ({{PACIENTE_ALERGIAS}}) y comprendo que el éxito a largo plazo de coronas, puentes, carillas o prótesis removibles depende del ajuste oclusal, higiene estricta y controles periódicos.',
    E'• Sensibilidad temporal tras el tallado dental o necesidad posterior de endodoncia en piezas pilares.\n• Periodo de adaptación fonética, masticatoria o muscular; posibles puntos de presión en prótesis removibles que requieran ajustes.\n• Desalojo, fractura de porcelana/acrílico o desgaste por bruxismo o hábitos parafuncionales.\n• Variaciones leves de tono o estética respecto a la expectativa subjetiva antes del cementado definitivo.',
    E'• Recuperación de la función masticatoria, oclusión equilibrada y estética dental/facial.\n• Protección de piezas debilitadas y estabilidad de las piezas adyacentes.',
    E'• Otras modalidades protésicas (fija, removible o sobre implantes) o no rehabilitar las ausencias dentales.',
    E'• Mantener higiene diaria rigurosa (cepillo, hilo, superfloss o cepillos interdentales).\n• Utilizar guarda oclusal si se indica y acudir a mantenimientos cada 6 meses.',
    TRUE
),
(
    'CONS-PERI',
    'Consentimiento Informado para Tratamiento Periodontal',
    'Periodoncia',
    'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), autorizo al/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} a realizar el procedimiento periodontal: {{TRATAMIENTO}} en pieza(s)/zona {{PIEZAS_FDI}}, correspondiente al diagnóstico: {{DIAGNOSTICO}}.' || E'\n\n' ||
    'Confirmo mis alergias registradas ({{PACIENTE_ALERGIAS}}) y comprendo que la enfermedad periodontal es crónica y su control depende directamente de mi cooperación con la higiene oral y el mantenimiento periodontal periódico.',
    E'• Sangrado leve, inflamación transitoria o molestia gingival durante los primeros días.\n• Sensibilidad radicular temporal o persistente al frío y alimentos ácidos.\n• Retracción gingival y aparición de espacios interdentales mayores al disminuir la inflamación.\n• Movilidad dental persistente en piezas con pérdida ósea avanzada.',
    E'• Eliminación de placa bacteriana y cálculo subgingival.\n• Reducción de inflamación, sangrado y detención de la pérdida de soporte óseo.',
    E'• No tratar la enfermedad periodontal, con alto riesgo de progresión de bolsas periodontales, abscesos y pérdida dental.',
    E'• Seguir la técnica de cepillado, uso de cepillos interdentales y enjuague prescrito.\n• Evitar tabaco y asistir puntualmente a las citas de mantenimiento periodontal.',
    TRUE
),
(
    'CONS-IMPL',
    'Consentimiento Informado para Implantología Dental',
    'Cirugía',
    'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), otorgo mi consentimiento libre e informado al/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} ({{CLINICA_DOMICILIO}}) para efectuar el procedimiento de implantología: {{TRATAMIENTO}} en zona/pieza(s) {{PIEZAS_FDI}}, según el diagnóstico: {{DIAGNOSTICO}}.' || E'\n\n' ||
    'He informado mis enfermedades sistémicas, hábitos y alergias ({{PACIENTE_ALERGIAS}}). Entiendo que los implantes requieren un periodo de oseointegración y que posteriormente se colocará la rehabilitación protésica correspondiente.',
    E'• Dolor, edema, hematomas, sangrado o infección en el sitio quirúrgico.\n• Falta de oseointegración o pérdida temprana/tardía del implante (asociada a calidad ósea, tabaquismo, diabetes no controlada o sobrecarga).\n• Lesión temporal o permanente de estructuras anatómicas vecinas (nervio dentario inferior, seno maxilar, raíces adyacentes).\n• Necesidad de injerto óseo o membrana adicional según hallazgos intraoperatorios.\n• Periimplantitis a mediano o largo plazo por higiene deficiente o falta de controles.',
    E'• Reposición fija y estable de piezas ausentes sin desgastar dientes vecinos.\n• Preservación del volumen óseo alveolar y mejora significativa de la masticación y estética.',
    E'• Prótesis fija convencional (puente), prótesis parcial/total removible o no colocar implantes.',
    E'• Cumplir estrictamente la medicación antibiótica/antiinflamatoria, higiene con clorhexidina según indicación y dieta blanda.\n• No fumar ni ejercer presión sobre la zona implantada durante el periodo de cicatrización.',
    TRUE
)
ON CONFLICT (codigo) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    procedimiento_relacionado = EXCLUDED.procedimiento_relacionado,
    cuerpo_plantilla = EXCLUDED.cuerpo_plantilla,
    riesgos_default = EXCLUDED.riesgos_default,
    beneficios_default = EXCLUDED.beneficios_default,
    alternativas_default = EXCLUDED.alternativas_default,
    cuidados_default = EXCLUDED.cuidados_default,
    requiere_testigos = EXCLUDED.requiere_testigos;

-- 8.13 Cuenta Inicial de Administrador (IMPORTANTE: cambiar contraseña al primer ingreso)
--      Usuario: admin | Correo: admin@consultorio.local | Contraseña inicial: Muluc2026!
INSERT INTO personal (
    id, nombre, apellidos, rol, especialidad, profesion, institucion_educativa,
    cedula_profesional, telefono, email
)
VALUES (
    '10000000-0000-0000-0000-000000000004',
    'Administrador', 'Apolonia', 'administrador', 'Dirección Clínica',
    'Administrador Clínico', NULL, NULL, '+52 55 4100 1000', 'admin@consultorio.local'
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO usuarios_sistema (personal_id, username, password_hash, activo, debe_cambiar_password)
SELECT p.id, 'admin', crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE
FROM personal p
WHERE p.email = 'admin@consultorio.local'
ON CONFLICT (personal_id) DO NOTHING;

COMMIT;
