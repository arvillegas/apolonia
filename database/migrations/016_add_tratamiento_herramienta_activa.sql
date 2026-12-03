-- =============================================================================
-- Migración 016: Vincular Catálogo de Tratamientos a Procedimientos y
-- Herramienta Activa del Odontograma (para sugerencias automáticas en Paso 4)
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

ALTER TABLE catalogo_tratamientos
    ADD COLUMN IF NOT EXISTS herramienta_activa VARCHAR(40);

COMMENT ON COLUMN catalogo_tratamientos.herramienta_activa IS 'Herramienta activa del odontograma asociada (caries, obturacion, sellante, fractura, corona, endodoncia, extraccion_indicada, ausente, implante, protesis).';

-- Normalizar procedimientos y herramientas activas en los tratamientos semilla existentes
UPDATE catalogo_tratamientos
SET categoria = 'Preventivo'
WHERE codigo = 'PREV-001' AND categoria = 'Preventiva';

UPDATE catalogo_tratamientos
SET categoria = 'Operatoria',
    herramienta_activa = COALESCE(herramienta_activa, 'caries')
WHERE codigo = 'REST-001';

UPDATE catalogo_tratamientos
SET herramienta_activa = COALESCE(herramienta_activa, 'endodoncia')
WHERE codigo = 'ENDO-001';

UPDATE catalogo_tratamientos
SET herramienta_activa = COALESCE(herramienta_activa, 'corona')
WHERE codigo = 'PROT-001';

-- Tratamientos adicionales de ejemplo ligados a herramientas del odontograma (opcionales/editables)
INSERT INTO catalogo_tratamientos (codigo, nombre, categoria, herramienta_activa, descripcion, precio_base, duracion_estimada_min) VALUES
    ('OPER-002', 'Incrustación estética (Inlay / Onlay)', 'Operatoria', 'caries', 'Restauración indirecta para caries extensas o reconstrucción cuspídea.', 3200.00, 60),
    ('PREV-002', 'Aplicación de sellador de fosetas y fisuras', 'Preventivo', 'sellante', 'Sellador fotopolimerizable preventivo por pieza dental.', 450.00, 20),
    ('OPER-003', 'Reconstrucción estética de fractura dental', 'Operatoria', 'fractura', 'Reconstrucción anatómica con resina compuesta de alta resistencia.', 1650.00, 45),
    ('CIRU-001', 'Extracción dental simple', 'Cirugía', 'extraccion_indicada', 'Exodoncia simple bajo anestesia local.', 1100.00, 30),
    ('CIRU-002', 'Extracción quirúrgica / tercer molar', 'Cirugía', 'extraccion_indicada', 'Extracción con colgajo y osteotomía según complejidad.', 2800.00, 60),
    ('CIRU-003', 'Colocación de implante dental de titanio', 'Cirugía', 'implante', 'Implante osteointegrado unitario (fase quirúrgica).', 14500.00, 90),
    ('PROT-002', 'Prótesis parcial fija / puente dental', 'Prótesis', 'protesis', 'Rehabilitación protésica fija por unidad.', 5800.00, 60)
ON CONFLICT (codigo) DO UPDATE SET
    herramienta_activa = COALESCE(catalogo_tratamientos.herramienta_activa, EXCLUDED.herramienta_activa);

COMMIT;
