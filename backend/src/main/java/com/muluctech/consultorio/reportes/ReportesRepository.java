package com.muluctech.consultorio.reportes;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.muluctech.consultorio.reportes.ReportesDtos.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.*;

@Repository
public class ReportesRepository {

    private static final Map<String, String> HALLAZGO_LABELS = Map.ofEntries(
            Map.entry("caries", "Caries"),
            Map.entry("obturacion", "Obturación / Resina"),
            Map.entry("sellante", "Sellante"),
            Map.entry("fractura", "Fractura"),
            Map.entry("corona", "Corona"),
            Map.entry("endodoncia", "Endodoncia"),
            Map.entry("extraccion_indicada", "Extracción indicada"),
            Map.entry("ausente", "Ausente"),
            Map.entry("implante", "Implante"),
            Map.entry("protesis", "Prótesis")
    );

    private static final Map<String, String> ESTADO_CITA_LABELS = Map.ofEntries(
            Map.entry("programada", "Programada"),
            Map.entry("confirmada", "Confirmada"),
            Map.entry("en_sala", "En sala"),
            Map.entry("en_atencion", "En atención"),
            Map.entry("completada", "Completada"),
            Map.entry("cancelada", "Cancelada"),
            Map.entry("no_asistio", "No asistió")
    );

    private static final Map<String, String> METODO_PAGO_LABELS = Map.ofEntries(
            Map.entry("efectivo", "Efectivo"),
            Map.entry("tarjeta_credito", "Tarjeta de crédito"),
            Map.entry("tarjeta_debito", "Tarjeta de débito"),
            Map.entry("transferencia", "Transferencia"),
            Map.entry("cheque", "Cheque"),
            Map.entry("seguro", "Seguro dental"),
            Map.entry("otro", "Otro")
    );

    private static final Map<String, String> ESTADO_ITEM_LABELS = Map.ofEntries(
            Map.entry("pendiente", "Pendiente"),
            Map.entry("en_progreso", "En progreso"),
            Map.entry("completado", "Completado"),
            Map.entry("cancelado", "Cancelado")
    );

    private static final Map<String, String> ESTADO_CONSENT_LABELS = Map.ofEntries(
            Map.entry("firmado", "Firmado"),
            Map.entry("emitido", "Pendiente de firma"),
            Map.entry("anulado", "Anulado")
    );

    private final JdbcClient jdbc;
    private final ObjectMapper objectMapper;

    public ReportesRepository(JdbcClient jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    // -------------------------------------------------------------------------
    // 1. REPORTE DE ATENCIÓN DE PACIENTES Y PRODUCTIVIDAD CLÍNICA
    // -------------------------------------------------------------------------
    public AtencionReporteDto obtenerReporteAtencion(
            LocalDate desde,
            LocalDate hasta,
            UUID odontologoId,
            String sexo
    ) {
        OffsetDateTime fromTs = startOfDay(desde);
        OffsetDateTime toTs = endExclusive(hasta);
        String sexoNorm = normalizeSexo(sexo);

        long totalConsultas = jdbc.sql("""
                SELECT COUNT(*)
                FROM consultas_evolucion ce
                JOIN pacientes p ON p.id = ce.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR ce.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query(Long.class)
                .single();

        long pacientesUnicos = jdbc.sql("""
                SELECT COUNT(DISTINCT ce.paciente_id)
                FROM consultas_evolucion ce
                JOIN pacientes p ON p.id = ce.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR ce.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query(Long.class)
                .single();

        record CitaTotals(long total, long completadas, long canceladas, long noAsistio, long primeraVez) {}
        CitaTotals citaTotals = jdbc.sql("""
                SELECT COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE c.estado = 'completada') AS completadas,
                       COUNT(*) FILTER (WHERE c.estado = 'cancelada') AS canceladas,
                       COUNT(*) FILTER (WHERE c.estado = 'no_asistio') AS no_asistio,
                       COUNT(*) FILTER (WHERE c.es_primera_vez = TRUE) AS primera_vez
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR c.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new CitaTotals(
                        rs.getLong("total"),
                        rs.getLong("completadas"),
                        rs.getLong("canceladas"),
                        rs.getLong("no_asistio"),
                        rs.getLong("primera_vez")
                ))
                .single();

        long citasSubsecuentes = Math.max(0, citaTotals.total() - citaTotals.primeraVez());
        double tasaAsistencia = pct(citaTotals.completadas(), citaTotals.total());
        double tasaInasistencia = pct(citaTotals.noAsistio(), citaTotals.total());

        // Monthly trend: citas vs consultas
        Map<String, long[]> monthlyMap = new TreeMap<>();
        jdbc.sql("""
                SELECT TO_CHAR(DATE_TRUNC('month', c.fecha_hora_inicio), 'YYYY-MM') AS periodo,
                       COUNT(*) AS cnt
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR c.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY 1
                ORDER BY 1
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> {
                    monthlyMap.computeIfAbsent(rs.getString("periodo"), k -> new long[2])[0] = rs.getLong("cnt");
                    return 0;
                }).list();

        jdbc.sql("""
                SELECT TO_CHAR(DATE_TRUNC('month', ce.fecha_consulta), 'YYYY-MM') AS periodo,
                       COUNT(*) AS cnt
                FROM consultas_evolucion ce
                JOIN pacientes p ON p.id = ce.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR ce.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY 1
                ORDER BY 1
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> {
                    monthlyMap.computeIfAbsent(rs.getString("periodo"), k -> new long[2])[1] = rs.getLong("cnt");
                    return 0;
                }).list();

        List<SerieMensualDto> tendenciaMensual = monthlyMap.entrySet().stream()
                .map(e -> new SerieMensualDto(e.getKey(), e.getValue()[0], e.getValue()[1], BigDecimal.ZERO))
                .toList();

        List<LabelCountDto> citasPorEstado = jdbc.sql("""
                SELECT c.estado::TEXT AS estado, COUNT(*) AS cnt
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR c.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY c.estado
                ORDER BY cnt DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> {
                    String st = rs.getString("estado");
                    return new LabelCountDto(st, ESTADO_CITA_LABELS.getOrDefault(st, st), rs.getLong("cnt"));
                })
                .list();

        List<LabelCountDto> consultasPorOdontologo = jdbc.sql("""
                SELECT per.nombre || ' ' || per.apellidos AS doctor, COUNT(*) AS cnt
                FROM consultas_evolucion ce
                JOIN personal per ON per.id = ce.odontologo_id
                JOIN pacientes p ON p.id = ce.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR ce.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY per.id, doctor
                ORDER BY cnt DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new LabelCountDto(rs.getString("doctor"), rs.getLong("cnt")))
                .list();

        List<LabelCountDto> citasPorConsultorio = jdbc.sql("""
                SELECT COALESCE(NULLIF(TRIM(c.consultorio_sala), ''), 'Sin asignar') AS sala, COUNT(*) AS cnt
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR c.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY sala
                ORDER BY cnt DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new LabelCountDto(rs.getString("sala"), rs.getLong("cnt")))
                .list();

        List<LabelCountDto> citasPorOrigen = jdbc.sql("""
                SELECT CASE WHEN LOWER(COALESCE(c.origen, 'interno')) = 'publico'
                            THEN 'Portal Público Online'
                            ELSE 'Agenda Interna' END AS origen_lbl,
                       COUNT(*) AS cnt
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR c.fecha_hora_inicio < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR c.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY origen_lbl
                ORDER BY cnt DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new LabelCountDto(rs.getString("origen_lbl"), rs.getLong("cnt")))
                .list();

        return new AtencionReporteDto(
                totalConsultas,
                citaTotals.total(),
                citaTotals.completadas(),
                citaTotals.canceladas(),
                citaTotals.noAsistio(),
                pacientesUnicos,
                citaTotals.primeraVez(),
                citasSubsecuentes,
                tasaAsistencia,
                tasaInasistencia,
                tendenciaMensual,
                citasPorEstado,
                consultasPorOdontologo,
                citasPorConsultorio,
                citasPorOrigen
        );
    }

    // -------------------------------------------------------------------------
    // 2. REPORTE DE EPIDEMIOLOGÍA BUCAL (CIE-10 + ODONTOGRAMA + PIEZAS FDI)
    // -------------------------------------------------------------------------
    public EpidemiologiaReporteDto obtenerReporteEpidemiologia(
            LocalDate desde,
            LocalDate hasta,
            UUID odontologoId,
            String sexo
    ) {
        OffsetDateTime fromTs = startOfDay(desde);
        OffsetDateTime toTs = endExclusive(hasta);
        String sexoNorm = normalizeSexo(sexo);

        long totalConCie10 = jdbc.sql("""
                SELECT COUNT(*)
                FROM consultas_evolucion ce
                JOIN pacientes p ON p.id = ce.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND ce.codigo_cie10 IS NOT NULL
                  AND TRIM(ce.codigo_cie10) <> ''
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR ce.odontologo_id = CAST(:odonId AS UUID))
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .param("sexo", sexoNorm)
                .query(Long.class)
                .single();

        boolean hasCie10Table = tableExists("catalogo_cie10");
        List<LabelCountDto> topCie10;
        if (hasCie10Table) {
            topCie10 = jdbc.sql("""
                    SELECT UPPER(TRIM(ce.codigo_cie10)) AS codigo,
                           COALESCE(MAX(cat.nombre), MAX(ce.diagnostico)) AS nombre,
                           COUNT(*) AS cnt
                    FROM consultas_evolucion ce
                    JOIN pacientes p ON p.id = ce.paciente_id
                    LEFT JOIN catalogo_cie10 cat
                      ON REPLACE(UPPER(cat.codigo), '.', '') = REPLACE(UPPER(TRIM(ce.codigo_cie10)), '.', '')
                    WHERE p.eliminado_en IS NULL
                      AND ce.codigo_cie10 IS NOT NULL
                      AND TRIM(ce.codigo_cie10) <> ''
                      AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta >= CAST(:fromTs AS TIMESTAMPTZ))
                      AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta < CAST(:toTs AS TIMESTAMPTZ))
                      AND (CAST(:odonId AS UUID) IS NULL OR ce.odontologo_id = CAST(:odonId AS UUID))
                      AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                    GROUP BY UPPER(TRIM(ce.codigo_cie10))
                    ORDER BY cnt DESC, codigo ASC
                    LIMIT 10
                    """)
                    .param("fromTs", fromTs)
                    .param("toTs", toTs)
                    .param("odonId", odontologoId)
                    .param("sexo", sexoNorm)
                    .query((rs, rowNum) -> {
                        String code = rs.getString("codigo");
                        String name = rs.getString("nombre");
                        return new LabelCountDto(code, code + " — " + (name != null ? name : code), rs.getLong("cnt"));
                    })
                    .list();
        } else {
            topCie10 = jdbc.sql("""
                    SELECT UPPER(TRIM(ce.codigo_cie10)) AS codigo,
                           MAX(ce.diagnostico) AS nombre,
                           COUNT(*) AS cnt
                    FROM consultas_evolucion ce
                    JOIN pacientes p ON p.id = ce.paciente_id
                    WHERE p.eliminado_en IS NULL
                      AND ce.codigo_cie10 IS NOT NULL
                      AND TRIM(ce.codigo_cie10) <> ''
                      AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta >= CAST(:fromTs AS TIMESTAMPTZ))
                      AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ce.fecha_consulta < CAST(:toTs AS TIMESTAMPTZ))
                      AND (CAST(:odonId AS UUID) IS NULL OR ce.odontologo_id = CAST(:odonId AS UUID))
                      AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                    GROUP BY UPPER(TRIM(ce.codigo_cie10))
                    ORDER BY cnt DESC, codigo ASC
                    LIMIT 10
                    """)
                    .param("fromTs", fromTs)
                    .param("toTs", toTs)
                    .param("odonId", odontologoId)
                    .param("sexo", sexoNorm)
                    .query((rs, rowNum) -> {
                        String code = rs.getString("codigo");
                        String name = rs.getString("nombre");
                        return new LabelCountDto(code, code + " — " + (name != null ? name : code), rs.getLong("cnt"));
                    })
                    .list();
        }

        // Odontograms aggregation
        List<String> piezasJsonList = List.of();
        if (tableExists("odontogramas")) {
            piezasJsonList = jdbc.sql("""
                    SELECT o.piezas::TEXT
                    FROM odontogramas o
                    JOIN pacientes p ON p.id = o.paciente_id
                    WHERE p.eliminado_en IS NULL
                      AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR o.actualizado_en >= CAST(:fromTs AS TIMESTAMPTZ))
                      AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR o.actualizado_en < CAST(:toTs AS TIMESTAMPTZ))
                      AND (CAST(:odonId AS UUID) IS NULL OR o.actualizado_por = CAST(:odonId AS UUID))
                      AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                    """)
                    .param("fromTs", fromTs)
                    .param("toTs", toTs)
                    .param("odonId", odontologoId)
                    .param("sexo", sexoNorm)
                    .query(String.class)
                    .list();
        }

        OdontogramaAggregation agg = agregarOdontogramas(piezasJsonList);

        long casosUrgencia = jdbc.sql("""
                SELECT COUNT(*)
                FROM historiales_clinicos hc
                JOIN pacientes p ON p.id = hc.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND hc.atencion_urgencia = TRUE
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("sexo", sexoNorm)
                .query(Long.class)
                .single();

        return new EpidemiologiaReporteDto(
                totalConCie10,
                agg.odontogramasEvaluados(),
                agg.totalHallazgos(),
                agg.promedioHallazgosPorPaciente(),
                agg.pacientesConCariesPct(),
                casosUrgencia,
                topCie10,
                agg.hallazgosPorTipo(),
                agg.topPiezasFdi()
        );
    }

    // -------------------------------------------------------------------------
    // 3. REPORTE DE PERFIL DEMOGRÁFICO Y RIESGO SISTÉMICO
    // -------------------------------------------------------------------------
    public DemografiaRiesgoReporteDto obtenerReporteDemografiaRiesgo(
            LocalDate desde,
            LocalDate hasta,
            String sexo
    ) {
        OffsetDateTime fromTs = startOfDay(desde);
        OffsetDateTime toTs = endExclusive(hasta);
        String sexoNorm = normalizeSexo(sexo);

        record DemoKpis(long totalActivos, long nuevosPeriodo, double edadProm) {}
        DemoKpis kpis = jdbc.sql("""
                SELECT COUNT(*) AS total_activos,
                       COUNT(*) FILTER (
                           WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR p.creado_en >= CAST(:fromTs AS TIMESTAMPTZ))
                             AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR p.creado_en < CAST(:toTs AS TIMESTAMPTZ))
                       ) AS nuevos_periodo,
                       COALESCE(ROUND(AVG(EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.fecha_nacimiento)))::NUMERIC, 1), 0) AS edad_prom
                FROM pacientes p
                WHERE p.eliminado_en IS NULL
                  AND p.activo = TRUE
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new DemoKpis(
                        rs.getLong("total_activos"),
                        rs.getLong("nuevos_periodo"),
                        rs.getDouble("edad_prom")
                ))
                .single();

        // Age & Sex grouped brackets
        Map<String, long[]> brackets = new LinkedHashMap<>();
        brackets.put("0-12 años", new long[3]);
        brackets.put("13-17 años", new long[3]);
        brackets.put("18-35 años", new long[3]);
        brackets.put("36-59 años", new long[3]);
        brackets.put("60+ años", new long[3]);

        jdbc.sql("""
                SELECT CASE
                           WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.fecha_nacimiento)) <= 12 THEN '0-12 años'
                           WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.fecha_nacimiento)) <= 17 THEN '13-17 años'
                           WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.fecha_nacimiento)) <= 35 THEN '18-35 años'
                           WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.fecha_nacimiento)) <= 59 THEN '36-59 años'
                           ELSE '60+ años'
                       END AS rango,
                       p.sexo::TEXT AS sexo,
                       COUNT(*) AS cnt
                FROM pacientes p
                WHERE p.eliminado_en IS NULL
                  AND p.activo = TRUE
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY rango, p.sexo
                """)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> {
                    long[] arr = brackets.get(rs.getString("rango"));
                    if (arr != null) {
                        String sx = rs.getString("sexo");
                        long cnt = rs.getLong("cnt");
                        if ("femenino".equals(sx)) arr[0] += cnt;
                        else if ("masculino".equals(sx)) arr[1] += cnt;
                        else arr[2] += cnt;
                    }
                    return 0;
                }).list();

        List<GrupoEtarioSexoDto> distribucionEdadSexo = brackets.entrySet().stream()
                .map(e -> new GrupoEtarioSexoDto(e.getKey(), e.getValue()[0], e.getValue()[1], e.getValue()[2]))
                .toList();

        // Systemic risk & pathologies
        record PatologiasRow(
                long conAlguna,
                long diabetes,
                long hipertension,
                long cardiopatia,
                long coagulacion,
                long embarazo,
                long cancer,
                long tabaquismo,
                long alcohol,
                long urgencia
        ) {}
        PatologiasRow pat = jdbc.sql("""
                SELECT COUNT(*) FILTER (
                           WHERE hc.es_diabetico OR hc.es_hipertenso OR hc.tiene_cardiopatia
                              OR hc.tiene_problemas_coagulacion OR hc.esta_embarazada OR hc.en_atencion_cancer
                       ) AS con_alguna,
                       COUNT(*) FILTER (WHERE hc.es_diabetico) AS diabetes,
                       COUNT(*) FILTER (WHERE hc.es_hipertenso) AS hipertension,
                       COUNT(*) FILTER (WHERE hc.tiene_cardiopatia) AS cardiopatia,
                       COUNT(*) FILTER (WHERE hc.tiene_problemas_coagulacion) AS coagulacion,
                       COUNT(*) FILTER (WHERE hc.esta_embarazada) AS embarazo,
                       COUNT(*) FILTER (WHERE hc.en_atencion_cancer) AS cancer,
                       COUNT(*) FILTER (WHERE hc.fuma) AS tabaquismo,
                       COUNT(*) FILTER (WHERE hc.consume_alcohol) AS alcohol,
                       COUNT(*) FILTER (WHERE hc.atencion_urgencia) AS urgencia
                FROM historiales_clinicos hc
                JOIN pacientes p ON p.id = hc.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND p.activo = TRUE
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new PatologiasRow(
                        rs.getLong("con_alguna"),
                        rs.getLong("diabetes"),
                        rs.getLong("hipertension"),
                        rs.getLong("cardiopatia"),
                        rs.getLong("coagulacion"),
                        rs.getLong("embarazo"),
                        rs.getLong("cancer"),
                        rs.getLong("tabaquismo"),
                        rs.getLong("alcohol"),
                        rs.getLong("urgencia")
                ))
                .single();

        List<LabelCountDto> prevalenciaPatologias = new ArrayList<>(List.of(
                new LabelCountDto("Hipertensión", pat.hipertension()),
                new LabelCountDto("Diabetes", pat.diabetes()),
                new LabelCountDto("Tabaquismo", pat.tabaquismo()),
                new LabelCountDto("Consumo de alcohol", pat.alcohol()),
                new LabelCountDto("Cardiopatía", pat.cardiopatia()),
                new LabelCountDto("Problemas de coagulación", pat.coagulacion()),
                new LabelCountDto("Embarazo", pat.embarazo()),
                new LabelCountDto("Atención oncológica", pat.cancer()),
                new LabelCountDto("Atención de urgencia", pat.urgencia())
        ));
        prevalenciaPatologias.sort(Comparator.comparingLong(LabelCountDto::count).reversed());

        long pacientesConAlergias = jdbc.sql("""
                SELECT COUNT(DISTINCT a.paciente_id)
                FROM alergias_paciente a
                JOIN pacientes p ON p.id = a.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND p.activo = TRUE
                  AND a.activa = TRUE
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                """)
                .param("sexo", sexoNorm)
                .query(Long.class)
                .single();

        List<LabelCountDto> topAlergias = jdbc.sql("""
                SELECT INITCAP(LOWER(TRIM(a.sustancia))) AS sustancia, COUNT(*) AS cnt
                FROM alergias_paciente a
                JOIN pacientes p ON p.id = a.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND p.activo = TRUE
                  AND a.activa = TRUE
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY INITCAP(LOWER(TRIM(a.sustancia)))
                ORDER BY cnt DESC, sustancia ASC
                LIMIT 10
                """)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new LabelCountDto(rs.getString("sustancia"), rs.getLong("cnt")))
                .list();

        List<LabelCountDto> distribucionAseguradoras = jdbc.sql("""
                SELECT COALESCE(NULLIF(TRIM(p.aseguradora), ''), 'Particular (Sin seguro)') AS aseg,
                       COUNT(*) AS cnt
                FROM pacientes p
                WHERE p.eliminado_en IS NULL
                  AND p.activo = TRUE
                  AND (:sexo IS NULL OR p.sexo::TEXT = :sexo)
                GROUP BY aseg
                ORDER BY cnt DESC
                LIMIT 10
                """)
                .param("sexo", sexoNorm)
                .query((rs, rowNum) -> new LabelCountDto(rs.getString("aseg"), rs.getLong("cnt")))
                .list();

        return new DemografiaRiesgoReporteDto(
                kpis.totalActivos(),
                kpis.nuevosPeriodo(),
                kpis.edadProm(),
                pct(pat.conAlguna(), kpis.totalActivos()),
                pct(pacientesConAlergias, kpis.totalActivos()),
                distribucionEdadSexo,
                prevalenciaPatologias,
                topAlergias,
                distribucionAseguradoras
        );
    }

    // -------------------------------------------------------------------------
    // 4. REPORTE DE FINANZAS, INGRESOS Y CARTERA POR COBRAR (EXCLUSIVO ADMIN)
    // -------------------------------------------------------------------------
    public FinanzasReporteDto obtenerReporteFinanzas(
            LocalDate desde,
            LocalDate hasta,
            UUID odontologoId
    ) {
        OffsetDateTime fromTs = startOfDay(desde);
        OffsetDateTime toTs = endExclusive(hasta);

        record PagosResumen(BigDecimal cobrado, long numPagos) {}
        PagosResumen pagosRes = jdbc.sql("""
                SELECT COALESCE(SUM(pg.monto), 0) AS cobrado,
                       COUNT(*) AS num_pagos
                FROM pagos pg
                LEFT JOIN presupuestos pr ON pr.id = pg.presupuesto_id
                LEFT JOIN citas c ON c.id = pg.cita_id
                WHERE pg.estado = 'completado'
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL
                       OR pr.emitido_por = CAST(:odonId AS UUID)
                       OR c.odontologo_id = CAST(:odonId AS UUID)
                       OR pg.registrado_por = CAST(:odonId AS UUID))
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new PagosResumen(
                        rs.getBigDecimal("cobrado"),
                        rs.getLong("num_pagos")
                ))
                .single();

        record PresResumen(BigDecimal totalPres, long emitidos, long aprobados) {}
        PresResumen presRes = jdbc.sql("""
                SELECT COALESCE(SUM(pr.total), 0) AS total_pres,
                       COUNT(*) AS emitidos,
                       COUNT(*) FILTER (WHERE pr.estado = 'aprobado') AS aprobados
                FROM presupuestos pr
                WHERE (CAST(:desde AS DATE) IS NULL OR pr.fecha_emision >= CAST(:desde AS DATE))
                  AND (CAST(:hasta AS DATE) IS NULL OR pr.fecha_emision <= CAST(:hasta AS DATE))
                  AND (CAST(:odonId AS UUID) IS NULL OR pr.emitido_por = CAST(:odonId AS UUID))
                """)
                .param("desde", desde)
                .param("hasta", hasta)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new PresResumen(
                        rs.getBigDecimal("total_pres"),
                        rs.getLong("emitidos"),
                        rs.getLong("aprobados")
                ))
                .single();

        BigDecimal ticketPromedio = pagosRes.numPagos() > 0
                ? pagosRes.cobrado().divide(BigDecimal.valueOf(pagosRes.numPagos()), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<SerieMensualDto> ingresosMensuales = jdbc.sql("""
                SELECT TO_CHAR(DATE_TRUNC('month', pg.fecha_pago), 'YYYY-MM') AS periodo,
                       COUNT(*) AS cnt,
                       COALESCE(SUM(pg.monto), 0) AS monto
                FROM pagos pg
                LEFT JOIN presupuestos pr ON pr.id = pg.presupuesto_id
                LEFT JOIN citas c ON c.id = pg.cita_id
                WHERE pg.estado = 'completado'
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL
                       OR pr.emitido_por = CAST(:odonId AS UUID)
                       OR c.odontologo_id = CAST(:odonId AS UUID)
                       OR pg.registrado_por = CAST(:odonId AS UUID))
                GROUP BY 1
                ORDER BY 1
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new SerieMensualDto(
                        rs.getString("periodo"),
                        rs.getLong("cnt"),
                        0,
                        rs.getBigDecimal("monto")
                ))
                .list();

        List<LabelCountDto> ingresosPorMetodo = jdbc.sql("""
                SELECT pg.metodo_pago::TEXT AS metodo,
                       COUNT(*) AS cnt,
                       COALESCE(SUM(pg.monto), 0) AS monto
                FROM pagos pg
                LEFT JOIN presupuestos pr ON pr.id = pg.presupuesto_id
                LEFT JOIN citas c ON c.id = pg.cita_id
                WHERE pg.estado = 'completado'
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL
                       OR pr.emitido_por = CAST(:odonId AS UUID)
                       OR c.odontologo_id = CAST(:odonId AS UUID)
                       OR pg.registrado_por = CAST(:odonId AS UUID))
                GROUP BY pg.metodo_pago
                ORDER BY monto DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> {
                    String m = rs.getString("metodo");
                    return new LabelCountDto(m, METODO_PAGO_LABELS.getOrDefault(m, m), rs.getLong("cnt"), rs.getBigDecimal("monto"));
                })
                .list();

        List<LabelCountDto> ingresosPorOdontologo = jdbc.sql("""
                SELECT COALESCE(per.nombre || ' ' || per.apellidos, 'Sin odontólogo asignado') AS doctor,
                       COUNT(*) AS cnt,
                       COALESCE(SUM(pg.monto), 0) AS monto
                FROM pagos pg
                LEFT JOIN presupuestos pr ON pr.id = pg.presupuesto_id
                LEFT JOIN citas c ON c.id = pg.cita_id
                LEFT JOIN personal per ON per.id = COALESCE(pr.emitido_por, c.odontologo_id, pg.registrado_por)
                WHERE pg.estado = 'completado'
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR pg.fecha_pago < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL
                       OR pr.emitido_por = CAST(:odonId AS UUID)
                       OR c.odontologo_id = CAST(:odonId AS UUID)
                       OR pg.registrado_por = CAST(:odonId AS UUID))
                GROUP BY doctor
                ORDER BY monto DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new LabelCountDto(null, rs.getString("doctor"), rs.getLong("cnt"), rs.getBigDecimal("monto")))
                .list();

        List<DeudorResumenDto> carteraPendiente = jdbc.sql("""
                WITH pres_pac AS (
                    SELECT pr.paciente_id, COALESCE(SUM(pr.total), 0) AS total_pres
                    FROM presupuestos pr
                    WHERE pr.estado NOT IN ('rechazado', 'vencido')
                      AND (CAST(:odonId AS UUID) IS NULL OR pr.emitido_por = CAST(:odonId AS UUID))
                    GROUP BY pr.paciente_id
                ),
                pag_pac AS (
                    SELECT pg.paciente_id, COALESCE(SUM(pg.monto), 0) AS total_pag
                    FROM pagos pg
                    LEFT JOIN presupuestos pr ON pr.id = pg.presupuesto_id
                    WHERE pg.estado = 'completado'
                      AND (CAST(:odonId AS UUID) IS NULL OR pr.emitido_por = CAST(:odonId AS UUID))
                    GROUP BY pg.paciente_id
                )
                SELECT p.id,
                       p.numero_expediente,
                       p.nombre || ' ' || p.apellidos AS paciente_nombre,
                       p.telefono_principal,
                       pp.total_pres,
                       COALESCE(pg.total_pag, 0) AS total_pag,
                       GREATEST(pp.total_pres - COALESCE(pg.total_pag, 0), 0) AS saldo
                FROM pres_pac pp
                JOIN pacientes p ON p.id = pp.paciente_id
                LEFT JOIN pag_pac pg ON pg.paciente_id = pp.paciente_id
                WHERE p.eliminado_en IS NULL
                  AND pp.total_pres > COALESCE(pg.total_pag, 0)
                ORDER BY saldo DESC
                LIMIT 20
                """)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new DeudorResumenDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("numero_expediente"),
                        rs.getString("paciente_nombre"),
                        rs.getString("telefono_principal"),
                        rs.getBigDecimal("total_pres"),
                        rs.getBigDecimal("total_pag"),
                        rs.getBigDecimal("saldo")
                ))
                .list();

        BigDecimal saldoPendienteTotal = carteraPendiente.stream()
                .map(DeudorResumenDto::saldoPendiente)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new FinanzasReporteDto(
                pagosRes.cobrado(),
                presRes.totalPres(),
                saldoPendienteTotal,
                ticketPromedio,
                pagosRes.numPagos(),
                presRes.emitidos(),
                presRes.aprobados(),
                pct(presRes.aprobados(), presRes.emitidos()),
                ingresosMensuales,
                ingresosPorMetodo,
                ingresosPorOdontologo,
                carteraPendiente
        );
    }

    // -------------------------------------------------------------------------
    // 5. REPORTE DE TRATAMIENTOS Y PROCEDIMIENTOS MÁS DEMANDADOS
    // -------------------------------------------------------------------------
    public TratamientosReporteDto obtenerReporteTratamientos(
            LocalDate desde,
            LocalDate hasta,
            UUID odontologoId,
            boolean incluirMontos
    ) {
        OffsetDateTime fromTs = startOfDay(desde);
        OffsetDateTime toTs = endExclusive(hasta);

        record ItemsKpi(long total, long completados, long pendientes, long enProgreso, BigDecimal monto) {}
        ItemsKpi kpi = jdbc.sql("""
                SELECT COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE i.estado = 'completado') AS completados,
                       COUNT(*) FILTER (WHERE i.estado = 'pendiente') AS pendientes,
                       COUNT(*) FILTER (WHERE i.estado = 'en_progreso') AS en_progreso,
                       COALESCE(SUM(i.subtotal), 0) AS monto
                FROM plan_tratamiento_items i
                JOIN planes_tratamiento pl ON pl.id = i.plan_id
                WHERE i.estado <> 'cancelado'
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR i.creado_en >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR i.creado_en < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR pl.odontologo_id = CAST(:odonId AS UUID))
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new ItemsKpi(
                        rs.getLong("total"),
                        rs.getLong("completados"),
                        rs.getLong("pendientes"),
                        rs.getLong("en_progreso"),
                        rs.getBigDecimal("monto")
                ))
                .single();

        List<LabelCountDto> topTratamientos = jdbc.sql("""
                SELECT ct.codigo,
                       ct.nombre,
                       SUM(i.cantidad) AS qty,
                       COALESCE(SUM(i.subtotal), 0) AS monto
                FROM plan_tratamiento_items i
                JOIN planes_tratamiento pl ON pl.id = i.plan_id
                JOIN catalogo_tratamientos ct ON ct.id = i.tratamiento_id
                WHERE i.estado <> 'cancelado'
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR i.creado_en >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR i.creado_en < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR pl.odontologo_id = CAST(:odonId AS UUID))
                GROUP BY ct.id, ct.codigo, ct.nombre
                ORDER BY qty DESC, monto DESC
                LIMIT 10
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new LabelCountDto(
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getLong("qty"),
                        incluirMontos ? rs.getBigDecimal("monto") : BigDecimal.ZERO
                ))
                .list();

        List<LabelCountDto> porCategoria = jdbc.sql("""
                SELECT ct.categoria,
                       SUM(i.cantidad) AS qty,
                       COALESCE(SUM(i.subtotal), 0) AS monto
                FROM plan_tratamiento_items i
                JOIN planes_tratamiento pl ON pl.id = i.plan_id
                JOIN catalogo_tratamientos ct ON ct.id = i.tratamiento_id
                WHERE i.estado <> 'cancelado'
                  AND (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR i.creado_en >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR i.creado_en < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR pl.odontologo_id = CAST(:odonId AS UUID))
                GROUP BY ct.categoria
                ORDER BY qty DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new LabelCountDto(
                        null,
                        rs.getString("categoria"),
                        rs.getLong("qty"),
                        incluirMontos ? rs.getBigDecimal("monto") : BigDecimal.ZERO
                ))
                .list();

        List<LabelCountDto> porEstado = jdbc.sql("""
                SELECT i.estado::TEXT AS estado, COUNT(*) AS cnt
                FROM plan_tratamiento_items i
                JOIN planes_tratamiento pl ON pl.id = i.plan_id
                WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR i.creado_en >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR i.creado_en < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR pl.odontologo_id = CAST(:odonId AS UUID))
                GROUP BY i.estado
                ORDER BY cnt DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> {
                    String st = rs.getString("estado");
                    return new LabelCountDto(st, ESTADO_ITEM_LABELS.getOrDefault(st, st), rs.getLong("cnt"));
                })
                .list();

        return new TratamientosReporteDto(
                kpi.total(),
                kpi.completados(),
                kpi.pendientes(),
                kpi.enProgreso(),
                pct(kpi.completados(), kpi.total()),
                incluirMontos ? kpi.monto() : null,
                incluirMontos,
                topTratamientos,
                porCategoria,
                porEstado
        );
    }

    // -------------------------------------------------------------------------
    // 6. REPORTE DE FARMACOVIGILANCIA Y CUMPLIMIENTO DOCUMENTAL
    // -------------------------------------------------------------------------
    public FarmacoLegalReporteDto obtenerReporteFarmacoLegal(
            LocalDate desde,
            LocalDate hasta,
            UUID odontologoId
    ) {
        OffsetDateTime fromTs = startOfDay(desde);
        OffsetDateTime toTs = endExclusive(hasta);

        long totalRecetas = jdbc.sql("""
                SELECT COUNT(*)
                FROM recetas_medicas rm
                WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR rm.odontologo_id = CAST(:odonId AS UUID))
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query(Long.class)
                .single();

        long totalMedicamentos = jdbc.sql("""
                SELECT COUNT(*)
                FROM receta_medicamentos rmed
                JOIN recetas_medicas rm ON rm.id = rmed.receta_id
                WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR rm.odontologo_id = CAST(:odonId AS UUID))
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query(Long.class)
                .single();

        List<LabelCountDto> topMedicamentos = jdbc.sql("""
                SELECT TRIM(rmed.medicamento) AS med, COUNT(*) AS cnt
                FROM receta_medicamentos rmed
                JOIN recetas_medicas rm ON rm.id = rmed.receta_id
                WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR rm.odontologo_id = CAST(:odonId AS UUID))
                GROUP BY TRIM(rmed.medicamento)
                ORDER BY cnt DESC, med ASC
                LIMIT 10
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new LabelCountDto(rs.getString("med"), rs.getLong("cnt")))
                .list();

        List<LabelCountDto> recetasPorVia = jdbc.sql("""
                SELECT COALESCE(NULLIF(TRIM(rmed.via_administracion), ''), 'Oral') AS via, COUNT(*) AS cnt
                FROM receta_medicamentos rmed
                JOIN recetas_medicas rm ON rm.id = rmed.receta_id
                WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision >= CAST(:fromTs AS TIMESTAMPTZ))
                  AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR rm.fecha_emision < CAST(:toTs AS TIMESTAMPTZ))
                  AND (CAST(:odonId AS UUID) IS NULL OR rm.odontologo_id = CAST(:odonId AS UUID))
                GROUP BY via
                ORDER BY cnt DESC
                """)
                .param("fromTs", fromTs)
                .param("toTs", toTs)
                .param("odonId", odontologoId)
                .query((rs, rowNum) -> new LabelCountDto(rs.getString("via"), rs.getLong("cnt")))
                .list();

        long totalConsent = 0, firmados = 0, emitidos = 0, anulados = 0;
        List<LabelCountDto> consentPorEstado = List.of();
        List<LabelCountDto> consentPorProc = List.of();

        if (tableExists("consentimientos_informados")) {
            record ConsentTotals(long total, long firmados, long emitidos, long anulados) {}
            ConsentTotals ct = jdbc.sql("""
                    SELECT COUNT(*) AS total,
                           COUNT(*) FILTER (WHERE ci.estado = 'firmado') AS firmados,
                           COUNT(*) FILTER (WHERE ci.estado = 'emitido') AS emitidos,
                           COUNT(*) FILTER (WHERE ci.estado = 'anulado') AS anulados
                    FROM consentimientos_informados ci
                    WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ci.fecha_emision >= CAST(:fromTs AS TIMESTAMPTZ))
                      AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ci.fecha_emision < CAST(:toTs AS TIMESTAMPTZ))
                      AND (CAST(:odonId AS UUID) IS NULL OR ci.odontologo_id = CAST(:odonId AS UUID))
                    """)
                    .param("fromTs", fromTs)
                    .param("toTs", toTs)
                    .param("odonId", odontologoId)
                    .query((rs, rowNum) -> new ConsentTotals(
                            rs.getLong("total"),
                            rs.getLong("firmados"),
                            rs.getLong("emitidos"),
                            rs.getLong("anulados")
                    ))
                    .single();
            totalConsent = ct.total();
            firmados = ct.firmados();
            emitidos = ct.emitidos();
            anulados = ct.anulados();

            consentPorEstado = jdbc.sql("""
                    SELECT ci.estado, COUNT(*) AS cnt
                    FROM consentimientos_informados ci
                    WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ci.fecha_emision >= CAST(:fromTs AS TIMESTAMPTZ))
                      AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ci.fecha_emision < CAST(:toTs AS TIMESTAMPTZ))
                      AND (CAST(:odonId AS UUID) IS NULL OR ci.odontologo_id = CAST(:odonId AS UUID))
                    GROUP BY ci.estado
                    ORDER BY cnt DESC
                    """)
                    .param("fromTs", fromTs)
                    .param("toTs", toTs)
                    .param("odonId", odontologoId)
                    .query((rs, rowNum) -> {
                        String st = rs.getString("estado");
                        return new LabelCountDto(st, ESTADO_CONSENT_LABELS.getOrDefault(st, st), rs.getLong("cnt"));
                    })
                    .list();

            consentPorProc = jdbc.sql("""
                    SELECT COALESCE(NULLIF(TRIM(ci.procedimiento), ''), 'General') AS proc, COUNT(*) AS cnt
                    FROM consentimientos_informados ci
                    WHERE (CAST(:fromTs AS TIMESTAMPTZ) IS NULL OR ci.fecha_emision >= CAST(:fromTs AS TIMESTAMPTZ))
                      AND (CAST(:toTs AS TIMESTAMPTZ) IS NULL OR ci.fecha_emision < CAST(:toTs AS TIMESTAMPTZ))
                      AND (CAST(:odonId AS UUID) IS NULL OR ci.odontologo_id = CAST(:odonId AS UUID))
                    GROUP BY proc
                    ORDER BY cnt DESC
                    LIMIT 10
                    """)
                    .param("fromTs", fromTs)
                    .param("toTs", toTs)
                    .param("odonId", odontologoId)
                    .query((rs, rowNum) -> new LabelCountDto(rs.getString("proc"), rs.getLong("cnt")))
                    .list();
        }

        long vigentes = Math.max(0, totalConsent - anulados);
        return new FarmacoLegalReporteDto(
                totalRecetas,
                totalMedicamentos,
                totalConsent,
                firmados,
                emitidos,
                anulados,
                pct(firmados, vigentes),
                topMedicamentos,
                recetasPorVia,
                consentPorEstado,
                consentPorProc
        );
    }

    // -------------------------------------------------------------------------
    // PURE HELPER: JSONB ODONTOGRAMA AGGREGATOR (UNIT-TESTABLE)
    // -------------------------------------------------------------------------
    record OdontogramaAggregation(
            long odontogramasEvaluados,
            long totalHallazgos,
            double promedioHallazgosPorPaciente,
            double pacientesConCariesPct,
            List<LabelCountDto> hallazgosPorTipo,
            List<LabelCountDto> topPiezasFdi
    ) {}

    OdontogramaAggregation agregarOdontogramas(List<String> piezasJsonList) {
        if (piezasJsonList == null || piezasJsonList.isEmpty()) {
            return new OdontogramaAggregation(0, 0, 0.0, 0.0, List.of(), List.of());
        }

        Map<String, Long> tipoCounts = new LinkedHashMap<>();
        Map<String, Long> fdiCounts = new HashMap<>();
        long evaluados = 0;
        long totalHallazgos = 0;
        long pacientesConCaries = 0;

        for (String json : piezasJsonList) {
            if (json == null || json.isBlank()) continue;
            try {
                Map<String, Map<String, Object>> piezasMap = objectMapper.readValue(
                        json, new TypeReference<>() {}
                );
                if (piezasMap == null) continue;
                evaluados++;
                boolean hasCaries = false;

                for (Map.Entry<String, Map<String, Object>> entry : piezasMap.entrySet()) {
                    String fdi = entry.getKey();
                    Map<String, Object> piece = entry.getValue();
                    if (piece == null) continue;

                    Set<String> findingsOnTooth = new LinkedHashSet<>();
                    Object estadoObj = piece.get("estado");
                    if (estadoObj instanceof String estado && !estado.isBlank() && !"normal".equalsIgnoreCase(estado)) {
                        findingsOnTooth.add(estado.toLowerCase(Locale.ROOT));
                    }
                    Object supsObj = piece.get("superficies");
                    if (supsObj instanceof Map<?, ?> sups) {
                        for (Object val : sups.values()) {
                            if (val instanceof String cond && !cond.isBlank()) {
                                String c = cond.toLowerCase(Locale.ROOT);
                                findingsOnTooth.add(c);
                                if ("caries".equals(c)) hasCaries = true;
                            }
                        }
                    }

                    if (!findingsOnTooth.isEmpty()) {
                        fdiCounts.merge(fdi, 1L, Long::sum);
                        for (String finding : findingsOnTooth) {
                            tipoCounts.merge(finding, 1L, Long::sum);
                            totalHallazgos++;
                        }
                    }
                }
                if (hasCaries) pacientesConCaries++;
            } catch (Exception ignored) {
                // Skip malformed JSON safely
            }
        }

        double prom = evaluados > 0
                ? BigDecimal.valueOf((double) totalHallazgos / evaluados).setScale(1, RoundingMode.HALF_UP).doubleValue()
                : 0.0;

        List<LabelCountDto> hallazgosPorTipo = tipoCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> new LabelCountDto(
                        e.getKey(),
                        HALLAZGO_LABELS.getOrDefault(e.getKey(), e.getKey()),
                        e.getValue()
                ))
                .toList();

        List<LabelCountDto> topPiezas = fdiCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .limit(10)
                .map(e -> new LabelCountDto(e.getKey(), "Pieza " + e.getKey(), e.getValue()))
                .toList();

        return new OdontogramaAggregation(
                evaluados,
                totalHallazgos,
                prom,
                pct(pacientesConCaries, evaluados),
                hallazgosPorTipo,
                topPiezas
        );
    }

    static double pct(long part, long total) {
        if (total <= 0 || part <= 0) return 0.0;
        return BigDecimal.valueOf((part * 100.0) / total).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    private boolean tableExists(String tableName) {
        Boolean exists = jdbc.sql("SELECT to_regclass(:name) IS NOT NULL")
                .param("name", "public." + tableName)
                .query(Boolean.class)
                .single();
        return Boolean.TRUE.equals(exists);
    }

    private static OffsetDateTime startOfDay(LocalDate date) {
        return date == null ? null : date.atStartOfDay().atOffset(ZoneOffset.ofHours(-6));
    }

    private static OffsetDateTime endExclusive(LocalDate date) {
        return date == null ? null : date.plusDays(1).atStartOfDay().atOffset(ZoneOffset.ofHours(-6));
    }

    private static String normalizeSexo(String sexo) {
        if (sexo == null || sexo.isBlank() || "todos".equalsIgnoreCase(sexo.trim())) return null;
        return sexo.trim().toLowerCase(Locale.ROOT);
    }
}
