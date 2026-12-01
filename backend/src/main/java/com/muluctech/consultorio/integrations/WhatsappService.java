package com.muluctech.consultorio.integrations;

import com.fasterxml.jackson.databind.JsonNode;
import com.muluctech.consultorio.integrations.WhatsappDtos.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class WhatsappService {

    private static final Logger log = LoggerFactory.getLogger(WhatsappService.class);
    private static final String GRAPH_BASE = "https://graph.facebook.com";
    private static final Locale ES_MX = new Locale("es", "MX");

    private final WhatsappRepository repo;
    private final RestClient restClient;

    public WhatsappService(WhatsappRepository repo) {
        this.repo = repo;
        this.restClient = RestClient.create();
    }

    public WhatsappConfigDto obtenerConfigPublica() {
        return toPublicDto(repo.obtenerConfig());
    }

    public WhatsappConfigDto guardarConfig(SaveWhatsappConfigRequest req, UUID actualizadoPor) {
        repo.guardarConfig(req, actualizadoPor);
        return toPublicDto(repo.obtenerConfig());
    }

    public List<WhatsappLogDto> listarLogsRecientes() {
        return repo.listarLogsRecientes(50);
    }

    // -------------------------------------------------------------------------
    // Scheduler automático cada 5 minutos (configurable por app.whatsapp.scheduler-ms)
    // -------------------------------------------------------------------------
    @Scheduled(fixedDelayString = "${app.whatsapp.scheduler-ms:300000}")
    public void ejecutarCicloAutomatico() {
        try {
            procesarRecordatoriosPendientes();
        } catch (Exception ex) {
            log.warn("Error en ciclo programado de recordatorios WhatsApp: {}", ex.getMessage());
        }
    }

    public Map<String, Object> procesarRecordatoriosPendientes() {
        WhatsappConfigRow cfg = repo.obtenerConfig();
        if (!cfg.habilitado() || isBlank(cfg.phoneNumberId()) || isBlank(cfg.accessToken())) {
            return Map.of("ejecutado", false, "motivo", "Integración WhatsApp deshabilitada o sin credenciales", "enviados", 0, "errores", 0);
        }

        List<CitaWhatsappInfoRow> pendientes = repo.buscarCitasPendientesDeRecordatorio(cfg.horasAnticipacion());
        int enviados = 0;
        int errores = 0;
        for (CitaWhatsappInfoRow cita : pendientes) {
            WhatsappSendResultDto res = enviarPlantillaCita(cfg, cita, "recordatorio");
            if (res.ok()) {
                enviados++;
            } else {
                errores++;
            }
        }
        return Map.of(
                "ejecutado", true,
                "pendientesEncontradas", pendientes.size(),
                "enviados", enviados,
                "errores", errores
        );
    }

    public void enviarConfirmacionSiAplica(UUID citaId) {
        WhatsappConfigRow cfg = repo.obtenerConfig();
        if (!cfg.habilitado() || !cfg.enviarAlAgendar() || isBlank(cfg.phoneNumberId()) || isBlank(cfg.accessToken())) {
            return;
        }
        repo.obtenerCitaParaWhatsapp(citaId)
                .ifPresent(cita -> enviarPlantillaCita(cfg, cita, "confirmacion"));
    }

    public WhatsappSendResultDto enviarRecordatorioManual(UUID citaId) {
        WhatsappConfigRow cfg = repo.obtenerConfig();
        if (isBlank(cfg.phoneNumberId()) || isBlank(cfg.accessToken())) {
            throw new IllegalArgumentException(
                    "Primero configura tu Phone Number ID y Access Token de Meta en la pestaña WhatsApp (Admin)."
            );
        }
        CitaWhatsappInfoRow cita = repo.obtenerCitaParaWhatsapp(citaId)
                .orElseThrow(() -> new NoSuchElementException("Cita no encontrada"));
        return enviarPlantillaCita(cfg, cita, "manual");
    }

    public WhatsappSendResultDto enviarMensajePrueba(String telefonoDestino) {
        WhatsappConfigRow cfg = repo.obtenerConfig();
        if (isBlank(cfg.phoneNumberId()) || isBlank(cfg.accessToken())) {
            throw new IllegalArgumentException("Guarda primero tu Phone Number ID y Access Token de Meta.");
        }
        String normalizado = normalizarTelefono(telefonoDestino, cfg.codigoPaisDefault());
        Map<String, Object> payload;
        if (cfg.usarPlantillaHolaMundo() || "hello_world".equalsIgnoreCase(cfg.nombrePlantilla())) {
            payload = buildHelloWorldPayload(normalizado);
        } else {
            payload = buildReminderTemplatePayload(
                    normalizado,
                    cfg.nombrePlantilla(),
                    cfg.idiomaPlantilla(),
                    "Paciente de Prueba",
                    "Mañana a las 10:00",
                    "Dr(a). Muluc Clinic",
                    "Sillón 1"
            );
        }
        try {
            String msgId = postMetaMessage(cfg, payload);
            repo.registrarLog(null, null, normalizado, "prueba", "enviado", msgId, null);
            repo.registrarUltimoError(null);
            return new WhatsappSendResultDto(true, msgId, normalizado, null);
        } catch (Exception ex) {
            String err = ex.getMessage() != null ? ex.getMessage() : "Error al enviar WhatsApp de prueba";
            repo.registrarLog(null, null, normalizado, "prueba", "error", null, err);
            repo.registrarUltimoError(err);
            return new WhatsappSendResultDto(false, null, normalizado, err);
        }
    }

    // -------------------------------------------------------------------------
    // Envío concreto a Meta Cloud API
    // -------------------------------------------------------------------------
    private WhatsappSendResultDto enviarPlantillaCita(WhatsappConfigRow cfg, CitaWhatsappInfoRow cita, String tipo) {
        String telefono = normalizarTelefono(cita.pacienteTelefono(), cfg.codigoPaisDefault());
        if (telefono.length() < 10) {
            String err = "El paciente no tiene un número telefónico válido para WhatsApp.";
            repo.marcarErrorRecordatorio(cita.citaId(), err);
            repo.registrarLog(cita.citaId(), cita.pacienteId(), telefono, tipo, "error", null, err);
            return new WhatsappSendResultDto(false, null, telefono, err);
        }

        ZoneId zone;
        try {
            zone = ZoneId.of(cfg.zonaHoraria());
        } catch (Exception e) {
            zone = ZoneId.of("America/Mexico_City");
        }
        String fechaFormateada = cita.fechaHoraInicio()
                .atZoneSameInstant(zone)
                .format(DateTimeFormatter.ofPattern("dd 'de' MMMM 'a las' HH:mm", ES_MX));
        String consultorio = !isBlank(cita.consultorioSala()) ? cita.consultorioSala() : "Consultorio Principal";

        Map<String, Object> payload;
        if (cfg.usarPlantillaHolaMundo() || "hello_world".equalsIgnoreCase(cfg.nombrePlantilla())) {
            payload = buildHelloWorldPayload(telefono);
        } else {
            payload = buildReminderTemplatePayload(
                    telefono,
                    cfg.nombrePlantilla(),
                    cfg.idiomaPlantilla(),
                    cita.pacienteNombre(),
                    fechaFormateada,
                    cita.odontologoNombre(),
                    consultorio
            );
        }

        try {
            String msgId = postMetaMessage(cfg, payload);
            repo.marcarRecordatorioEnviado(cita.citaId());
            repo.registrarLog(cita.citaId(), cita.pacienteId(), telefono, tipo, "enviado", msgId, null);
            repo.registrarUltimoError(null);
            return new WhatsappSendResultDto(true, msgId, telefono, null);
        } catch (Exception ex) {
            String err = ex.getMessage() != null ? ex.getMessage() : "Error llamando a WhatsApp Cloud API";
            repo.marcarErrorRecordatorio(cita.citaId(), err);
            repo.registrarLog(cita.citaId(), cita.pacienteId(), telefono, tipo, "error", null, err);
            repo.registrarUltimoError(err);
            return new WhatsappSendResultDto(false, null, telefono, err);
        }
    }

    private String postMetaMessage(WhatsappConfigRow cfg, Map<String, Object> payload) {
        String url = String.format("%s/%s/%s/messages", GRAPH_BASE, cfg.apiVersion().trim(), cfg.phoneNumberId().trim());
        JsonNode response = restClient.post()
                .uri(url)
                .header("Authorization", "Bearer " + cfg.accessToken().trim())
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .body(JsonNode.class);

        if (response != null && response.has("messages") && response.get("messages").size() > 0) {
            return response.get("messages").get(0).path("id").asText(null);
        }
        return null;
    }

    private static Map<String, Object> buildHelloWorldPayload(String to) {
        return Map.of(
                "messaging_product", "whatsapp",
                "to", to,
                "type", "template",
                "template", Map.of(
                        "name", "hello_world",
                        "language", Map.of("code", "en_US")
                )
        );
    }

    private static Map<String, Object> buildReminderTemplatePayload(
            String to, String templateName, String langCode,
            String paciente, String fechaHora, String odontologo, String consultorio) {
        List<Map<String, String>> params = List.of(
                Map.of("type", "text", "text", paciente),
                Map.of("type", "text", "text", fechaHora),
                Map.of("type", "text", "text", odontologo),
                Map.of("type", "text", "text", consultorio)
        );
        return Map.of(
                "messaging_product", "whatsapp",
                "to", to,
                "type", "template",
                "template", Map.of(
                        "name", templateName,
                        "language", Map.of("code", langCode),
                        "components", List.of(Map.of("type", "body", "parameters", params))
                )
        );
    }

    public static String normalizarTelefono(String raw, String codigoPaisDefault) {
        if (raw == null) return "";
        String digits = raw.replaceAll("\\D", "");
        String cc = (codigoPaisDefault == null || codigoPaisDefault.isBlank()) ? "52" : codigoPaisDefault.replaceAll("\\D", "");
        if (digits.length() == 10 && !cc.isBlank()) {
            return cc + digits;
        }
        return digits;
    }

    private WhatsappConfigDto toPublicDto(WhatsappConfigRow r) {
        return new WhatsappConfigDto(
                r.habilitado(),
                r.phoneNumberId(),
                !isBlank(r.accessToken()),
                r.apiVersion(),
                r.nombrePlantilla(),
                r.idiomaPlantilla(),
                r.usarPlantillaHolaMundo(),
                r.horasAnticipacion(),
                r.enviarAlAgendar(),
                r.codigoPaisDefault(),
                r.zonaHoraria(),
                r.ultimoError()
        );
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
