-- =============================================================================
-- Datos de Ejemplo Completos: 3 Pacientes Demo para Apolonia
-- Incluye: Pacientes, Historial Clínico, Alergias, Citas (previas y próximas),
-- Consultas con CIE-10, Odontogramas + Historial, Planes de Tratamiento,
-- Presupuestos, Pagos realizados, Recetas completas (4 secciones),
-- Consentimientos Informados y 6 Fotos / Radiografías reales en disco.
--
-- Seguro para ejecutar múltiples veces (100% idempotente).
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- Garantizar que existan los 3 perfiles demo mostrados en la pantalla de Login
-- (Dra. Laura Mendoza, Dr. Carlos Herrera, Sofía Vargas) con contraseña inicial Muluc2026!
INSERT INTO personal (id, nombre, apellidos, rol, especialidad, cedula_profesional, telefono, email)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'Laura', 'Mendoza Ríos', 'odontologo', 'Odontología General', 'CED-OD-884210', '+52 55 4100 1001', 'dra.mendoza@consultorio.local'),
    ('10000000-0000-0000-0000-000000000002', 'Carlos', 'Herrera Salas', 'especialista', 'Endodoncia', 'CED-EN-992145', '+52 55 4100 1002', 'dr.herrera@consultorio.local'),
    ('10000000-0000-0000-0000-000000000003', 'Sofía', 'Vargas Luna', 'recepcionista', NULL, NULL, '+52 55 4100 1003', 'recepcion@consultorio.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO usuarios_sistema (personal_id, username, password_hash, activo, debe_cambiar_password)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'dra.mendoza', crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE),
    ('10000000-0000-0000-0000-000000000002', 'dr.herrera',  crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE),
    ('10000000-0000-0000-0000-000000000003', 'recepcion',   crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE)
ON CONFLICT (username) DO NOTHING;

DO $$
DECLARE
    v_doc1          UUID;
    v_doc2          UUID;
    v_recep         UUID;
    v_trat_diag     UUID;
    v_trat_prev     UUID;
    v_trat_rest     UUID;
    v_trat_endo     UUID;
    v_trat_prot     UUID;
    v_trat_imag     UUID;

    -- Fixed deterministic UUIDs for the 3 demo patients
    p1_id           CONSTANT UUID := '21000000-0000-0000-0000-000000000101';
    p2_id           CONSTANT UUID := '21000000-0000-0000-0000-000000000102';
    p3_id           CONSTANT UUID := '21000000-0000-0000-0000-000000000103';

    -- Citas
    c1_1            CONSTANT UUID := '61000000-0000-0000-0000-000000000101';
    c1_2            CONSTANT UUID := '61000000-0000-0000-0000-000000000102';
    c1_3            CONSTANT UUID := '61000000-0000-0000-0000-000000000103';
    c2_1            CONSTANT UUID := '61000000-0000-0000-0000-000000000201';
    c2_2            CONSTANT UUID := '61000000-0000-0000-0000-000000000202';
    c2_3            CONSTANT UUID := '61000000-0000-0000-0000-000000000203';
    c2_4            CONSTANT UUID := '61000000-0000-0000-0000-000000000204';
    c3_1            CONSTANT UUID := '61000000-0000-0000-0000-000000000301';
    c3_2            CONSTANT UUID := '61000000-0000-0000-0000-000000000302';
    c3_3            CONSTANT UUID := '61000000-0000-0000-0000-000000000303';

    -- Consultas
    con1_1          CONSTANT UUID := '71000000-0000-0000-0000-000000000101';
    con1_2          CONSTANT UUID := '71000000-0000-0000-0000-000000000102';
    con2_1          CONSTANT UUID := '71000000-0000-0000-0000-000000000201';
    con2_2          CONSTANT UUID := '71000000-0000-0000-0000-000000000202';
    con3_1          CONSTANT UUID := '71000000-0000-0000-0000-000000000301';
    con3_2          CONSTANT UUID := '71000000-0000-0000-0000-000000000302';

    -- Planes y Presupuestos
    pl1_id          CONSTANT UUID := '81000000-0000-0000-0000-000000000101';
    pl2_id          CONSTANT UUID := '81000000-0000-0000-0000-000000000102';
    pl3_id          CONSTANT UUID := '81000000-0000-0000-0000-000000000103';
    pr1_id          CONSTANT UUID := '91000000-0000-0000-0000-000000000101';
    pr2_id          CONSTANT UUID := '91000000-0000-0000-0000-000000000102';
    pr3_id          CONSTANT UUID := '91000000-0000-0000-0000-000000000103';

    -- Recetas
    rx1_id          CONSTANT UUID := 'b2000000-0000-0000-0000-000000000101';
    rx2_id          CONSTANT UUID := 'b2000000-0000-0000-0000-000000000102';
    rx3_id          CONSTANT UUID := 'b2000000-0000-0000-0000-000000000103';

    v_has_odonto    BOOLEAN;
    v_has_ohis      BOOLEAN;
    v_has_consent   BOOLEAN;
BEGIN
    -- 1. Resolver personal activo (odontólogos y recepción)
    SELECT id INTO v_doc1 FROM personal WHERE activo = TRUE AND rol = 'odontologo' ORDER BY creado_en LIMIT 1;
    IF v_doc1 IS NULL THEN
        SELECT id INTO v_doc1 FROM personal WHERE activo = TRUE ORDER BY creado_en LIMIT 1;
    END IF;
    SELECT id INTO v_doc2 FROM personal WHERE activo = TRUE AND rol = 'especialista' ORDER BY creado_en LIMIT 1;
    IF v_doc2 IS NULL THEN v_doc2 := v_doc1; END IF;
    SELECT id INTO v_recep FROM personal WHERE activo = TRUE AND rol IN ('recepcionista', 'administrador') ORDER BY creado_en LIMIT 1;
    IF v_recep IS NULL THEN v_recep := v_doc1; END IF;

    IF v_doc1 IS NULL THEN
        RAISE EXCEPTION 'No existe personal en la tabla personal. Ejecuta primero database/seed.sql.';
    END IF;

    -- 2. Asegurar tipos de archivo básicos
    INSERT INTO catalogo_tipos_archivo (codigo, nombre, descripcion, extensiones_permitidas)
    VALUES
        ('fotografia_intraoral', 'Fotografía Intraoral', 'Fotografías clínicas intraorales', 'image/*'),
        ('radiografia_periapical', 'Radiografía Periapical', 'Radiografía digital periapical', 'image/*,.pdf'),
        ('radiografia_panoramica', 'Radiografía Panorámica', 'Ortopantomografía digital', 'image/*,.pdf')
    ON CONFLICT (codigo) DO NOTHING;

    -- 3. Asegurar tratamientos base y obtener sus UUIDs
    INSERT INTO catalogo_tratamientos (codigo, nombre, categoria, herramienta_activa, descripcion, precio_base, duracion_estimada_min)
    VALUES
        ('DIAG-001', 'Consulta de valoración y diagnóstico', 'Preventivo', 'caries', 'Exploración clínica integral.', 600.00, 30),
        ('PREV-001', 'Profilaxis dental con ultrasonido', 'Preventivo', 'sellante', 'Limpieza dental profesional y pulido.', 950.00, 45),
        ('REST-001', 'Resina compuesta estética', 'Operatoria', 'caries', 'Obturación estética fotopolimerizable.', 1200.00, 45),
        ('ENDO-001', 'Endodoncia en molar (multirradicular)', 'Endodoncia', 'endodoncia', 'Tratamiento de conductos multirradicular.', 4800.00, 90),
        ('PROT-001', 'Corona libre de metal (Zirconio)', 'Prótesis', 'corona', 'Rehabilitación coronaria estética.', 6500.00, 60),
        ('IMAG-001', 'Radiografía periapical digital', 'Preventivo', 'caries', 'Toma radiográfica periapical digital.', 250.00, 15)
    ON CONFLICT (codigo) DO NOTHING;

    SELECT id INTO v_trat_diag FROM catalogo_tratamientos WHERE codigo = 'DIAG-001' LIMIT 1;
    SELECT id INTO v_trat_prev FROM catalogo_tratamientos WHERE codigo = 'PREV-001' LIMIT 1;
    SELECT id INTO v_trat_rest FROM catalogo_tratamientos WHERE codigo = 'REST-001' LIMIT 1;
    SELECT id INTO v_trat_endo FROM catalogo_tratamientos WHERE codigo = 'ENDO-001' LIMIT 1;
    SELECT id INTO v_trat_prot FROM catalogo_tratamientos WHERE codigo = 'PROT-001' LIMIT 1;
    SELECT id INTO v_trat_imag FROM catalogo_tratamientos WHERE codigo = 'IMAG-001' LIMIT 1;

    -- =========================================================================
    -- 4. PACIENTES (3 expedientes completos y variados)
    -- =========================================================================
    INSERT INTO pacientes (
        id, numero_expediente, nombre, apellidos, fecha_nacimiento, sexo,
        documento_identidad, telefono_principal, email, direccion, ciudad, codigo_postal,
        ocupacion, grupo_sanguineo,
        contacto_emergencia_nombre, contacto_emergencia_relacion, contacto_emergencia_telefono,
        aseguradora, numero_poliza, creado_en
    ) VALUES
    (
        p1_id, 'EXP-2026-0101',
        'Camila', 'Fernández Ruiz', '1995-03-19', 'femenino',
        'FERC950319MDF101', '+52 55 6101 2201', 'camila.fernandez@ejemplo.com',
        'Av. Álvaro Obregón 145, Col. Roma Norte', 'Ciudad de México', '06700',
        'Arquitecta', 'O+',
        'Diego Fernández', 'Hermano', '+52 55 6101 2299',
        'GNP Seguros', 'GNP-884101', NOW() - INTERVAL '70 days'
    ),
    (
        p2_id, 'EXP-2026-0102',
        'Alejandro', 'Morales Vega', '1972-07-08', 'masculino',
        'MOVA720708HJC102', '+52 55 6102 3302', 'alejandro.morales@ejemplo.com',
        'Calle Amores 720, Col. Del Valle Centro', 'Ciudad de México', '03100',
        'Director de Operaciones', 'A+',
        'Patricia Vega', 'Esposa', '+52 55 6102 3399',
        NULL, NULL, NOW() - INTERVAL '50 days'
    ),
    (
        p3_id, 'EXP-2026-0103',
        'Mateo', 'Delgado Soto', '2017-02-14', 'masculino',
        'DESM170214HNL103', '+52 55 6103 4403', 'sofia.soto.mama@ejemplo.com',
        'Av. Universidad 980, Col. Narvarte', 'Ciudad de México', '03020',
        'Estudiante (Primaria)', 'B+',
        'Sofía Soto', 'Madre / Tutor legal', '+52 55 6103 4403',
        'AXA Seguros', 'AXA-559103', NOW() - INTERVAL '85 days'
    )
    ON CONFLICT (numero_expediente) DO NOTHING;

    -- =========================================================================
    -- 5. HISTORIALES CLÍNICOS (con banderas sistémicas y signos vitales)
    -- =========================================================================
    INSERT INTO historiales_clinicos (
        id, paciente_id, motivo_consulta_inicial, antecedentes_medicos,
        antecedentes_familiares, antecedentes_odontologicos, medicamentos_actuales,
        es_diabetico, es_hipertenso, tiene_cardiopatia, tiene_problemas_coagulacion,
        esta_embarazada, fuma, consume_alcohol,
        frecuencia_cepillado_diario, usa_hilo_dental, ultima_visita_dental,
        atencion_urgencia, signos_vitales_iniciales,
        alerta_medica, observaciones_generales, actualizado_por
    ) VALUES
    (
        '31000000-0000-0000-0000-000000000101', p1_id,
        'Sensibilidad al frío en molares superiores y solicitud de limpieza.',
        'Sin enfermedades crónicas.',
        'Madre con hipertensión arterial.',
        'Sellantes en juventud, sin extracciones complejas.',
        'Ninguno.',
        FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE,
        3, TRUE, CURRENT_DATE - 240,
        FALSE, '{"peso":"58 kg","presion_arterial":"116/74","frecuencia_cardiaca":"70","saturacion_oxigeno":"99"}'::JSONB,
        'ALERGIA MODERADA A IBUPROFENO (AINEs). Preferir Paracetamol.',
        'Excelente adherencia a citas y técnica de higiene.', v_doc1
    ),
    (
        '31000000-0000-0000-0000-000000000102', p2_id,
        'Dolor intenso en molar inferior izquierdo (pieza 36) al masticar.',
        'Hipertensión arterial y Diabetes tipo 2 controladas con tratamiento médico.',
        'Padre diabético, madre hipertensa.',
        'Corona previa en pieza 46, ausencia de pieza 18.',
        'Losartán 50 mg c/24h, Metformina 850 mg c/12h.',
        TRUE, TRUE, FALSE, FALSE, FALSE, TRUE, TRUE,
        2, FALSE, CURRENT_DATE - 500,
        TRUE, '{"peso":"84 kg","presion_arterial":"134/84","frecuencia_cardiaca":"78","saturacion_oxigeno":"97"}'::JSONB,
        'ALERGIA SEVERA A PENICILINA + Diabetes/Hipertensión controladas. Monitorear PA.',
        'Requiere control periodontal y cesación tabáquica.', v_doc2
    ),
    (
        '31000000-0000-0000-0000-000000000103', p3_id,
        'Revisión preventiva infantil y mancha oscura en molar temporal 55.',
        'Sano, esquema de vacunación completo.',
        'Sin antecedentes heredofamiliares relevantes.',
        'Segunda visita odontológica. Buena cooperación en sillón.',
        'Ninguno.',
        FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE,
        2, FALSE, CURRENT_DATE - 300,
        FALSE, '{"peso":"29 kg","presion_arterial":"100/65","frecuencia_cardiaca":"88","saturacion_oxigeno":"99"}'::JSONB,
        'ALERGIA LEVE A LÁTEX. Utilizar guantes de nitrilo.',
        'Dentición mixta en evolución favorable; reforzar cepillado nocturno asistido.', v_doc1
    )
    ON CONFLICT (paciente_id) DO NOTHING;

    -- =========================================================================
    -- 6. ALERGIAS ACTIVAS
    -- =========================================================================
    INSERT INTO alergias_paciente (id, paciente_id, tipo, sustancia, reaccion, severidad, activa, registrado_por)
    VALUES
        ('41000000-0000-0000-0000-000000000101', p1_id, 'medicamento', 'Ibuprofeno (AINEs)', 'Rash cutáneo y prurito leve.', 'moderada', TRUE, v_doc1),
        ('41000000-0000-0000-0000-000000000102', p2_id, 'medicamento', 'Penicilina', 'Urticaria generalizada y broncoespasmo.', 'severa', TRUE, v_doc2),
        ('41000000-0000-0000-0000-000000000103', p3_id, 'latex', 'Látex natural', 'Enrojecimiento perioral de contacto.', 'leve', TRUE, v_doc1)
    ON CONFLICT (id) DO NOTHING;

    -- =========================================================================
    -- 7. CITAS (previas completadas, cancelada, no asistió y próximas)
    -- =========================================================================
    INSERT INTO citas (
        id, paciente_id, odontologo_id, fecha_hora_inicio, fecha_hora_fin,
        motivo, estado, consultorio_sala, es_primera_vez, origen, creado_por
    ) VALUES
        -- Camila (EXP-2026-0101)
        (c1_1, p1_id, v_doc1, NOW() - INTERVAL '65 days' + INTERVAL '1 hour', NOW() - INTERVAL '65 days' + INTERVAL '2 hours',
         'Valoración inicial, profilaxis y diagnóstico pieza 16', 'completada', 'Sillón 1', TRUE, 'interno', v_recep),
        (c1_2, p1_id, v_doc1, NOW() - INTERVAL '20 days' + INTERVAL '2 hours', NOW() - INTERVAL '20 days' + INTERVAL '3 hours',
         'Restauración con resina pieza 16 y control gingival', 'completada', 'Sillón 1', FALSE, 'interno', v_recep),
        (c1_3, p1_id, v_doc1, NOW() + INTERVAL '5 days' + INTERVAL '1 hour', NOW() + INTERVAL '5 days' + INTERVAL '2 hours',
         'Restauración con resina estética pieza 26', 'confirmada', 'Sillón 1', FALSE, 'publico', v_recep),

        -- Alejandro (EXP-2026-0102)
        (c2_1, p2_id, v_doc2, NOW() - INTERVAL '45 days' + INTERVAL '3 hours', NOW() - INTERVAL '45 days' + INTERVAL '4 hours 30 minutes',
         'Urgencia dental: apertura endodóntica pieza 36', 'completada', 'Sillón 2', TRUE, 'interno', v_recep),
        (c2_2, p2_id, v_doc2, NOW() - INTERVAL '30 days' + INTERVAL '3 hours', NOW() - INTERVAL '30 days' + INTERVAL '4 hours',
         'Control intermedio de conductos (reagendada por paciente)', 'cancelada', 'Sillón 2', FALSE, 'interno', v_recep),
        (c2_3, p2_id, v_doc2, NOW() - INTERVAL '10 days' + INTERVAL '3 hours', NOW() - INTERVAL '10 days' + INTERVAL '4 hours 30 minutes',
         'Obturación definitiva de conductos pieza 36 y tallado corona', 'completada', 'Sillón 2', FALSE, 'interno', v_recep),
        (c2_4, p2_id, v_doc2, NOW() + INTERVAL '7 days' + INTERVAL '3 hours', NOW() + INTERVAL '7 days' + INTERVAL '4 hours',
         'Prueba y cementación de corona de zirconio pieza 36', 'programada', 'Sillón 2', FALSE, 'interno', v_recep),

        -- Mateo (EXP-2026-0103)
        (c3_1, p3_id, v_doc1, NOW() - INTERVAL '80 days' + INTERVAL '4 hours', NOW() - INTERVAL '80 days' + INTERVAL '5 hours',
         'Valoración pediátrica y profilaxis inicial', 'completada', 'Sillón 3 - Ortodoncia', TRUE, 'publico', v_recep),
        (c3_2, p3_id, v_doc1, NOW() - INTERVAL '50 days' + INTERVAL '4 hours', NOW() - INTERVAL '50 days' + INTERVAL '5 hours',
         'Aplicación de resina pieza 55 (inasistencia)', 'no_asistio', 'Sillón 3 - Ortodoncia', FALSE, 'interno', v_recep),
        (c3_3, p3_id, v_doc1, NOW() - INTERVAL '15 days' + INTERVAL '4 hours', NOW() - INTERVAL '15 days' + INTERVAL '5 hours',
         'Resina en pieza 55 y sellantes preventivos en primeros molares', 'completada', 'Sillón 3 - Ortodoncia', FALSE, 'publico', v_recep)
    ON CONFLICT (id) DO NOTHING;

    -- =========================================================================
    -- 8. CONSULTAS DE EVOLUCIÓN (con códigos CIE-10 reales y signos vitales)
    -- =========================================================================
    INSERT INTO consultas_evolucion (
        id, paciente_id, cita_id, odontologo_id, fecha_consulta,
        motivo_consulta, signos_vitales, exploracion_clinica,
        diagnostico, codigo_cie10, procedimiento_realizado, piezas_dentales,
        indicaciones_postoperatorias
    ) VALUES
        (con1_1, p1_id, c1_1, v_doc1, NOW() - INTERVAL '65 days' + INTERVAL '1 hour 15 minutes',
         'Sensibilidad al frío en molares superiores',
         '{"presion_arterial":"116/74","frecuencia_cardiaca":"70","saturacion_oxigeno":"99","peso":"58 kg"}'::JSONB,
         'Lesión cariosa cavitada oclusal-mesial en 16 y oclusal incipiente en 26. Encía marginal con ligero eritema.',
         'Caries de la dentina en piezas 16 y 26', 'K02.1',
         'Profilaxis dental con ultrasonido y diagnóstico radiográfico', '16, 26',
         'Mantener cepillado suave 3 veces al día y evitar bebidas muy frías hasta restauración.'),
        (con1_2, p1_id, c1_2, v_doc1, NOW() - INTERVAL '20 days' + INTERVAL '2 hour 15 minutes',
         'Restauración pieza 16 y revisión de encías',
         '{"presion_arterial":"118/76","frecuencia_cardiaca":"72","saturacion_oxigeno":"99","peso":"58 kg"}'::JSONB,
         'Aislamiento absoluto pieza 16, remoción total de tejido carioso, restauración con resina compuesta tono A2.',
         'Gingivitis crónica leve y rehabilitación operatoria pieza 16', 'K05.1',
         'Resina compuesta estética pieza 16', '16',
         'Evitar pigmentos oscuros 24 horas y usar enjuague de clorhexidina 7 días.'),

        (con2_1, p2_id, c2_1, v_doc2, NOW() - INTERVAL '45 days' + INTERVAL '3 hour 15 minutes',
         'Dolor agudo pulsátil nocturno en pieza 36',
         '{"presion_arterial":"134/84","frecuencia_cardiaca":"78","saturacion_oxigeno":"97","peso":"84 kg"}'::JSONB,
         'Caries profunda en 36 con exposición pulpar; dolor intenso a la percusión vertical. Pieza 48 semi-impactada.',
         'Pulpitis irreversible sintomática en pieza 36', 'K04.0',
         'Radiografía periapical + apertura cameral y pulpectomía de urgencia', '36, 48',
         'Tomar antibiótico y analgésico indicados; evitar masticar del lado izquierdo.'),
        (con2_2, p2_id, c2_3, v_doc2, NOW() - INTERVAL '10 days' + INTERVAL '3 hour 15 minutes',
         'Conclusión de tratamiento de conductos pieza 36',
         '{"presion_arterial":"130/82","frecuencia_cardiaca":"75","saturacion_oxigeno":"98","peso":"83 kg"}'::JSONB,
         'Conductos mesiales y distal asintomáticos, obturación termoplástica sellada y reconstrucción de muñón.',
         'Periodontitis apical crónica resuelta en pieza 36', 'K04.5',
         'Endodoncia multirradicular completada y toma de impresión para corona', '36',
         'Dieta blanda 48 horas; acudir a prueba de corona en próxima cita.'),

        (con3_1, p3_id, c3_1, v_doc1, NOW() - INTERVAL '80 days' + INTERVAL '4 hour 15 minutes',
         'Revisión semestral infantil',
         '{"presion_arterial":"100/65","frecuencia_cardiaca":"88","saturacion_oxigeno":"99","peso":"29 kg"}'::JSONB,
         'Dentición mixta con primeros molares permanentes erupcionados; caries incipiente oclusal en 55.',
         'Caries limitada al esmalte en pieza 55', 'K02.0',
         'Valoración pediátrica y profilaxis dental', '55, 16, 26',
         'Supervisar cepillado nocturno con pasta fluorada 1000 ppm.'),
        (con3_2, p3_id, c3_3, v_doc1, NOW() - INTERVAL '15 days' + INTERVAL '4 hour 15 minutes',
         'Restauración pieza 55 y sellantes preventivos',
         '{"presion_arterial":"102/64","frecuencia_cardiaca":"86","saturacion_oxigeno":"99","peso":"30 kg"}'::JSONB,
         'Restauración conservadora con resina en 55 y colocación de sellantes de fosetas y fisuras en 16, 26, 36 y 46.',
         'Alteraciones en la erupción dentaria (control preventivo mixto)', 'K00.6',
         'Resina estética pieza 55 y sellantes preventivos', '55, 16, 26, 36, 46',
         'Evitar alimentos pegajosos hoy; control preventivo en 6 meses.')
    ON CONFLICT (id) DO NOTHING;

    -- =========================================================================
    -- 9. ODONTOGRAMAS GUARDADOS + HISTORIAL POR CONSULTA
    -- =========================================================================
    SELECT to_regclass('public.odontogramas') IS NOT NULL INTO v_has_odonto;
    IF v_has_odonto THEN
        INSERT INTO odontogramas (paciente_id, tipo_denticion, piezas, observaciones, actualizado_por, actualizado_en)
        VALUES
        (
            p1_id, 'adulto',
            '{
              "16": {"estado":"normal","superficies":{"center":"obturacion","right":"obturacion"},"nota":"Resina A2 colocada y pulida."},
              "26": {"estado":"normal","superficies":{"center":"caries"},"nota":"Pendiente restauración en próxima cita."},
              "14": {"estado":"normal","superficies":{"center":"sellante"},"nota":"Sellante preventivo íntegro."},
              "38": {"estado":"ausente","superficies":{},"nota":"Extracción previa hace 4 años."}
            }'::JSONB,
            'Control post-restauración pieza 16; pendiente resina en pieza 26.', v_doc1, NOW() - INTERVAL '20 days'
        ),
        (
            p2_id, 'adulto',
            '{
              "36": {"estado":"endodoncia","superficies":{"center":"obturacion"},"nota":"Endodoncia concluida; en espera de corona de zirconio."},
              "46": {"estado":"corona","superficies":{},"nota":"Corona metal-porcelana previa en buen estado."},
              "48": {"estado":"extraccion_indicada","superficies":{"center":"caries"},"nota":"Tercer molar semi-impactado con caries."},
              "24": {"estado":"normal","superficies":{"right":"fractura"},"nota":"Fractura leve en cúspide distal, vigilar."},
              "18": {"estado":"ausente","superficies":{},"nota":"Ausencia quirúrgica previa."}
            }'::JSONB,
            'Endodoncia pieza 36 terminada. Programar exodoncia de pieza 48 tras rehabilitación.', v_doc2, NOW() - INTERVAL '10 days'
        ),
        (
            p3_id, 'mixta',
            '{
              "55": {"estado":"normal","superficies":{"center":"obturacion"},"nota":"Resina pediátrica colocada sin molestias."},
              "65": {"estado":"normal","superficies":{"center":"caries"},"nota":"Lesión incipiente en vigilancia y remineralización."},
              "16": {"estado":"normal","superficies":{"center":"sellante"},"nota":"Sellante preventivo."},
              "26": {"estado":"normal","superficies":{"center":"sellante"},"nota":"Sellante preventivo."},
              "36": {"estado":"normal","superficies":{"center":"sellante"},"nota":"Sellante preventivo."},
              "46": {"estado":"normal","superficies":{"center":"sellante"},"nota":"Sellante preventivo."}
            }'::JSONB,
            'Dentición mixta saludable con sellantes en los 4 primeros molares permanentes.', v_doc1, NOW() - INTERVAL '15 days'
        )
        ON CONFLICT (paciente_id) DO UPDATE SET
            tipo_denticion = EXCLUDED.tipo_denticion,
            piezas = EXCLUDED.piezas,
            observaciones = EXCLUDED.observaciones,
            actualizado_por = EXCLUDED.actualizado_por,
            actualizado_en = EXCLUDED.actualizado_en;
    END IF;

    SELECT to_regclass('public.odontograma_historial') IS NOT NULL INTO v_has_ohis;
    IF v_has_ohis THEN
        INSERT INTO odontograma_historial (id, paciente_id, consulta_id, cita_id, tipo_denticion, piezas, observaciones, motivo_consulta, registrado_por, creado_en)
        VALUES
        (
            'd1000000-0000-0000-0000-000000000101', p1_id, con1_1, c1_1, 'adulto',
            '{
              "16": {"estado":"normal","superficies":{"center":"caries","right":"caries"},"nota":"Caries ocluso-mesial detectada."},
              "26": {"estado":"normal","superficies":{"center":"caries"},"nota":"Caries oclusal."},
              "14": {"estado":"normal","superficies":{"center":"sellante"},"nota":""},
              "38": {"estado":"ausente","superficies":{},"nota":""}
            }'::JSONB,
            'Odontograma diagnóstico inicial.', 'Sensibilidad al frío en molares superiores', v_doc1, NOW() - INTERVAL '65 days'
        ),
        (
            'd1000000-0000-0000-0000-000000000102', p1_id, con1_2, c1_2, 'adulto',
            '{
              "16": {"estado":"normal","superficies":{"center":"obturacion","right":"obturacion"},"nota":"Resina A2 colocada y pulida."},
              "26": {"estado":"normal","superficies":{"center":"caries"},"nota":"Pendiente restauración en próxima cita."},
              "14": {"estado":"normal","superficies":{"center":"sellante"},"nota":"Sellante preventivo íntegro."},
              "38": {"estado":"ausente","superficies":{},"nota":"Extracción previa hace 4 años."}
            }'::JSONB,
            'Actualización tras restauración de pieza 16.', 'Restauración pieza 16', v_doc1, NOW() - INTERVAL '20 days'
        ),
        (
            'd1000000-0000-0000-0000-000000000201', p2_id, con2_1, c2_1, 'adulto',
            '{
              "36": {"estado":"normal","superficies":{"center":"caries","left":"caries"},"nota":"Caries profunda con pulpitis."},
              "46": {"estado":"corona","superficies":{},"nota":""},
              "48": {"estado":"extraccion_indicada","superficies":{"center":"caries"},"nota":""},
              "18": {"estado":"ausente","superficies":{},"nota":""}
            }'::JSONB,
            'Evaluación de urgencia.', 'Dolor agudo pieza 36', v_doc2, NOW() - INTERVAL '45 days'
        ),
        (
            'd1000000-0000-0000-0000-000000000301', p3_id, con3_2, c3_3, 'mixta',
            '{
              "55": {"estado":"normal","superficies":{"center":"obturacion"},"nota":"Resina pediátrica colocada."},
              "65": {"estado":"normal","superficies":{"center":"caries"},"nota":"Vigilancia."},
              "16": {"estado":"normal","superficies":{"center":"sellante"},"nota":""},
              "26": {"estado":"normal","superficies":{"center":"sellante"},"nota":""},
              "36": {"estado":"normal","superficies":{"center":"sellante"},"nota":""},
              "46": {"estado":"normal","superficies":{"center":"sellante"},"nota":""}
            }'::JSONB,
            'Control pediátrico con sellantes.', 'Restauración pieza 55 y sellantes', v_doc1, NOW() - INTERVAL '15 days'
        )
        ON CONFLICT (id) DO NOTHING;
    END IF;

    -- =========================================================================
    -- 10. PLANES DE TRATAMIENTO, ÍTEMS Y PRESUPUESTOS
    -- =========================================================================
    INSERT INTO planes_tratamiento (id, folio, paciente_id, odontologo_id, nombre, descripcion, estado, fecha_inicio, creado_en)
    VALUES
        (pl1_id, 'PT-2026-0101', p1_id, v_doc1, 'Rehabilitación Operatoria y Preventiva', 'Profilaxis y restauraciones estéticas en piezas 16 y 26.', 'en_progreso', (CURRENT_DATE - 65), NOW() - INTERVAL '65 days'),
        (pl2_id, 'PT-2026-0102', p2_id, v_doc2, 'Endodoncia y Corona Zirconio Pieza 36', 'Tratamiento de conductos multirradicular y rehabilitación coronaria.', 'en_progreso', (CURRENT_DATE - 45), NOW() - INTERVAL '45 days'),
        (pl3_id, 'PT-2026-0103', p3_id, v_doc1, 'Plan Preventivo y Operatoria Infantil', 'Valoración, profilaxis y restauración pieza temporal 55.', 'completado', (CURRENT_DATE - 80), NOW() - INTERVAL '80 days')
    ON CONFLICT (folio) DO NOTHING;

    INSERT INTO plan_tratamiento_items (
        id, plan_id, tratamiento_id, consulta_id, pieza_dental, cantidad,
        precio_unitario, descuento_porcentaje, orden, estado, fecha_realizacion, creado_en
    ) VALUES
        -- Camila (Subtotal: 950 + 1200 + 1200 = 3350)
        ('82000000-0000-0000-0000-000000000101', pl1_id, v_trat_prev, con1_1, NULL, 1, 950.00, 0, 1, 'completado', CURRENT_DATE - 65, NOW() - INTERVAL '65 days'),
        ('82000000-0000-0000-0000-000000000102', pl1_id, v_trat_rest, con1_2, '16', 1, 1200.00, 0, 2, 'completado', CURRENT_DATE - 20, NOW() - INTERVAL '65 days'),
        ('82000000-0000-0000-0000-000000000103', pl1_id, v_trat_rest, NULL,   '26', 1, 1200.00, 0, 3, 'pendiente',  NULL,              NOW() - INTERVAL '65 days'),

        -- Alejandro (Subtotal: 250 + 4800 + 6500 = 11550)
        ('82000000-0000-0000-0000-000000000201', pl2_id, v_trat_imag, con2_1, '36', 1, 250.00,  0, 1, 'completado',  CURRENT_DATE - 45, NOW() - INTERVAL '45 days'),
        ('82000000-0000-0000-0000-000000000202', pl2_id, v_trat_endo, con2_2, '36', 1, 4800.00, 0, 2, 'completado',  CURRENT_DATE - 10, NOW() - INTERVAL '45 days'),
        ('82000000-0000-0000-0000-000000000203', pl2_id, v_trat_prot, NULL,   '36', 1, 6500.00, 0, 3, 'en_progreso', NULL,              NOW() - INTERVAL '45 days'),

        -- Mateo (Subtotal: 600 + 950 + 1200 = 2750)
        ('82000000-0000-0000-0000-000000000301', pl3_id, v_trat_diag, con3_1, NULL, 1, 600.00,  0, 1, 'completado', CURRENT_DATE - 80, NOW() - INTERVAL '80 days'),
        ('82000000-0000-0000-0000-000000000302', pl3_id, v_trat_prev, con3_1, NULL, 1, 950.00,  0, 2, 'completado', CURRENT_DATE - 80, NOW() - INTERVAL '80 days'),
        ('82000000-0000-0000-0000-000000000303', pl3_id, v_trat_rest, con3_2, '55', 1, 1200.00, 0, 3, 'completado', CURRENT_DATE - 15, NOW() - INTERVAL '80 days')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO presupuestos (
        id, folio, plan_id, paciente_id, emitido_por, estado,
        fecha_emision, fecha_vigencia, subtotal, descuento_adicional, impuesto, condiciones_pago, aprobado_en
    ) VALUES
        (pr1_id, 'PRES-2026-0101', pl1_id, p1_id, v_doc1, 'aprobado', CURRENT_DATE - 65, CURRENT_DATE + 30, 3350.00, 0.00, 0.00, 'Pago por cita realizada.', NOW() - INTERVAL '65 days'),
        (pr2_id, 'PRES-2026-0102', pl2_id, p2_id, v_doc2, 'aprobado', CURRENT_DATE - 45, CURRENT_DATE + 45, 11550.00, 550.00, 0.00, '50% al inicio y saldo al cementar corona.', NOW() - INTERVAL '45 days'),
        (pr3_id, 'PRES-2026-0103', pl3_id, p3_id, v_doc1, 'aprobado', CURRENT_DATE - 80, CURRENT_DATE + 30, 2750.00, 0.00, 0.00, 'Liquidado en dos exhibiciones.', NOW() - INTERVAL '80 days')
    ON CONFLICT (folio) DO NOTHING;

    -- =========================================================================
    -- 11. PAGOS REALIZADOS (distribuidos en los últimos 3 meses y varios métodos)
    -- =========================================================================
    INSERT INTO pagos (
        id, folio_recibo, paciente_id, presupuesto_id, cita_id,
        monto, metodo_pago, estado, fecha_pago, referencia_transaccion,
        concepto, registrado_por
    ) VALUES
        -- Camila: Total 3350, Pagado 2150 -> Saldo pendiente 1200
        ('a1000000-0000-0000-0000-000000000101', 'PAG-2026-0101', p1_id, pr1_id, c1_1,
         950.00, 'tarjeta_debito', 'completado', NOW() - INTERVAL '65 days' + INTERVAL '2 hours',
         'TD-661201', 'Profilaxis dental con ultrasonido (PRES-2026-0101)', v_recep),
        ('a1000000-0000-0000-0000-000000000102', 'PAG-2026-0102', p1_id, pr1_id, c1_2,
         1200.00, 'transferencia', 'completado', NOW() - INTERVAL '20 days' + INTERVAL '3 hours',
         'SPEI-101-2026', 'Resina compuesta estética pieza 16 (PRES-2026-0101)', v_recep),

        -- Alejandro: Total 11000 (11550 - 550 desc), Pagado 7300 -> Saldo pendiente 3700
        ('a1000000-0000-0000-0000-000000000201', 'PAG-2026-0103', p2_id, pr2_id, c2_1,
         2500.00, 'efectivo', 'completado', NOW() - INTERVAL '45 days' + INTERVAL '4 hours 30 minutes',
         'EFEC-201', 'Anticipo urgencia y endodoncia pieza 36 (PRES-2026-0102)', v_recep),
        ('a1000000-0000-0000-0000-000000000202', 'PAG-2026-0104', p2_id, pr2_id, c2_3,
         4800.00, 'tarjeta_credito', 'completado', NOW() - INTERVAL '10 days' + INTERVAL '4 hours 30 minutes',
         'TC-994202', 'Liquidación endodoncia y anticipo corona zirconio (PRES-2026-0102)', v_recep),

        -- Mateo: Total 2750, Pagado 2750 -> 100% Liquidado
        ('a1000000-0000-0000-0000-000000000301', 'PAG-2026-0105', p3_id, pr3_id, c3_1,
         1550.00, 'transferencia', 'completado', NOW() - INTERVAL '80 days' + INTERVAL '5 hours',
         'SPEI-301-2026', 'Valoración pediátrica y profilaxis (PRES-2026-0103)', v_recep),
        ('a1000000-0000-0000-0000-000000000302', 'PAG-2026-0106', p3_id, pr3_id, c3_3,
         1200.00, 'efectivo', 'completado', NOW() - INTERVAL '15 days' + INTERVAL '5 hours',
         'EFEC-302', 'Resina pieza 55 y sellantes preventivos (PRES-2026-0103)', v_recep)
    ON CONFLICT (folio_recibo) DO NOTHING;

    -- =========================================================================
    -- 12. RECETAS MÉDICAS COMPLETAS (4 SECCIONES) Y MEDICAMENTOS
    -- =========================================================================
    INSERT INTO recetas_medicas (
        id, folio, paciente_id, consulta_id, odontologo_id, fecha_emision,
        diagnostico_resumen, vigencia_dias,
        doctor_institucion_educativa, doctor_profesion, doctor_fecha_expedicion_cedula,
        domicilio_establecimiento, doctor_firma,
        paciente_edad, paciente_peso,
        instrucciones_administracion, advertencias_relevantes,
        indicaciones_alimentos, indicaciones_adicionales,
        recomendacion_postoperatoria, recomendacion_general, indicaciones_generales
    ) VALUES
    (
        rx1_id, 'REC-2026-0101', p1_id, con1_2, v_doc1, NOW() - INTERVAL '20 days' + INTERVAL '2 hours 40 minutes',
        'K05.1 Gingivitis crónica leve / Post-restauración pieza 16', 7,
        'Universidad Nacional Autónoma de México (UNAM)', 'Cirujano Dentista', '2016-06-15',
        'Av. Reforma #123, Col. Juárez, CDMX', 'Dra. Laura Mendoza Ríos',
        31, '58 kg',
        'Realizar enjuague durante 30 segundos sin diluir después del cepillado.',
        'Evitar AINEs (Ibuprofeno) por alergia documentada.',
        'No ingerir alimentos ni bebidas durante 30 minutos posteriores al enjuague.',
        'Suspender el enjuague tras cumplir 7 días para evitar pigmentación dental.',
        'Evitar alimentos muy duros en el lado derecho durante las primeras 24 horas.',
        'Mantener técnica de cepillado suave y uso diario de hilo dental.',
        'Mantener técnica de cepillado suave y uso diario de hilo dental.'
    ),
    (
        rx2_id, 'REC-2026-0102', p2_id, con2_1, v_doc2, NOW() - INTERVAL '45 days' + INTERVAL '4 hours 10 minutes',
        'K04.0 Pulpitis irreversible sintomática pieza 36', 7,
        'Universidad Nacional Autónoma de México (UNAM)', 'Especialista en Endodoncia', '2014-09-20',
        'Av. Reforma #123, Col. Juárez, CDMX', 'Dr. Carlos Herrera Salas',
        54, '84 kg',
        'Tomar Clindamicina con un vaso completo de agua en posición erguida.',
        'NO suspender el antibiótico antes de los 7 días. Alergia severa a penicilina.',
        'Ingerir después de los alimentos para evitar irritación gástrica.',
        'No suspender Metformina ni Losartán habituales.',
        'No masticar sobre la pieza 36 mientras tenga curación provisional.',
        'Comunicarse de inmediato si presenta fiebre o aumento de volumen.',
        'Comunicarse de inmediato si presenta fiebre o aumento de volumen.'
    ),
    (
        rx3_id, 'REC-2026-0103', p3_id, con3_2, v_doc1, NOW() - INTERVAL '15 days' + INTERVAL '4 hours 45 minutes',
        'K00.6 Control pediátrico post-restauración pieza 55', 5,
        'Universidad Nacional Autónoma de México (UNAM)', 'Cirujano Dentista', '2016-06-15',
        'Av. Reforma #123, Col. Juárez, CDMX', 'Dra. Laura Mendoza Ríos',
        9, '30 kg',
        'Administrar únicamente si el menor refiere molestia leve tras pasar la anestesia.',
        'No exceder 4 tomas en 24 horas.',
        'Evitar morderse el labio o la mejilla mientras persista el efecto anestésico.',
        'Supervisión obligatoria por padre o tutor.',
        'Dieta blanda y tibia durante el resto del día.',
        'Cepillado asistido con pasta fluorada infantil 2 veces al día.',
        'Cepillado asistido con pasta fluorada infantil 2 veces al día.'
    )
    ON CONFLICT (folio) DO NOTHING;

    INSERT INTO receta_medicamentos (
        id, receta_id, medicamento, presentacion, dosis, frecuencia,
        duracion, via_administracion, indicaciones_especificas, orden
    ) VALUES
        ('b3000000-0000-0000-0000-000000000101', rx1_id, 'Paracetamol 500 mg', 'Tabletas', '1 tableta', 'Cada 8 horas (si hay molestia)', 'Durante 3 días', 'Oral', 'Alternativa segura sin AINEs.', 1),
        ('b3000000-0000-0000-0000-000000000102', rx1_id, 'Clorhexidina 0.12%', 'Enjuague bucal 250 ml', '15 ml sin diluir', 'Cada 12 horas', 'Durante 7 días', 'Tópica bucal', 'Enjuagar 30 segundos y escupir.', 2),
        ('b3000000-0000-0000-0000-000000000201', rx2_id, 'Clindamicina 300 mg', 'Cápsulas', '1 cápsula', 'Cada 8 horas', 'Durante 7 días', 'Oral', 'Con abundante agua; esquema libre de penicilina.', 1),
        ('b3000000-0000-0000-0000-000000000202', rx2_id, 'Ketorolaco 10 mg', 'Tabletas sublinguales', '1 tableta', 'Cada 8 horas', 'Durante 3 días', 'Sublingual', 'Solo en caso de dolor moderado.', 2),
        ('b3000000-0000-0000-0000-000000000301', rx3_id, 'Paracetamol pediátrico 100 mg/ml', 'Suspensión oral', '4.5 ml (450 mg)', 'Cada 8 horas si presenta molestia', 'Durante 2 días', 'Oral', 'Agitar antes de administrar.', 1)
    ON CONFLICT (id) DO NOTHING;

    -- =========================================================================
    -- 13. CONSENTIMIENTOS INFORMADOS (firmados y emitido)
    -- =========================================================================
    SELECT to_regclass('public.consentimientos_informados') IS NOT NULL INTO v_has_consent;
    IF v_has_consent THEN
        INSERT INTO consentimientos_informados (
            id, folio, paciente_id, consulta_id, odontologo_id,
            titulo_documento, procedimiento, diagnostico, tratamiento_descripcion, piezas_dentales,
            riesgos, beneficios, alternativas, cuidados, texto_final_resuelto,
            clinica_nombre, clinica_domicilio, doctor_nombre, doctor_profesion, doctor_cedula,
            paciente_nombre, paciente_edad, paciente_alergias,
            nombre_tutor_legal, parentesco_tutor, requiere_testigos,
            testigo_1_nombre, testigo_2_nombre, estado, fecha_emision
        ) VALUES
        (
            'e1000000-0000-0000-0000-000000000101', 'CI-2026-0101', p1_id, con1_2, v_doc1,
            'Consentimiento Informado para Operatoria Dental y Restauración con Resina', 'Operatoria',
            'K02.1 Caries de la dentina', 'Restauración con resina compuesta estética en pieza 16', '16',
            '• Sensibilidad térmica transitoria posterior al procedimiento.\n• Necesidad de ajuste oclusal o endodoncia si la caries compromete pulpa.',
            '• Eliminación del tejido cariado y recuperación estética/funcional de la pieza.',
            '• Incrustación cerámica o corona parcial.',
            '• Evitar pigmentos y alimentos duros las primeras 24 horas.',
            'Yo, Camila Fernández Ruiz, declaro que la Dra. Laura Mendoza Ríos me ha explicado claramente el procedimiento de restauración con resina en la pieza 16, sus beneficios, alternativas y posibles riesgos, otorgando mi consentimiento libre y voluntario.',
            'Apolonia · Clínica Dental', 'Av. Reforma #123, Col. Juárez, CDMX',
            'Dra. Laura Mendoza Ríos', 'Cirujano Dentista', 'CED-OD-884210',
            'Camila Fernández Ruiz', '31 años', 'Ibuprofeno (moderada)',
            NULL, NULL, TRUE, 'Diego Fernández', 'Sofía Vargas Luna', 'firmado', NOW() - INTERVAL '20 days'
        ),
        (
            'e1000000-0000-0000-0000-000000000102', 'CI-2026-0102', p2_id, con2_1, v_doc2,
            'Consentimiento Informado para Tratamiento de Endodoncia', 'Endodoncia',
            'K04.0 Pulpitis irreversible sintomática', 'Tratamiento de conductos multirradicular en pieza 36', '36',
            '• Dolor o inflamación postoperatoria temporal.\n• Fractura radicular o necesidad de retratamiento por anatomía compleja.\n• Requerimiento obligatorio de restauración definitiva (corona).',
            '• Conservación del órgano dental en boca y eliminación del dolor/infección.',
            '• Extracción dental y posterior colocación de implante o prótesis.',
            '• Tomar medicación indicada y evitar masticar sobre la pieza hasta colocar corona definitiva.',
            'Yo, Alejandro Morales Vega, autorizo al Dr. Carlos Herrera Salas para realizar el tratamiento de endodoncia en la pieza 36, comprendiendo los riesgos asociados a mi diagnóstico clínico y antecedentes médicos.',
            'Apolonia · Clínica Dental', 'Av. Reforma #123, Col. Juárez, CDMX',
            'Dr. Carlos Herrera Salas', 'Especialista en Endodoncia', 'CED-EN-992145',
            'Alejandro Morales Vega', '54 años', 'Penicilina (severa)',
            NULL, NULL, TRUE, 'Patricia Vega', 'Sofía Vargas Luna', 'firmado', NOW() - INTERVAL '45 days'
        ),
        (
            'e1000000-0000-0000-0000-000000000103', 'CI-2026-0103', p3_id, con3_2, v_doc1,
            'Consentimiento Informado de Odontopediatría (Restauración y Sellantes)', 'Preventivo',
            'K02.0 Caries limitada al esmalte', 'Restauración conservadora en pieza 55 y sellantes en 16, 26, 36 y 46', '55, 16, 26, 36, 46',
            '• Molestia leve transitoria por anestesia local.\n• Desprendimiento parcial de sellante que requiera retoque.',
            '• Protección contra caries en primeros molares permanentes y preservación de pieza temporal.',
            '• Remineralización con flúor y vigilancia clínica.',
            '• Evitar morderse el labio mientras dure la anestesia; dieta blanda hoy.',
            'Yo, Sofía Soto, en calidad de madre y tutor legal del menor Mateo Delgado Soto, autorizo la realización de la restauración en pieza 55 y sellantes preventivos tras recibir explicación clara de riesgos y beneficios.',
            'Apolonia · Clínica Dental', 'Av. Reforma #123, Col. Juárez, CDMX',
            'Dra. Laura Mendoza Ríos', 'Cirujano Dentista', 'CED-OD-884210',
            'Mateo Delgado Soto', '9 años', 'Látex natural (leve)',
            'Sofía Soto', 'Madre', TRUE, 'Luis Delgado', 'Sofía Vargas Luna', 'emitido', NOW() - INTERVAL '15 days'
        )
        ON CONFLICT (folio) DO NOTHING;
    END IF;

    -- =========================================================================
    -- 14. ARCHIVOS CLÍNICOS (6 FOTOS Y RADIOGRAFÍAS REALES EN DISCO)
    -- =========================================================================
    INSERT INTO archivos_clinicos (
        id, paciente_id, consulta_id, plan_id, tipo, titulo, descripcion,
        piezas_dentales, fecha_toma, nombre_archivo_original, ruta_almacenamiento,
        mime_type, tamano_bytes, checksum_sha256, subido_por
    ) VALUES
    (
        'c1000000-0000-0000-0000-000000000101', p1_id, con1_1, pl1_id,
        'fotografia_intraoral', 'Fotografía oclusal superior — Piezas 16 y 26',
        'Registro clínico intraoral previo a restauración con resina estética.',
        '16, 26', CURRENT_DATE - 65,
        'demo_camila_foto_oclusal_16_26.png',
        'C:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/backend/uploads/EXP-2026-0101/demo_camila_foto_oclusal_16_26.png',
        'image/png', 16218, '0448fa938f79e92df09709a6613e1cfd1a1923d26fbc18c300dac54d74934c08', v_doc1
    ),
    (
        'c1000000-0000-0000-0000-000000000102', p1_id, con1_1, pl1_id,
        'radiografia_periapical', 'Radiografía periapical diagnóstica — Pieza 16',
        'Lesión radiolúcida en dentina ocluso-mesial sin compromiso pulpar.',
        '16', CURRENT_DATE - 65,
        'demo_camila_rx_periapical_16.png',
        'C:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/backend/uploads/EXP-2026-0101/demo_camila_rx_periapical_16.png',
        'image/png', 12749, '2ec04c8492c791b1bfeabb4aa85562fbbf7f546654825f355c775bbaa835ef46', v_doc1
    ),
    (
        'c1000000-0000-0000-0000-000000000201', p2_id, con2_2, pl2_id,
        'radiografia_periapical', 'Radiografía de obturación endodóntica — Pieza 36',
        'Sellado apical satisfactorio en conductos mesiales y distal.',
        '36', CURRENT_DATE - 10,
        'demo_alejandro_rx_endo_36.png',
        'C:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/backend/uploads/EXP-2026-0102/demo_alejandro_rx_endo_36.png',
        'image/png', 13647, 'f4ae6e9caf75dbff7e432681c4088e7559b2e31b4443c06a49a836ec389980ad', v_doc2
    ),
    (
        'c1000000-0000-0000-0000-000000000202', p2_id, con2_1, pl2_id,
        'radiografia_panoramica', 'Ortopantomografía diagnóstica general',
        'Evaluación panorámica: pieza 36 en endodoncia, corona en 46, tercer molar 48 semi-impactado.',
        '36, 46, 48', CURRENT_DATE - 45,
        'demo_alejandro_rx_panoramica.png',
        'C:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/backend/uploads/EXP-2026-0102/demo_alejandro_rx_panoramica.png',
        'image/png', 15338, '67b6154b40b2900d59d7536c10202f4c3b05bcd5accae1db5f8a16f047998580', v_doc2
    ),
    (
        'c1000000-0000-0000-0000-000000000301', p3_id, con3_2, pl3_id,
        'fotografia_intraoral', 'Fotografía intraoral dentición mixta — Piezas 55 y 16',
        'Control fotográfico tras resina pediátrica en 55 y sellantes preventivos.',
        '55, 65, 16', CURRENT_DATE - 15,
        'demo_mateo_foto_mixta_55_16.png',
        'C:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/backend/uploads/EXP-2026-0103/demo_mateo_foto_mixta_55_16.png',
        'image/png', 16751, 'c768482bd22394fc9dd8864765b47e10372bf35c530cf3862e990b7abbfeab68', v_doc1
    ),
    (
        'c1000000-0000-0000-0000-000000000302', p3_id, con3_1, pl3_id,
        'radiografia_panoramica', 'Panorámica pediátrica — Control de erupción',
        'Presencia de gérmenes permanentes en evolución adecuada para edad de 9 años.',
        '55, 16, 26', CURRENT_DATE - 80,
        'demo_mateo_rx_panoramica_ped.png',
        'C:/Users/Ron/OneDrive/Documents/projects/muluctech/consultorio/backend/uploads/EXP-2026-0103/demo_mateo_rx_panoramica_ped.png',
        'image/png', 15209, 'b12248094935bfd21cc454488ceaafa297bdff8fc161474a756fa4a2c7a80d75', v_doc1
    )
    ON CONFLICT (id) DO NOTHING;

END $$;

COMMIT;
