package com.muluctech.consultorio.booking;

import com.muluctech.consultorio.booking.PublicBookingDtos.*;
import com.muluctech.consultorio.security.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@RestController
public class PublicBookingController {

    private final PublicBookingService service;

    public PublicBookingController(PublicBookingService service) {
        this.service = service;
    }

    // -------------------------------------------------------------------------
    // Endpoints Públicos (Sin Login — Pacientes Externos)
    // -------------------------------------------------------------------------
    @GetMapping("/api/publico/agenda/info")
    public PublicAgendaInfoDto infoPublica() {
        return service.obtenerInfoPublica();
    }

    @GetMapping("/api/publico/agenda/disponibilidad")
    public DisponibilidadDiaDto disponibilidad(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
            @RequestParam(required = false) UUID odontologoId) {
        return service.obtenerDisponibilidadDia(fecha, odontologoId);
    }

    @PostMapping("/api/publico/agenda/citas")
    @ResponseStatus(HttpStatus.CREATED)
    public CitaPublicaConfirmadaDto agendarPublico(@Valid @RequestBody CrearCitaPublicaRequest req,
                                                   HttpServletRequest request) {
        String ip = request.getHeader("X-Forwarded-For");
        if (ip == null || ip.isBlank()) ip = request.getRemoteAddr();
        return service.agendarCitaPublica(req, ip);
    }

    // -------------------------------------------------------------------------
    // Endpoints de Configuración (Solo Administrador)
    // -------------------------------------------------------------------------
    @GetMapping("/api/integraciones/agenda-publica/config")
    public AgendaPublicaConfigDto obtenerConfig() {
        return service.obtenerConfigAdmin();
    }

    @PutMapping("/api/integraciones/agenda-publica/config")
    public AgendaPublicaConfigDto guardarConfig(@Valid @RequestBody SaveAgendaPublicaConfigRequest req,
                                                @AuthenticationPrincipal AuthenticatedUser admin) {
        return service.guardarConfigAdmin(req, admin != null ? admin.personalId() : null);
    }
}
