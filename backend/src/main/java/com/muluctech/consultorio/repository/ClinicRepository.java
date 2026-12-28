package com.muluctech.consultorio.repository;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.muluctech.consultorio.dto.ClinicDtos.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Date;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.Year;
import java.util.*;

@Repository
public class ClinicRepository {

    private final JdbcClient jdbc;
    private final ObjectMapper objectMapper;

    public ClinicRepository(JdbcClient jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    // -------------------------------------------------------------------------
    // Dashboard KPIs
    // -------------------------------------------------------------------------
    public DashboardKpisDto obtenerKpis() {
        long totalPacientes = jdbc.sql("SELECT COUNT(*) FROM pacientes WHERE eliminado_en IS NULL")
                .query(Long.class).single();
        long citasProgramadas = jdbc.sql(
                        "SELECT COUNT(*) FROM citas WHERE estado IN ('programada', 'confirmada', 'en_sala', 'en_atencion')")
                .query(Long.class).single();
        long totalConsultas = jdbc.sql("SELECT COUNT(*) FROM consultas_evolucion")
                .query(Long.class).single();
        BigDecimal totalRecaudado = jdbc.sql(
                        "SELECT COALESCE(SUM(monto), 0.00) FROM pagos WHERE estado = 'completado'")
                .query(BigDecimal.class).single();
        BigDecimal saldoPendiente = jdbc.sql(
                        "SELECT COALESCE(SUM(saldo_pendiente), 0.00) FROM v_resumen_financiero_presupuestos WHERE presupuesto_estado IN ('enviado', 'aprobado')")
                .query(BigDecimal.class).single();

        return new DashboardKpisDto(totalPacientes, citasProgramadas, totalConsultas, totalRecaudado, saldoPendiente);
    }

    // -------------------------------------------------------------------------
    // Personal y Catálogo
    // -------------------------------------------------------------------------
    public List<PersonalDto> listarPersonalActivo() {
        return jdbc.sql("""
                SELECT id, nombre, apellidos, rol::TEXT AS rol, especialidad,
                       cedula_profesional, institucion_educativa, profesion,
                       fecha_expedicion_cedula, telefono, email
                FROM personal
                WHERE activo = TRUE
                ORDER BY rol, apellidos, nombre
                """)
                .query((rs, rowNum) -> {
                    Date fec = rs.getDate("fecha_expedicion_cedula");
                    return new PersonalDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("nombre"),
                            rs.getString("apellidos"),
                            rs.getString("rol"),
                            rs.getString("especialidad"),
                            rs.getString("cedula_profesional"),
                            rs.getString("institucion_educativa"),
                            rs.getString("profesion"),
                            fec != null ? fec.toLocalDate() : null,
                            rs.getString("telefono"),
                            rs.getString("email")
                    );
                })
                .list();
    }

    public ConfiguracionClinicaDto obtenerConfiguracionClinica() {
        Boolean exists = jdbc.sql("SELECT to_regclass('public.configuracion_clinica') IS NOT NULL")
                .query(Boolean.class)
                .single();
        if (!Boolean.TRUE.equals(exists)) {
            return new ConfiguracionClinicaDto("Apolonia · Clínica Dental", "", "", null);
        }
        Boolean hasLogoCol = jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name = 'configuracion_clinica'
                      AND column_name = 'logo_base64'
                )
                """).query(Boolean.class).single();
        if (Boolean.TRUE.equals(hasLogoCol)) {
            return jdbc.sql("""
                    SELECT nombre_establecimiento, domicilio_completo, telefono_establecimiento, logo_base64
                    FROM configuracion_clinica
                    WHERE id = 1
                    """)
                    .query((rs, rowNum) -> new ConfiguracionClinicaDto(
                            rs.getString("nombre_establecimiento"),
                            rs.getString("domicilio_completo"),
                            rs.getString("telefono_establecimiento"),
                            rs.getString("logo_base64")
                    ))
                    .optional()
                    .orElse(new ConfiguracionClinicaDto("Apolonia · Clínica Dental", "", "", null));
        }
        return jdbc.sql("""
                SELECT nombre_establecimiento, domicilio_completo, telefono_establecimiento
                FROM configuracion_clinica
                WHERE id = 1
                """)
                .query((rs, rowNum) -> new ConfiguracionClinicaDto(
                        rs.getString("nombre_establecimiento"),
                        rs.getString("domicilio_completo"),
                        rs.getString("telefono_establecimiento"),
                        null
                ))
                .optional()
                .orElse(new ConfiguracionClinicaDto("Apolonia · Clínica Dental", "", "", null));
    }

    public ConfiguracionClinicaDto guardarConfiguracionClinica(ActualizarConfiguracionClinicaRequest req) {
        Boolean hasLogoCol = jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name = 'configuracion_clinica'
                      AND column_name = 'logo_base64'
                )
                """).query(Boolean.class).single();
        if (Boolean.TRUE.equals(hasLogoCol)) {
            jdbc.sql("""
                    INSERT INTO configuracion_clinica (
                        id, nombre_establecimiento, domicilio_completo, telefono_establecimiento, logo_base64
                    )
                    VALUES (1, :nombre, :domicilio, :telefono, :logoBase64)
                    ON CONFLICT (id) DO UPDATE SET
                        nombre_establecimiento = EXCLUDED.nombre_establecimiento,
                        domicilio_completo = EXCLUDED.domicilio_completo,
                        telefono_establecimiento = EXCLUDED.telefono_establecimiento,
                        logo_base64 = EXCLUDED.logo_base64
                    """)
                    .param("nombre", req.nombreEstablecimiento().trim())
                    .param("domicilio", blankToNull(req.domicilioCompleto()))
                    .param("telefono", blankToNull(req.telefonoEstablecimiento()))
                    .param("logoBase64", blankToNull(req.logoBase64()))
                    .update();
        } else {
            jdbc.sql("""
                    INSERT INTO configuracion_clinica (id, nombre_establecimiento, domicilio_completo, telefono_establecimiento)
                    VALUES (1, :nombre, :domicilio, :telefono)
                    ON CONFLICT (id) DO UPDATE SET
                        nombre_establecimiento = EXCLUDED.nombre_establecimiento,
                        domicilio_completo = EXCLUDED.domicilio_completo,
                        telefono_establecimiento = EXCLUDED.telefono_establecimiento
                    """)
                    .param("nombre", req.nombreEstablecimiento().trim())
                    .param("domicilio", blankToNull(req.domicilioCompleto()))
                    .param("telefono", blankToNull(req.telefonoEstablecimiento()))
                    .update();
        }
        return obtenerConfiguracionClinica();
    }

    public PlantillaRecetaConfigDto obtenerPlantillaRecetaConfig() {
        Boolean exists = jdbc.sql("SELECT to_regclass('public.configuracion_plantilla_receta') IS NOT NULL")
                .query(Boolean.class)
                .single();
        if (!Boolean.TRUE.equals(exists)) {
            return PlantillaRecetaConfigDto.defaults();
        }
        return jdbc.sql("""
                SELECT color_primario, color_secundario, color_fondo_encabezado,
                       titulo_documento, subtitulo_encabezado,
                       mostrar_logo, posicion_logo, mostrar_domicilio, mostrar_telefono,
                       mostrar_folio, mostrar_fecha,
                       tamano_papel, orientacion, margen_mm,
                       mostrar_institucion_cedula, mostrar_alergias, mostrar_diagnostico,
                       mostrar_peso_edad, mostrar_vigencia,
                       texto_legal, texto_pie_pagina, etiqueta_firma, accion_al_emitir
                FROM configuracion_plantilla_receta
                WHERE id = 1
                """)
                .query((rs, rowNum) -> new PlantillaRecetaConfigDto(
                        rs.getString("color_primario"),
                        rs.getString("color_secundario"),
                        rs.getString("color_fondo_encabezado"),
                        rs.getString("titulo_documento"),
                        rs.getString("subtitulo_encabezado"),
                        rs.getBoolean("mostrar_logo"),
                        rs.getString("posicion_logo"),
                        rs.getBoolean("mostrar_domicilio"),
                        rs.getBoolean("mostrar_telefono"),
                        rs.getBoolean("mostrar_folio"),
                        rs.getBoolean("mostrar_fecha"),
                        rs.getString("tamano_papel"),
                        rs.getString("orientacion"),
                        rs.getInt("margen_mm"),
                        rs.getBoolean("mostrar_institucion_cedula"),
                        rs.getBoolean("mostrar_alergias"),
                        rs.getBoolean("mostrar_diagnostico"),
                        rs.getBoolean("mostrar_peso_edad"),
                        rs.getBoolean("mostrar_vigencia"),
                        rs.getString("texto_legal"),
                        rs.getString("texto_pie_pagina"),
                        rs.getString("etiqueta_firma"),
                        rs.getString("accion_al_emitir")
                ))
                .optional()
                .orElseGet(PlantillaRecetaConfigDto::defaults);
    }

    public PlantillaRecetaConfigDto guardarPlantillaRecetaConfig(ActualizarPlantillaRecetaConfigRequest req) {
        jdbc.sql("""
                INSERT INTO configuracion_plantilla_receta (
                    id, color_primario, color_secundario, color_fondo_encabezado,
                    titulo_documento, subtitulo_encabezado,
                    mostrar_logo, posicion_logo, mostrar_domicilio, mostrar_telefono,
                    mostrar_folio, mostrar_fecha,
                    tamano_papel, orientacion, margen_mm,
                    mostrar_institucion_cedula, mostrar_alergias, mostrar_diagnostico,
                    mostrar_peso_edad, mostrar_vigencia,
                    texto_legal, texto_pie_pagina, etiqueta_firma, accion_al_emitir
                )
                VALUES (
                    1, :colorPrimario, :colorSecundario, :colorFondoEncabezado,
                    :tituloDocumento, :subtituloEncabezado,
                    :mostrarLogo, :posicionLogo, :mostrarDomicilio, :mostrarTelefono,
                    :mostrarFolio, :mostrarFecha,
                    :tamanoPapel, :orientacion, :margenMm,
                    :mostrarInstitucionCedula, :mostrarAlergias, :mostrarDiagnostico,
                    :mostrarPesoEdad, :mostrarVigencia,
                    :textoLegal, :textoPiePagina, :etiquetaFirma, :accionAlEmitir
                )
                ON CONFLICT (id) DO UPDATE SET
                    color_primario = EXCLUDED.color_primario,
                    color_secundario = EXCLUDED.color_secundario,
                    color_fondo_encabezado = EXCLUDED.color_fondo_encabezado,
                    titulo_documento = EXCLUDED.titulo_documento,
                    subtitulo_encabezado = EXCLUDED.subtitulo_encabezado,
                    mostrar_logo = EXCLUDED.mostrar_logo,
                    posicion_logo = EXCLUDED.posicion_logo,
                    mostrar_domicilio = EXCLUDED.mostrar_domicilio,
                    mostrar_telefono = EXCLUDED.mostrar_telefono,
                    mostrar_folio = EXCLUDED.mostrar_folio,
                    mostrar_fecha = EXCLUDED.mostrar_fecha,
                    tamano_papel = EXCLUDED.tamano_papel,
                    orientacion = EXCLUDED.orientacion,
                    margen_mm = EXCLUDED.margen_mm,
                    mostrar_institucion_cedula = EXCLUDED.mostrar_institucion_cedula,
                    mostrar_alergias = EXCLUDED.mostrar_alergias,
                    mostrar_diagnostico = EXCLUDED.mostrar_diagnostico,
                    mostrar_peso_edad = EXCLUDED.mostrar_peso_edad,
                    mostrar_vigencia = EXCLUDED.mostrar_vigencia,
                    texto_legal = EXCLUDED.texto_legal,
                    texto_pie_pagina = EXCLUDED.texto_pie_pagina,
                    etiqueta_firma = EXCLUDED.etiqueta_firma,
                    accion_al_emitir = EXCLUDED.accion_al_emitir
                """)
                .param("colorPrimario", req.colorPrimario().trim())
                .param("colorSecundario", req.colorSecundario().trim())
                .param("colorFondoEncabezado", req.colorFondoEncabezado().trim())
                .param("tituloDocumento", req.tituloDocumento().trim())
                .param("subtituloEncabezado", blankToNull(req.subtituloEncabezado()))
                .param("mostrarLogo", req.mostrarLogo())
                .param("posicionLogo", req.posicionLogo())
                .param("mostrarDomicilio", req.mostrarDomicilio())
                .param("mostrarTelefono", req.mostrarTelefono())
                .param("mostrarFolio", req.mostrarFolio())
                .param("mostrarFecha", req.mostrarFecha())
                .param("tamanoPapel", req.tamanoPapel())
                .param("orientacion", req.orientacion())
                .param("margenMm", req.margenMm())
                .param("mostrarInstitucionCedula", req.mostrarInstitucionCedula())
                .param("mostrarAlergias", req.mostrarAlergias())
                .param("mostrarDiagnostico", req.mostrarDiagnostico())
                .param("mostrarPesoEdad", req.mostrarPesoEdad())
                .param("mostrarVigencia", req.mostrarVigencia())
                .param("textoLegal", blankToNull(req.textoLegal()))
                .param("textoPiePagina", blankToNull(req.textoPiePagina()))
                .param("etiquetaFirma", req.etiquetaFirma().trim())
                .param("accionAlEmitir", req.accionAlEmitir())
                .update();
        return obtenerPlantillaRecetaConfig();
    }

    public List<CatalogoTratamientoDto> listarCatalogoTratamientos() {
        return jdbc.sql("""
                SELECT id, codigo, nombre, categoria, herramienta_activa, descripcion, precio_base, duracion_estimada_min
                FROM catalogo_tratamientos
                WHERE activo = TRUE
                ORDER BY categoria, nombre
                """)
                .query((rs, rowNum) -> new CatalogoTratamientoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("categoria"),
                        rs.getString("herramienta_activa"),
                        rs.getString("descripcion"),
                        rs.getBigDecimal("precio_base"),
                        rs.getInt("duracion_estimada_min")
                ))
                .list();
    }

    // -------------------------------------------------------------------------
    // Pacientes
    // -------------------------------------------------------------------------
    public List<PacienteResumenDto> buscarPacientes(String query) {
        String pattern = (query == null || query.isBlank()) ? "%" : "%" + query.trim().toLowerCase() + "%";
        return jdbc.sql("""
                SELECT
                    p.id,
                    p.numero_expediente,
                    p.nombre,
                    p.apellidos,
                    p.fecha_nacimiento,
                    DATE_PART('year', AGE(CURRENT_DATE, p.fecha_nacimiento))::INTEGER AS edad,
                    p.sexo::TEXT AS sexo,
                    p.grupo_sanguineo,
                    p.telefono_principal,
                    p.email,
                    rc.alerta_medica,
                    rc.alergias_activas,
                    rc.total_consultas,
                    rc.ultima_consulta
                FROM pacientes p
                LEFT JOIN v_resumen_clinico_pacientes rc ON rc.paciente_id = p.id
                WHERE p.eliminado_en IS NULL
                  AND (
                      LOWER(p.nombre || ' ' || p.apellidos) LIKE :pattern
                      OR LOWER(p.numero_expediente) LIKE :pattern
                      OR LOWER(p.telefono_principal) LIKE :pattern
                      OR LOWER(COALESCE(p.email, '')) LIKE :pattern
                  )
                ORDER BY p.creado_en DESC, p.apellidos, p.nombre
                """)
                .param("pattern", pattern)
                .query((rs, rowNum) -> new PacienteResumenDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("numero_expediente"),
                        rs.getString("nombre"),
                        rs.getString("apellidos"),
                        rs.getDate("fecha_nacimiento").toLocalDate(),
                        rs.getInt("edad"),
                        rs.getString("sexo"),
                        rs.getString("grupo_sanguineo"),
                        rs.getString("telefono_principal"),
                        rs.getString("email"),
                        rs.getString("alerta_medica"),
                        rs.getString("alergias_activas"),
                        rs.getLong("total_consultas"),
                        rs.getObject("ultima_consulta", OffsetDateTime.class)
                ))
                .list();
    }

    public Optional<PacienteDetalleDto> obtenerPacientePorId(UUID id) {
        return jdbc.sql("""
                SELECT
                    id, numero_expediente, nombre, apellidos, fecha_nacimiento,
                    DATE_PART('year', AGE(CURRENT_DATE, fecha_nacimiento))::INTEGER AS edad,
                    sexo::TEXT AS sexo, documento_identidad, telefono_principal,
                    telefono_secundario, email, direccion, ciudad, codigo_postal,
                    ocupacion, grupo_sanguineo, contacto_emergencia_nombre,
                    contacto_emergencia_relacion, contacto_emergencia_telefono,
                    aseguradora, numero_poliza, notas_administrativas
                FROM pacientes
                WHERE id = :id AND eliminado_en IS NULL
                """)
                .param("id", id)
                .query((rs, rowNum) -> new PacienteDetalleDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("numero_expediente"),
                        rs.getString("nombre"),
                        rs.getString("apellidos"),
                        rs.getDate("fecha_nacimiento").toLocalDate(),
                        rs.getInt("edad"),
                        rs.getString("sexo"),
                        rs.getString("documento_identidad"),
                        rs.getString("telefono_principal"),
                        rs.getString("telefono_secundario"),
                        rs.getString("email"),
                        rs.getString("direccion"),
                        rs.getString("ciudad"),
                        rs.getString("codigo_postal"),
                        rs.getString("ocupacion"),
                        rs.getString("grupo_sanguineo"),
                        rs.getString("contacto_emergencia_nombre"),
                        rs.getString("contacto_emergencia_relacion"),
                        rs.getString("contacto_emergencia_telefono"),
                        rs.getString("aseguradora"),
                        rs.getString("numero_poliza"),
                        rs.getString("notas_administrativas")
                ))
                .optional();
    }

    public String siguienteFolio(String tabla, String columna, String prefijo) {
        int year = Year.now().getValue();
        String likePrefix = prefijo + "-" + year + "-%";
        long count = jdbc.sql("SELECT COUNT(*) FROM " + tabla + " WHERE " + columna + " LIKE :prefix")
                .param("prefix", likePrefix)
                .query(Long.class)
                .single();
        return String.format("%s-%d-%04d", prefijo, year, count + 1);
    }

    public UUID insertarPaciente(String expediente, CrearPacienteRequest req) {
        String sexo = (req.sexo() == null || req.sexo().isBlank()) ? "no_especificado" : req.sexo();
        return jdbc.sql("""
                INSERT INTO pacientes (
                    numero_expediente, nombre, apellidos, fecha_nacimiento, sexo,
                    documento_identidad, telefono_principal, email, direccion, ciudad,
                    grupo_sanguineo, aseguradora, numero_poliza,
                    contacto_emergencia_nombre, contacto_emergencia_telefono
                )
                VALUES (
                    :expediente, :nombre, :apellidos, :fechaNacimiento, CAST(:sexo AS tipo_sexo),
                    :documentoIdentidad, :telefonoPrincipal, :email, :direccion, :ciudad,
                    :grupoSanguineo, :aseguradora, :numeroPoliza,
                    :contactoEmergenciaNombre, :contactoEmergenciaTelefono
                )
                RETURNING id
                """)
                .param("expediente", expediente)
                .param("nombre", req.nombre().trim())
                .param("apellidos", req.apellidos().trim())
                .param("fechaNacimiento", req.fechaNacimiento())
                .param("sexo", sexo)
                .param("documentoIdentidad", blankToNull(req.documentoIdentidad()))
                .param("telefonoPrincipal", req.telefonoPrincipal().trim())
                .param("email", blankToNull(req.email()))
                .param("direccion", blankToNull(req.direccion()))
                .param("ciudad", blankToNull(req.ciudad()))
                .param("grupoSanguineo", blankToNull(req.grupoSanguineo()))
                .param("aseguradora", blankToNull(req.aseguradora()))
                .param("numeroPoliza", blankToNull(req.numeroPoliza()))
                .param("contactoEmergenciaNombre", blankToNull(req.contactoEmergenciaNombre()))
                .param("contactoEmergenciaTelefono", blankToNull(req.contactoEmergenciaTelefono()))
                .query(UUID.class)
                .single();
    }

    public void actualizarPaciente(UUID pacienteId, ActualizarPacienteRequest req) {
        String sexo = (req.sexo() == null || req.sexo().isBlank()) ? "no_especificado" : req.sexo();
        jdbc.sql("""
                UPDATE pacientes
                SET nombre = :nombre,
                    apellidos = :apellidos,
                    fecha_nacimiento = :fechaNacimiento,
                    sexo = CAST(:sexo AS tipo_sexo),
                    documento_identidad = :documentoIdentidad,
                    telefono_principal = :telefonoPrincipal,
                    telefono_secundario = :telefonoSecundario,
                    email = :email,
                    direccion = :direccion,
                    ciudad = :ciudad,
                    codigo_postal = :codigoPostal,
                    ocupacion = :ocupacion,
                    grupo_sanguineo = :grupoSanguineo,
                    contacto_emergencia_nombre = :contactoEmergenciaNombre,
                    contacto_emergencia_relacion = :contactoEmergenciaRelacion,
                    contacto_emergencia_telefono = :contactoEmergenciaTelefono,
                    aseguradora = :aseguradora,
                    numero_poliza = :numeroPoliza,
                    notas_administrativas = :notasAdministrativas
                WHERE id = :id AND eliminado_en IS NULL
                """)
                .param("id", pacienteId)
                .param("nombre", req.nombre().trim())
                .param("apellidos", req.apellidos().trim())
                .param("fechaNacimiento", req.fechaNacimiento())
                .param("sexo", sexo)
                .param("documentoIdentidad", blankToNull(req.documentoIdentidad()))
                .param("telefonoPrincipal", req.telefonoPrincipal().trim())
                .param("telefonoSecundario", blankToNull(req.telefonoSecundario()))
                .param("email", blankToNull(req.email()))
                .param("direccion", blankToNull(req.direccion()))
                .param("ciudad", blankToNull(req.ciudad()))
                .param("codigoPostal", blankToNull(req.codigoPostal()))
                .param("ocupacion", blankToNull(req.ocupacion()))
                .param("grupoSanguineo", blankToNull(req.grupoSanguineo()))
                .param("contactoEmergenciaNombre", blankToNull(req.contactoEmergenciaNombre()))
                .param("contactoEmergenciaRelacion", blankToNull(req.contactoEmergenciaRelacion()))
                .param("contactoEmergenciaTelefono", blankToNull(req.contactoEmergenciaTelefono()))
                .param("aseguradora", blankToNull(req.aseguradora()))
                .param("numeroPoliza", blankToNull(req.numeroPoliza()))
                .param("notasAdministrativas", blankToNull(req.notasAdministrativas()))
                .update();
    }

    public void insertarHistorialInicial(UUID pacienteId, CrearPacienteRequest req) {
        String sintoma = req.atencionUrgencia() ? blankToNull(req.sintomaUrgencia()) : null;
        jdbc.sql("""
                INSERT INTO historiales_clinicos (
                    paciente_id, motivo_consulta_inicial, antecedentes_medicos, alerta_medica,
                    atencion_urgencia, sintoma_urgencia,
                    en_atencion_cancer, es_diabetico, es_hipertenso
                )
                VALUES (
                    :pacienteId, :motivo, :antecedentesMedicos, :alerta,
                    :atencionUrgencia, :sintomaUrgencia,
                    :enAtencionCancer, :esDiabetico, :esHipertenso
                )
                """)
                .param("pacienteId", pacienteId)
                .param("motivo", blankToNull(req.motivoConsultaInicial()))
                .param("antecedentesMedicos", blankToNull(req.antecedentesMedicos()))
                .param("alerta", blankToNull(req.alertaMedica()))
                .param("atencionUrgencia", req.atencionUrgencia())
                .param("sintomaUrgencia", sintoma)
                .param("enAtencionCancer", req.enAtencionCancer())
                .param("esDiabetico", req.esDiabetico())
                .param("esHipertenso", req.esHipertenso())
                .update();
    }

    // -------------------------------------------------------------------------
    // Historial Clínico y Alergias
    // -------------------------------------------------------------------------
    public Optional<HistorialClinicoDto> obtenerHistorialClinico(UUID pacienteId) {
        return jdbc.sql("""
                SELECT
                    id, paciente_id, motivo_consulta_inicial, antecedentes_medicos,
                    antecedentes_familiares, antecedentes_odontologicos, medicamentos_actuales,
                    es_diabetico, detalle_atencion_diabetes, en_atencion_cancer, detalle_atencion_cancer,
                    es_hipertenso, tiene_cardiopatia, tiene_problemas_coagulacion,
                    esta_embarazada, fuma, consume_alcohol, frecuencia_cepillado_diario,
                    usa_hilo_dental, ultima_visita_dental,
                    primera_vez_odontologia,
                    habitos_personales::TEXT AS habitos_personales_json,
                    habitos_bucales::TEXT AS habitos_bucales_json,
                    signos_vitales_iniciales::TEXT AS signos_vitales_iniciales_json,
                    atencion_urgencia, sintoma_urgencia,
                    alerta_medica, observaciones_generales
                FROM historiales_clinicos
                WHERE paciente_id = :pacienteId
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> {
                    Date ultimaVisita = rs.getDate("ultima_visita_dental");
                    return new HistorialClinicoDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("paciente_id", UUID.class),
                            rs.getString("motivo_consulta_inicial"),
                            rs.getString("antecedentes_medicos"),
                            rs.getString("antecedentes_familiares"),
                            rs.getString("antecedentes_odontologicos"),
                            rs.getString("medicamentos_actuales"),
                            rs.getBoolean("es_diabetico"),
                            rs.getString("detalle_atencion_diabetes"),
                            rs.getBoolean("en_atencion_cancer"),
                            rs.getString("detalle_atencion_cancer"),
                            rs.getBoolean("es_hipertenso"),
                            rs.getBoolean("tiene_cardiopatia"),
                            rs.getBoolean("tiene_problemas_coagulacion"),
                            rs.getBoolean("esta_embarazada"),
                            rs.getBoolean("fuma"),
                            rs.getBoolean("consume_alcohol"),
                            rs.getObject("frecuencia_cepillado_diario", Integer.class),
                            rs.getBoolean("usa_hilo_dental"),
                            ultimaVisita != null ? ultimaVisita.toLocalDate() : null,
                            rs.getBoolean("primera_vez_odontologia"),
                            parseJsonMap(rs.getString("habitos_personales_json")),
                            parseJsonMap(rs.getString("habitos_bucales_json")),
                            parseJsonMap(rs.getString("signos_vitales_iniciales_json")),
                            rs.getBoolean("atencion_urgencia"),
                            rs.getString("sintoma_urgencia"),
                            rs.getString("alerta_medica"),
                            rs.getString("observaciones_generales")
                    );
                })
                .optional();
    }

    public void guardarHistorialClinico(UUID pacienteId, ActualizarHistorialRequest req) {
        String sintoma = req.atencionUrgencia() ? blankToNull(req.sintomaUrgencia()) : null;
        String antOdont = req.primeraVezOdontologia() ? null : blankToNull(req.antecedentesOdontologicos());
        jdbc.sql("""
                INSERT INTO historiales_clinicos (
                    paciente_id, motivo_consulta_inicial, antecedentes_medicos,
                    antecedentes_familiares, antecedentes_odontologicos, medicamentos_actuales,
                    es_diabetico, detalle_atencion_diabetes, en_atencion_cancer, detalle_atencion_cancer,
                    es_hipertenso, tiene_cardiopatia, tiene_problemas_coagulacion,
                    esta_embarazada, fuma, consume_alcohol, frecuencia_cepillado_diario,
                    usa_hilo_dental, ultima_visita_dental,
                    primera_vez_odontologia, habitos_personales, habitos_bucales, signos_vitales_iniciales,
                    atencion_urgencia, sintoma_urgencia,
                    alerta_medica, observaciones_generales, actualizado_por
                )
                VALUES (
                    :pacienteId, :motivoConsultaInicial, :antecedentesMedicos,
                    :antecedentesFamiliares, :antecedentesOdontologicos, :medicamentosActuales,
                    :esDiabetico, :detalleAtencionDiabetes, :enAtencionCancer, :detalleAtencionCancer,
                    :esHipertenso, :tieneCardiopatia, :tieneProblemasCoagulacion,
                    :estaEmbarazada, :fuma, :consumeAlcohol, :frecuenciaCepilladoDiario,
                    :usaHiloDental, :ultimaVisitaDental,
                    :primeraVezOdontologia,
                    CAST(:habitosPersonales AS JSONB),
                    CAST(:habitosBucales AS JSONB),
                    CAST(:signosVitalesIniciales AS JSONB),
                    :atencionUrgencia, :sintomaUrgencia,
                    :alertaMedica, :observacionesGenerales, :actualizadoPor
                )
                ON CONFLICT (paciente_id) DO UPDATE SET
                    motivo_consulta_inicial = EXCLUDED.motivo_consulta_inicial,
                    antecedentes_medicos = EXCLUDED.antecedentes_medicos,
                    antecedentes_familiares = EXCLUDED.antecedentes_familiares,
                    antecedentes_odontologicos = EXCLUDED.antecedentes_odontologicos,
                    medicamentos_actuales = EXCLUDED.medicamentos_actuales,
                    es_diabetico = EXCLUDED.es_diabetico,
                    detalle_atencion_diabetes = EXCLUDED.detalle_atencion_diabetes,
                    en_atencion_cancer = EXCLUDED.en_atencion_cancer,
                    detalle_atencion_cancer = EXCLUDED.detalle_atencion_cancer,
                    es_hipertenso = EXCLUDED.es_hipertenso,
                    tiene_cardiopatia = EXCLUDED.tiene_cardiopatia,
                    tiene_problemas_coagulacion = EXCLUDED.tiene_problemas_coagulacion,
                    esta_embarazada = EXCLUDED.esta_embarazada,
                    fuma = EXCLUDED.fuma,
                    consume_alcohol = EXCLUDED.consume_alcohol,
                    frecuencia_cepillado_diario = EXCLUDED.frecuencia_cepillado_diario,
                    usa_hilo_dental = EXCLUDED.usa_hilo_dental,
                    ultima_visita_dental = EXCLUDED.ultima_visita_dental,
                    primera_vez_odontologia = EXCLUDED.primera_vez_odontologia,
                    habitos_personales = EXCLUDED.habitos_personales,
                    habitos_bucales = EXCLUDED.habitos_bucales,
                    signos_vitales_iniciales = EXCLUDED.signos_vitales_iniciales,
                    atencion_urgencia = EXCLUDED.atencion_urgencia,
                    sintoma_urgencia = EXCLUDED.sintoma_urgencia,
                    alerta_medica = EXCLUDED.alerta_medica,
                    observaciones_generales = EXCLUDED.observaciones_generales,
                    actualizado_por = EXCLUDED.actualizado_por
                """)
                .param("pacienteId", pacienteId)
                .param("motivoConsultaInicial", blankToNull(req.motivoConsultaInicial()))
                .param("antecedentesMedicos", blankToNull(req.antecedentesMedicos()))
                .param("antecedentesFamiliares", blankToNull(req.antecedentesFamiliares()))
                .param("antecedentesOdontologicos", antOdont)
                .param("medicamentosActuales", blankToNull(req.medicamentosActuales()))
                .param("esDiabetico", req.esDiabetico())
                .param("detalleAtencionDiabetes", blankToNull(req.detalleAtencionDiabetes()))
                .param("enAtencionCancer", req.enAtencionCancer())
                .param("detalleAtencionCancer", blankToNull(req.detalleAtencionCancer()))
                .param("esHipertenso", req.esHipertenso())
                .param("tieneCardiopatia", req.tieneCardiopatia())
                .param("tieneProblemasCoagulacion", req.tieneProblemasCoagulacion())
                .param("estaEmbarazada", req.estaEmbarazada())
                .param("fuma", req.fuma())
                .param("consumeAlcohol", req.consumeAlcohol())
                .param("frecuenciaCepilladoDiario", req.frecuenciaCepilladoDiario())
                .param("usaHiloDental", req.usaHiloDental())
                .param("ultimaVisitaDental", req.ultimaVisitaDental())
                .param("primeraVezOdontologia", req.primeraVezOdontologia())
                .param("habitosPersonales", toJsonOrNull(req.habitosPersonales()))
                .param("habitosBucales", toJsonOrNull(req.habitosBucales()))
                .param("signosVitalesIniciales", toJsonOrNull(req.signosVitalesIniciales()))
                .param("atencionUrgencia", req.atencionUrgencia())
                .param("sintomaUrgencia", sintoma)
                .param("alertaMedica", blankToNull(req.alertaMedica()))
                .param("observacionesGenerales", blankToNull(req.observacionesGenerales()))
                .param("actualizadoPor", req.actualizadoPor())
                .update();
    }

    public List<AlergiaDto> listarAlergiasPaciente(UUID pacienteId) {
        return jdbc.sql("""
                SELECT a.id, a.paciente_id, a.tipo::TEXT AS tipo,
                       a.medicamento_id,
                       m.codigo AS medicamento_codigo,
                       m.nombre AS medicamento_nombre,
                       cm.id AS clasificacion_medicamento_id,
                       cm.nombre AS clasificacion_medicamento_nombre,
                       a.sustancia, a.reaccion,
                       a.severidad::TEXT AS severidad, a.activa, a.creado_en
                FROM alergias_paciente a
                LEFT JOIN catalogo_medicamentos m ON m.id = a.medicamento_id
                LEFT JOIN catalogo_clasificacion_medicamentos cm ON cm.id = m.clasificacion_id
                WHERE a.paciente_id = :pacienteId AND a.activa = TRUE
                ORDER BY a.severidad DESC, a.creado_en DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> new AlergiaDto(
                        rs.getObject("id", UUID.class),
                        rs.getObject("paciente_id", UUID.class),
                        rs.getString("tipo"),
                        rs.getObject("medicamento_id", UUID.class),
                        rs.getString("medicamento_codigo"),
                        rs.getString("medicamento_nombre"),
                        rs.getObject("clasificacion_medicamento_id", UUID.class),
                        rs.getString("clasificacion_medicamento_nombre"),
                        rs.getString("sustancia"),
                        rs.getString("reaccion"),
                        rs.getString("severidad"),
                        rs.getBoolean("activa"),
                        rs.getObject("creado_en", OffsetDateTime.class)
                ))
                .list();
    }

    public UUID insertarAlergia(UUID pacienteId, CrearAlergiaRequest req) {
        String tipoNorm = req.tipo() != null ? req.tipo().trim().toLowerCase() : "";
        UUID medicamentoIdFinal = null;
        String sustanciaFinal;

        if ("medicamento".equals(tipoNorm)) {
            if (req.medicamentoId() == null) {
                throw new IllegalArgumentException(
                        "Para alergias de tipo medicamento debes seleccionar un medicamento del catálogo.");
            }
            var medInfo = jdbc.sql("""
                    SELECT m.nombre AS med_nombre, cm.nombre AS clasif_nombre
                    FROM catalogo_medicamentos m
                    LEFT JOIN catalogo_clasificacion_medicamentos cm ON cm.id = m.clasificacion_id
                    WHERE m.id = :medId
                    """)
                    .param("medId", req.medicamentoId())
                    .query((rs, rowNum) -> new String[] {
                            rs.getString("med_nombre"),
                            rs.getString("clasif_nombre")
                    })
                    .optional()
                    .orElseThrow(() -> new IllegalArgumentException(
                            "El medicamento seleccionado no existe en el catálogo."));

            medicamentoIdFinal = req.medicamentoId();
            String medNombre = medInfo[0];
            String clasifNombre = medInfo[1];
            sustanciaFinal = (clasifNombre != null && !clasifNombre.isBlank())
                    ? medNombre + " (" + clasifNombre + ")"
                    : medNombre;
        } else {
            if (req.sustancia() == null || req.sustancia().isBlank()) {
                throw new IllegalArgumentException("Especifica la sustancia o nombre de la alergia.");
            }
            sustanciaFinal = req.sustancia().trim();
        }

        return jdbc.sql("""
                INSERT INTO alergias_paciente (
                    paciente_id, tipo, medicamento_id, sustancia, reaccion, severidad, registrado_por
                )
                VALUES (
                    :pacienteId, CAST(:tipo AS tipo_alergia), :medicamentoId, :sustancia,
                    :reaccion, CAST(:severidad AS severidad_alergia), :registradoPor
                )
                RETURNING id
                """)
                .param("pacienteId", pacienteId)
                .param("tipo", tipoNorm)
                .param("medicamentoId", medicamentoIdFinal)
                .param("sustancia", sustanciaFinal)
                .param("reaccion", blankToNull(req.reaccion()))
                .param("severidad", req.severidad())
                .param("registradoPor", req.registradoPor())
                .query(UUID.class)
                .single();
    }

    public void desactivarAlergia(UUID alergiaId) {
        jdbc.sql("UPDATE alergias_paciente SET activa = FALSE WHERE id = :id")
                .param("id", alergiaId)
                .update();
    }

    // -------------------------------------------------------------------------
    // Citas
    // -------------------------------------------------------------------------
    public List<CitaDto> listarCitas(UUID pacienteId) {
        String sql = """
                SELECT
                    v.cita_id, v.paciente_id, v.numero_expediente, v.paciente_nombre,
                    v.odontologo_id, v.odontologo_nombre, v.especialidad,
                    v.fecha_hora_inicio, v.fecha_hora_fin, v.duracion_minutos,
                    v.motivo, v.estado::TEXT AS estado, v.consultorio_sala,
                    v.es_primera_vez, c.notas,
                    c.google_event_id, c.google_event_link, c.google_sync_status, c.google_sync_error,
                    c.recordatorio_enviado, c.recordatorio_enviado_en, c.whatsapp_sync_error, c.origen
                FROM v_agenda_citas v
                JOIN citas c ON c.id = v.cita_id
                """ + (pacienteId != null ? " WHERE v.paciente_id = :pacienteId " : "") + """
                ORDER BY v.fecha_hora_inicio DESC
                """;
        var spec = jdbc.sql(sql);
        if (pacienteId != null) {
            spec = spec.param("pacienteId", pacienteId);
        }
        return spec.query((rs, rowNum) -> new CitaDto(
                rs.getObject("cita_id", UUID.class),
                rs.getObject("paciente_id", UUID.class),
                rs.getString("numero_expediente"),
                rs.getString("paciente_nombre"),
                rs.getObject("odontologo_id", UUID.class),
                rs.getString("odontologo_nombre"),
                rs.getString("especialidad"),
                rs.getObject("fecha_hora_inicio", OffsetDateTime.class),
                rs.getObject("fecha_hora_fin", OffsetDateTime.class),
                rs.getInt("duracion_minutos"),
                rs.getString("motivo"),
                rs.getString("estado"),
                rs.getString("consultorio_sala"),
                rs.getBoolean("es_primera_vez"),
                rs.getString("notas"),
                rs.getString("google_event_id"),
                rs.getString("google_event_link"),
                rs.getString("google_sync_status"),
                rs.getString("google_sync_error"),
                rs.getBoolean("recordatorio_enviado"),
                rs.getObject("recordatorio_enviado_en", OffsetDateTime.class),
                rs.getString("whatsapp_sync_error"),
                rs.getString("origen")
        )).list();
    }

    public UUID insertarCita(CrearCitaRequest req) {
        return jdbc.sql("""
                INSERT INTO citas (
                    paciente_id, odontologo_id, fecha_hora_inicio, fecha_hora_fin,
                    motivo, estado, consultorio_sala, es_primera_vez, notas, creado_por
                )
                VALUES (
                    :pacienteId, :odontologoId, :inicio, :fin,
                    :motivo, 'confirmada'::estado_cita, :sala, :esPrimeraVez, :notas, :creadoPor
                )
                RETURNING id
                """)
                .param("pacienteId", req.pacienteId())
                .param("odontologoId", req.odontologoId())
                .param("inicio", req.fechaHoraInicio())
                .param("fin", req.fechaHoraFin())
                .param("motivo", req.motivo().trim())
                .param("sala", blankToNull(req.consultorioSala()))
                .param("esPrimeraVez", req.esPrimeraVez())
                .param("notas", blankToNull(req.notas()))
                .param("creadoPor", req.creadoPor())
                .query(UUID.class)
                .single();
    }

    public void actualizarEstadoCita(UUID citaId, String estado, String motivoCancelacion) {
        int rows = jdbc.sql("""
                UPDATE citas
                SET estado = CAST(:estado AS estado_cita),
                    motivo_cancelacion = COALESCE(:motivoCancelacion, motivo_cancelacion),
                    confirmada_en = CASE WHEN :estado = 'confirmada' THEN NOW() ELSE confirmada_en END
                WHERE id = :id
                """)
                .param("id", citaId)
                .param("estado", estado)
                .param("motivoCancelacion", blankToNull(motivoCancelacion))
                .update();
        if (rows == 0) {
            throw new NoSuchElementException("Cita no encontrada");
        }
    }

    // -------------------------------------------------------------------------
    // Consultas de Evolución
    // -------------------------------------------------------------------------
    public List<ConsultaEvolucionDto> listarConsultasPaciente(UUID pacienteId) {
        return jdbc.sql("""
                SELECT
                    ce.id, ce.paciente_id, ce.cita_id, ce.odontologo_id,
                    o.nombre || ' ' || o.apellidos AS odontologo_nombre,
                    ce.fecha_consulta, ce.motivo_consulta, ce.signos_vitales::TEXT AS signos_vitales,
                    ce.exploracion_clinica, ce.diagnostico, ce.codigo_cie10,
                    ce.procedimiento_realizado, ce.piezas_dentales, ce.indicaciones_postoperatorias
                FROM consultas_evolucion ce
                JOIN personal o ON o.id = ce.odontologo_id
                WHERE ce.paciente_id = :pacienteId
                ORDER BY ce.fecha_consulta DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> new ConsultaEvolucionDto(
                        rs.getObject("id", UUID.class),
                        rs.getObject("paciente_id", UUID.class),
                        rs.getObject("cita_id", UUID.class),
                        rs.getObject("odontologo_id", UUID.class),
                        rs.getString("odontologo_nombre"),
                        rs.getObject("fecha_consulta", OffsetDateTime.class),
                        rs.getString("motivo_consulta"),
                        parseJsonMap(rs.getString("signos_vitales")),
                        rs.getString("exploracion_clinica"),
                        rs.getString("diagnostico"),
                        rs.getString("codigo_cie10"),
                        rs.getString("procedimiento_realizado"),
                        rs.getString("piezas_dentales"),
                        rs.getString("indicaciones_postoperatorias")
                ))
                .list();
    }

    public UUID insertarConsulta(UUID pacienteId, CrearConsultaRequest req) {
        String signosJson = toJsonOrNull(req.signosVitales());
        return jdbc.sql("""
                INSERT INTO consultas_evolucion (
                    paciente_id, cita_id, odontologo_id, motivo_consulta,
                    signos_vitales, exploracion_clinica, diagnostico, codigo_cie10,
                    procedimiento_realizado, piezas_dentales, indicaciones_postoperatorias
                )
                VALUES (
                    :pacienteId, :citaId, :odontologoId, :motivoConsulta,
                    CAST(:signosVitales AS JSONB), :exploracionClinica, :diagnostico, :codigoCie10,
                    :procedimientoRealizado, :piezasDentales, :indicacionesPostoperatorias
                )
                RETURNING id
                """)
                .param("pacienteId", pacienteId)
                .param("citaId", req.citaId())
                .param("odontologoId", req.odontologoId())
                .param("motivoConsulta", req.motivoConsulta().trim())
                .param("signosVitales", signosJson)
                .param("exploracionClinica", blankToNull(req.exploracionClinica()))
                .param("diagnostico", req.diagnostico().trim())
                .param("codigoCie10", blankToNull(req.codigoCie10()))
                .param("procedimientoRealizado", blankToNull(req.procedimientoRealizado()))
                .param("piezasDentales", blankToNull(req.piezasDentales()))
                .param("indicacionesPostoperatorias", blankToNull(req.indicacionesPostoperatorias()))
                .query(UUID.class)
                .single();
    }

    public void actualizarConsulta(UUID consultaId, CrearConsultaRequest req) {
        String signosJson = toJsonOrNull(req.signosVitales());
        int rows = jdbc.sql("""
                UPDATE consultas_evolucion
                SET odontologo_id = :odontologoId,
                    motivo_consulta = :motivoConsulta,
                    signos_vitales = CAST(:signosVitales AS JSONB),
                    exploracion_clinica = :exploracionClinica,
                    diagnostico = :diagnostico,
                    codigo_cie10 = :codigoCie10,
                    procedimiento_realizado = :procedimientoRealizado,
                    piezas_dentales = :piezasDentales,
                    indicaciones_postoperatorias = :indicacionesPostoperatorias
                WHERE id = :consultaId
                """)
                .param("consultaId", consultaId)
                .param("odontologoId", req.odontologoId())
                .param("motivoConsulta", req.motivoConsulta().trim())
                .param("signosVitales", signosJson)
                .param("exploracionClinica", blankToNull(req.exploracionClinica()))
                .param("diagnostico", req.diagnostico().trim())
                .param("codigoCie10", blankToNull(req.codigoCie10()))
                .param("procedimientoRealizado", blankToNull(req.procedimientoRealizado()))
                .param("piezasDentales", blankToNull(req.piezasDentales()))
                .param("indicacionesPostoperatorias", blankToNull(req.indicacionesPostoperatorias()))
                .update();
        if (rows == 0) {
            throw new NoSuchElementException("Nota de consulta no encontrada");
        }
    }

    // -------------------------------------------------------------------------
    // Planes de Tratamiento, Presupuestos y Pagos
    // -------------------------------------------------------------------------
    public List<PlanTratamientoDto> listarPlanesPaciente(UUID pacienteId) {
        List<PlanTratamientoItemDto> allItems = jdbc.sql("""
                SELECT
                    i.id, i.plan_id, i.tratamiento_id,
                    ct.codigo AS tratamiento_codigo,
                    ct.nombre AS tratamiento_nombre,
                    ct.categoria AS tratamiento_categoria,
                    i.pieza_dental, i.descripcion_personalizada, i.cantidad,
                    i.precio_unitario, i.descuento_porcentaje, i.subtotal,
                    i.orden, i.estado::TEXT AS estado, i.fecha_realizacion
                FROM plan_tratamiento_items i
                JOIN planes_tratamiento pt ON pt.id = i.plan_id
                JOIN catalogo_tratamientos ct ON ct.id = i.tratamiento_id
                WHERE pt.paciente_id = :pacienteId
                ORDER BY i.orden, i.creado_en
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> {
                    Date fechaReal = rs.getDate("fecha_realizacion");
                    return new PlanTratamientoItemDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("plan_id", UUID.class),
                            rs.getObject("tratamiento_id", UUID.class),
                            rs.getString("tratamiento_codigo"),
                            rs.getString("tratamiento_nombre"),
                            rs.getString("tratamiento_categoria"),
                            rs.getString("pieza_dental"),
                            rs.getString("descripcion_personalizada"),
                            rs.getInt("cantidad"),
                            rs.getBigDecimal("precio_unitario"),
                            rs.getBigDecimal("descuento_porcentaje"),
                            rs.getBigDecimal("subtotal"),
                            rs.getInt("orden"),
                            rs.getString("estado"),
                            fechaReal != null ? fechaReal.toLocalDate() : null
                    );
                })
                .list();

        Map<UUID, List<PlanTratamientoItemDto>> itemsByPlan = new HashMap<>();
        for (PlanTratamientoItemDto item : allItems) {
            itemsByPlan.computeIfAbsent(item.planId(), k -> new ArrayList<>()).add(item);
        }

        return jdbc.sql("""
                SELECT
                    pt.id, pt.folio, pt.paciente_id, pt.odontologo_id,
                    o.nombre || ' ' || o.apellidos AS odontologo_nombre,
                    pt.nombre, pt.descripcion, pt.estado::TEXT AS estado,
                    pt.fecha_inicio, pt.fecha_fin_estimada
                FROM planes_tratamiento pt
                JOIN personal o ON o.id = pt.odontologo_id
                WHERE pt.paciente_id = :pacienteId
                ORDER BY pt.creado_en DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> {
                    UUID planId = rs.getObject("id", UUID.class);
                    Date fi = rs.getDate("fecha_inicio");
                    Date ffe = rs.getDate("fecha_fin_estimada");
                    return new PlanTratamientoDto(
                            planId,
                            rs.getString("folio"),
                            rs.getObject("paciente_id", UUID.class),
                            rs.getObject("odontologo_id", UUID.class),
                            rs.getString("odontologo_nombre"),
                            rs.getString("nombre"),
                            rs.getString("descripcion"),
                            rs.getString("estado"),
                            fi != null ? fi.toLocalDate() : null,
                            ffe != null ? ffe.toLocalDate() : null,
                            itemsByPlan.getOrDefault(planId, List.of())
                    );
                })
                .list();
    }

    public UUID insertarPlanTratamiento(String folio, UUID pacienteId, CrearPlanRequest req) {
        return jdbc.sql("""
                INSERT INTO planes_tratamiento (
                    folio, paciente_id, odontologo_id, nombre, descripcion,
                    estado, fecha_inicio, fecha_fin_estimada
                )
                VALUES (
                    :folio, :pacienteId, :odontologoId, :nombre, :descripcion,
                    'aprobado'::estado_plan_tratamiento, :fechaInicio, :fechaFinEstimada
                )
                RETURNING id
                """)
                .param("folio", folio)
                .param("pacienteId", pacienteId)
                .param("odontologoId", req.odontologoId())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .param("fechaInicio", req.fechaInicio() != null ? req.fechaInicio() : LocalDate.now())
                .param("fechaFinEstimada", req.fechaFinEstimada())
                .query(UUID.class)
                .single();
    }

    public BigDecimal insertarPlanItem(UUID planId, PlanItemInput item, int orden) {
        BigDecimal precio = item.precioUnitario();
        if (precio == null) {
            precio = jdbc.sql("SELECT precio_base FROM catalogo_tratamientos WHERE id = :id")
                    .param("id", item.tratamientoId())
                    .query(BigDecimal.class)
                    .single();
        }
        BigDecimal descuento = item.descuentoPorcentaje() != null ? item.descuentoPorcentaje() : BigDecimal.ZERO;

        return jdbc.sql("""
                INSERT INTO plan_tratamiento_items (
                    plan_id, tratamiento_id, pieza_dental, descripcion_personalizada,
                    cantidad, precio_unitario, descuento_porcentaje, orden
                )
                VALUES (
                    :planId, :tratamientoId, :piezaDental, :descripcionPersonalizada,
                    :cantidad, :precioUnitario, :descuentoPorcentaje, :orden
                )
                RETURNING subtotal
                """)
                .param("planId", planId)
                .param("tratamientoId", item.tratamientoId())
                .param("piezaDental", blankToNull(item.piezaDental()))
                .param("descripcionPersonalizada", blankToNull(item.descripcionPersonalizada()))
                .param("cantidad", item.cantidad())
                .param("precioUnitario", precio)
                .param("descuentoPorcentaje", descuento)
                .param("orden", orden)
                .query(BigDecimal.class)
                .single();
    }

    public void actualizarEstadoItemPlan(UUID itemId, String estado) {
        int rows = jdbc.sql("""
                UPDATE plan_tratamiento_items
                SET estado = CAST(:estado AS estado_tratamiento_item),
                    fecha_realizacion = CASE WHEN :estado = 'completado' THEN CURRENT_DATE ELSE fecha_realizacion END
                WHERE id = :id
                """)
                .param("id", itemId)
                .param("estado", estado)
                .update();
        if (rows == 0) {
            throw new NoSuchElementException("Ítem de plan no encontrado");
        }
    }

    public UUID insertarPresupuesto(String folio, UUID planId, UUID pacienteId, UUID emitidoPor,
                                    BigDecimal subtotal, BigDecimal descuentoAdicional, String condicionesPago) {
        return jdbc.sql("""
                INSERT INTO presupuestos (
                    folio, plan_id, paciente_id, emitido_por, estado,
                    fecha_emision, fecha_vigencia, subtotal, descuento_adicional,
                    impuesto, condiciones_pago, aprobado_en
                )
                VALUES (
                    :folio, :planId, :pacienteId, :emitidoPor, 'aprobado'::estado_presupuesto,
                    CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', :subtotal, :descuentoAdicional,
                    0.00, :condicionesPago, NOW()
                )
                RETURNING id
                """)
                .param("folio", folio)
                .param("planId", planId)
                .param("pacienteId", pacienteId)
                .param("emitidoPor", emitidoPor)
                .param("subtotal", subtotal)
                .param("descuentoAdicional", descuentoAdicional != null ? descuentoAdicional : BigDecimal.ZERO)
                .param("condicionesPago", blankToNull(condicionesPago))
                .query(UUID.class)
                .single();
    }

    public List<PresupuestoResumenDto> listarPresupuestosPaciente(UUID pacienteId) {
        return jdbc.sql("""
                SELECT
                    presupuesto_id, presupuesto_folio, presupuesto_estado::TEXT AS presupuesto_estado,
                    fecha_emision, fecha_vigencia, plan_id, plan_folio, plan_nombre,
                    total_presupuestado, total_pagado, saldo_pendiente, porcentaje_pagado
                FROM v_resumen_financiero_presupuestos
                WHERE paciente_id = :pacienteId
                ORDER BY fecha_emision DESC, presupuesto_folio DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> new PresupuestoResumenDto(
                        rs.getObject("presupuesto_id", UUID.class),
                        rs.getString("presupuesto_folio"),
                        rs.getString("presupuesto_estado"),
                        rs.getDate("fecha_emision").toLocalDate(),
                        rs.getDate("fecha_vigencia").toLocalDate(),
                        rs.getObject("plan_id", UUID.class),
                        rs.getString("plan_folio"),
                        rs.getString("plan_nombre"),
                        rs.getBigDecimal("total_presupuestado"),
                        rs.getBigDecimal("total_pagado"),
                        rs.getBigDecimal("saldo_pendiente"),
                        rs.getBigDecimal("porcentaje_pagado")
                ))
                .list();
    }

    public List<PagoDto> listarPagosPaciente(UUID pacienteId) {
        return jdbc.sql("""
                SELECT
                    pg.id, pg.folio_recibo, pg.paciente_id, pg.presupuesto_id,
                    pr.folio AS presupuesto_folio, pg.cita_id, pg.monto,
                    pg.metodo_pago::TEXT AS metodo_pago, pg.estado::TEXT AS estado,
                    pg.fecha_pago, pg.referencia_transaccion, pg.concepto, pg.notas
                FROM pagos pg
                LEFT JOIN presupuestos pr ON pr.id = pg.presupuesto_id
                WHERE pg.paciente_id = :pacienteId
                ORDER BY pg.fecha_pago DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> new PagoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("folio_recibo"),
                        rs.getObject("paciente_id", UUID.class),
                        rs.getObject("presupuesto_id", UUID.class),
                        rs.getString("presupuesto_folio"),
                        rs.getObject("cita_id", UUID.class),
                        rs.getBigDecimal("monto"),
                        rs.getString("metodo_pago"),
                        rs.getString("estado"),
                        rs.getObject("fecha_pago", OffsetDateTime.class),
                        rs.getString("referencia_transaccion"),
                        rs.getString("concepto"),
                        rs.getString("notas")
                ))
                .list();
    }

    public UUID insertarPago(String folioRecibo, CrearPagoRequest req) {
        return jdbc.sql("""
                INSERT INTO pagos (
                    folio_recibo, paciente_id, presupuesto_id, cita_id, monto,
                    metodo_pago, estado, referencia_transaccion, concepto, registrado_por, notas
                )
                VALUES (
                    :folioRecibo, :pacienteId, :presupuestoId, :citaId, :monto,
                    CAST(:metodoPago AS metodo_pago), 'completado'::estado_pago,
                    :referencia, :concepto, :registradoPor, :notas
                )
                RETURNING id
                """)
                .param("folioRecibo", folioRecibo)
                .param("pacienteId", req.pacienteId())
                .param("presupuestoId", req.presupuestoId())
                .param("citaId", req.citaId())
                .param("monto", req.monto())
                .param("metodoPago", req.metodoPago())
                .param("referencia", blankToNull(req.referenciaTransaccion()))
                .param("concepto", req.concepto().trim())
                .param("registradoPor", req.registradoPor())
                .param("notas", blankToNull(req.notas()))
                .query(UUID.class)
                .single();
    }

    // -------------------------------------------------------------------------
    // Recetas Médicas
    // -------------------------------------------------------------------------
    public List<RecetaMedicaDto> listarRecetasPaciente(UUID pacienteId) {
        List<Map.Entry<UUID, RecetaMedicamentoDto>> allMeds = jdbc.sql("""
                SELECT
                    rm.id, rm.receta_id, rm.medicamento, rm.presentacion, rm.dosis,
                    rm.frecuencia, rm.duracion, rm.via_administracion,
                    rm.indicaciones_especificas, rm.orden
                FROM receta_medicamentos rm
                JOIN recetas_medicas r ON r.id = rm.receta_id
                WHERE r.paciente_id = :pacienteId
                ORDER BY rm.orden
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> Map.entry(
                        rs.getObject("receta_id", UUID.class),
                        new RecetaMedicamentoDto(
                                rs.getObject("id", UUID.class),
                                rs.getString("medicamento"),
                                rs.getString("presentacion"),
                                rs.getString("dosis"),
                                rs.getString("frecuencia"),
                                rs.getString("duracion"),
                                rs.getString("via_administracion"),
                                rs.getString("indicaciones_especificas"),
                                rs.getInt("orden")
                        )
                ))
                .list();

        Map<UUID, List<RecetaMedicamentoDto>> medsByReceta = new HashMap<>();
        for (var entry : allMeds) {
            medsByReceta.computeIfAbsent(entry.getKey(), k -> new ArrayList<>()).add(entry.getValue());
        }

        return jdbc.sql("""
                SELECT
                    r.id, r.folio, r.paciente_id, r.consulta_id, r.odontologo_id,
                    o.nombre || ' ' || o.apellidos AS odontologo_nombre,
                    o.cedula_profesional,
                    COALESCE(r.doctor_institucion_educativa, o.institucion_educativa) AS doctor_institucion_educativa,
                    COALESCE(r.doctor_profesion, o.profesion, o.especialidad) AS doctor_profesion,
                    COALESCE(r.doctor_fecha_expedicion_cedula, o.fecha_expedicion_cedula) AS doctor_fecha_expedicion_cedula,
                    r.domicilio_establecimiento,
                    r.doctor_firma,
                    r.paciente_edad,
                    r.paciente_peso,
                    r.fecha_emision, r.diagnostico_resumen,
                    r.instrucciones_administracion,
                    r.advertencias_relevantes,
                    r.indicaciones_alimentos,
                    r.indicaciones_adicionales,
                    r.recomendacion_postoperatoria,
                    r.recomendacion_general,
                    r.indicaciones_generales, r.vigencia_dias
                FROM recetas_medicas r
                JOIN personal o ON o.id = r.odontologo_id
                WHERE r.paciente_id = :pacienteId
                ORDER BY r.fecha_emision DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> {
                    UUID recetaId = rs.getObject("id", UUID.class);
                    Date fecCedula = rs.getDate("doctor_fecha_expedicion_cedula");
                    Integer pacEdad = rs.getObject("paciente_edad") != null ? rs.getInt("paciente_edad") : null;
                    return new RecetaMedicaDto(
                            recetaId,
                            rs.getString("folio"),
                            rs.getObject("paciente_id", UUID.class),
                            rs.getObject("consulta_id", UUID.class),
                            rs.getObject("odontologo_id", UUID.class),
                            rs.getString("odontologo_nombre"),
                            rs.getString("cedula_profesional"),
                            rs.getString("doctor_institucion_educativa"),
                            rs.getString("doctor_profesion"),
                            fecCedula != null ? fecCedula.toLocalDate() : null,
                            rs.getString("domicilio_establecimiento"),
                            rs.getString("doctor_firma"),
                            pacEdad,
                            rs.getString("paciente_peso"),
                            rs.getObject("fecha_emision", OffsetDateTime.class),
                            rs.getString("diagnostico_resumen"),
                            rs.getString("instrucciones_administracion"),
                            rs.getString("advertencias_relevantes"),
                            rs.getString("indicaciones_alimentos"),
                            rs.getString("indicaciones_adicionales"),
                            rs.getString("recomendacion_postoperatoria"),
                            rs.getString("recomendacion_general"),
                            rs.getString("indicaciones_generales"),
                            rs.getInt("vigencia_dias"),
                            medsByReceta.getOrDefault(recetaId, List.of())
                    );
                })
                .list();
    }

    public UUID insertarReceta(String folio, UUID pacienteId, CrearRecetaRequest req) {
        String indicacionesLegacy = blankToNull(req.indicacionesGenerales());
        if (indicacionesLegacy == null) {
            indicacionesLegacy = blankToNull(req.recomendacionGeneral());
        }
        return jdbc.sql("""
                INSERT INTO recetas_medicas (
                    folio, paciente_id, consulta_id, odontologo_id,
                    doctor_institucion_educativa, doctor_profesion, doctor_fecha_expedicion_cedula,
                    domicilio_establecimiento, doctor_firma,
                    paciente_edad, paciente_peso,
                    diagnostico_resumen,
                    instrucciones_administracion, advertencias_relevantes,
                    indicaciones_alimentos, indicaciones_adicionales,
                    recomendacion_postoperatoria, recomendacion_general,
                    indicaciones_generales, vigencia_dias
                )
                VALUES (
                    :folio, :pacienteId, :consultaId, :odontologoId,
                    :doctorInstitucionEducativa, :doctorProfesion, :doctorFechaExpedicionCedula,
                    :domicilioEstablecimiento, :doctorFirma,
                    :pacienteEdad, :pacientePeso,
                    :diagnosticoResumen,
                    :instruccionesAdministracion, :advertenciasRelevantes,
                    :indicacionesAlimentos, :indicacionesAdicionales,
                    :recomendacionPostoperatoria, :recomendacionGeneral,
                    :indicacionesGenerales, :vigenciaDias
                )
                RETURNING id
                """)
                .param("folio", folio)
                .param("pacienteId", pacienteId)
                .param("consultaId", req.consultaId())
                .param("odontologoId", req.odontologoId())
                .param("doctorInstitucionEducativa", blankToNull(req.doctorInstitucionEducativa()))
                .param("doctorProfesion", blankToNull(req.doctorProfesion()))
                .param("doctorFechaExpedicionCedula", req.doctorFechaExpedicionCedula())
                .param("domicilioEstablecimiento", blankToNull(req.domicilioEstablecimiento()))
                .param("doctorFirma", blankToNull(req.doctorFirma()))
                .param("pacienteEdad", req.pacienteEdad())
                .param("pacientePeso", blankToNull(req.pacientePeso()))
                .param("diagnosticoResumen", blankToNull(req.diagnosticoResumen()))
                .param("instruccionesAdministracion", blankToNull(req.instruccionesAdministracion()))
                .param("advertenciasRelevantes", blankToNull(req.advertenciasRelevantes()))
                .param("indicacionesAlimentos", blankToNull(req.indicacionesAlimentos()))
                .param("indicacionesAdicionales", blankToNull(req.indicacionesAdicionales()))
                .param("recomendacionPostoperatoria", blankToNull(req.recomendacionPostoperatoria()))
                .param("recomendacionGeneral", blankToNull(req.recomendacionGeneral()))
                .param("indicacionesGenerales", indicacionesLegacy)
                .param("vigenciaDias", req.vigenciaDias() != null ? req.vigenciaDias() : 7)
                .query(UUID.class)
                .single();
    }

    public void insertarRecetaMedicamento(UUID recetaId, RecetaMedicamentoInput med, int orden) {
        String dosisFinal = (med.dosis() == null || med.dosis().isBlank()) ? "Según indicación" : med.dosis().trim();
        jdbc.sql("""
                INSERT INTO receta_medicamentos (
                    receta_id, medicamento, presentacion, dosis, frecuencia,
                    duracion, via_administracion, indicaciones_especificas, orden
                )
                VALUES (
                    :recetaId, :medicamento, :presentacion, :dosis, :frecuencia,
                    :duracion, :viaAdministracion, :indicacionesEspecificas, :orden
                )
                """)
                .param("recetaId", recetaId)
                .param("medicamento", med.medicamento().trim())
                .param("presentacion", blankToNull(med.presentacion()))
                .param("dosis", dosisFinal)
                .param("frecuencia", med.frecuencia().trim())
                .param("duracion", med.duracion().trim())
                .param("viaAdministracion", (med.viaAdministracion() == null || med.viaAdministracion().isBlank()) ? "Oral" : med.viaAdministracion().trim())
                .param("indicacionesEspecificas", blankToNull(med.indicacionesEspecificas()))
                .param("orden", orden)
                .update();
    }

    // -------------------------------------------------------------------------
    // Archivos Clínicos Adjuntos
    // -------------------------------------------------------------------------
    private static boolean archivoDisponible(String ruta) {
        if (ruta == null || ruta.isBlank()) {
            return false;
        }
        if (ruta.startsWith("r2://")) {
            return true;
        }
        if (ruta.startsWith("s3://")) {
            return false;
        }
        try {
            return Files.exists(Path.of(ruta));
        } catch (Exception e) {
            return false;
        }
    }

    public List<ArchivoClinicoDto> listarArchivosPaciente(UUID pacienteId) {
        return jdbc.sql("""
                SELECT
                    id, paciente_id, consulta_id, plan_id, tipo::TEXT AS tipo,
                    titulo, descripcion, piezas_dentales, fecha_toma,
                    nombre_archivo_original, ruta_almacenamiento, mime_type,
                    tamano_bytes, creado_en
                FROM archivos_clinicos
                WHERE paciente_id = :pacienteId AND eliminado_en IS NULL
                ORDER BY fecha_toma DESC, creado_en DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> {
                    String ruta = rs.getString("ruta_almacenamiento");
                    boolean localExiste = archivoDisponible(ruta);
                    return new ArchivoClinicoDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("paciente_id", UUID.class),
                            rs.getObject("consulta_id", UUID.class),
                            rs.getObject("plan_id", UUID.class),
                            rs.getString("tipo"),
                            rs.getString("titulo"),
                            rs.getString("descripcion"),
                            rs.getString("piezas_dentales"),
                            rs.getDate("fecha_toma").toLocalDate(),
                            rs.getString("nombre_archivo_original"),
                            ruta,
                            rs.getString("mime_type"),
                            rs.getLong("tamano_bytes"),
                            localExiste,
                            rs.getObject("creado_en", OffsetDateTime.class)
                    );
                })
                .list();
    }

    public Optional<ArchivoClinicoDto> obtenerArchivoPorId(UUID archivoId) {
        return jdbc.sql("""
                SELECT
                    id, paciente_id, consulta_id, plan_id, tipo::TEXT AS tipo,
                    titulo, descripcion, piezas_dentales, fecha_toma,
                    nombre_archivo_original, ruta_almacenamiento, mime_type,
                    tamano_bytes, creado_en
                FROM archivos_clinicos
                WHERE id = :id AND eliminado_en IS NULL
                """)
                .param("id", archivoId)
                .query((rs, rowNum) -> {
                    String ruta = rs.getString("ruta_almacenamiento");
                    boolean localExiste = archivoDisponible(ruta);
                    return new ArchivoClinicoDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("paciente_id", UUID.class),
                            rs.getObject("consulta_id", UUID.class),
                            rs.getObject("plan_id", UUID.class),
                            rs.getString("tipo"),
                            rs.getString("titulo"),
                            rs.getString("descripcion"),
                            rs.getString("piezas_dentales"),
                            rs.getDate("fecha_toma").toLocalDate(),
                            rs.getString("nombre_archivo_original"),
                            ruta,
                            rs.getString("mime_type"),
                            rs.getLong("tamano_bytes"),
                            localExiste,
                            rs.getObject("creado_en", OffsetDateTime.class)
                    );
                })
                .optional();
    }

    public UUID insertarArchivoClinico(UUID pacienteId, UUID consultaId, UUID planId, String tipo,
                                       String titulo, String descripcion, String piezasDentales,
                                       String nombreOriginal, String rutaAlmacenamiento,
                                       String mimeType, long tamanoBytes, String checksumSha256,
                                       UUID subidoPor) {
        return jdbc.sql("""
                INSERT INTO archivos_clinicos (
                    paciente_id, consulta_id, plan_id, tipo, titulo, descripcion,
                    piezas_dentales, nombre_archivo_original, ruta_almacenamiento,
                    mime_type, tamano_bytes, checksum_sha256, subido_por
                )
                VALUES (
                    :pacienteId, :consultaId, :planId, :tipo,
                    :titulo, :descripcion, :piezasDentales, :nombreOriginal,
                    :rutaAlmacenamiento, :mimeType, :tamanoBytes, :checksumSha256, :subidoPor
                )
                RETURNING id
                """)
                .param("pacienteId", pacienteId)
                .param("consultaId", consultaId)
                .param("planId", planId)
                .param("tipo", tipo)
                .param("titulo", titulo.trim())
                .param("descripcion", blankToNull(descripcion))
                .param("piezasDentales", blankToNull(piezasDentales))
                .param("nombreOriginal", nombreOriginal)
                .param("rutaAlmacenamiento", rutaAlmacenamiento)
                .param("mimeType", mimeType)
                .param("tamanoBytes", tamanoBytes)
                .param("checksumSha256", checksumSha256)
                .param("subidoPor", subidoPor)
                .query(UUID.class)
                .single();
    }

    // -------------------------------------------------------------------------
    // Odontograma Editable por Paciente
    // -------------------------------------------------------------------------
    public Optional<OdontogramaDto> obtenerOdontograma(UUID pacienteId) {
        return jdbc.sql("""
                SELECT id, paciente_id, tipo_denticion, piezas::TEXT AS piezas_json,
                       observaciones, actualizado_en
                FROM odontogramas
                WHERE paciente_id = :pacienteId
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> {
                    Map<String, Object> piezas = parseJsonMap(rs.getString("piezas_json"));
                    return new OdontogramaDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("paciente_id", UUID.class),
                            rs.getString("tipo_denticion"),
                            piezas != null ? piezas : Map.of(),
                            rs.getString("observaciones"),
                            rs.getObject("actualizado_en", OffsetDateTime.class)
                    );
                })
                .optional();
    }

    public void guardarOdontograma(UUID pacienteId, GuardarOdontogramaRequest req) {
        String tipo = (req.tipoDenticion() == null || req.tipoDenticion().isBlank())
                ? "adulto"
                : req.tipoDenticion().trim().toLowerCase();
        if (!Set.of("adulto", "infantil", "mixta").contains(tipo)) {
            tipo = "adulto";
        }
        String piezasJson;
        try {
            piezasJson = objectMapper.writeValueAsString(req.piezas() != null ? req.piezas() : Map.of());
        } catch (Exception e) {
            throw new IllegalArgumentException("Estructura de odontograma inválida");
        }

        jdbc.sql("""
                INSERT INTO odontogramas (
                    paciente_id, tipo_denticion, piezas, observaciones, actualizado_por
                )
                VALUES (
                    :pacienteId, :tipoDenticion, CAST(:piezas AS JSONB), :observaciones, :actualizadoPor
                )
                ON CONFLICT (paciente_id) DO UPDATE SET
                    tipo_denticion = EXCLUDED.tipo_denticion,
                    piezas = EXCLUDED.piezas,
                    observaciones = EXCLUDED.observaciones,
                    actualizado_por = EXCLUDED.actualizado_por
                """)
                .param("pacienteId", pacienteId)
                .param("tipoDenticion", tipo)
                .param("piezas", piezasJson)
                .param("observaciones", blankToNull(req.observaciones()))
                .param("actualizadoPor", req.actualizadoPor())
                .update();

        // Guardar también versión histórica por consulta / cita (si la tabla existe)
        if (!tablaOdontogramaHistorialExiste()) {
            return;
        }
        String motivo = blankToNull(req.motivoConsulta());
        if (motivo == null && req.consultaId() != null) {
            motivo = jdbc.sql("SELECT motivo_consulta FROM consultas_evolucion WHERE id = :cid")
                    .param("cid", req.consultaId())
                    .query(String.class)
                    .optional()
                    .orElse(null);
        }
        if (motivo == null && req.citaId() != null) {
            motivo = jdbc.sql("SELECT motivo FROM citas WHERE id = :cid")
                    .param("cid", req.citaId())
                    .query(String.class)
                    .optional()
                    .orElse(null);
        }

        UUID existingSnapshotId = null;
        if (req.consultaId() != null) {
            existingSnapshotId = jdbc.sql("""
                    SELECT id FROM odontograma_historial
                    WHERE paciente_id = :pacienteId AND consulta_id = :consultaId
                    ORDER BY creado_en DESC LIMIT 1
                    """)
                    .param("pacienteId", pacienteId)
                    .param("consultaId", req.consultaId())
                    .query(UUID.class)
                    .optional()
                    .orElse(null);
        } else if (req.citaId() != null) {
            existingSnapshotId = jdbc.sql("""
                    SELECT id FROM odontograma_historial
                    WHERE paciente_id = :pacienteId AND cita_id = :citaId AND consulta_id IS NULL
                    ORDER BY creado_en DESC LIMIT 1
                    """)
                    .param("pacienteId", pacienteId)
                    .param("citaId", req.citaId())
                    .query(UUID.class)
                    .optional()
                    .orElse(null);
        } else {
            existingSnapshotId = jdbc.sql("""
                    SELECT id FROM odontograma_historial
                    WHERE paciente_id = :pacienteId
                      AND consulta_id IS NULL
                      AND cita_id IS NULL
                      AND creado_en::date = CURRENT_DATE
                    ORDER BY creado_en DESC LIMIT 1
                    """)
                    .param("pacienteId", pacienteId)
                    .query(UUID.class)
                    .optional()
                    .orElse(null);
        }

        if (existingSnapshotId != null) {
            jdbc.sql("""
                    UPDATE odontograma_historial
                    SET tipo_denticion = :tipoDenticion,
                        piezas = CAST(:piezas AS JSONB),
                        observaciones = :observaciones,
                        motivo_consulta = COALESCE(:motivoConsulta, motivo_consulta),
                        registrado_por = COALESCE(:registradoPor, registrado_por),
                        creado_en = NOW()
                    WHERE id = :id
                    """)
                    .param("id", existingSnapshotId)
                    .param("tipoDenticion", tipo)
                    .param("piezas", piezasJson)
                    .param("observaciones", blankToNull(req.observaciones()))
                    .param("motivoConsulta", motivo)
                    .param("registradoPor", req.actualizadoPor())
                    .update();
        } else {
            jdbc.sql("""
                    INSERT INTO odontograma_historial (
                        paciente_id, consulta_id, cita_id, motivo_consulta,
                        tipo_denticion, piezas, observaciones, registrado_por
                    )
                    VALUES (
                        :pacienteId, :consultaId, :citaId, :motivoConsulta,
                        :tipoDenticion, CAST(:piezas AS JSONB), :observaciones, :registradoPor
                    )
                    """)
                    .param("pacienteId", pacienteId)
                    .param("consultaId", req.consultaId())
                    .param("citaId", req.citaId())
                    .param("motivoConsulta", motivo)
                    .param("tipoDenticion", tipo)
                    .param("piezas", piezasJson)
                    .param("observaciones", blankToNull(req.observaciones()))
                    .param("registradoPor", req.actualizadoPor())
                    .update();
        }
    }

    private boolean tablaOdontogramaHistorialExiste() {
        Boolean exists = jdbc.sql("SELECT to_regclass('public.odontograma_historial') IS NOT NULL")
                .query(Boolean.class)
                .single();
        return Boolean.TRUE.equals(exists);
    }

    public List<OdontogramaHistorialDto> listarHistorialOdontograma(UUID pacienteId) {
        if (!tablaOdontogramaHistorialExiste()) {
            return List.of();
        }
        return jdbc.sql("""
                SELECT
                    oh.id,
                    oh.paciente_id,
                    oh.consulta_id,
                    oh.cita_id,
                    COALESCE(oh.motivo_consulta, ce.motivo_consulta, ci.motivo, 'Actualización de odontograma') AS motivo_consulta,
                    ce.diagnostico AS consulta_diagnostico,
                    COALESCE(ce.fecha_consulta, oh.creado_en) AS fecha_consulta,
                    oh.tipo_denticion,
                    oh.piezas::TEXT AS piezas_json,
                    oh.observaciones,
                    oh.registrado_por,
                    CASE
                        WHEN p.id IS NOT NULL THEN p.nombre || ' ' || p.apellidos
                        ELSE NULL
                    END AS registrado_por_nombre,
                    oh.creado_en
                FROM odontograma_historial oh
                LEFT JOIN consultas_evolucion ce ON ce.id = oh.consulta_id
                LEFT JOIN citas ci ON ci.id = oh.cita_id
                LEFT JOIN personal p ON p.id = oh.registrado_por
                WHERE oh.paciente_id = :pacienteId
                ORDER BY COALESCE(ce.fecha_consulta, oh.creado_en) DESC, oh.creado_en DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> {
                    Map<String, Object> piezas = parseJsonMap(rs.getString("piezas_json"));
                    return new OdontogramaHistorialDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("paciente_id", UUID.class),
                            rs.getObject("consulta_id", UUID.class),
                            rs.getObject("cita_id", UUID.class),
                            rs.getString("motivo_consulta"),
                            rs.getString("consulta_diagnostico"),
                            rs.getObject("fecha_consulta", OffsetDateTime.class),
                            rs.getString("tipo_denticion"),
                            piezas != null ? piezas : Map.of(),
                            rs.getString("observaciones"),
                            rs.getObject("registrado_por", UUID.class),
                            rs.getString("registrado_por_nombre"),
                            rs.getObject("creado_en", OffsetDateTime.class)
                    );
                })
                .list();
    }

    public void vincularOdontogramaAConsulta(UUID pacienteId, UUID consultaId, UUID citaId, String motivoConsulta) {
        if (!tablaOdontogramaHistorialExiste()) {
            return;
        }
        UUID targetId = null;
        if (citaId != null) {
            targetId = jdbc.sql("""
                    SELECT id FROM odontograma_historial
                    WHERE paciente_id = :pacienteId AND cita_id = :citaId AND consulta_id IS NULL
                    ORDER BY creado_en DESC LIMIT 1
                    """)
                    .param("pacienteId", pacienteId)
                    .param("citaId", citaId)
                    .query(UUID.class)
                    .optional()
                    .orElse(null);
        }
        if (targetId == null) {
            targetId = jdbc.sql("""
                    SELECT id FROM odontograma_historial
                    WHERE paciente_id = :pacienteId
                      AND consulta_id IS NULL
                      AND creado_en >= NOW() - INTERVAL '12 hours'
                    ORDER BY creado_en DESC LIMIT 1
                    """)
                    .param("pacienteId", pacienteId)
                    .query(UUID.class)
                    .optional()
                    .orElse(null);
        }
        if (targetId != null) {
            jdbc.sql("""
                    UPDATE odontograma_historial
                    SET consulta_id = :consultaId,
                        motivo_consulta = COALESCE(:motivoConsulta, motivo_consulta)
                    WHERE id = :id
                    """)
                    .param("id", targetId)
                    .param("consultaId", consultaId)
                    .param("motivoConsulta", blankToNull(motivoConsulta))
                    .update();
        }
    }

    // -------------------------------------------------------------------------
    // Receta individual (para PDF) y Consentimientos Informados
    // -------------------------------------------------------------------------
    public Optional<RecetaMedicaDto> obtenerRecetaPorId(UUID recetaId) {
        Optional<UUID> pacienteIdOpt = jdbc.sql("SELECT paciente_id FROM recetas_medicas WHERE id = :id")
                .param("id", recetaId)
                .query(UUID.class)
                .optional();
        if (pacienteIdOpt.isEmpty()) {
            return Optional.empty();
        }
        return listarRecetasPaciente(pacienteIdOpt.get()).stream()
                .filter(r -> recetaId.equals(r.id()))
                .findFirst();
    }

    public List<ConsentimientoInformadoDto> listarConsentimientosPaciente(UUID pacienteId) {
        Boolean exists = jdbc.sql("SELECT to_regclass('public.consentimientos_informados') IS NOT NULL")
                .query(Boolean.class)
                .single();
        if (!Boolean.TRUE.equals(exists)) {
            return List.of();
        }
        return jdbc.sql("""
                SELECT
                    id, folio, paciente_id, consulta_id, plantilla_id, odontologo_id,
                    titulo_documento, procedimiento, diagnostico, tratamiento_descripcion,
                    piezas_dentales, riesgos, beneficios, alternativas, cuidados,
                    texto_final_resuelto, clinica_nombre, clinica_domicilio,
                    doctor_nombre, doctor_profesion, doctor_cedula,
                    paciente_nombre, paciente_edad, paciente_alergias,
                    nombre_tutor_legal, parentesco_tutor, requiere_testigos,
                    testigo_1_nombre, testigo_2_nombre, estado, fecha_emision
                FROM consentimientos_informados
                WHERE paciente_id = :pacienteId
                ORDER BY fecha_emision DESC, creado_en DESC
                """)
                .param("pacienteId", pacienteId)
                .query((rs, rowNum) -> mapConsentimiento(rs))
                .list();
    }

    public Optional<ConsentimientoInformadoDto> obtenerConsentimientoPorId(UUID id) {
        Boolean exists = jdbc.sql("SELECT to_regclass('public.consentimientos_informados') IS NOT NULL")
                .query(Boolean.class)
                .single();
        if (!Boolean.TRUE.equals(exists)) {
            return Optional.empty();
        }
        return jdbc.sql("""
                SELECT
                    id, folio, paciente_id, consulta_id, plantilla_id, odontologo_id,
                    titulo_documento, procedimiento, diagnostico, tratamiento_descripcion,
                    piezas_dentales, riesgos, beneficios, alternativas, cuidados,
                    texto_final_resuelto, clinica_nombre, clinica_domicilio,
                    doctor_nombre, doctor_profesion, doctor_cedula,
                    paciente_nombre, paciente_edad, paciente_alergias,
                    nombre_tutor_legal, parentesco_tutor, requiere_testigos,
                    testigo_1_nombre, testigo_2_nombre, estado, fecha_emision
                FROM consentimientos_informados
                WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> mapConsentimiento(rs))
                .optional();
    }

    public UUID insertarConsentimiento(String folio, UUID pacienteId, CrearConsentimientoRequest req) {
        return jdbc.sql("""
                INSERT INTO consentimientos_informados (
                    folio, paciente_id, consulta_id, plantilla_id, odontologo_id,
                    titulo_documento, procedimiento, diagnostico, tratamiento_descripcion,
                    piezas_dentales, riesgos, beneficios, alternativas, cuidados,
                    texto_final_resuelto, clinica_nombre, clinica_domicilio,
                    doctor_nombre, doctor_profesion, doctor_cedula,
                    paciente_nombre, paciente_edad, paciente_alergias,
                    nombre_tutor_legal, parentesco_tutor, requiere_testigos,
                    testigo_1_nombre, testigo_2_nombre
                )
                VALUES (
                    :folio, :pacienteId, :consultaId, :plantillaId, :odontologoId,
                    :tituloDocumento, :procedimiento, :diagnostico, :tratamientoDescripcion,
                    :piezasDentales, :riesgos, :beneficios, :alternativas, :cuidados,
                    :textoFinalResuelto, :clinicaNombre, :clinicaDomicilio,
                    :doctorNombre, :doctorProfesion, :doctorCedula,
                    :pacienteNombre, :pacienteEdad, :pacienteAlergias,
                    :nombreTutorLegal, :parentescoTutor, :requiereTestigos,
                    :testigo1Nombre, :testigo2Nombre
                )
                RETURNING id
                """)
                .param("folio", folio)
                .param("pacienteId", pacienteId)
                .param("consultaId", req.consultaId())
                .param("plantillaId", req.plantillaId())
                .param("odontologoId", req.odontologoId())
                .param("tituloDocumento", req.tituloDocumento().trim())
                .param("procedimiento", blankToNull(req.procedimiento()))
                .param("diagnostico", blankToNull(req.diagnostico()))
                .param("tratamientoDescripcion", req.tratamientoDescripcion().trim())
                .param("piezasDentales", blankToNull(req.piezasDentales()))
                .param("riesgos", req.riesgos().trim())
                .param("beneficios", blankToNull(req.beneficios()))
                .param("alternativas", blankToNull(req.alternativas()))
                .param("cuidados", blankToNull(req.cuidados()))
                .param("textoFinalResuelto", req.textoFinalResuelto().trim())
                .param("clinicaNombre", blankToNull(req.clinicaNombre()))
                .param("clinicaDomicilio", blankToNull(req.clinicaDomicilio()))
                .param("doctorNombre", blankToNull(req.doctorNombre()))
                .param("doctorProfesion", blankToNull(req.doctorProfesion()))
                .param("doctorCedula", blankToNull(req.doctorCedula()))
                .param("pacienteNombre", blankToNull(req.pacienteNombre()))
                .param("pacienteEdad", blankToNull(req.pacienteEdad()))
                .param("pacienteAlergias", blankToNull(req.pacienteAlergias()))
                .param("nombreTutorLegal", blankToNull(req.nombreTutorLegal()))
                .param("parentescoTutor", blankToNull(req.parentescoTutor()))
                .param("requiereTestigos", req.requiereTestigos() == null || req.requiereTestigos())
                .param("testigo1Nombre", blankToNull(req.testigo1Nombre()))
                .param("testigo2Nombre", blankToNull(req.testigo2Nombre()))
                .query(UUID.class)
                .single();
    }

    public void actualizarEstadoConsentimiento(UUID id, String estado) {
        int rows = jdbc.sql("""
                UPDATE consentimientos_informados
                SET estado = :estado
                WHERE id = :id
                """)
                .param("id", id)
                .param("estado", estado.trim().toLowerCase())
                .update();
        if (rows == 0) {
            throw new NoSuchElementException("Consentimiento informado no encontrado");
        }
    }

    private ConsentimientoInformadoDto mapConsentimiento(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new ConsentimientoInformadoDto(
                rs.getObject("id", UUID.class),
                rs.getString("folio"),
                rs.getObject("paciente_id", UUID.class),
                rs.getObject("consulta_id", UUID.class),
                rs.getObject("plantilla_id", UUID.class),
                rs.getObject("odontologo_id", UUID.class),
                rs.getString("titulo_documento"),
                rs.getString("procedimiento"),
                rs.getString("diagnostico"),
                rs.getString("tratamiento_descripcion"),
                rs.getString("piezas_dentales"),
                rs.getString("riesgos"),
                rs.getString("beneficios"),
                rs.getString("alternativas"),
                rs.getString("cuidados"),
                rs.getString("texto_final_resuelto"),
                rs.getString("clinica_nombre"),
                rs.getString("clinica_domicilio"),
                rs.getString("doctor_nombre"),
                rs.getString("doctor_profesion"),
                rs.getString("doctor_cedula"),
                rs.getString("paciente_nombre"),
                rs.getString("paciente_edad"),
                rs.getString("paciente_alergias"),
                rs.getString("nombre_tutor_legal"),
                rs.getString("parentesco_tutor"),
                rs.getBoolean("requiere_testigos"),
                rs.getString("testigo_1_nombre"),
                rs.getString("testigo_2_nombre"),
                rs.getString("estado"),
                rs.getObject("fecha_emision", OffsetDateTime.class)
        );
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------
    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private Map<String, Object> parseJsonMap(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Map.of("raw", json);
        }
    }

    private String toJsonOrNull(Map<String, Object> map) {
        if (map == null || map.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(map);
        } catch (Exception e) {
            throw new IllegalArgumentException("Signos vitales con formato JSON inválido");
        }
    }
}
