package com.muluctech.consultorio.reportes;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public final class ReportesDtos {

    private ReportesDtos() {}

    public record LabelCountDto(
            String codigo,
            String label,
            long count,
            BigDecimal monto
    ) {
        public LabelCountDto(String label, long count) {
            this(null, label, count, BigDecimal.ZERO);
        }

        public LabelCountDto(String codigo, String label, long count) {
            this(codigo, label, count, BigDecimal.ZERO);
        }
    }

    public record SerieMensualDto(
            String periodo,
            long valor1,
            long valor2,
            BigDecimal monto
    ) {}

    public record GrupoEtarioSexoDto(
            String rangoEdad,
            long femenino,
            long masculino,
            long otro
    ) {}

    public record DeudorResumenDto(
            UUID pacienteId,
            String numeroExpediente,
            String pacienteNombre,
            String telefono,
            BigDecimal presupuestado,
            BigDecimal pagado,
            BigDecimal saldoPendiente
    ) {}

    public record AtencionReporteDto(
            long totalConsultas,
            long totalCitas,
            long citasCompletadas,
            long citasCanceladas,
            long citasNoAsistio,
            long pacientesUnicosAtendidos,
            long citasPrimeraVez,
            long citasSubsecuentes,
            double tasaAsistenciaPct,
            double tasaInasistenciaPct,
            List<SerieMensualDto> tendenciaMensual,
            List<LabelCountDto> citasPorEstado,
            List<LabelCountDto> consultasPorOdontologo,
            List<LabelCountDto> citasPorConsultorio,
            List<LabelCountDto> citasPorOrigen
    ) {}

    public record EpidemiologiaReporteDto(
            long totalConsultasConCie10,
            long totalOdontogramasEvaluados,
            long totalHallazgosOdontograma,
            double promedioHallazgosPorPaciente,
            double pacientesConCariesPct,
            long casosUrgencia,
            List<LabelCountDto> topDiagnosticosCie10,
            List<LabelCountDto> hallazgosPorTipo,
            List<LabelCountDto> topPiezasFdiAfectadas
    ) {}

    public record DemografiaRiesgoReporteDto(
            long totalPacientesActivos,
            long pacientesNuevosPeriodo,
            double edadPromedio,
            double pacientesConComorbilidadPct,
            double pacientesConAlergiasPct,
            List<GrupoEtarioSexoDto> distribucionEdadSexo,
            List<LabelCountDto> prevalenciaPatologias,
            List<LabelCountDto> topAlergias,
            List<LabelCountDto> distribucionAseguradoras
    ) {}

    public record FinanzasReporteDto(
            BigDecimal totalCobradoPeriodo,
            BigDecimal totalPresupuestadoPeriodo,
            BigDecimal saldoPendienteTotal,
            BigDecimal ticketPromedioPago,
            long totalPagosPeriodo,
            long presupuestosEmitidos,
            long presupuestosAprobados,
            double tasaAceptacionPct,
            List<SerieMensualDto> ingresosMensuales,
            List<LabelCountDto> ingresosPorMetodoPago,
            List<LabelCountDto> ingresosPorOdontologo,
            List<DeudorResumenDto> carteraPendiente
    ) {}

    public record TratamientosReporteDto(
            long totalItemsPlaneados,
            long itemsCompletados,
            long itemsPendientes,
            long itemsEnProgreso,
            double tasaCompletadoPct,
            BigDecimal montoTotalPlaneado,
            boolean incluyeMontos,
            List<LabelCountDto> topTratamientos,
            List<LabelCountDto> porCategoriaProcedimiento,
            List<LabelCountDto> porEstadoItem
    ) {}

    public record FarmacoLegalReporteDto(
            long totalRecetas,
            long totalMedicamentosPrescritos,
            long totalConsentimientos,
            long consentimientosFirmados,
            long consentimientosEmitidos,
            long consentimientosAnulados,
            double tasaFirmaPct,
            List<LabelCountDto> topMedicamentos,
            List<LabelCountDto> recetasPorVia,
            List<LabelCountDto> consentimientosPorEstado,
            List<LabelCountDto> consentimientosPorProcedimiento
    ) {}
}
