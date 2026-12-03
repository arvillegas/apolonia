-- =============================================================================
-- Migración 018: Logo en Establecimiento + Catálogo de Plantillas de
-- Consentimiento Informado + Historial de Consentimientos Informados
-- Seguro para ejecutar múltiples veces (idempotente)
-- =============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- 1. Logo configurable del establecimiento para encabezados de PDF
ALTER TABLE configuracion_clinica
    ADD COLUMN IF NOT EXISTS logo_base64 TEXT;

-- 2. Catálogo configurable de plantillas de Consentimiento Informado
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

DROP TRIGGER IF EXISTS trg_catalogo_plantillas_consentimiento_actualizado ON catalogo_plantillas_consentimiento;
CREATE TRIGGER trg_catalogo_plantillas_consentimiento_actualizado
    BEFORE UPDATE ON catalogo_plantillas_consentimiento
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

-- 3. Historial de Consentimientos Informados emitidos por paciente / consulta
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

DROP TRIGGER IF EXISTS trg_consentimientos_informados_actualizado ON consentimientos_informados;
CREATE TRIGGER trg_consentimientos_informados_actualizado
    BEFORE UPDATE ON consentimientos_informados
    FOR EACH ROW EXECUTE FUNCTION fn_actualizar_timestamp();

CREATE INDEX IF NOT EXISTS idx_consentimientos_paciente_fecha
    ON consentimientos_informados (paciente_id, fecha_emision DESC);

CREATE INDEX IF NOT EXISTS idx_consentimientos_consulta
    ON consentimientos_informados (consulta_id)
    WHERE consulta_id IS NOT NULL;

-- 4. Precarga de 6 plantillas odontológicas profesionales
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

COMMIT;
