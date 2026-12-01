package com.muluctech.consultorio.integrations;

import com.muluctech.consultorio.integrations.GoogleCalendarDtos.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

@Repository
public class GoogleCalendarRepository {

    private final JdbcClient jdbc;

    public GoogleCalendarRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public GoogleCalendarConfigRow obtenerConfig() {
        jdbc.sql("INSERT INTO integracion_google_calendar (id) VALUES (1) ON CONFLICT (id) DO NOTHING").update();
        return jdbc.sql("""
                SELECT
                    habilitado, google_client_id, google_client_secret, google_email,
                    calendar_id, calendar_nombre, zona_horaria, enviar_invitacion_paciente,
                    access_token, refresh_token, token_expira_en, conectado_en, ultimo_error
                FROM integracion_google_calendar
                WHERE id = 1
                """)
                .query((rs, rowNum) -> new GoogleCalendarConfigRow(
                        rs.getBoolean("habilitado"),
                        rs.getString("google_client_id"),
                        rs.getString("google_client_secret"),
                        rs.getString("google_email"),
                        rs.getString("calendar_id"),
                        rs.getString("calendar_nombre"),
                        rs.getString("zona_horaria"),
                        rs.getBoolean("enviar_invitacion_paciente"),
                        rs.getString("access_token"),
                        rs.getString("refresh_token"),
                        rs.getObject("token_expira_en", OffsetDateTime.class),
                        rs.getObject("conectado_en", OffsetDateTime.class),
                        rs.getString("ultimo_error")
                ))
                .single();
    }

    public void guardarConfig(SaveGoogleCalendarConfigRequest req, UUID actualizadoPor) {
        jdbc.sql("INSERT INTO integracion_google_calendar (id) VALUES (1) ON CONFLICT (id) DO NOTHING").update();
        String secret = blankToNull(req.googleClientSecret());
        jdbc.sql("""
                UPDATE integracion_google_calendar
                SET habilitado = :habilitado,
                    google_client_id = :clientId,
                    google_client_secret = COALESCE(:clientSecret, google_client_secret),
                    calendar_id = :calendarId,
                    calendar_nombre = :calendarNombre,
                    zona_horaria = :zonaHoraria,
                    enviar_invitacion_paciente = :enviarInvitacion,
                    actualizado_por = :actualizadoPor
                WHERE id = 1
                """)
                .param("habilitado", req.habilitado())
                .param("clientId", blankToNull(req.googleClientId()))
                .param("clientSecret", secret)
                .param("calendarId", req.calendarId().trim())
                .param("calendarNombre", blankToNull(req.calendarNombre()))
                .param("zonaHoraria", req.zonaHoraria().trim())
                .param("enviarInvitacion", req.enviarInvitacionPaciente())
                .param("actualizadoPor", actualizadoPor)
                .update();
    }

    public void guardarTokensOAuth(String googleEmail, String accessToken, String refreshToken, OffsetDateTime expiraEn) {
        jdbc.sql("""
                UPDATE integracion_google_calendar
                SET google_email = COALESCE(:googleEmail, google_email),
                    access_token = :accessToken,
                    refresh_token = COALESCE(:refreshToken, refresh_token),
                    token_expira_en = :expiraEn,
                    conectado_en = NOW(),
                    habilitado = TRUE,
                    ultimo_error = NULL
                WHERE id = 1
                """)
                .param("googleEmail", blankToNull(googleEmail))
                .param("accessToken", accessToken)
                .param("refreshToken", blankToNull(refreshToken))
                .param("expiraEn", expiraEn)
                .update();
    }

    public void actualizarAccessToken(String accessToken, OffsetDateTime expiraEn) {
        jdbc.sql("""
                UPDATE integracion_google_calendar
                SET access_token = :accessToken,
                    token_expira_en = :expiraEn,
                    ultimo_error = NULL
                WHERE id = 1
                """)
                .param("accessToken", accessToken)
                .param("expiraEn", expiraEn)
                .update();
    }

    public void registrarUltimoError(String error) {
        jdbc.sql("UPDATE integracion_google_calendar SET ultimo_error = :error WHERE id = 1")
                .param("error", blankToNull(error))
                .update();
    }

    public void desconectarCuenta(UUID actualizadoPor) {
        jdbc.sql("""
                UPDATE integracion_google_calendar
                SET habilitado = FALSE,
                    google_email = NULL,
                    access_token = NULL,
                    refresh_token = NULL,
                    token_expira_en = NULL,
                    conectado_en = NULL,
                    ultimo_error = NULL,
                    actualizado_por = :actualizadoPor
                WHERE id = 1
                """)
                .param("actualizadoPor", actualizadoPor)
                .update();
    }

    public Optional<CitaSyncInfoRow> obtenerDetalleCitaParaSync(UUID citaId) {
        return jdbc.sql("""
                SELECT
                    c.id AS cita_id,
                    c.fecha_hora_inicio,
                    c.fecha_hora_fin,
                    c.motivo,
                    c.consultorio_sala,
                    c.notas,
                    c.google_event_id,
                    p.numero_expediente,
                    p.nombre || ' ' || p.apellidos AS paciente_nombre,
                    p.telefono_principal AS paciente_telefono,
                    p.email AS paciente_email,
                    o.nombre || ' ' || o.apellidos AS odontologo_nombre,
                    o.email AS odontologo_email,
                    o.especialidad
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                JOIN personal o ON o.id = c.odontologo_id
                WHERE c.id = :citaId
                """)
                .param("citaId", citaId)
                .query((rs, rowNum) -> new CitaSyncInfoRow(
                        rs.getObject("cita_id", UUID.class),
                        rs.getObject("fecha_hora_inicio", OffsetDateTime.class),
                        rs.getObject("fecha_hora_fin", OffsetDateTime.class),
                        rs.getString("motivo"),
                        rs.getString("consultorio_sala"),
                        rs.getString("notas"),
                        rs.getString("google_event_id"),
                        rs.getString("numero_expediente"),
                        rs.getString("paciente_nombre"),
                        rs.getString("paciente_telefono"),
                        rs.getString("paciente_email"),
                        rs.getString("odontologo_nombre"),
                        rs.getString("odontologo_email"),
                        rs.getString("especialidad")
                ))
                .optional();
    }

    public void actualizarEstadoSyncCita(UUID citaId, String eventId, String eventLink, String status, String error) {
        jdbc.sql("""
                UPDATE citas
                SET google_event_id = COALESCE(:eventId, google_event_id),
                    google_event_link = COALESCE(:eventLink, google_event_link),
                    google_sync_status = :status,
                    google_sync_error = :error
                WHERE id = :citaId
                """)
                .param("citaId", citaId)
                .param("eventId", blankToNull(eventId))
                .param("eventLink", blankToNull(eventLink))
                .param("status", status)
                .param("error", blankToNull(error))
                .update();
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
