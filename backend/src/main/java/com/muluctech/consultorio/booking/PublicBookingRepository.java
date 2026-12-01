package com.muluctech.consultorio.booking;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.muluctech.consultorio.booking.PublicBookingDtos.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class PublicBookingRepository {

    private final JdbcClient jdbc;
    private final ObjectMapper objectMapper;

    public PublicBookingRepository(JdbcClient jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    public AgendaPublicaConfigDto obtenerConfig() {
        jdbc.sql("INSERT INTO configuracion_agenda_publica (id) VALUES (1) ON CONFLICT (id) DO NOTHING").update();
        return jdbc.sql("""
                SELECT
                    habilitada, duracion_cita_min, anticipacion_min_horas, dias_anticipacion_max,
                    consultar_google_freebusy, consultorio_default, zona_horaria,
                    mensaje_bienvenida, horario_semanal::TEXT AS horario_semanal
                FROM configuracion_agenda_publica
                WHERE id = 1
                """)
                .query((rs, rowNum) -> new AgendaPublicaConfigDto(
                        rs.getBoolean("habilitada"),
                        rs.getInt("duracion_cita_min"),
                        rs.getInt("anticipacion_min_horas"),
                        rs.getInt("dias_anticipacion_max"),
                        rs.getBoolean("consultar_google_freebusy"),
                        rs.getString("consultorio_default"),
                        rs.getString("zona_horaria"),
                        rs.getString("mensaje_bienvenida"),
                        parseHorario(rs.getString("horario_semanal"))
                ))
                .single();
    }

    public void guardarConfig(SaveAgendaPublicaConfigRequest req, UUID actualizadoPor) {
        jdbc.sql("INSERT INTO configuracion_agenda_publica (id) VALUES (1) ON CONFLICT (id) DO NOTHING").update();
        String horarioJson = toJson(req.horarioSemanal());
        jdbc.sql("""
                UPDATE configuracion_agenda_publica
                SET habilitada = :habilitada,
                    duracion_cita_min = :duracion,
                    anticipacion_min_horas = :anticipacionMin,
                    dias_anticipacion_max = :diasMax,
                    consultar_google_freebusy = :freebusy,
                    consultorio_default = :consultorio,
                    zona_horaria = :zonaHoraria,
                    mensaje_bienvenida = :mensaje,
                    horario_semanal = CAST(:horario AS JSONB),
                    actualizado_por = :actualizadoPor
                WHERE id = 1
                """)
                .param("habilitada", req.habilitada())
                .param("duracion", req.duracionCitaMin())
                .param("anticipacionMin", req.anticipacionMinHoras())
                .param("diasMax", req.diasAnticipacionMax())
                .param("freebusy", req.consultarGoogleFreebusy())
                .param("consultorio", req.consultorioDefault().trim())
                .param("zonaHoraria", req.zonaHoraria().trim())
                .param("mensaje", req.mensajeBienvenida().trim())
                .param("horario", horarioJson)
                .param("actualizadoPor", actualizadoPor)
                .update();
    }

    public List<PublicDoctorDto> listarOdontologosPublicos() {
        return jdbc.sql("""
                SELECT id, nombre || ' ' || apellidos AS nombre_completo, especialidad
                FROM personal
                WHERE activo = TRUE AND rol IN ('odontologo', 'especialista')
                ORDER BY rol, apellidos, nombre
                """)
                .query((rs, rowNum) -> new PublicDoctorDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("nombre_completo"),
                        rs.getString("especialidad")
                ))
                .list();
    }

    public List<PublicMotivoDto> listarMotivosPublicos() {
        return jdbc.sql("""
                SELECT id, nombre, categoria, duracion_estimada_min
                FROM catalogo_tratamientos
                WHERE activo = TRUE
                ORDER BY categoria, nombre
                """)
                .query((rs, rowNum) -> new PublicMotivoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("nombre"),
                        rs.getString("categoria"),
                        rs.getInt("duracion_estimada_min")
                ))
                .list();
    }

    public List<CitaOcupadaRow> listarCitasOcupadasEnRango(OffsetDateTime inicio, OffsetDateTime fin) {
        return jdbc.sql("""
                SELECT odontologo_id, fecha_hora_inicio, fecha_hora_fin
                FROM citas
                WHERE estado NOT IN ('cancelada', 'no_asistio')
                  AND fecha_hora_inicio < :fin
                  AND fecha_hora_fin > :inicio
                """)
                .param("inicio", inicio)
                .param("fin", fin)
                .query((rs, rowNum) -> new CitaOcupadaRow(
                        rs.getObject("odontologo_id", UUID.class),
                        rs.getObject("fecha_hora_inicio", OffsetDateTime.class),
                        rs.getObject("fecha_hora_fin", OffsetDateTime.class)
                ))
                .list();
    }

    public Optional<PacienteMatchRow> buscarPacienteExistente(String telefonoDigits, String email) {
        String emailNorm = (email != null && !email.isBlank()) ? email.trim().toLowerCase() : null;
        return jdbc.sql("""
                SELECT id, numero_expediente, nombre || ' ' || apellidos AS nombre_completo
                FROM pacientes
                WHERE eliminado_en IS NULL
                  AND (
                      (:email IS NOT NULL AND LOWER(COALESCE(email, '')) = :email)
                      OR (
                          LENGTH(:telDigits) >= 8
                          AND RIGHT(REGEXP_REPLACE(telefono_principal, '[^0-9]', '', 'g'), 10) = RIGHT(:telDigits, 10)
                      )
                  )
                ORDER BY creado_en ASC
                LIMIT 1
                """)
                .param("email", emailNorm)
                .param("telDigits", telefonoDigits)
                .query((rs, rowNum) -> new PacienteMatchRow(
                        rs.getObject("id", UUID.class),
                        rs.getString("numero_expediente"),
                        rs.getString("nombre_completo")
                ))
                .optional();
    }

    public UUID insertarCitaPublica(UUID pacienteId, UUID odontologoId, OffsetDateTime inicio, OffsetDateTime fin,
                                    String motivo, String consultorioSala, boolean esPrimeraVez, String notas) {
        return jdbc.sql("""
                INSERT INTO citas (
                    paciente_id, odontologo_id, fecha_hora_inicio, fecha_hora_fin,
                    motivo, estado, consultorio_sala, es_primera_vez, notas, origen
                )
                VALUES (
                    :pacienteId, :odontologoId, :inicio, :fin,
                    :motivo, 'programada'::estado_cita, :sala, :esPrimeraVez, :notas, 'portal_publico'
                )
                RETURNING id
                """)
                .param("pacienteId", pacienteId)
                .param("odontologoId", odontologoId)
                .param("inicio", inicio)
                .param("fin", fin)
                .param("motivo", motivo.trim())
                .param("sala", consultorioSala)
                .param("esPrimeraVez", esPrimeraVez)
                .param("notas", (notas == null || notas.isBlank()) ? null : notas.trim())
                .query(UUID.class)
                .single();
    }

    private List<DiaHorarioDto> parseHorario(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            throw new IllegalStateException("Horario semanal inválido en BD: " + e.getMessage(), e);
        }
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            throw new IllegalArgumentException("No se pudo serializar el horario semanal");
        }
    }
}
