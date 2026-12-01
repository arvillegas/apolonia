package com.muluctech.consultorio.integrations;

import com.muluctech.consultorio.integrations.GoogleCalendarDtos.*;
import com.muluctech.consultorio.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/integraciones/google-calendar")
public class GoogleCalendarController {

    private final GoogleCalendarService service;

    public GoogleCalendarController(GoogleCalendarService service) {
        this.service = service;
    }

    @GetMapping("/config")
    public GoogleCalendarConfigDto obtenerConfig() {
        return service.obtenerConfigPublica();
    }

    @PutMapping("/config")
    public GoogleCalendarConfigDto guardarConfig(@Valid @RequestBody SaveGoogleCalendarConfigRequest req,
                                                 @AuthenticationPrincipal AuthenticatedUser admin) {
        return service.guardarConfig(req, admin != null ? admin.personalId() : null);
    }

    @PostMapping("/oauth-url")
    public Map<String, String> obtenerUrlAutorizacion() {
        return Map.of("authUrl", service.generarUrlAutorizacion());
    }

    @GetMapping("/callback")
    public ResponseEntity<Void> oauthCallback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error) {
        String redirect = service.procesarCallbackOAuth(code, state, error);
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(redirect)).build();
    }

    @GetMapping("/calendarios")
    public List<GoogleCalendarItemDto> listarCalendarios() {
        return service.listarCalendariosDisponibles();
    }

    @PostMapping("/probar")
    public Map<String, Object> probarConexion() {
        return service.probarConexion();
    }

    @DeleteMapping("/desconectar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desconectar(@AuthenticationPrincipal AuthenticatedUser admin) {
        service.desconectar(admin != null ? admin.personalId() : null);
    }
}
