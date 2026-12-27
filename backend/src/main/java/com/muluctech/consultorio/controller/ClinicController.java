package com.muluctech.consultorio.controller;

import com.muluctech.consultorio.dto.ClinicDtos.*;
import com.muluctech.consultorio.security.AuthenticatedUser;
import com.muluctech.consultorio.service.ClinicService;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class ClinicController {

    private final ClinicService service;

    public ClinicController(ClinicService service) {
        this.service = service;
    }

    // -------------------------------------------------------------------------
    // Health, Dashboard y Catálogos
    // -------------------------------------------------------------------------
    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP", "service", "apolonia-dental-api");
    }

    @GetMapping("/dashboard/kpis")
    public DashboardKpisDto kpis(Authentication auth) {
        DashboardKpisDto raw = service.obtenerKpis();
        boolean isAdmin = auth != null && (
                (auth.getPrincipal() instanceof AuthenticatedUser u && "administrador".equalsIgnoreCase(u.rol()))
                || auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMINISTRADOR".equalsIgnoreCase(a.getAuthority()))
        );
        if (isAdmin) {
            return raw;
        }
        return new DashboardKpisDto(
                raw.totalPacientes(),
                raw.citasProgramadas(),
                raw.totalConsultas(),
                BigDecimal.ZERO,
                BigDecimal.ZERO
        );
    }

    @GetMapping("/personal")
    public List<PersonalDto> listarPersonal() {
        return service.listarPersonal();
    }

    @GetMapping("/configuracion/clinica")
    public ConfiguracionClinicaDto obtenerConfiguracionClinica() {
        return service.obtenerConfiguracionClinica();
    }

    @PutMapping("/configuracion/clinica")
    public ConfiguracionClinicaDto guardarConfiguracionClinica(
            @Valid @RequestBody ActualizarConfiguracionClinicaRequest req) {
        return service.guardarConfiguracionClinica(req);
    }

    @GetMapping("/configuracion/plantilla-receta")
    public PlantillaRecetaConfigDto obtenerPlantillaRecetaConfig() {
        return service.obtenerPlantillaRecetaConfig();
    }

    @PutMapping("/configuracion/plantilla-receta")
    public PlantillaRecetaConfigDto guardarPlantillaRecetaConfig(
            @Valid @RequestBody ActualizarPlantillaRecetaConfigRequest req) {
        return service.guardarPlantillaRecetaConfig(req);
    }

    @GetMapping("/catalogo-tratamientos")
    public List<CatalogoTratamientoDto> listarCatalogoTratamientos() {
        return service.listarCatalogoTratamientos();
    }

    // -------------------------------------------------------------------------
    // Pacientes, Historial Clínico y Alergias
    // -------------------------------------------------------------------------
    @GetMapping("/pacientes")
    public List<PacienteResumenDto> buscarPacientes(@RequestParam(required = false) String q) {
        return service.buscarPacientes(q);
    }

    @PostMapping("/pacientes")
    @ResponseStatus(HttpStatus.CREATED)
    public PacienteDetalleDto crearPaciente(@Valid @RequestBody CrearPacienteRequest req) {
        return service.crearPaciente(req);
    }

    @PutMapping("/pacientes/{id}")
    public PacienteDetalleDto actualizarPaciente(@PathVariable UUID id,
                                                 @Valid @RequestBody ActualizarPacienteRequest req) {
        return service.actualizarPaciente(id, req);
    }

    @GetMapping("/pacientes/{id}/expediente")
    public ExpedienteCompletoDto obtenerExpediente(@PathVariable UUID id) {
        return service.obtenerExpedienteCompleto(id);
    }

    @GetMapping("/pacientes/{id}/odontograma")
    public OdontogramaDto obtenerOdontograma(@PathVariable UUID id) {
        return service.obtenerOdontograma(id);
    }

    @GetMapping("/pacientes/{id}/odontograma/historial")
    public List<OdontogramaHistorialDto> listarHistorialOdontograma(@PathVariable UUID id) {
        return service.listarHistorialOdontograma(id);
    }

    @PutMapping("/pacientes/{id}/odontograma")
    public OdontogramaDto guardarOdontograma(@PathVariable UUID id,
                                             @Valid @RequestBody GuardarOdontogramaRequest req) {
        return service.guardarOdontograma(id, req);
    }

    @PutMapping("/pacientes/{id}/historial")
    public HistorialClinicoDto actualizarHistorial(@PathVariable UUID id,
                                                   @Valid @RequestBody ActualizarHistorialRequest req) {
        return service.actualizarHistorial(id, req);
    }

    @PostMapping("/pacientes/{id}/alergias")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, UUID> crearAlergia(@PathVariable UUID id,
                                          @Valid @RequestBody CrearAlergiaRequest req) {
        return Map.of("id", service.crearAlergia(id, req));
    }

    @DeleteMapping("/alergias/{alergiaId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desactivarAlergia(@PathVariable UUID alergiaId) {
        service.desactivarAlergia(alergiaId);
    }

    // -------------------------------------------------------------------------
    // Citas
    // -------------------------------------------------------------------------
    @GetMapping("/citas")
    public List<CitaDto> listarAgendaGeneral() {
        return service.listarAgendaGeneral();
    }

    @PostMapping("/citas")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> crearCita(@Valid @RequestBody CrearCitaRequest req) {
        return service.crearCita(req);
    }

    @PostMapping("/citas/{id}/sincronizar-google")
    public com.muluctech.consultorio.integrations.GoogleCalendarDtos.GoogleSyncResultDto sincronizarCitaGoogle(
            @PathVariable UUID id) {
        return service.reintentarSyncGoogleCita(id);
    }

    @PostMapping("/citas/{id}/enviar-whatsapp")
    public com.muluctech.consultorio.integrations.WhatsappDtos.WhatsappSendResultDto enviarWhatsappCita(
            @PathVariable UUID id) {
        return service.enviarWhatsappCita(id);
    }

    @PatchMapping("/citas/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void actualizarEstadoCita(@PathVariable UUID id,
                                     @Valid @RequestBody ActualizarEstadoCitaRequest req) {
        service.actualizarEstadoCita(id, req);
    }

    // -------------------------------------------------------------------------
    // Consultas de Evolución
    // -------------------------------------------------------------------------
    @PostMapping("/pacientes/{id}/consultas")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, UUID> crearConsulta(@PathVariable UUID id,
                                           @Valid @RequestBody CrearConsultaRequest req) {
        return Map.of("id", service.crearConsulta(id, req));
    }

    @PutMapping("/consultas/{consultaId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void actualizarConsulta(@PathVariable UUID consultaId,
                                   @Valid @RequestBody CrearConsultaRequest req) {
        service.actualizarConsulta(consultaId, req);
    }

    // -------------------------------------------------------------------------
    // Planes de Tratamiento, Presupuestos y Pagos
    // -------------------------------------------------------------------------
    @PostMapping("/pacientes/{id}/planes")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, UUID> crearPlan(@PathVariable UUID id,
                                       @Valid @RequestBody CrearPlanRequest req) {
        return Map.of("id", service.crearPlanTratamiento(id, req));
    }

    @PatchMapping("/plan-items/{itemId}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void actualizarEstadoItem(@PathVariable UUID itemId,
                                     @Valid @RequestBody ActualizarEstadoItemRequest req) {
        service.actualizarEstadoItemPlan(itemId, req.estado());
    }

    @PostMapping("/pagos")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, UUID> registrarPago(@Valid @RequestBody CrearPagoRequest req) {
        return Map.of("id", service.registrarPago(req));
    }

    // -------------------------------------------------------------------------
    // Recetas Médicas
    // -------------------------------------------------------------------------
    @PostMapping("/pacientes/{id}/recetas")
    @ResponseStatus(HttpStatus.CREATED)
    public RecetaCreadaDto crearReceta(@PathVariable UUID id,
                                       @Valid @RequestBody CrearRecetaRequest req) {
        return service.crearReceta(id, req);
    }

    // -------------------------------------------------------------------------
    // Consentimientos Informados
    // -------------------------------------------------------------------------
    @PostMapping("/pacientes/{id}/consentimientos")
    @ResponseStatus(HttpStatus.CREATED)
    public ConsentimientoInformadoDto crearConsentimiento(@PathVariable UUID id,
                                                          @Valid @RequestBody CrearConsentimientoRequest req) {
        return service.crearConsentimiento(id, req);
    }

    @PatchMapping("/consentimientos/{consentimientoId}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void actualizarEstadoConsentimiento(@PathVariable UUID consentimientoId,
                                               @Valid @RequestBody ActualizarEstadoConsentimientoRequest req) {
        service.actualizarEstadoConsentimiento(consentimientoId, req.estado());
    }

    // -------------------------------------------------------------------------
    // Archivos Clínicos Adjuntos
    // -------------------------------------------------------------------------
    @PostMapping(value = "/pacientes/{id}/archivos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, UUID> subirArchivo(
            @PathVariable UUID id,
            @RequestPart("archivo") MultipartFile file,
            @RequestParam("tipo") String tipo,
            @RequestParam("titulo") String titulo,
            @RequestParam(value = "descripcion", required = false) String descripcion,
            @RequestParam(value = "piezasDentales", required = false) String piezasDentales,
            @RequestParam(value = "consultaId", required = false) UUID consultaId,
            @RequestParam(value = "planId", required = false) UUID planId,
            @RequestParam(value = "subidoPor", required = false) UUID subidoPor) {
        UUID archivoId = service.subirArchivoClinico(
                id, file, tipo, titulo, descripcion, piezasDentales, consultaId, planId, subidoPor
        );
        return Map.of("id", archivoId);
    }

    @GetMapping("/archivos/{archivoId}/descargar")
    public ResponseEntity<Resource> descargarArchivo(@PathVariable UUID archivoId) {
        ArchivoClinicoDto archivo = service.obtenerArchivoParaDescarga(archivoId);
        Resource resource = service.cargarRecursoArchivo(archivo).orElse(null);
        if (resource == null) {
            return ResponseEntity.notFound().build();
        }
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(archivo.mimeType());
        } catch (Exception e) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"" + archivo.nombreArchivoOriginal() + "\"")
                .body(resource);
    }
}
