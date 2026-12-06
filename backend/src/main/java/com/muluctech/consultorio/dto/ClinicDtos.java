package com.muluctech.consultorio.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ClinicDtos {

    private ClinicDtos() {}

    // -------------------------------------------------------------------------
    // Dashboard & Catálogos
    // -------------------------------------------------------------------------
    public record DashboardKpisDto(
            long totalPacientes,
            long citasProgramadas,
            long totalConsultas,
            BigDecimal totalRecaudado,
            BigDecimal saldoPendienteTotal
    ) {}

    public record PersonalDto(
            UUID id,
            String nombre,
            String apellidos,
            String rol,
            String especialidad,
            String cedulaProfesional,
            String institucionEducativa,
            String profesion,
            LocalDate fechaExpedicionCedula,
            String telefono,
            String email
    ) {}

    public record ConfiguracionClinicaDto(
            String nombreEstablecimiento,
            String domicilioCompleto,
            String telefonoEstablecimiento,
            String logoBase64
    ) {}

    public record ActualizarConfiguracionClinicaRequest(
            @NotBlank String nombreEstablecimiento,
            String domicilioCompleto,
            String telefonoEstablecimiento,
            String logoBase64
    ) {}

    public record PlantillaRecetaConfigDto(
            String colorPrimario,
            String colorSecundario,
            String colorFondoEncabezado,
            String tituloDocumento,
            String subtituloEncabezado,
            boolean mostrarLogo,
            String posicionLogo,
            boolean mostrarDomicilio,
            boolean mostrarTelefono,
            boolean mostrarFolio,
            boolean mostrarFecha,
            String tamanoPapel,
            String orientacion,
            int margenMm,
            boolean mostrarInstitucionCedula,
            boolean mostrarAlergias,
            boolean mostrarDiagnostico,
            boolean mostrarPesoEdad,
            boolean mostrarVigencia,
            String textoLegal,
            String textoPiePagina,
            String etiquetaFirma,
            String accionAlEmitir
    ) {
        public static PlantillaRecetaConfigDto defaults() {
            return new PlantillaRecetaConfigDto(
                    "#0284c7",
                    "#0f172a",
                    "#f1f5f9",
                    "RECETA MÉDICA ODONTOLÓGICA",
                    null,
                    true,
                    "IZQUIERDA",
                    true,
                    true,
                    true,
                    true,
                    "LETTER",
                    "PORTRAIT",
                    14,
                    true,
                    true,
                    true,
                    true,
                    true,
                    "Este documento es personal e intransferible. No se automedique y respete las dosis, horarios y duración indicados por su odontólogo.",
                    "Apolonia · Conserve esta receta para su seguimiento clínico",
                    "Firma del Médico Prescriptor",
                    "ABRIR"
            );
        }
    }

    public record ActualizarPlantillaRecetaConfigRequest(
            @NotBlank @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "Color primario debe ser hexadecimal (#RRGGBB)") String colorPrimario,
            @NotBlank @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "Color secundario debe ser hexadecimal (#RRGGBB)") String colorSecundario,
            @NotBlank @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "Color de fondo debe ser hexadecimal (#RRGGBB)") String colorFondoEncabezado,
            @NotBlank @Size(max = 140) String tituloDocumento,
            @Size(max = 200) String subtituloEncabezado,
            boolean mostrarLogo,
            @NotBlank @Pattern(regexp = "^(IZQUIERDA|CENTRO|DERECHA)$") String posicionLogo,
            boolean mostrarDomicilio,
            boolean mostrarTelefono,
            boolean mostrarFolio,
            boolean mostrarFecha,
            @NotBlank @Pattern(regexp = "^(LETTER|HALF_LETTER|A4|A5)$") String tamanoPapel,
            @NotBlank @Pattern(regexp = "^(PORTRAIT|LANDSCAPE)$") String orientacion,
            @Min(6) @Max(30) int margenMm,
            boolean mostrarInstitucionCedula,
            boolean mostrarAlergias,
            boolean mostrarDiagnostico,
            boolean mostrarPesoEdad,
            boolean mostrarVigencia,
            @Size(max = 2000) String textoLegal,
            @Size(max = 240) String textoPiePagina,
            @NotBlank @Size(max = 120) String etiquetaFirma,
            @NotBlank @Pattern(regexp = "^(ABRIR|DESCARGAR|ABRIR_Y_DESCARGAR|NINGUNA)$") String accionAlEmitir
    ) {
        public PlantillaRecetaConfigDto toDto() {
            return new PlantillaRecetaConfigDto(
                    colorPrimario,
                    colorSecundario,
                    colorFondoEncabezado,
                    tituloDocumento,
                    subtituloEncabezado,
                    mostrarLogo,
                    posicionLogo,
                    mostrarDomicilio,
                    mostrarTelefono,
                    mostrarFolio,
                    mostrarFecha,
                    tamanoPapel,
                    orientacion,
                    margenMm,
                    mostrarInstitucionCedula,
                    mostrarAlergias,
                    mostrarDiagnostico,
                    mostrarPesoEdad,
                    mostrarVigencia,
                    textoLegal,
                    textoPiePagina,
                    etiquetaFirma,
                    accionAlEmitir
            );
        }
    }

    public record RecetaCreadaDto(
            UUID id,
            String folio
    ) {}

    public record CatalogoTratamientoDto(
            UUID id,
            String codigo,
            String nombre,
            String categoria,
            String herramientaActiva,
            String descripcion,
            BigDecimal precioBase,
            int duracionEstimadaMin
    ) {}

    // -------------------------------------------------------------------------
    // Pacientes y Expediente
    // -------------------------------------------------------------------------
    public record PacienteResumenDto(
            UUID id,
            String numeroExpediente,
            String nombre,
            String apellidos,
            LocalDate fechaNacimiento,
            int edad,
            String sexo,
            String grupoSanguineo,
            String telefonoPrincipal,
            String email,
            String alertaMedica,
            String alergiasActivas,
            long totalConsultas,
            OffsetDateTime ultimaConsulta
    ) {}

    public record PacienteDetalleDto(
            UUID id,
            String numeroExpediente,
            String nombre,
            String apellidos,
            LocalDate fechaNacimiento,
            int edad,
            String sexo,
            String documentoIdentidad,
            String telefonoPrincipal,
            String telefonoSecundario,
            String email,
            String direccion,
            String ciudad,
            String codigoPostal,
            String ocupacion,
            String grupoSanguineo,
            String contactoEmergenciaNombre,
            String contactoEmergenciaRelacion,
            String contactoEmergenciaTelefono,
            String aseguradora,
            String numeroPoliza,
            String notasAdministrativas
    ) {}

    public record HistorialClinicoDto(
            UUID id,
            UUID pacienteId,
            String motivoConsultaInicial,
            String antecedentesMedicos,
            String antecedentesFamiliares,
            String antecedentesOdontologicos,
            String medicamentosActuales,
            boolean esDiabetico,
            String detalleAtencionDiabetes,
            boolean enAtencionCancer,
            String detalleAtencionCancer,
            boolean esHipertenso,
            boolean tieneCardiopatia,
            boolean tieneProblemasCoagulacion,
            boolean estaEmbarazada,
            boolean fuma,
            boolean consumeAlcohol,
            Integer frecuenciaCepilladoDiario,
            boolean usaHiloDental,
            LocalDate ultimaVisitaDental,
            boolean primeraVezOdontologia,
            Map<String, Object> habitosPersonales,
            Map<String, Object> habitosBucales,
            Map<String, Object> signosVitalesIniciales,
            boolean atencionUrgencia,
            String sintomaUrgencia,
            String alertaMedica,
            String observacionesGenerales
    ) {}

    public record AlergiaDto(
            UUID id,
            UUID pacienteId,
            String tipo,
            UUID medicamentoId,
            String medicamentoCodigo,
            String medicamentoNombre,
            UUID clasificacionMedicamentoId,
            String clasificacionMedicamentoNombre,
            String sustancia,
            String reaccion,
            String severidad,
            boolean activa,
            OffsetDateTime creadoEn
    ) {}

    public record CitaDto(
            UUID id,
            UUID pacienteId,
            String numeroExpediente,
            String pacienteNombre,
            UUID odontologoId,
            String odontologoNombre,
            String especialidad,
            OffsetDateTime fechaHoraInicio,
            OffsetDateTime fechaHoraFin,
            int duracionMinutos,
            String motivo,
            String estado,
            String consultorioSala,
            boolean esPrimeraVez,
            String notas,
            String googleEventId,
            String googleEventLink,
            String googleSyncStatus,
            String googleSyncError,
            boolean recordatorioEnviado,
            OffsetDateTime recordatorioEnviadoEn,
            String whatsappSyncError,
            String origen
    ) {}

    public record ConsultaEvolucionDto(
            UUID id,
            UUID pacienteId,
            UUID citaId,
            UUID odontologoId,
            String odontologoNombre,
            OffsetDateTime fechaConsulta,
            String motivoConsulta,
            Map<String, Object> signosVitales,
            String exploracionClinica,
            String diagnostico,
            String codigoCie10,
            String procedimientoRealizado,
            String piezasDentales,
            String indicacionesPostoperatorias
    ) {}

    public record PlanTratamientoItemDto(
            UUID id,
            UUID planId,
            UUID tratamientoId,
            String tratamientoCodigo,
            String tratamientoNombre,
            String tratamientoCategoria,
            String piezaDental,
            String descripcionPersonalizada,
            int cantidad,
            BigDecimal precioUnitario,
            BigDecimal descuentoPorcentaje,
            BigDecimal subtotal,
            int orden,
            String estado,
            LocalDate fechaRealizacion
    ) {}

    public record PlanTratamientoDto(
            UUID id,
            String folio,
            UUID pacienteId,
            UUID odontologoId,
            String odontologoNombre,
            String nombre,
            String descripcion,
            String estado,
            LocalDate fechaInicio,
            LocalDate fechaFinEstimada,
            List<PlanTratamientoItemDto> items
    ) {}

    public record PresupuestoResumenDto(
            UUID presupuestoId,
            String presupuestoFolio,
            String presupuestoEstado,
            LocalDate fechaEmision,
            LocalDate fechaVigencia,
            UUID planId,
            String planFolio,
            String planNombre,
            BigDecimal totalPresupuestado,
            BigDecimal totalPagado,
            BigDecimal saldoPendiente,
            BigDecimal porcentajePagado
    ) {}

    public record PagoDto(
            UUID id,
            String folioRecibo,
            UUID pacienteId,
            UUID presupuestoId,
            String presupuestoFolio,
            UUID citaId,
            BigDecimal monto,
            String metodoPago,
            String estado,
            OffsetDateTime fechaPago,
            String referenciaTransaccion,
            String concepto,
            String notas
    ) {}

    public record RecetaMedicamentoDto(
            UUID id,
            String medicamento,
            String presentacion,
            String dosis,
            String frecuencia,
            String duracion,
            String viaAdministracion,
            String indicacionesEspecificas,
            int orden
    ) {}

    public record RecetaMedicaDto(
            UUID id,
            String folio,
            UUID pacienteId,
            UUID consultaId,
            UUID odontologoId,
            String odontologoNombre,
            String cedulaProfesional,
            String doctorInstitucionEducativa,
            String doctorProfesion,
            LocalDate doctorFechaExpedicionCedula,
            String domicilioEstablecimiento,
            String doctorFirma,
            Integer pacienteEdad,
            String pacientePeso,
            OffsetDateTime fechaEmision,
            String diagnosticoResumen,
            String instruccionesAdministracion,
            String advertenciasRelevantes,
            String indicacionesAlimentos,
            String indicacionesAdicionales,
            String recomendacionPostoperatoria,
            String recomendacionGeneral,
            String indicacionesGenerales,
            int vigenciaDias,
            List<RecetaMedicamentoDto> medicamentos
    ) {}

    public record ArchivoClinicoDto(
            UUID id,
            UUID pacienteId,
            UUID consultaId,
            UUID planId,
            String tipo,
            String titulo,
            String descripcion,
            String piezasDentales,
            LocalDate fechaToma,
            String nombreArchivoOriginal,
            String rutaAlmacenamiento,
            String mimeType,
            long tamanoBytes,
            boolean archivoLocalDisponible,
            OffsetDateTime creadoEn
    ) {}

    public record OdontogramaDto(
            UUID id,
            UUID pacienteId,
            String tipoDenticion,
            Map<String, Object> piezas,
            String observaciones,
            OffsetDateTime actualizadoEn
    ) {}

    public record OdontogramaHistorialDto(
            UUID id,
            UUID pacienteId,
            UUID consultaId,
            UUID citaId,
            String motivoConsulta,
            String consultaDiagnostico,
            OffsetDateTime fechaConsulta,
            String tipoDenticion,
            Map<String, Object> piezas,
            String observaciones,
            UUID registradoPorId,
            String registradoPorNombre,
            OffsetDateTime creadoEn
    ) {}

    public record ConsentimientoInformadoDto(
            UUID id,
            String folio,
            UUID pacienteId,
            UUID consultaId,
            UUID plantillaId,
            UUID odontologoId,
            String tituloDocumento,
            String procedimiento,
            String diagnostico,
            String tratamientoDescripcion,
            String piezasDentales,
            String riesgos,
            String beneficios,
            String alternativas,
            String cuidados,
            String textoFinalResuelto,
            String clinicaNombre,
            String clinicaDomicilio,
            String doctorNombre,
            String doctorProfesion,
            String doctorCedula,
            String pacienteNombre,
            String pacienteEdad,
            String pacienteAlergias,
            String nombreTutorLegal,
            String parentescoTutor,
            boolean requiereTestigos,
            String testigo1Nombre,
            String testigo2Nombre,
            String estado,
            OffsetDateTime fechaEmision
    ) {}

    public record ExpedienteCompletoDto(
            PacienteDetalleDto paciente,
            HistorialClinicoDto historialClinico,
            List<AlergiaDto> alergias,
            List<CitaDto> citas,
            List<ConsultaEvolucionDto> consultas,
            List<PlanTratamientoDto> planesTratamiento,
            List<PresupuestoResumenDto> presupuestos,
            List<PagoDto> pagos,
            List<RecetaMedicaDto> recetas,
            List<ArchivoClinicoDto> archivos,
            OdontogramaDto odontograma,
            List<OdontogramaHistorialDto> odontogramaHistorial,
            List<ConsentimientoInformadoDto> consentimientos
    ) {}

    // -------------------------------------------------------------------------
    // Requests (Entrada API)
    // -------------------------------------------------------------------------
    public record CrearPacienteRequest(
            @NotBlank String nombre,
            @NotBlank String apellidos,
            @NotNull LocalDate fechaNacimiento,
            String sexo,
            String documentoIdentidad,
            @NotBlank String telefonoPrincipal,
            String email,
            String direccion,
            String ciudad,
            String grupoSanguineo,
            String aseguradora,
            String numeroPoliza,
            String contactoEmergenciaNombre,
            String contactoEmergenciaTelefono,
            String motivoConsultaInicial,
            String antecedentesMedicos,
            boolean atencionUrgencia,
            String sintomaUrgencia,
            boolean enAtencionCancer,
            boolean esDiabetico,
            boolean esHipertenso,
            String alertaMedica,
            String alergiaInicialSustancia,
            String alergiaInicialTipo,
            UUID alergiaInicialMedicamentoId,
            String alergiaInicialSeveridad
    ) {}

    public record ActualizarPacienteRequest(
            @NotBlank String nombre,
            @NotBlank String apellidos,
            @NotNull LocalDate fechaNacimiento,
            String sexo,
            String documentoIdentidad,
            @NotBlank String telefonoPrincipal,
            String telefonoSecundario,
            String email,
            String direccion,
            String ciudad,
            String codigoPostal,
            String ocupacion,
            String grupoSanguineo,
            String contactoEmergenciaNombre,
            String contactoEmergenciaRelacion,
            String contactoEmergenciaTelefono,
            String aseguradora,
            String numeroPoliza,
            String notasAdministrativas
    ) {}

    public record GuardarOdontogramaRequest(
            String tipoDenticion,
            Map<String, Object> piezas,
            String observaciones,
            UUID actualizadoPor,
            UUID consultaId,
            UUID citaId,
            String motivoConsulta
    ) {}

    public record ActualizarHistorialRequest(
            String motivoConsultaInicial,
            String antecedentesMedicos,
            String antecedentesFamiliares,
            String antecedentesOdontologicos,
            String medicamentosActuales,
            boolean esDiabetico,
            String detalleAtencionDiabetes,
            boolean enAtencionCancer,
            String detalleAtencionCancer,
            boolean esHipertenso,
            boolean tieneCardiopatia,
            boolean tieneProblemasCoagulacion,
            boolean estaEmbarazada,
            boolean fuma,
            boolean consumeAlcohol,
            Integer frecuenciaCepilladoDiario,
            boolean usaHiloDental,
            LocalDate ultimaVisitaDental,
            boolean primeraVezOdontologia,
            Map<String, Object> habitosPersonales,
            Map<String, Object> habitosBucales,
            Map<String, Object> signosVitalesIniciales,
            boolean atencionUrgencia,
            String sintomaUrgencia,
            String alertaMedica,
            String observacionesGenerales,
            UUID actualizadoPor
    ) {}

    public record CrearAlergiaRequest(
            @NotBlank String tipo,
            UUID medicamentoId,
            String sustancia,
            String reaccion,
            @NotBlank String severidad,
            UUID registradoPor
    ) {}

    public record CrearCitaRequest(
            @NotNull UUID pacienteId,
            @NotNull UUID odontologoId,
            @NotNull OffsetDateTime fechaHoraInicio,
            @NotNull OffsetDateTime fechaHoraFin,
            @NotBlank String motivo,
            String consultorioSala,
            boolean esPrimeraVez,
            String notas,
            UUID creadoPor
    ) {}

    public record ActualizarEstadoCitaRequest(
            @NotBlank String estado,
            String motivoCancelacion
    ) {}

    public record CrearConsultaRequest(
            UUID citaId,
            @NotNull UUID odontologoId,
            @NotBlank String motivoConsulta,
            Map<String, Object> signosVitales,
            String exploracionClinica,
            @NotBlank String diagnostico,
            String codigoCie10,
            String procedimientoRealizado,
            String piezasDentales,
            String indicacionesPostoperatorias
    ) {}

    public record PlanItemInput(
            @NotNull UUID tratamientoId,
            String piezaDental,
            String descripcionPersonalizada,
            @Min(1) int cantidad,
            @DecimalMin("0.00") BigDecimal precioUnitario,
            @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal descuentoPorcentaje
    ) {}

    public record CrearPlanRequest(
            @NotNull UUID odontologoId,
            @NotBlank String nombre,
            String descripcion,
            LocalDate fechaInicio,
            LocalDate fechaFinEstimada,
            boolean generarPresupuesto,
            @DecimalMin("0.00") BigDecimal descuentoAdicional,
            String condicionesPago,
            @NotEmpty @Valid List<PlanItemInput> items
    ) {}

    public record ActualizarEstadoItemRequest(
            @NotBlank String estado
    ) {}

    public record CrearPagoRequest(
            @NotNull UUID pacienteId,
            UUID presupuestoId,
            UUID citaId,
            @NotNull @DecimalMin("0.01") BigDecimal monto,
            @NotBlank String metodoPago,
            String referenciaTransaccion,
            @NotBlank String concepto,
            UUID registradoPor,
            String notas
    ) {}

    public record RecetaMedicamentoInput(
            @NotBlank String medicamento,
            String presentacion,
            String dosis,
            @NotBlank String frecuencia,
            @NotBlank String duracion,
            String viaAdministracion,
            String indicacionesEspecificas
    ) {}

    public record CrearRecetaRequest(
            UUID consultaId,
            @NotNull UUID odontologoId,
            String doctorInstitucionEducativa,
            String doctorProfesion,
            LocalDate doctorFechaExpedicionCedula,
            String domicilioEstablecimiento,
            String doctorFirma,
            Integer pacienteEdad,
            String pacientePeso,
            String diagnosticoResumen,
            String instruccionesAdministracion,
            String advertenciasRelevantes,
            String indicacionesAlimentos,
            String indicacionesAdicionales,
            String recomendacionPostoperatoria,
            String recomendacionGeneral,
            String indicacionesGenerales,
            @Min(1) Integer vigenciaDias,
            @NotEmpty @Valid List<RecetaMedicamentoInput> medicamentos
    ) {}

    public record CrearConsentimientoRequest(
            UUID consultaId,
            UUID plantillaId,
            @NotNull UUID odontologoId,
            @NotBlank String tituloDocumento,
            String procedimiento,
            String diagnostico,
            @NotBlank String tratamientoDescripcion,
            String piezasDentales,
            @NotBlank String riesgos,
            String beneficios,
            String alternativas,
            String cuidados,
            @NotBlank String textoFinalResuelto,
            String clinicaNombre,
            String clinicaDomicilio,
            String doctorNombre,
            String doctorProfesion,
            String doctorCedula,
            String pacienteNombre,
            String pacienteEdad,
            String pacienteAlergias,
            String nombreTutorLegal,
            String parentescoTutor,
            Boolean requiereTestigos,
            String testigo1Nombre,
            String testigo2Nombre
    ) {}

    public record ActualizarEstadoConsentimientoRequest(
            @NotBlank String estado
    ) {}
}
