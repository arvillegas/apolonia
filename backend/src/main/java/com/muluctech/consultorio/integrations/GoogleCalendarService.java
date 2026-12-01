package com.muluctech.consultorio.integrations;

import com.fasterxml.jackson.databind.JsonNode;
import com.muluctech.consultorio.integrations.GoogleCalendarDtos.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GoogleCalendarService {

    private static final String GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
    private static final String GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";
    private static final String GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";
    private static final String SCOPES =
            "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/userinfo.email";

    private final GoogleCalendarRepository repo;
    private final RestClient restClient;
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, Instant> oauthStates = new ConcurrentHashMap<>();

    @Value("${app.google-calendar.redirect-uri:http://localhost:8080/api/integraciones/google-calendar/callback}")
    private String redirectUri;

    @Value("${app.google-calendar.frontend-redirect-url:http://localhost:5173}")
    private String frontendRedirectUrl;

    public GoogleCalendarService(GoogleCalendarRepository repo) {
        this.repo = repo;
        this.restClient = RestClient.create();
    }

    public GoogleCalendarConfigDto obtenerConfigPublica() {
        GoogleCalendarConfigRow row = repo.obtenerConfig();
        return toPublicDto(row);
    }

    public GoogleCalendarConfigDto guardarConfig(SaveGoogleCalendarConfigRequest req, UUID actualizadoPor) {
        repo.guardarConfig(req, actualizadoPor);
        return toPublicDto(repo.obtenerConfig());
    }

    public String generarUrlAutorizacion() {
        GoogleCalendarConfigRow cfg = repo.obtenerConfig();
        if (isBlank(cfg.googleClientId()) || isBlank(cfg.googleClientSecret())) {
            throw new IllegalArgumentException(
                    "Primero guarda tu Google Client ID y Client Secret antes de conectar la cuenta."
            );
        }

        // Limpiar states vencidos y generar nuevo token CSRF de 10 minutos
        Instant now = Instant.now();
        oauthStates.entrySet().removeIf(e -> e.getValue().isBefore(now));
        byte[] rnd = new byte[24];
        secureRandom.nextBytes(rnd);
        String state = Base64.getUrlEncoder().withoutPadding().encodeToString(rnd);
        oauthStates.put(state, now.plusSeconds(600));

        return UriComponentsBuilder.fromUriString(GOOGLE_AUTH_URL)
                .queryParam("client_id", cfg.googleClientId().trim())
                .queryParam("redirect_uri", redirectUri)
                .queryParam("response_type", "code")
                .queryParam("scope", SCOPES)
                .queryParam("access_type", "offline")
                .queryParam("prompt", "consent")
                .queryParam("state", state)
                .build()
                .encode()
                .toUriString();
    }

    public String procesarCallbackOAuth(String code, String state, String error) {
        if (!isBlank(error)) {
            repo.registrarUltimoError("Autorización cancelada por Google: " + error);
            return buildFrontendRedirect("error", "Autorización cancelada: " + error);
        }

        Instant expires = state != null ? oauthStates.remove(state) : null;
        if (expires == null || expires.isBefore(Instant.now())) {
            return buildFrontendRedirect("error", "El enlace de autorización expiró. Intenta conectar nuevamente.");
        }

        try {
            GoogleCalendarConfigRow cfg = repo.obtenerConfig();
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("code", code);
            form.add("client_id", cfg.googleClientId());
            form.add("client_secret", cfg.googleClientSecret());
            form.add("redirect_uri", redirectUri);
            form.add("grant_type", "authorization_code");

            JsonNode tokenJson = restClient.post()
                    .uri(GOOGLE_TOKEN_URL)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(JsonNode.class);

            if (tokenJson == null || tokenJson.path("access_token").isMissingNode()) {
                throw new IllegalStateException("Google no devolvió un access_token válido.");
            }

            String accessToken = tokenJson.get("access_token").asText();
            String refreshToken = tokenJson.hasNonNull("refresh_token") ? tokenJson.get("refresh_token").asText() : null;
            long expiresIn = tokenJson.path("expires_in").asLong(3600);
            OffsetDateTime expiraEn = OffsetDateTime.now().plusSeconds(expiresIn);

            String email = obtenerEmailGoogle(accessToken);
            repo.guardarTokensOAuth(email, accessToken, refreshToken, expiraEn);
            return buildFrontendRedirect("connected", email != null ? email : "ok");
        } catch (Exception ex) {
            repo.registrarUltimoError(ex.getMessage());
            return buildFrontendRedirect("error", "Error al conectar con Google: " + ex.getMessage());
        }
    }

    public List<GoogleCalendarItemDto> listarCalendariosDisponibles() {
        String token = obtenerAccessTokenValido();
        JsonNode json = restClient.get()
                .uri(GOOGLE_CALENDAR_API + "/users/me/calendarList")
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(JsonNode.class);

        List<GoogleCalendarItemDto> result = new ArrayList<>();
        if (json != null && json.has("items")) {
            for (JsonNode item : json.get("items")) {
                String accessRole = item.path("accessRole").asText("");
                if ("owner".equals(accessRole) || "writer".equals(accessRole)) {
                    result.add(new GoogleCalendarItemDto(
                            item.path("id").asText(),
                            item.path("summary").asText("Calendario sin nombre"),
                            item.path("primary").asBoolean(false),
                            item.path("timeZone").asText("America/Mexico_City")
                    ));
                }
            }
        }
        return result;
    }

    public Map<String, Object> probarConexion() {
        GoogleCalendarConfigRow cfg = repo.obtenerConfig();
        String token = obtenerAccessTokenValido();
        String calId = URLEncoder.encode(cfg.calendarId(), StandardCharsets.UTF_8);

        JsonNode cal = restClient.get()
                .uri(GOOGLE_CALENDAR_API + "/calendars/" + calId)
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(JsonNode.class);

        String summary = cal != null ? cal.path("summary").asText(cfg.calendarId()) : cfg.calendarId();
        repo.registrarUltimoError(null);
        return Map.of(
                "ok", true,
                "googleEmail", cfg.googleEmail() != null ? cfg.googleEmail() : "",
                "calendarId", cfg.calendarId(),
                "calendarSummary", summary
        );
    }

    public void desconectar(UUID actualizadoPor) {
        repo.desconectarCuenta(actualizadoPor);
    }

    public record BusyInterval(OffsetDateTime start, OffsetDateTime end) {}

    public boolean estaConectadoYHabilitado() {
        GoogleCalendarConfigRow cfg = repo.obtenerConfig();
        return cfg.habilitado() && !isBlank(cfg.refreshToken());
    }

    public List<BusyInterval> consultarPeriodosOcupados(OffsetDateTime inicio, OffsetDateTime fin) {
        GoogleCalendarConfigRow cfg = repo.obtenerConfig();
        if (!cfg.habilitado() || isBlank(cfg.refreshToken())) {
            return List.of();
        }
        try {
            String token = obtenerAccessTokenValido();
            Map<String, Object> body = Map.of(
                    "timeMin", inicio.toString(),
                    "timeMax", fin.toString(),
                    "timeZone", cfg.zonaHoraria(),
                    "items", List.of(Map.of("id", cfg.calendarId()))
            );
            JsonNode resp = restClient.post()
                    .uri(GOOGLE_CALENDAR_API + "/freeBusy")
                    .header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            List<BusyInterval> busy = new ArrayList<>();
            if (resp != null && resp.has("calendars")) {
                JsonNode calNode = resp.get("calendars").path(cfg.calendarId());
                if (calNode.has("busy") && calNode.get("busy").isArray()) {
                    for (JsonNode item : calNode.get("busy")) {
                        String s = item.path("start").asText(null);
                        String e = item.path("end").asText(null);
                        if (!isBlank(s) && !isBlank(e)) {
                            busy.add(new BusyInterval(OffsetDateTime.parse(s), OffsetDateTime.parse(e)));
                        }
                    }
                }
            }
            return busy;
        } catch (Exception ex) {
            repo.registrarUltimoError("FreeBusy Google Calendar: " + ex.getMessage());
            return List.of();
        }
    }

    // -------------------------------------------------------------------------
    // Sincronización automática de Citas con Google Calendar
    // -------------------------------------------------------------------------
    public GoogleSyncResultDto sincronizarCita(UUID citaId) {
        GoogleCalendarConfigRow cfg = repo.obtenerConfig();
        if (!cfg.habilitado() || isBlank(cfg.refreshToken())) {
            repo.actualizarEstadoSyncCita(citaId, null, null, "no_habilitada", null);
            return new GoogleSyncResultDto("no_habilitada", null, null, null);
        }

        CitaSyncInfoRow cita = repo.obtenerDetalleCitaParaSync(citaId)
                .orElseThrow(() -> new NoSuchElementException("Cita no encontrada"));

        try {
            String token = obtenerAccessTokenValido();
            String encodedCalId = URLEncoder.encode(cfg.calendarId(), StandardCharsets.UTF_8);

            String summary = "Cita Dental: " + cita.pacienteNombre() + " — " + cita.motivo();
            StringBuilder desc = new StringBuilder();
            desc.append("Expediente: ").append(cita.numeroExpediente()).append("\n");
            desc.append("Paciente: ").append(cita.pacienteNombre()).append("\n");
            desc.append("Teléfono: ").append(cita.pacienteTelefono()).append("\n");
            desc.append("Odontólogo: ").append(cita.odontologoNombre());
            if (!isBlank(cita.especialidad())) {
                desc.append(" (").append(cita.especialidad()).append(")");
            }
            desc.append("\nMotivo: ").append(cita.motivo());
            if (!isBlank(cita.notas())) {
                desc.append("\nNotas: ").append(cita.notas());
            }
            desc.append("\n\nSincronizado desde Muluc Clinic EHR");

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("summary", summary);
            body.put("description", desc.toString());
            if (!isBlank(cita.consultorioSala())) {
                body.put("location", cita.consultorioSala());
            }
            body.put("start", Map.of(
                    "dateTime", cita.fechaHoraInicio().toString(),
                    "timeZone", cfg.zonaHoraria()
            ));
            body.put("end", Map.of(
                    "dateTime", cita.fechaHoraFin().toString(),
                    "timeZone", cfg.zonaHoraria()
            ));

            List<Map<String, String>> attendees = new ArrayList<>();
            if (cfg.enviarInvitacionPaciente() && isValidRealEmail(cita.pacienteEmail())) {
                attendees.add(Map.of("email", cita.pacienteEmail().trim(), "displayName", cita.pacienteNombre()));
            }
            if (isValidRealEmail(cita.odontologoEmail())) {
                attendees.add(Map.of("email", cita.odontologoEmail().trim(), "displayName", cita.odontologoNombre()));
            }
            if (!attendees.isEmpty()) {
                body.put("attendees", attendees);
            }

            String sendUpdates = cfg.enviarInvitacionPaciente() && !attendees.isEmpty() ? "all" : "none";
            String uri = GOOGLE_CALENDAR_API + "/calendars/" + encodedCalId + "/events?sendUpdates=" + sendUpdates;

            JsonNode created = restClient.post()
                    .uri(uri)
                    .header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            String eventId = created != null ? created.path("id").asText(null) : null;
            String htmlLink = created != null ? created.path("htmlLink").asText(null) : null;

            repo.actualizarEstadoSyncCita(citaId, eventId, htmlLink, "sincronizada", null);
            repo.registrarUltimoError(null);
            return new GoogleSyncResultDto("sincronizada", eventId, htmlLink, null);
        } catch (Exception ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Error desconocido al sincronizar con Google Calendar";
            repo.actualizarEstadoSyncCita(citaId, null, null, "error", msg);
            repo.registrarUltimoError(msg);
            return new GoogleSyncResultDto("error", null, null, msg);
        }
    }

    public void cancelarEventoCita(UUID citaId) {
        GoogleCalendarConfigRow cfg = repo.obtenerConfig();
        if (!cfg.habilitado() || isBlank(cfg.refreshToken())) {
            return;
        }
        Optional<CitaSyncInfoRow> opt = repo.obtenerDetalleCitaParaSync(citaId);
        if (opt.isEmpty() || isBlank(opt.get().googleEventId())) {
            return;
        }

        try {
            String token = obtenerAccessTokenValido();
            String encodedCalId = URLEncoder.encode(cfg.calendarId(), StandardCharsets.UTF_8);
            String encodedEventId = URLEncoder.encode(opt.get().googleEventId(), StandardCharsets.UTF_8);

            restClient.delete()
                    .uri(GOOGLE_CALENDAR_API + "/calendars/" + encodedCalId + "/events/" + encodedEventId)
                    .header("Authorization", "Bearer " + token)
                    .retrieve()
                    .toBodilessEntity();

            repo.actualizarEstadoSyncCita(citaId, opt.get().googleEventId(), null, "cancelada", null);
        } catch (Exception ex) {
            repo.actualizarEstadoSyncCita(citaId, opt.get().googleEventId(), null, "error",
                    "No se pudo cancelar en Google Calendar: " + ex.getMessage());
        }
    }

    // -------------------------------------------------------------------------
    // Helpers OAuth
    // -------------------------------------------------------------------------
    private String obtenerAccessTokenValido() {
        GoogleCalendarConfigRow cfg = repo.obtenerConfig();
        if (isBlank(cfg.refreshToken())) {
            throw new IllegalStateException("La cuenta de Google Calendar aún no está conectada.");
        }
        if (!isBlank(cfg.accessToken())
                && cfg.tokenExpiraEn() != null
                && cfg.tokenExpiraEn().isAfter(OffsetDateTime.now().plusMinutes(2))) {
            return cfg.accessToken();
        }

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", cfg.googleClientId());
        form.add("client_secret", cfg.googleClientSecret());
        form.add("refresh_token", cfg.refreshToken());
        form.add("grant_type", "refresh_token");

        JsonNode refreshed = restClient.post()
                .uri(GOOGLE_TOKEN_URL)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(JsonNode.class);

        if (refreshed == null || refreshed.path("access_token").isMissingNode()) {
            throw new IllegalStateException("No se pudo renovar el token de Google. Vuelve a conectar la cuenta.");
        }
        String newToken = refreshed.get("access_token").asText();
        long expiresIn = refreshed.path("expires_in").asLong(3600);
        repo.actualizarAccessToken(newToken, OffsetDateTime.now().plusSeconds(expiresIn));
        return newToken;
    }

    private String obtenerEmailGoogle(String accessToken) {
        try {
            JsonNode info = restClient.get()
                    .uri(GOOGLE_USERINFO_URL)
                    .header("Authorization", "Bearer " + accessToken)
                    .retrieve()
                    .body(JsonNode.class);
            return info != null ? info.path("email").asText(null) : null;
        } catch (Exception e) {
            return null;
        }
    }

    private GoogleCalendarConfigDto toPublicDto(GoogleCalendarConfigRow r) {
        return new GoogleCalendarConfigDto(
                r.habilitado(),
                r.googleClientId(),
                !isBlank(r.googleClientSecret()),
                !isBlank(r.refreshToken()),
                r.googleEmail(),
                r.calendarId(),
                r.calendarNombre(),
                r.zonaHoraria(),
                r.enviarInvitacionPaciente(),
                redirectUri,
                r.conectadoEn(),
                r.ultimoError()
        );
    }

    private String buildFrontendRedirect(String status, String msg) {
        return UriComponentsBuilder.fromUriString(frontendRedirectUrl)
                .queryParam("gcal", status)
                .queryParam("msg", msg)
                .build()
                .encode()
                .toUriString();
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static boolean isValidRealEmail(String email) {
        if (isBlank(email)) return false;
        String lower = email.trim().toLowerCase();
        return lower.contains("@") && !lower.endsWith(".local") && !lower.endsWith("@example.com");
    }
}
