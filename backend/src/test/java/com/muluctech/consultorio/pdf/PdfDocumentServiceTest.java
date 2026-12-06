package com.muluctech.consultorio.pdf;

import com.muluctech.consultorio.dto.ClinicDtos.*;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class PdfDocumentServiceTest {

    // Tiny valid 1x1 PNG base64
    private static final String SAMPLE_LOGO =
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    private final PdfDocumentService pdfService = new PdfDocumentService(null, null, null);

    @Test
    void rendersConsentimientoRecetaAndResumenToValidPdfBytes() {
        ConfiguracionClinicaDto clinica = new ConfiguracionClinicaDto(
                "Apolonia · Odontología Especializada",
                "Av. Reforma #123, Col. Juárez, CDMX, C.P. 06600",
                "55 1234 5678",
                SAMPLE_LOGO
        );
        UUID pacId = UUID.randomUUID();
        UUID docId = UUID.randomUUID();
        UUID conId = UUID.randomUUID();

        PacienteDetalleDto paciente = new PacienteDetalleDto(
                pacId, "EXP-2026-0001", "Sofía", "Ramírez López",
                LocalDate.of(1992, 5, 14), 34, "femenino", null,
                "55 9876 5432", null, "sofia@example.com", null, "CDMX", null,
                "Arquitecta", "O+", null, null, null, "GNP Seguros", "POL-123", null
        );
        List<AlergiaDto> alergias = List.of(
                new AlergiaDto(UUID.randomUUID(), pacId, "medicamento", null, null, null, null, null, "Penicilina", "Urticaria", "severa", true, OffsetDateTime.now())
        );

        // 1. Consentimiento Informado
        ConsentimientoInformadoDto consent = new ConsentimientoInformadoDto(
                UUID.randomUUID(), "CI-2026-0001", pacId, conId, UUID.randomUUID(), docId,
                "Consentimiento Informado para Extracción Dental & Cirugía Oral",
                "Cirugía", "Tercer molar retenido <impactado>",
                "Extracción quirúrgica de pieza 38", "38",
                "• Dolor e inflamación.\n• Sangrado postoperatorio.",
                "• Eliminación de dolor e infección.",
                "• Vigilancia clínica.",
                "• Dieta blanda y fría 48 horas.",
                "Yo, Sofía Ramírez López, autorizo el procedimiento.\n\nConfirmado libremente.",
                clinica.nombreEstablecimiento(), clinica.domicilioCompleto(),
                "Dra. Elena Mendoza", "Cirujano Dentista", "8765432",
                "Sofía Ramírez López", "34 años", "Penicilina (severa)",
                null, null, true, "Carlos Ramírez", "María López",
                "emitido", OffsetDateTime.now()
        );
        String consentHtml = pdfService.buildConsentimientoXhtml(consent, clinica, paciente);
        byte[] consentPdf = pdfService.renderXhtmlToPdf(consentHtml);
        assertValidPdf(consentPdf, "Consentimiento");

        // 2. Receta Médica
        RecetaMedicaDto receta = new RecetaMedicaDto(
                UUID.randomUUID(), "RX-2026-0001", pacId, conId, docId,
                "Dra. Elena Mendoza", "8765432", "UNAM", "Cirujano Dentista",
                LocalDate.of(2016, 6, 15), clinica.domicilioCompleto(), "Dra. Elena Mendoza",
                34, "62 kg", OffsetDateTime.now(), "Caries dentinaria & pulpitis",
                "Tomar con abundante agua", "No suspender antibiótico",
                "Evitar lácteos 2 horas", "Guardar reposo relativo",
                "No escupir ni fumar 72h", "Acudir a revisión en 7 días",
                null, 7,
                List.of(new RecetaMedicamentoDto(
                        UUID.randomUUID(), "Clindamicina 300 mg", "Cápsulas",
                        "1 cápsula", "Cada 8 horas", "Durante 7 días", "Oral",
                        "Con alimentos", 1
                ))
        );
        String recetaHtml = pdfService.buildRecetaXhtml(receta, paciente, alergias, clinica);
        byte[] recetaPdf = pdfService.renderXhtmlToPdf(recetaHtml);
        assertValidPdf(recetaPdf, "Receta");

        // 2b. Receta Médica con Plantilla Personalizada (Media Carta + colores + encabezado centrado)
        PlantillaRecetaConfigDto customTpl = new PlantillaRecetaConfigDto(
                "#0f766e", "#1e293b", "#f0fdfa",
                "RECETARIO ODONTOLÓGICO ESPECIALIZADO",
                "Clínica de Rehabilitación Oral",
                true, "CENTRO", true, true, true, true,
                "HALF_LETTER", "PORTRAIT", 10,
                true, true, true, true, true,
                "Aviso legal: surta únicamente en farmacias autorizadas.",
                "Apolonia · Receta Media Carta",
                "Firma y Sello del Especialista",
                "ABRIR_Y_DESCARGAR"
        );
        byte[] customRecetaPdf = pdfService.renderXhtmlToPdf(
                pdfService.buildRecetaXhtml(receta, paciente, alergias, clinica, customTpl)
        );
        assertValidPdf(customRecetaPdf, "Receta Media Carta");
        assertValidPdf(pdfService.generarRecetaPreviewPdf(customTpl).bytes(), "Receta Preview");

        // 3. Resumen de Consulta y Resumen Integral
        ConsultaEvolucionDto consulta = new ConsultaEvolucionDto(
                conId, pacId, null, docId, "Dra. Elena Mendoza", OffsetDateTime.now(),
                "Dolor en molar inferior",
                Map.of("presion_arterial", "120/80", "frecuencia_cardiaca", "74", "saturacion_oxigeno", "98"),
                "Inflamación en zona retromolar pieza 38",
                "Pericoronitis aguda", "K052", "Cirugía", "38", "Compresa fría y analgesia"
        );
        OdontogramaDto odonto = new OdontogramaDto(
                UUID.randomUUID(), pacId, "adulto",
                Map.of("38", Map.of("estado", "extraccion_indicada", "superficies", Map.of("O", "caries"))),
                "Revisar en 7 días", OffsetDateTime.now()
        );
        ExpedienteCompletoDto exp = new ExpedienteCompletoDto(
                paciente, null, alergias, List.of(), List.of(consulta),
                List.of(new PlanTratamientoDto(
                        UUID.randomUUID(), "PLAN-2026-0001", pacId, docId, "Dra. Elena Mendoza",
                        "Cirugía tercer molar", null, "aprobado", LocalDate.now(), null,
                        List.of(new PlanTratamientoItemDto(
                                UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                                "CIR-001", "Extracción tercer molar", "Cirugía", "38",
                                null, 1, new BigDecimal("2500.00"), BigDecimal.ZERO,
                                new BigDecimal("2500.00"), 1, "pendiente", null
                        ))
                )),
                List.of(), List.of(), List.of(receta), List.of(), odonto, List.of(), List.of(consent)
        );
        Map<String, String> cie10Map = Map.of("K052", "PERIODONTITIS AGUDA");

        byte[] singleResumenPdf = pdfService.renderXhtmlToPdf(
                pdfService.buildResumenXhtml(exp, clinica, consulta, cie10Map)
        );
        assertValidPdf(singleResumenPdf, "Resumen Consulta");

        byte[] fullResumenPdf = pdfService.renderXhtmlToPdf(
                pdfService.buildResumenXhtml(exp, clinica, null, cie10Map)
        );
        assertValidPdf(fullResumenPdf, "Resumen Integral");
    }

    private static void assertValidPdf(byte[] bytes, String label) {
        assertNotNull(bytes, label + " bytes must not be null");
        assertTrue(bytes.length > 1000, label + " PDF should have valid size, got " + bytes.length);
        String header = new String(bytes, 0, 5, StandardCharsets.US_ASCII);
        assertEquals("%PDF-", header, label + " must start with %PDF- header");
    }
}
