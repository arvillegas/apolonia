-- =============================================================================
-- Datos de Prueba (Seed): Consultorio Dental
-- Ejecutar después de database/schema.sql
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. PERSONAL DEL CONSULTORIO
-- -----------------------------------------------------------------------------
INSERT INTO personal (id, nombre, apellidos, rol, especialidad, cedula_profesional, telefono, email)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'Laura', 'Mendoza Ríos', 'odontologo', 'Odontología General', 'CED-OD-884210', '+52 55 4100 1001', 'dra.mendoza@consultorio.local'),
    ('10000000-0000-0000-0000-000000000002', 'Carlos', 'Herrera Salas', 'especialista', 'Endodoncia', 'CED-EN-992145', '+52 55 4100 1002', 'dr.herrera@consultorio.local'),
    ('10000000-0000-0000-0000-000000000003', 'Sofía', 'Vargas Luna', 'recepcionista', NULL, NULL, '+52 55 4100 1003', 'recepcion@consultorio.local'),
    ('10000000-0000-0000-0000-000000000004', 'Administrador', 'Muluc Clinic', 'administrador', 'Dirección Clínica', NULL, '+52 55 4100 1000', 'admin@consultorio.local');

-- Usuarios del sistema (Contraseña de prueba para todos: Muluc2026!)
INSERT INTO usuarios_sistema (personal_id, username, password_hash, activo, debe_cambiar_password)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'dra.mendoza', crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE),
    ('10000000-0000-0000-0000-000000000002', 'dr.herrera',  crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE),
    ('10000000-0000-0000-0000-000000000003', 'recepcion',   crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE),
    ('10000000-0000-0000-0000-000000000004', 'admin',       crypt('Muluc2026!', gen_salt('bf', 10)), TRUE, FALSE);

-- -----------------------------------------------------------------------------
-- 2. PACIENTES
-- -----------------------------------------------------------------------------
INSERT INTO pacientes (
    id, numero_expediente, nombre, apellidos, fecha_nacimiento, sexo,
    documento_identidad, telefono_principal, email, direccion, ciudad, codigo_postal,
    ocupacion, grupo_sanguineo,
    contacto_emergencia_nombre, contacto_emergencia_relacion, contacto_emergencia_telefono,
    aseguradora, numero_poliza
)
VALUES
    (
        '20000000-0000-0000-0000-000000000001', 'EXP-2026-0001',
        'Mariana', 'Gómez Castillo', '1991-05-14', 'femenino',
        'GOCM910514HDF01', '+52 55 5123 4501', 'mariana.gomez@example.com',
        'Av. Reforma 240, Depto 4B', 'Ciudad de México', '06600',
        'Diseñadora Gráfica', 'O+',
        'Jorge Gómez', 'Hermano', '+52 55 5123 4599',
        'DentalCare Plus', 'DCP-77412'
    ),
    (
        '20000000-0000-0000-0000-000000000002', 'EXP-2026-0002',
        'Roberto', 'Navarro Peña', '1974-11-02', 'masculino',
        'NAPR741102HJC02', '+52 55 5234 8810', 'roberto.navarro@example.com',
        'Calle Roble 88, Col. Del Valle', 'Ciudad de México', '03100',
        'Contador Público', 'A+',
        'Elena Peña', 'Esposa', '+52 55 5234 8811',
        NULL, NULL
    ),
    (
        '20000000-0000-0000-0000-000000000003', 'EXP-2026-0003',
        'Valeria', 'Torres Aguilar', '1998-08-23', 'femenino',
        'TOAV980823MNL03', '+52 55 5345 9021', 'valeria.torres@example.com',
        'Calle Pino 15, Col. Narvarte', 'Ciudad de México', '03020',
        'Ingeniera de Software', 'B+',
        'Luis Torres', 'Padre', '+52 55 5345 9000',
        'Seguros Salud Integral', 'SSI-44109'
    );

-- -----------------------------------------------------------------------------
-- 3. HISTORIALES CLÍNICOS
-- -----------------------------------------------------------------------------
INSERT INTO historiales_clinicos (
    id, paciente_id, motivo_consulta_inicial, antecedentes_medicos,
    antecedentes_familiares, antecedentes_odontologicos, medicamentos_actuales,
    es_diabetico, es_hipertenso, tiene_cardiopatia, tiene_problemas_coagulacion,
    esta_embarazada, fuma, consume_alcohol,
    frecuencia_cepillado_diario, usa_hilo_dental, ultima_visita_dental,
    alerta_medica, observaciones_generales, actualizado_por
)
VALUES
    (
        '30000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001',
        'Sensibilidad al frío en molar superior derecho y limpieza de rutina.',
        'Sin enfermedades sistémicas crónicas.',
        'Madre con hipertensión arterial.',
        'Ortodoncia completada hace 6 años. Dos resinas previas.',
        'Ninguno.',
        FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE,
        3, TRUE, '2025-11-10',
        'ALERGIA SEVERA A PENICILINA. Utilizar clindamicina o azitromicina si requiere antibiótico.',
        'Paciente colaboradora, excelente higiene oral.',
        '10000000-0000-0000-0000-000000000001'
    ),
    (
        '30000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000002',
        'Dolor pulsátil nocturno en primer molar inferior izquierdo.',
        'Diabetes Mellitus tipo 2 controlada (HbA1c 6.8%) e hipertensión controlada.',
        'Padre con diabetes tipo 2.',
        'Extracción de terceros molares hace 15 años.',
        'Metformina 850 mg c/12h, Losartán 50 mg c/24h.',
        TRUE, TRUE, FALSE, FALSE, FALSE, TRUE, FALSE,
        2, FALSE, '2023-06-18',
        'Paciente diabético e hipertenso controlado. Verificar glucosa y presión arterial antes de procedimientos invasivos. Usar anestesia sin vasoconstrictor si PA > 140/90.',
        'Recomendar técnica de cepillado Bass modificada y uso de hilo dental.',
        '10000000-0000-0000-0000-000000000002'
    ),
    (
        '30000000-0000-0000-0000-000000000003',
        '20000000-0000-0000-0000-000000000003',
        'Revisión general preventiva y sangrado leve de encías.',
        'Embarazo de 18 semanas (segundo trimestre), control prenatal normal.',
        'Sin antecedentes relevantes.',
        'Limpiezas anuales regulares.',
        'Ácido fólico y multivitamínico prenatal.',
        FALSE, FALSE, FALSE, FALSE, TRUE, FALSE, FALSE,
        3, TRUE, '2026-01-20',
        'EMBARAZO (2do trimestre). Evitar radiografías innecesarias y AINEs; usar mandil plomado si es estrictamente indispensable.',
        'Gingivitis gestacional leve.',
        '10000000-0000-0000-0000-000000000001'
    );

-- -----------------------------------------------------------------------------
-- 4. ALERGIAS
-- -----------------------------------------------------------------------------
INSERT INTO alergias_paciente (id, paciente_id, tipo, sustancia, reaccion, severidad, activa, registrado_por)
VALUES
    (
        '40000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001',
        'medicamento', 'Penicilina y derivados',
        'Urticaria generalizada y edema facial.', 'severa', TRUE,
        '10000000-0000-0000-0000-000000000001'
    ),
    (
        '40000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000003',
        'latex', 'Guantes de látex',
        'Dermatitis de contacto perioral. Usar guantes de nitrilo.', 'moderada', TRUE,
        '10000000-0000-0000-0000-000000000001'
    );

-- -----------------------------------------------------------------------------
-- 5. CATÁLOGO DE TRATAMIENTOS
-- -----------------------------------------------------------------------------
INSERT INTO catalogo_tratamientos (id, codigo, nombre, categoria, descripcion, precio_base, duracion_estimada_min)
VALUES
    ('50000000-0000-0000-0000-000000000001', 'DIAG-001', 'Consulta de valoración y diagnóstico', 'Diagnóstico', 'Exploración intraoral/extraoral completa y plan de tratamiento.', 600.00, 30),
    ('50000000-0000-0000-0000-000000000002', 'PREV-001', 'Profilaxis dental con ultrasonido', 'Preventiva', 'Limpieza profunda, remoción de cálculo supragingival y pulido.', 950.00, 45),
    ('50000000-0000-0000-0000-000000000003', 'REST-001', 'Resina compuesta estética', 'Restauradora', 'Obturación fotopolimerizable de alta estética por pieza dental.', 1200.00, 45),
    ('50000000-0000-0000-0000-000000000004', 'ENDO-001', 'Endodoncia en molar (multirradicular)', 'Endodoncia', 'Tratamiento de conductos con instrumentación rotatoria y obturación termoplástica.', 4800.00, 90),
    ('50000000-0000-0000-0000-000000000005', 'PROT-001', 'Corona libre de metal (Zirconio)', 'Prótesis', 'Rehabilitación coronaria de alta resistencia y estética.', 6500.00, 60),
    ('50000000-0000-0000-0000-000000000006', 'IMAG-001', 'Radiografía periapical digital', 'Imagenología', 'Toma radiográfica digital intraoral por pieza.', 250.00, 15);

-- 5b. CATÁLOGO DE CONSULTORIOS
INSERT INTO catalogo_consultorios (codigo, nombre, ubicacion, equipamiento)
VALUES
    ('CONS-01', 'Sillón 1', 'Planta Baja - Cubículo A', 'Unidad dental completa, lámpara LED y cámara intraoral'),
    ('CONS-02', 'Sillón 2', 'Planta Baja - Cubículo B', 'Unidad de endodoncia con localizador apical y rayos X periapical'),
    ('CONS-03', 'Sillón 3 - Ortodoncia', 'Primer Piso - Cubículo C', 'Unidad ergonómica para ortodoncia y escáner intraoral'),
    ('CONS-04', 'Quirófano Dental', 'Primer Piso - Sala Estéril', 'Equipamiento quirúrgico para implantes y extracciones complejas');

-- 5b2. CATÁLOGO DE CLASIFICACIÓN DE MEDICAMENTOS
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

-- 5c. CATÁLOGO DE MEDICAMENTOS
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
    ('MED-006', 'Enjuague de Clorhexidina 0.12%', (SELECT id FROM catalogo_clasificacion_medicamentos WHERE codigo = 'CMED-ASE'), 'Gluconato de Clorhexidina', 'Solución bucal 250 ml', '15 ml sin diluir', 'Cada 12 horas', 'Durante 10 días', 'Tópica bucal', 'Realizar colutorio por 30 segundos después del cepillado; no enjuagar con agua.');

-- 5d. CATÁLOGO DE TIPOS DE ARCHIVO CLÍNICO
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
    ('otro',                     'Otro documento clínico',    'Cualquier archivo clínico complementario.', 'image/*,.pdf');

-- -----------------------------------------------------------------------------
-- 6. CITAS
-- -----------------------------------------------------------------------------
INSERT INTO citas (
    id, paciente_id, odontologo_id, fecha_hora_inicio, fecha_hora_fin,
    motivo, estado, consultorio_sala, es_primera_vez, recordatorio_enviado,
    confirmada_en, notas, creado_por
)
VALUES
    (
        '60000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001',
        '2026-11-20 10:00:00-06', '2026-11-20 10:45:00-06',
        'Valoración inicial y profilaxis dental', 'completada', 'Sillón 1',
        TRUE, TRUE, '2026-11-19 14:20:00-06', 'Paciente puntual.',
        '10000000-0000-0000-0000-000000000003'
    ),
    (
        '60000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000002',
        '10000000-0000-0000-0000-000000000002',
        '2026-11-23 11:00:00-06', '2026-11-23 12:30:00-06',
        'Urgencia por dolor molar 36 - Inicio de endodoncia', 'completada', 'Sillón 2',
        FALSE, TRUE, '2026-11-22 18:00:00-06', 'Tomar presión arterial y glucometría al ingreso.',
        '10000000-0000-0000-0000-000000000003'
    ),
    (
        '60000000-0000-0000-0000-000000000003',
        '20000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001',
        '2026-11-26 16:00:00-06', '2026-11-26 16:45:00-06',
        'Colocación de resina en pieza 16', 'confirmada', 'Sillón 1',
        FALSE, TRUE, '2026-11-24 12:00:00-06', NULL,
        '10000000-0000-0000-0000-000000000003'
    ),
    (
        '60000000-0000-0000-0000-000000000004',
        '20000000-0000-0000-0000-000000000003',
        '10000000-0000-0000-0000-000000000001',
        '2026-11-27 09:30:00-06', '2026-11-27 10:15:00-06',
        'Profilaxis gestacional (usar guantes de nitrilo)', 'programada', 'Sillón 1',
        FALSE, FALSE, NULL, 'Recordar alerta de embarazo y alergia al látex.',
        '10000000-0000-0000-0000-000000000003'
    );

-- -----------------------------------------------------------------------------
-- 7. CONSULTAS / NOTAS DE EVOLUCIÓN CLÍNICA
-- -----------------------------------------------------------------------------
INSERT INTO consultas_evolucion (
    id, paciente_id, cita_id, odontologo_id, fecha_consulta,
    motivo_consulta, signos_vitales, exploracion_clinica,
    diagnostico, codigo_cie10, procedimiento_realizado, piezas_dentales,
    indicaciones_postoperatorias
)
VALUES
    (
        '70000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001',
        '60000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001',
        '2026-11-20 10:05:00-06',
        'Sensibilidad al frío en pieza 16 y limpieza dental.',
        '{"presion_arterial": "116/74", "frecuencia_cardiaca": 68, "temperatura_c": 36.4}'::JSONB,
        'Cálculo supragingival leve en anteroinferiores. Lesión cariosa oclusal en pieza 16 sin exposición pulpar.',
        'Caries de la dentina en pieza 16 y cálculo dental supragingival.',
        'K02.1',
        'Profilaxis dental completa con ultrasonido y pulido con pasta profiláctica.',
        '16',
        'Evitar bebidas pigmentadas durante 2 horas. Programar restauración con resina en pieza 16.'
    ),
    (
        '70000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000002',
        '60000000-0000-0000-0000-000000000002',
        '10000000-0000-0000-0000-000000000002',
        '2026-11-23 11:10:00-06',
        'Dolor intenso pulsátil en molar inferior izquierdo.',
        '{"presion_arterial": "132/84", "frecuencia_cardiaca": 78, "glucosa_mg_dl": 118}'::JSONB,
        'Caries profunda distal en pieza 36 con prueba térmica positiva prolongada y percusión vertical positiva.',
        'Pulpitis irreversible sintomática en pieza 36.',
        'K04.0',
        'Anestesia troncular con articaína 4%, aislamiento absoluto, apertura cameral, instrumentación de 3 conductos, medicación intraconducto con hidróxido de calcio y curación temporal.',
        '36',
        'No masticar alimentos duros del lado izquierdo. Seguir prescripción de analgésico. Regresar en 7 días para obturación definitiva.'
    );

-- -----------------------------------------------------------------------------
-- 8. PLANES DE TRATAMIENTO E ÍTEMS
-- -----------------------------------------------------------------------------
INSERT INTO planes_tratamiento (
    id, folio, paciente_id, odontologo_id, nombre, descripcion, estado,
    fecha_inicio, fecha_fin_estimada
)
VALUES
    (
        '80000000-0000-0000-0000-000000000001', 'PT-2026-0001',
        '20000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001',
        'Plan Preventivo y Restaurador - Pieza 16',
        'Profilaxis inicial y restauración estética en primer molar superior derecho.',
        'en_progreso', '2026-11-20', '2026-11-30'
    ),
    (
        '80000000-0000-0000-0000-000000000002', 'PT-2026-0002',
        '20000000-0000-0000-0000-000000000002',
        '10000000-0000-0000-0000-000000000002',
        'Rehabilitación Endodóntica y Protésica - Pieza 36',
        'Endodoncia multirradicular seguida de corona libre de metal en zirconio.',
        'en_progreso', '2026-11-23', '2026-12-20'
    );

INSERT INTO plan_tratamiento_items (
    id, plan_id, tratamiento_id, consulta_id, pieza_dental,
    cantidad, precio_unitario, descuento_porcentaje, orden, estado, fecha_realizacion
)
VALUES
    -- Plan Mariana: 950 + 1200 = 2150.00
    (
        '81000000-0000-0000-0000-000000000001',
        '80000000-0000-0000-0000-000000000001',
        '50000000-0000-0000-0000-000000000002',
        '70000000-0000-0000-0000-000000000001',
        NULL, 1, 950.00, 0, 1, 'completado', '2026-11-20'
    ),
    (
        '81000000-0000-0000-0000-000000000002',
        '80000000-0000-0000-0000-000000000001',
        '50000000-0000-0000-0000-000000000003',
        NULL,
        '16', 1, 1200.00, 0, 2, 'pendiente', NULL
    ),
    -- Plan Roberto: 250 + 4800 + (6500 con 5% desc = 6175) = 11225.00
    (
        '81000000-0000-0000-0000-000000000003',
        '80000000-0000-0000-0000-000000000002',
        '50000000-0000-0000-0000-000000000006',
        '70000000-0000-0000-0000-000000000002',
        '36', 1, 250.00, 0, 1, 'completado', '2026-11-23'
    ),
    (
        '81000000-0000-0000-0000-000000000004',
        '80000000-0000-0000-0000-000000000002',
        '50000000-0000-0000-0000-000000000004',
        '70000000-0000-0000-0000-000000000002',
        '36', 1, 4800.00, 0, 2, 'en_progreso', NULL
    ),
    (
        '81000000-0000-0000-0000-000000000005',
        '80000000-0000-0000-0000-000000000002',
        '50000000-0000-0000-0000-000000000005',
        NULL,
        '36', 1, 6500.00, 5.00, 3, 'pendiente', NULL
    );

-- -----------------------------------------------------------------------------
-- 9. PRESUPUESTOS
-- -----------------------------------------------------------------------------
INSERT INTO presupuestos (
    id, folio, plan_id, paciente_id, emitido_por, estado,
    fecha_emision, fecha_vigencia, subtotal, descuento_adicional, impuesto,
    condiciones_pago, aprobado_en
)
VALUES
    (
        '90000000-0000-0000-0000-000000000001', 'PRES-2026-0001',
        '80000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001',
        '10000000-0000-0000-0000-000000000001',
        'aprobado', '2026-11-20', '2026-12-20',
        2150.00, 0.00, 0.00,
        'Pago por cita realizada o liquidación total.',
        '2026-11-20 10:40:00-06'
    ),
    (
        '90000000-0000-0000-0000-000000000002', 'PRES-2026-0002',
        '80000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000002',
        '10000000-0000-0000-0000-000000000002',
        'aprobado', '2026-11-23', '2026-12-23',
        11225.00, 225.00, 0.00,
        'Anticipo del 40% al iniciar endodoncia y saldo en 2 exhibiciones.',
        '2026-11-23 11:05:00-06'
    );

-- -----------------------------------------------------------------------------
-- 10. PAGOS
-- -----------------------------------------------------------------------------
INSERT INTO pagos (
    id, folio_recibo, paciente_id, presupuesto_id, cita_id,
    monto, metodo_pago, estado, fecha_pago, referencia_transaccion,
    concepto, registrado_por
)
VALUES
    (
        'a0000000-0000-0000-0000-000000000001', 'PAG-2026-0001',
        '20000000-0000-0000-0000-000000000001',
        '90000000-0000-0000-0000-000000000001',
        '60000000-0000-0000-0000-000000000001',
        950.00, 'tarjeta_debito', 'completado', '2026-11-20 10:50:00-06',
        'AUTH-883412', 'Pago de profilaxis dental (PRES-2026-0001)',
        '10000000-0000-0000-0000-000000000003'
    ),
    (
        'a0000000-0000-0000-0000-000000000002', 'PAG-2026-0002',
        '20000000-0000-0000-0000-000000000002',
        '90000000-0000-0000-0000-000000000002',
        '60000000-0000-0000-0000-000000000002',
        4500.00, 'transferencia', 'completado', '2026-11-23 12:35:00-06',
        'SPEI-20261123-9901', 'Anticipo inicio de endodoncia pieza 36 (PRES-2026-0002)',
        '10000000-0000-0000-0000-000000000003'
    );

-- -----------------------------------------------------------------------------
-- 11. RECETAS MÉDICAS Y MEDICAMENTOS
-- -----------------------------------------------------------------------------
INSERT INTO recetas_medicas (
    id, folio, paciente_id, consulta_id, odontologo_id,
    fecha_emision, diagnostico_resumen, indicaciones_generales, vigencia_dias
)
VALUES
    (
        'b0000000-0000-0000-0000-000000000001', 'REC-2026-0001',
        '20000000-0000-0000-0000-000000000002',
        '70000000-0000-0000-0000-000000000002',
        '10000000-0000-0000-0000-000000000002',
        '2026-11-23 12:25:00-06',
        'Pulpitis irreversible sintomática en pieza 36 (post-apertura cameral)',
        'No suspender medicación habitual para diabetes e hipertensión. Comunicarse al consultorio si aparece inflamación o fiebre.',
        7
    );

INSERT INTO receta_medicamentos (
    id, receta_id, medicamento, presentacion, dosis, frecuencia,
    duracion, via_administracion, indicaciones_especificas, orden
)
VALUES
    (
        'b1000000-0000-0000-0000-000000000001',
        'b0000000-0000-0000-0000-000000000001',
        'Ibuprofeno', 'Tabletas 600 mg', '1 tableta', 'Cada 8 horas',
        'Durante 3 días (o solo en caso de dolor)', 'Oral',
        'Tomar después de los alimentos.', 1
    ),
    (
        'b1000000-0000-0000-0000-000000000002',
        'b0000000-0000-0000-0000-000000000001',
        'Paracetamol', 'Tabletas 500 mg', '1 tableta', 'Cada 8 horas intercalado',
        'Durante 2 días si persiste molestia', 'Oral',
        'Respetar dosis máxima diaria de 3 g.', 2
    );

-- -----------------------------------------------------------------------------
-- 12. ARCHIVOS CLÍNICOS ADJUNTOS (RADIOGRAFÍAS, FOTOS, CONSENTIMIENTOS)
-- -----------------------------------------------------------------------------
INSERT INTO archivos_clinicos (
    id, paciente_id, consulta_id, plan_id, tipo, titulo, descripcion,
    piezas_dentales, fecha_toma, nombre_archivo_original, ruta_almacenamiento,
    mime_type, tamano_bytes, subido_por
)
VALUES
    (
        'c0000000-0000-0000-0000-000000000001',
        '20000000-0000-0000-0000-000000000001',
        '70000000-0000-0000-0000-000000000001',
        '80000000-0000-0000-0000-000000000001',
        'fotografia_intraoral',
        'Foto oclusal superior - Pieza 16 pre-tratamiento',
        'Registro fotográfico de lesión cariosa oclusal antes de restauración.',
        '16', '2026-11-20',
        'mariana_pieza16_pre.jpg',
        's3://consultorio-dental/pacientes/EXP-2026-0001/fotos/mariana_pieza16_pre.jpg',
        'image/jpeg', 1845200,
        '10000000-0000-0000-0000-000000000001'
    ),
    (
        'c0000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000002',
        '70000000-0000-0000-0000-000000000002',
        '80000000-0000-0000-0000-000000000002',
        'radiografia_periapical',
        'Radiografía periapical diagnóstica - Pieza 36',
        'Se observa lesión cariosa profunda distal próxima a cuerno pulpar y ligero ensanchamiento del ligamento periodontal.',
        '36', '2026-11-23',
        'roberto_rx_36_diagnostico.png',
        's3://consultorio-dental/pacientes/EXP-2026-0002/rx/roberto_rx_36_diagnostico.png',
        'image/png', 942110,
        '10000000-0000-0000-0000-000000000002'
    ),
    (
        'c0000000-0000-0000-0000-000000000003',
        '20000000-0000-0000-0000-000000000002',
        '70000000-0000-0000-0000-000000000002',
        '80000000-0000-0000-0000-000000000002',
        'consentimiento_informado',
        'Consentimiento informado de Endodoncia firmado',
        'Documento firmado por el paciente previo al inicio del tratamiento de conductos.',
        '36', '2026-11-23',
        'consentimiento_endo_EXP-2026-0002.pdf',
        's3://consultorio-dental/pacientes/EXP-2026-0002/docs/consentimiento_endo_EXP-2026-0002.pdf',
        'application/pdf', 318450,
        '10000000-0000-0000-0000-000000000003'
    );

COMMIT;
