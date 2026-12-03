package com.muluctech.consultorio.pdf;

import com.muluctech.consultorio.dto.ClinicDtos.ActualizarPlantillaRecetaConfigRequest;
import com.muluctech.consultorio.pdf.PdfDocumentService.PdfFile;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

@RestController
@RequestMapping("/api/pdf")
public class PdfController {

    private final PdfDocumentService pdfService;

    public PdfController(PdfDocumentService pdfService) {
        this.pdfService = pdfService;
    }

    @GetMapping("/consentimientos/{id}")
    public ResponseEntity<byte[]> consentimientoPdf(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean download) {
        return buildPdfResponse(pdfService.generarConsentimientoPdf(id), download);
    }

    @GetMapping("/recetas/{id}")
    public ResponseEntity<byte[]> recetaPdf(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean download) {
        return buildPdfResponse(pdfService.generarRecetaPdf(id), download);
    }

    @PostMapping("/recetas/preview")
    public ResponseEntity<byte[]> recetaPreviewPdf(
            @Valid @RequestBody(required = false) ActualizarPlantillaRecetaConfigRequest req,
            @RequestParam(defaultValue = "false") boolean download) {
        return buildPdfResponse(
                pdfService.generarRecetaPreviewPdf(req != null ? req.toDto() : null),
                download
        );
    }

    @GetMapping("/pacientes/{pacienteId}/resumen")
    public ResponseEntity<byte[]> resumenPacientePdf(
            @PathVariable UUID pacienteId,
            @RequestParam(required = false) UUID consultaId,
            @RequestParam(defaultValue = "false") boolean download) {
        return buildPdfResponse(pdfService.generarResumenPdf(pacienteId, consultaId), download);
    }

    private ResponseEntity<byte[]> buildPdfResponse(PdfFile pdf, boolean download) {
        ContentDisposition disposition = (download
                ? ContentDisposition.attachment()
                : ContentDisposition.inline())
                .filename(pdf.filename(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(pdf.bytes());
    }
}
