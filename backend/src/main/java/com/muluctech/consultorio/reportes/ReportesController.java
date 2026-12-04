package com.muluctech.consultorio.reportes;

import com.muluctech.consultorio.reportes.ReportesDtos.*;
import com.muluctech.consultorio.security.AuthenticatedUser;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/reportes")
public class ReportesController {

    private final ReportesRepository repo;

    public ReportesController(ReportesRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/atencion")
    public AtencionReporteDto atencion(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) UUID odontologoId,
            @RequestParam(required = false) String sexo
    ) {
        return repo.obtenerReporteAtencion(desde, hasta, odontologoId, sexo);
    }

    @GetMapping("/epidemiologia")
    public EpidemiologiaReporteDto epidemiologia(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) UUID odontologoId,
            @RequestParam(required = false) String sexo
    ) {
        return repo.obtenerReporteEpidemiologia(desde, hasta, odontologoId, sexo);
    }

    @GetMapping("/demografia-riesgo")
    public DemografiaRiesgoReporteDto demografiaRiesgo(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) String sexo
    ) {
        return repo.obtenerReporteDemografiaRiesgo(desde, hasta, sexo);
    }

    @GetMapping("/finanzas")
    public FinanzasReporteDto finanzas(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) UUID odontologoId
    ) {
        return repo.obtenerReporteFinanzas(desde, hasta, odontologoId);
    }

    @GetMapping("/tratamientos")
    public TratamientosReporteDto tratamientos(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) UUID odontologoId,
            Authentication auth
    ) {
        boolean isAdmin = isAdministrador(auth);
        return repo.obtenerReporteTratamientos(desde, hasta, odontologoId, isAdmin);
    }

    @GetMapping("/farmaco-legal")
    public FarmacoLegalReporteDto farmacoLegal(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) UUID odontologoId
    ) {
        return repo.obtenerReporteFarmacoLegal(desde, hasta, odontologoId);
    }

    private boolean isAdministrador(Authentication auth) {
        if (auth == null) return false;
        if (auth.getPrincipal() instanceof AuthenticatedUser user) {
            return "administrador".equalsIgnoreCase(user.rol());
        }
        return auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMINISTRADOR".equalsIgnoreCase(a.getAuthority()));
    }
}
