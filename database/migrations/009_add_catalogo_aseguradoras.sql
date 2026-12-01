-- =============================================================================
-- Migración 009: Catálogo de Aseguradoras (buscable en alta y datos del paciente)
-- Ejecutar sobre la base de datos consultorio_dental existente
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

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

DROP TRIGGER IF EXISTS trg_catalogo_aseguradoras_actualizado ON catalogo_aseguradoras;
CREATE TRIGGER trg_catalogo_aseguradoras_actualizado
    BEFORE UPDATE ON catalogo_aseguradoras
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

INSERT INTO catalogo_aseguradoras (codigo, nombre, telefono_contacto, notas) VALUES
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

COMMIT;
