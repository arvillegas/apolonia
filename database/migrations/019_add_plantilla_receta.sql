-- =============================================================================
-- Migración 019: Configuración de Plantilla de Receta Médica PDF
-- (Colores, encabezados, tamaño de papel, márgenes, pie de página, textos legales
-- y comportamiento automático al emitir receta)
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

CREATE TABLE IF NOT EXISTS configuracion_plantilla_receta (
    id                          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    -- Paleta de colores (HEX)
    color_primario              VARCHAR(16) NOT NULL DEFAULT '#0284c7',
    color_secundario            VARCHAR(16) NOT NULL DEFAULT '#0f172a',
    color_fondo_encabezado      VARCHAR(16) NOT NULL DEFAULT '#f1f5f9',
    -- Encabezado y marca
    titulo_documento            VARCHAR(140) NOT NULL DEFAULT 'RECETA MÉDICA ODONTOLÓGICA',
    subtitulo_encabezado        VARCHAR(200),
    mostrar_logo                BOOLEAN NOT NULL DEFAULT TRUE,
    posicion_logo               VARCHAR(16) NOT NULL DEFAULT 'IZQUIERDA'
        CHECK (posicion_logo IN ('IZQUIERDA', 'CENTRO', 'DERECHA')),
    mostrar_domicilio           BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_telefono            BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_folio               BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_fecha               BOOLEAN NOT NULL DEFAULT TRUE,
    -- Papel y maquetación
    tamano_papel                VARCHAR(20) NOT NULL DEFAULT 'LETTER'
        CHECK (tamano_papel IN ('LETTER', 'HALF_LETTER', 'A4', 'A5')),
    orientacion                 VARCHAR(16) NOT NULL DEFAULT 'PORTRAIT'
        CHECK (orientacion IN ('PORTRAIT', 'LANDSCAPE')),
    margen_mm                   SMALLINT NOT NULL DEFAULT 14
        CHECK (margen_mm BETWEEN 6 AND 30),
    -- Bloques visibles
    mostrar_institucion_cedula  BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_alergias            BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_diagnostico         BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_peso_edad           BOOLEAN NOT NULL DEFAULT TRUE,
    mostrar_vigencia            BOOLEAN NOT NULL DEFAULT TRUE,
    -- Textos legales, firma y pie de página
    texto_legal                 TEXT DEFAULT 'Este documento es personal e intransferible. No se automedique y respete las dosis, horarios y duración indicados por su odontólogo.',
    texto_pie_pagina            VARCHAR(240) DEFAULT 'Muluc Clinic EHR · Conserve esta receta para su seguimiento clínico',
    etiqueta_firma              VARCHAR(120) NOT NULL DEFAULT 'Firma del Médico Prescriptor',
    -- Acción automática al dar clic en Emitir Receta Médica
    accion_al_emitir            VARCHAR(24) NOT NULL DEFAULT 'ABRIR'
        CHECK (accion_al_emitir IN ('ABRIR', 'DESCARGAR', 'ABRIR_Y_DESCARGAR', 'NINGUNA')),
    actualizado_en              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE configuracion_plantilla_receta IS 'Configuración personalizable de la plantilla PDF para recetas médicas odontológicas.';

DROP TRIGGER IF EXISTS trg_config_plantilla_receta_actualizado ON configuracion_plantilla_receta;
CREATE TRIGGER trg_config_plantilla_receta_actualizado
    BEFORE UPDATE ON configuracion_plantilla_receta
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

INSERT INTO configuracion_plantilla_receta (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

COMMIT;
