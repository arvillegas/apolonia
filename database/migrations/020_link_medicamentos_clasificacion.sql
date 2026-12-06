-- =============================================================================
-- Migración 020: Relación Catálogo de Medicamentos <-> Clasificación de Medicamentos
-- Vincula catalogo_medicamentos.clasificacion_id -> catalogo_clasificacion_medicamentos(id)
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- 1. Asegurar que exista la clasificación de Antiséptico bucal además de las base
INSERT INTO catalogo_clasificacion_medicamentos (codigo, nombre, descripcion) VALUES
    ('CMED-ANT', 'Antibiótico', 'Terapia antimicrobiana activa o reciente'),
    ('CMED-ANA', 'Analgésico', 'Analgésicos o antiinflamatorios de uso habitual'),
    ('CMED-ASE', 'Antiséptico bucal', 'Colutorios y antisépticos tópicos de uso odontológico'),
    ('CMED-CAN', 'Cáncer', 'Quimioterapia, terapia hormonal, inmunoterapia o bifosfonatos'),
    ('CMED-DIA', 'Diabetes', 'Insulina o hipoglucemiantes orales'),
    ('CMED-HIP', 'Hipertensión', 'Antihipertensivos o control cardiovascular'),
    ('CMED-PSI', 'Psiquiátricos', 'Antidepresivos, ansiolíticos o estabilizadores del ánimo')
ON CONFLICT (codigo) DO NOTHING;

-- 2. Agregar columna clasificacion_id en catalogo_medicamentos
ALTER TABLE catalogo_medicamentos
    ADD COLUMN IF NOT EXISTS clasificacion_id UUID;

-- 3. Agregar llave foránea si aún no existe
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_catalogo_medicamentos_clasificacion'
    ) THEN
        ALTER TABLE catalogo_medicamentos
            ADD CONSTRAINT fk_catalogo_medicamentos_clasificacion
            FOREIGN KEY (clasificacion_id)
            REFERENCES catalogo_clasificacion_medicamentos(id)
            ON DELETE SET NULL;
    END IF;
END $$;

COMMENT ON COLUMN catalogo_medicamentos.clasificacion_id IS 'Referencia al catálogo de clasificación de medicamentos.';

CREATE INDEX IF NOT EXISTS idx_catalogo_medicamentos_clasificacion
    ON catalogo_medicamentos (clasificacion_id);

-- 4. Asignar clasificación automática a los medicamentos base existentes sin clasificación
UPDATE catalogo_medicamentos m
SET clasificacion_id = c.id
FROM catalogo_clasificacion_medicamentos c
WHERE m.clasificacion_id IS NULL
  AND (
      (m.codigo IN ('MED-001', 'MED-002') AND c.codigo = 'CMED-ANT')
      OR (m.codigo IN ('MED-003', 'MED-004', 'MED-005') AND c.codigo = 'CMED-ANA')
      OR (m.codigo IN ('MED-006') AND c.codigo = 'CMED-ASE')
  );

COMMIT;
