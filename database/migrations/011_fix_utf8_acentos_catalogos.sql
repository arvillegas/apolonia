-- =============================================================================
-- Migración 011: Reparación de acentos UTF-8 en catálogos (Windows psql)
-- Fuerza client_encoding = 'UTF8' para corregir caracteres como CÃ¡ncer / CirugÃ­a
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- 1. Catálogo de Antecedentes Patológicos
UPDATE catalogo_antecedentes_patologicos
SET nombre = 'Diabetes', descripcion = 'Diabetes mellitus tipo 1 o tipo 2'
WHERE codigo = 'PAT-DIAB';

UPDATE catalogo_antecedentes_patologicos
SET nombre = 'Hipertensión', descripcion = 'Hipertensión arterial sistémica'
WHERE codigo = 'PAT-HIP';

UPDATE catalogo_antecedentes_patologicos
SET nombre = 'Cáncer', descripcion = 'Antecedente oncológico o en tratamiento activo'
WHERE codigo = 'PAT-CANC';

UPDATE catalogo_antecedentes_patologicos
SET nombre = 'Cirugía', descripcion = 'Antecedentes quirúrgicos previos relevantes'
WHERE codigo = 'PAT-CIR';

UPDATE catalogo_antecedentes_patologicos
SET nombre = 'Embarazo', descripcion = 'Paciente en periodo de gestación'
WHERE codigo = 'PAT-EMB';

-- 2. Catálogo de Aseguradoras
UPDATE catalogo_aseguradoras
SET nombre = 'Particular / Sin seguro', notas = 'Paciente de pago directo sin póliza dental'
WHERE codigo = 'ASG-PART';

UPDATE catalogo_aseguradoras
SET nombre = 'GNP Seguros', notas = 'Gastos médicos mayores y cobertura dental'
WHERE codigo = 'ASG-GNP';

UPDATE catalogo_aseguradoras
SET nombre = 'Allianz', notas = 'Seguros médicos y dentales'
WHERE codigo = 'ASG-ALL';

UPDATE catalogo_aseguradoras
SET nombre = 'Bupa México', notas = 'Pólizas internacionales y nacionales'
WHERE codigo = 'ASG-BUPA';

-- 3. Catálogo de Recomendaciones Postoperatorias
UPDATE catalogo_recomendaciones_postop
SET titulo = 'Extracción Dental / Cirugía Oral',
    categoria = 'Cirugía',
    contenido = 'Morder la gasa estéril durante 30-45 minutos. Aplicar compresa fría externa (15 min sí / 15 min descanso) las primeras 24 horas. No enjuagar con fuerza, no escupir ni usar popote durante 24 horas. Dieta blanda y fría las primeras 48 horas. Evitar fumar, alcohol y esfuerzo físico intenso por 72 horas. Mantener higiene suave evitando la zona de la herida.'
WHERE codigo = 'POST-CIR';

UPDATE catalogo_recomendaciones_postop
SET titulo = 'Endodoncia (Tratamiento de Conductos)',
    categoria = 'Endodoncia',
    contenido = 'Evitar masticar alimentos duros o pegajosos del lado tratado hasta colocar la restauración definitiva. Es normal presentar leve sensibilidad al morder durante 24-72 horas. Tomar analgésicos únicamente según prescripción. Acudir a cita de rehabilitación definitiva para proteger la pieza dental.'
WHERE codigo = 'POST-END';

UPDATE catalogo_recomendaciones_postop
SET titulo = 'Resina / Restauración Dental',
    categoria = 'Restauradora',
    contenido = 'Evitar alimentos o bebidas muy pigmentantes (café, vino tinto, refrescos oscuros) durante las primeras 24 horas. No morder hielo ni objetos duros. Si percibe el contacto alto al morder una vez que pase el efecto de la anestesia, agendar ajuste oclusal sin costo.'
WHERE codigo = 'POST-RES';

UPDATE catalogo_recomendaciones_postop
SET titulo = 'Colocación de Implante Dental',
    categoria = 'Implantología',
    contenido = 'Aplicar hielo local intermitente las primeras 24-48 horas. Dormir con la cabeza ligeramente elevada. Dieta blanda y tibia durante 7 días. Enjuagues suaves con clorhexidina 0.12% a partir de las 24 horas después de cada comida sin hacer buches vigorosos. Prohibido fumar durante el periodo de osteointegración.'
WHERE codigo = 'POST-IMP';

UPDATE catalogo_recomendaciones_postop
SET titulo = 'Profilaxis / Raspado Periodontal',
    categoria = 'Periodoncia',
    contenido = 'Puede presentarse ligera sensibilidad al frío durante 48 horas; usar pasta desensibilizante si se indicó. Cepillado suave con técnica de Bass y uso diario de hilo dental o cepillos interdentales. Evitar alimentos irritantes o muy ácidos el primer día.'
WHERE codigo = 'POST-LIM';

UPDATE catalogo_recomendaciones_postop
SET titulo = 'Blanqueamiento Dental',
    categoria = 'Estética',
    contenido = 'Mantener dieta blanca durante 48 horas (evitar café, té, vino tinto, salsas oscuras, frutos rojos y tabaco). Si se presenta sensibilidad pasajera, aplicar gel desensibilizante o pasta con nitrato de potasio.'
WHERE codigo = 'POST-BLA';

-- 4. Reparar posibles textos guardados con mojibake en antecedentes_medicos de pacientes
UPDATE historiales_clinicos
SET antecedentes_medicos = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
        antecedentes_medicos,
        'CÃ¡ncer', 'Cáncer'),
        'CirugÃ­a', 'Cirugía'),
        'HipertensiÃ³n', 'Hipertensión'),
        'MÃ©xico', 'México'),
        'AsintomÃ¡tico', 'Asintomático')
WHERE antecedentes_medicos LIKE '%Ã%';

COMMIT;
