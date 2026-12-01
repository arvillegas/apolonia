package com.muluctech.consultorio.integrations;

import com.muluctech.consultorio.integrations.WhatsappDtos.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class WhatsappRepository {

    private final JdbcClient jdbc;

    public WhatsappRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public WhatsappConfigRow obtenerConfig() {
        jdbc.sql("INSERT INTO integracion_whatsapp (id) VALUES (1) ON CONFLICT (id) DO NOTHING").update();
        return jdbc.sql("""
                SELECT
                    habilitado, phone_number_id, access_token, api_version,
                    nombre_plantilla, idioma_plantilla, usar_plantilla_hola_mundo,
                    horas_anticipacion, enviar_al_agendar, codigo_pais_default,
                    zona_horaria, ultimo_error
                FROM integracion_whatsapp
                WHERE id = 1
                """)
                .query((rs, rowNum) -> new WhatsappConfigRow(
                        rs.getBoolean("habilitado"),
                        rs.getString("phone_number_id"),
                        rs.getString("access_token"),
                        rs.getString("api_version"),
                        rs.getString("nombre_plantilla"),
                        rs.getString("idioma_plantilla"),
                        rs.getBoolean("usar_plantilla_hola_mundo"),
                        rs.getInt("horas_anticipacion"),
                        rs.getBoolean("enviar_al_agendar"),
                        rs.getString("codigo_pais_default"),
                        rs.getString("zona_horaria"),
                        rs.getString("ultimo_error")
                ))
                .single();
    }

    public void guardarConfig(SaveWhatsappConfigRequest req, UUID actualizadoPor) {
        jdbc.sql("INSERT INTO integracion_whatsapp (id) VALUES (1) ON CONFLICT (id) DO NOTHING").update();
        jdbc.sql("""
                UPDATE integracion_whatsapp
                SET habilitado = :habilitado,
                    phone_number_id = :phoneNumberId,
                    access_token = COALESCE(:accessToken, access_token),
                    api_version = :apiVersion,
                    nombre_plantilla = :nombrePlantilla,
                    idioma_plantilla = :idiomaPlantilla,
                    usar_plantilla_hola_mundo = :holaMundo,
                    horas_anticipacion = :horas,
                    enviar_al_agendar = :enviarAlAgendar,
                    codigo_pais_default = :codigoPais,
                    zona_horaria = :zonaHoraria,
                    actualizado_por = :actualizadoPor
                WHERE id = 1
                """)
                .param("habilitado", req.habilitado())
                .param("phoneNumberId", blankToNull(req.phoneNumberId()))
                .param("accessToken", blankToNull(req.accessToken()))
                .param("apiVersion", req.apiVersion().trim())
                .param("nombrePlantilla", req.nombrePlantilla().trim())
                .param("idiomaPlantilla", req.idiomaPlantilla().trim())
                .param("holaMundo", req.usarPlantillaHolaMundo())
                .param("horas", req.horasAnticipacion())
                .param("enviarAlAgendar", req.enviarAlAgendar())
                .param("codigoPais", req.codigoPaisDefault().replaceAll("\\D", ""))
                .param("zonaHoraria", req.zonaHoraria().trim())
                .param("actualizadoPor", actualizadoPor)
                .update();
    }

    public void registrarUltimoError(String error) {
        jdbc.sql("UPDATE integracion_whatsapp SET ultimo_error = :error WHERE id = 1")
                .param("error", blankToNull(error))
                .update();
    }

    public List<CitaWhatsappInfoRow> buscarCitasPendientesDeRecordatorio(int horasAnticipacion) {
        return jdbc.sql("""
                SELECT
                    c.id AS cita_id,
                    p.id AS paciente_id,
                    p.nombre || ' ' || p.apellidos AS paciente_nombre,
                    p.telefono_principal AS paciente_telefono,
                    o.nombre || ' ' || o.apellidos AS odontologo_nombre,
                    c.consultorio_sala,
                    c.motivo,
                    c.fecha_hora_inicio,
                    c.recordatorio_enviado
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                JOIN personal o ON o.id = c.odontologo_id
                WHERE c.estado IN ('programada', 'confirmada')
                  AND c.recordatorio_enviado = FALSE
                  AND c.fecha_hora_inicio > NOW()
                  AND c.fecha_hora_inicio <= NOW() + make_interval(hours => :horas)
                ORDER BY c.fecha_hora_inicio ASC
                """)
                .param("horas", horasAnticipacion)
                .query(this::mapCitaRow)
                .list();
    }

    public Optional<CitaWhatsappInfoRow> obtenerCitaParaWhatsapp(UUID citaId) {
        return jdbc.sql("""
                SELECT
                    c.id AS cita_id,
                    p.id AS paciente_id,
                    p.nombre || ' ' || p.apellidos AS paciente_nombre,
                    p.telefono_principal AS paciente_telefono,
                    o.nombre || ' ' || o.apellidos AS odontologo_nombre,
                    c.consultorio_sala,
                    c.motivo,
                    c.fecha_hora_inicio,
                    c.recordatorio_enviado
                FROM citas c
                JOIN pacientes p ON p.id = c.paciente_id
                JOIN personal o ON o.id = c.odontologo_id
                WHERE c.id = :citaId
                """)
                .param("citaId", citaId)
                .query(this::mapCitaRow)
                .optional();
    }

    public void marcarRecordatorioEnviado(UUID citaId) {
        jdbc.sql("""
                UPDATE citas
                SET recordatorio_enviado = TRUE,
                    recordatorio_enviado_en = NOW(),
                    whatsapp_sync_error = NULL
                WHERE id = :citaId
                """)
                .param("citaId", citaId)
                .update();
    }

    public void marcarErrorRecordatorio(UUID citaId, String error) {
        jdbc.sql("UPDATE citas SET whatsapp_sync_error = :error WHERE id = :citaId")
                .param("citaId", citaId)
                .param("error", blankToNull(error))
                .update();
    }

    public void registrarLog(UUID citaId, UUID pacienteId, String telefono, String tipo,
                             String estado, String messageId, String detalleError) {
        jdbc.sql("""
                INSERT INTO notificaciones_whatsapp (
                    cita_id, paciente_id, telefono_destino, tipo, estado, whatsapp_message_id, detalle_error
                )
                VALUES (:citaId, :pacienteId, :telefono, :tipo, :estado, :messageId, :detalleError)
                """)
                .param("citaId", citaId)
                .param("pacienteId", pacienteId)
                .param("telefono", telefono)
                .param("tipo", tipo)
                .param("estado", estado)
                .param("messageId", blankToNull(messageId))
                .param("detalleError", blankToNull(detalleError))
                .update();
    }

    public List<WhatsappLogDto> listarLogsRecientes(int limite) {
        return jdbc.sql("""
                SELECT
                    n.id, n.cita_id, n.paciente_id,
                    COALESCE(p.nombre || ' ' || p.apellidos, 'Prueba / Sistema') AS paciente_nombre,
                    n.telefono_destino, n.tipo, n.estado, n.whatsapp_message_id,
                    n.detalle_error, n.enviado_en
                FROM notificaciones_whatsapp n
                LEFT JOIN pacientes p ON p.id = n.paciente_id
                ORDER BY n.enviado_en DESC
                LIMIT :limite
                """)
                .param("limite", limite)
                .query((rs, rowNum) -> new WhatsappLogDto(
                        rs.getObject("id", UUID.class),
                        rs.getObject("cita_id", UUID.class),
                        rs.getObject("paciente_id", UUID.class),
                        rs.getString("paciente_nombre"),
                        rs.getString("telefono_destino"),
                        rs.getString("tipo"),
                        rs.getString("estado"),
                        rs.getString("whatsapp_message_id"),
                        rs.getString("detalle_error"),
                        rs.getObject("enviado_en", OffsetDateTime.class)
                ))
                .list();
    }

    private CitaWhatsappInfoRow mapCitaRow(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new CitaWhatsappInfoRow(
                rs.getObject("cita_id", UUID.class),
                rs.getObject("paciente_id", UUID.class),
                rs.getString("paciente_nombre"),
                rs.getString("paciente_telefono"),
                rs.getString("odontologo_nombre"),
                rs.getString("consultorio_sala"),
                rs.getString("motivo"),
                rs.getObject("fecha_hora_inicio", OffsetDateTime.class),
                rs.getBoolean("recordatorio_enviado")
        );
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
