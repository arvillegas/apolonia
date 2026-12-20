package com.muluctech.consultorio.service;

import com.muluctech.consultorio.dto.ClinicDtos.*;
import com.muluctech.consultorio.integrations.GoogleCalendarDtos.GoogleSyncResultDto;
import com.muluctech.consultorio.integrations.GoogleCalendarService;
import com.muluctech.consultorio.integrations.WhatsappDtos.WhatsappSendResultDto;
import com.muluctech.consultorio.integrations.WhatsappService;
import com.muluctech.consultorio.repository.ClinicRepository;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

@Service
public class ClinicService {

    private final ClinicRepository repo;
    private final GoogleCalendarService googleCalendarService;
    private final WhatsappService whatsappService;
    private final FileStorageService fileStorageService;

    public ClinicService(ClinicRepository repo,
                         GoogleCalendarService googleCalendarService,
                         WhatsappService whatsappService,
                         FileStorageService fileStorageService) {
        this.repo = repo;
        this.googleCalendarService = googleCalendarService;
        this.whatsappService = whatsappService;
        this.fileStorageService = fileStorageService;
    }

    public DashboardKpisDto obtenerKpis() {
        return repo.obtenerKpis();
    }

    public List<PersonalDto> listarPersonal() {
        return repo.listarPersonalActivo();
    }

    public ConfiguracionClinicaDto obtenerConfiguracionClinica() {
        return repo.obtenerConfiguracionClinica();
    }

    @Transactional
    public ConfiguracionClinicaDto guardarConfiguracionClinica(ActualizarConfiguracionClinicaRequest req) {
        return repo.guardarConfiguracionClinica(req);
    }

    public PlantillaRecetaConfigDto obtenerPlantillaRecetaConfig() {
        return repo.obtenerPlantillaRecetaConfig();
    }

    @Transactional
    public PlantillaRecetaConfigDto guardarPlantillaRecetaConfig(ActualizarPlantillaRecetaConfigRequest req) {
        return repo.guardarPlantillaRecetaConfig(req);
    }

    public List<CatalogoTratamientoDto> listarCatalogoTratamientos() {
        return repo.listarCatalogoTratamientos();
    }

    public List<PacienteResumenDto> buscarPacientes(String query) {
        return repo.buscarPacientes(query);
    }

    public ExpedienteCompletoDto obtenerExpedienteCompleto(UUID pacienteId) {
        PacienteDetalleDto paciente = repo.obtenerPacientePorId(pacienteId)
                .orElseThrow(() -> new NoSuchElementException("Paciente no encontrado"));
        HistorialClinicoDto historial = repo.obtenerHistorialClinico(pacienteId).orElse(null);
        OdontogramaDto odontograma = null;
        try {
            odontograma = repo.obtenerOdontograma(pacienteId).orElse(null);
        } catch (Exception ignored) {
            // Permite operar aun si la migración 006_add_odontograma.sql no se ha ejecutado todavía
        }
        List<OdontogramaHistorialDto> odontogramaHistorial = List.of();
        try {
            odontogramaHistorial = repo.listarHistorialOdontograma(pacienteId);
        } catch (Exception ignored) {
            // Permite operar aun si la migración 014_add_odontograma_historial.sql no se ha ejecutado todavía
        }

        return new ExpedienteCompletoDto(
                paciente,
                historial,
                repo.listarAlergiasPaciente(pacienteId),
                repo.listarCitas(pacienteId),
                repo.listarConsultasPaciente(pacienteId),
                repo.listarPlanesPaciente(pacienteId),
                repo.listarPresupuestosPaciente(pacienteId),
                repo.listarPagosPaciente(pacienteId),
                repo.listarRecetasPaciente(pacienteId),
                repo.listarArchivosPaciente(pacienteId),
                odontograma,
                odontogramaHistorial,
                repo.listarConsentimientosPaciente(pacienteId)
        );
    }

    @Transactional
    public PacienteDetalleDto crearPaciente(CrearPacienteRequest req) {
        String expediente = repo.siguienteFolio("pacientes", "numero_expediente", "EXP");
        UUID pacienteId = repo.insertarPaciente(expediente, req);
        repo.insertarHistorialInicial(pacienteId, req);

        String sustancia = req.alergiaInicialSustancia() != null ? req.alergiaInicialSustancia().trim() : "";
        boolean hasAlergiaMed = req.alergiaInicialMedicamentoId() != null;
        boolean hasAlergiaTexto = !sustancia.isBlank() && !sustancia.equalsIgnoreCase("NO REFIERE");
        if (hasAlergiaMed || hasAlergiaTexto) {
            String tipo = (req.alergiaInicialTipo() == null || req.alergiaInicialTipo().isBlank())
                    ? (hasAlergiaMed ? "medicamento" : "otro")
                    : req.alergiaInicialTipo();
            String severidad = (req.alergiaInicialSeveridad() == null || req.alergiaInicialSeveridad().isBlank())
                    ? "moderada" : req.alergiaInicialSeveridad();
            repo.insertarAlergia(pacienteId, new CrearAlergiaRequest(
                    tipo, req.alergiaInicialMedicamentoId(), sustancia, null, severidad, null
            ));
        }

        return repo.obtenerPacientePorId(pacienteId)
                .orElseThrow(() -> new IllegalStateException("No se pudo recuperar el paciente recién creado"));
    }

    @Transactional
    public PacienteDetalleDto actualizarPaciente(UUID pacienteId, ActualizarPacienteRequest req) {
        validarPacienteExiste(pacienteId);
        repo.actualizarPaciente(pacienteId, req);
        return repo.obtenerPacientePorId(pacienteId)
                .orElseThrow(() -> new IllegalStateException("No se pudo recuperar el paciente actualizado"));
    }

    public OdontogramaDto obtenerOdontograma(UUID pacienteId) {
        validarPacienteExiste(pacienteId);
        return repo.obtenerOdontograma(pacienteId)
                .orElse(new OdontogramaDto(null, pacienteId, "adulto", java.util.Map.of(), null, null));
    }

    public List<OdontogramaHistorialDto> listarHistorialOdontograma(UUID pacienteId) {
        validarPacienteExiste(pacienteId);
        try {
            return repo.listarHistorialOdontograma(pacienteId);
        } catch (Exception ignored) {
            return List.of();
        }
    }

    @Transactional
    public OdontogramaDto guardarOdontograma(UUID pacienteId, GuardarOdontogramaRequest req) {
        validarPacienteExiste(pacienteId);
        repo.guardarOdontograma(pacienteId, req);
        return repo.obtenerOdontograma(pacienteId)
                .orElseThrow(() -> new IllegalStateException("No se pudo recuperar el odontograma guardado"));
    }

    @Transactional
    public HistorialClinicoDto actualizarHistorial(UUID pacienteId, ActualizarHistorialRequest req) {
        validarPacienteExiste(pacienteId);
        repo.guardarHistorialClinico(pacienteId, req);
        return repo.obtenerHistorialClinico(pacienteId)
                .orElseThrow(() -> new IllegalStateException("No se pudo recuperar el historial clínico"));
    }

    @Transactional
    public UUID crearAlergia(UUID pacienteId, CrearAlergiaRequest req) {
        validarPacienteExiste(pacienteId);
        return repo.insertarAlergia(pacienteId, req);
    }

    @Transactional
    public void desactivarAlergia(UUID alergiaId) {
        repo.desactivarAlergia(alergiaId);
    }

    public List<CitaDto> listarAgendaGeneral() {
        return repo.listarCitas(null);
    }

    public java.util.Map<String, Object> crearCita(CrearCitaRequest req) {
        if (!req.fechaHoraFin().isAfter(req.fechaHoraInicio())) {
            throw new IllegalArgumentException("La hora de fin debe ser posterior a la hora de inicio.");
        }
        UUID citaId = repo.insertarCita(req);
        GoogleSyncResultDto sync = googleCalendarService.sincronizarCita(citaId);
        whatsappService.enviarConfirmacionSiAplica(citaId);
        java.util.Map<String, Object> res = new java.util.LinkedHashMap<>();
        res.put("id", citaId);
        res.put("googleSyncStatus", sync.status());
        res.put("googleEventId", sync.eventId());
        res.put("googleEventLink", sync.eventLink());
        res.put("googleSyncError", sync.error());
        return res;
    }

    public GoogleSyncResultDto reintentarSyncGoogleCita(UUID citaId) {
        return googleCalendarService.sincronizarCita(citaId);
    }

    public WhatsappSendResultDto enviarWhatsappCita(UUID citaId) {
        return whatsappService.enviarRecordatorioManual(citaId);
    }

    @Transactional
    public void actualizarEstadoCita(UUID citaId, ActualizarEstadoCitaRequest req) {
        repo.actualizarEstadoCita(citaId, req.estado(), req.motivoCancelacion());
        if ("cancelada".equalsIgnoreCase(req.estado())) {
            googleCalendarService.cancelarEventoCita(citaId);
        }
    }

    @Transactional
    public UUID crearConsulta(UUID pacienteId, CrearConsultaRequest req) {
        validarPacienteExiste(pacienteId);
        UUID consultaId = repo.insertarConsulta(pacienteId, req);
        repo.vincularOdontogramaAConsulta(
                pacienteId,
                consultaId,
                req.citaId(),
                req.motivoConsulta() != null && !req.motivoConsulta().isBlank()
                        ? req.motivoConsulta()
                        : req.diagnostico()
        );
        return consultaId;
    }

    @Transactional
    public void actualizarConsulta(UUID consultaId, CrearConsultaRequest req) {
        repo.actualizarConsulta(consultaId, req);
    }

    @Transactional
    public UUID crearPlanTratamiento(UUID pacienteId, CrearPlanRequest req) {
        validarPacienteExiste(pacienteId);
        String folioPlan = repo.siguienteFolio("planes_tratamiento", "folio", "PT");
        UUID planId = repo.insertarPlanTratamiento(folioPlan, pacienteId, req);

        BigDecimal subtotalAcumulado = BigDecimal.ZERO;
        int orden = 1;
        for (PlanItemInput item : req.items()) {
            BigDecimal itemSubtotal = repo.insertarPlanItem(planId, item, orden++);
            subtotalAcumulado = subtotalAcumulado.add(itemSubtotal);
        }

        if (req.generarPresupuesto()) {
            String folioPres = repo.siguienteFolio("presupuestos", "folio", "PRES");
            repo.insertarPresupuesto(
                    folioPres,
                    planId,
                    pacienteId,
                    req.odontologoId(),
                    subtotalAcumulado,
                    req.descuentoAdicional(),
                    req.condicionesPago()
            );
        }
        return planId;
    }

    @Transactional
    public void actualizarEstadoItemPlan(UUID itemId, String estado) {
        repo.actualizarEstadoItemPlan(itemId, estado);
    }

    @Transactional
    public UUID registrarPago(CrearPagoRequest req) {
        validarPacienteExiste(req.pacienteId());
        String folioRecibo = repo.siguienteFolio("pagos", "folio_recibo", "PAG");
        return repo.insertarPago(folioRecibo, req);
    }

    @Transactional
    public RecetaCreadaDto crearReceta(UUID pacienteId, CrearRecetaRequest req) {
        validarPacienteExiste(pacienteId);
        String folioReceta = repo.siguienteFolio("recetas_medicas", "folio", "REC");
        UUID recetaId = repo.insertarReceta(folioReceta, pacienteId, req);
        int orden = 1;
        for (RecetaMedicamentoInput med : req.medicamentos()) {
            repo.insertarRecetaMedicamento(recetaId, med, orden++);
        }
        return new RecetaCreadaDto(recetaId, folioReceta);
    }

    @Transactional
    public UUID subirArchivoClinico(UUID pacienteId, MultipartFile file, String tipo, String titulo,
                                    String descripcion, String piezasDentales, UUID consultaId,
                                    UUID planId, UUID subidoPor) {
        PacienteDetalleDto paciente = repo.obtenerPacientePorId(pacienteId)
                .orElseThrow(() -> new NoSuchElementException("Paciente no encontrado"));

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Debes seleccionar un archivo válido.");
        }

        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "archivo";
        String safeName = originalName.replaceAll("[^a-zA-Z0-9._-]", "_");
        String storedName = UUID.randomUUID() + "_" + safeName;

        try {
            byte[] bytes = file.getBytes();
            String sha256 = sha256Hex(bytes);
            String mimeType = (file.getContentType() != null && !file.getContentType().isBlank())
                    ? file.getContentType()
                    : "application/octet-stream";

            String storedLocation = fileStorageService.store(
                    paciente.numeroExpediente(),
                    storedName,
                    bytes,
                    mimeType
            );

            return repo.insertarArchivoClinico(
                    pacienteId,
                    consultaId,
                    planId,
                    tipo,
                    (titulo == null || titulo.isBlank()) ? originalName : titulo,
                    descripcion,
                    piezasDentales,
                    originalName,
                    storedLocation,
                    mimeType,
                    bytes.length,
                    sha256,
                    subidoPor
            );
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo leer el archivo subido: " + e.getMessage(), e);
        }
    }

    public ArchivoClinicoDto obtenerArchivoParaDescarga(UUID archivoId) {
        return repo.obtenerArchivoPorId(archivoId)
                .orElseThrow(() -> new NoSuchElementException("Archivo clínico no encontrado"));
    }

    public Optional<Resource> cargarRecursoArchivo(ArchivoClinicoDto archivo) {
        return fileStorageService.load(archivo.rutaAlmacenamiento());
    }

    @Transactional
    public ConsentimientoInformadoDto crearConsentimiento(UUID pacienteId, CrearConsentimientoRequest req) {
        validarPacienteExiste(pacienteId);
        String folio = repo.siguienteFolio("consentimientos_informados", "folio", "CI");
        UUID id = repo.insertarConsentimiento(folio, pacienteId, req);
        return repo.obtenerConsentimientoPorId(id)
                .orElseThrow(() -> new IllegalStateException("No se pudo recuperar el consentimiento recién creado"));
    }

    @Transactional
    public void actualizarEstadoConsentimiento(UUID consentimientoId, String estado) {
        String norm = estado != null ? estado.trim().toLowerCase() : "";
        if (!List.of("emitido", "firmado", "anulado").contains(norm)) {
            throw new IllegalArgumentException("Estado de consentimiento inválido (usa emitido, firmado o anulado).");
        }
        repo.actualizarEstadoConsentimiento(consentimientoId, norm);
    }

    private void validarPacienteExiste(UUID pacienteId) {
        if (repo.obtenerPacientePorId(pacienteId).isEmpty()) {
            throw new NoSuchElementException("Paciente no encontrado");
        }
    }

    private static String sha256Hex(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
