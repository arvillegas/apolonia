package com.muluctech.consultorio.pdf;

import com.muluctech.consultorio.catalogos.CatalogosDtos.Cie10CatalogoDto;
import com.muluctech.consultorio.catalogos.CatalogosRepository;
import com.muluctech.consultorio.dto.ClinicDtos.*;
import com.muluctech.consultorio.repository.ClinicRepository;
import com.muluctech.consultorio.service.ClinicService;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class PdfDocumentService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATETIME_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final ZoneId CLINIC_ZONE = ZoneId.of("America/Mexico_City");

    private static final Map<String, String> ODONTO_LABELS = Map.ofEntries(
            Map.entry("caries", "Caries"),
            Map.entry("obturacion", "Obturación / Resina"),
            Map.entry("sellante", "Sellante"),
            Map.entry("fractura", "Fractura"),
            Map.entry("corona", "Corona"),
            Map.entry("endodoncia", "Endodoncia"),
            Map.entry("extraccion_indicada", "Extracción indicada"),
            Map.entry("ausente", "Ausente"),
            Map.entry("implante", "Implante"),
            Map.entry("protesis", "Prótesis")
    );

    private final ClinicRepository repo;
    private final ClinicService clinicService;
    private final CatalogosRepository catalogosRepo;

    public PdfDocumentService(ClinicRepository repo,
                              ClinicService clinicService,
                              CatalogosRepository catalogosRepo) {
        this.repo = repo;
        this.clinicService = clinicService;
        this.catalogosRepo = catalogosRepo;
    }

    public record PdfFile(String filename, byte[] bytes) {}

    // -------------------------------------------------------------------------
    // 1. CONSENTIMIENTO INFORMADO PDF
    // -------------------------------------------------------------------------
    public PdfFile generarConsentimientoPdf(UUID consentimientoId) {
        ConsentimientoInformadoDto doc = repo.obtenerConsentimientoPorId(consentimientoId)
                .orElseThrow(() -> new NoSuchElementException("Consentimiento informado no encontrado"));
        ConfiguracionClinicaDto clinica = repo.obtenerConfiguracionClinica();
        PacienteDetalleDto paciente = repo.obtenerPacientePorId(doc.pacienteId()).orElse(null);

        String xhtml = buildConsentimientoXhtml(doc, clinica, paciente);
        byte[] bytes = renderXhtmlToPdf(xhtml);
        String safeFolio = sanitizeFilename(doc.folio() != null ? doc.folio() : "consentimiento");
        return new PdfFile("Consentimiento_" + safeFolio + ".pdf", bytes);
    }

    String buildConsentimientoXhtml(ConsentimientoInformadoDto doc,
                                    ConfiguracionClinicaDto clinica,
                                    PacienteDetalleDto paciente) {
        String clinicaNombre = firstNonBlank(doc.clinicaNombre(), clinica != null ? clinica.nombreEstablecimiento() : null, "Muluc Clinic EHR");
        String clinicaDomicilio = firstNonBlank(doc.clinicaDomicilio(), clinica != null ? clinica.domicilioCompleto() : null, "");
        String clinicaTelefono = clinica != null ? safeStr(clinica.telefonoEstablecimiento()) : "";
        String logo = clinica != null ? clinica.logoBase64() : null;
        String fecha = formatDateTime(doc.fechaEmision());
        String expedienteNum = paciente != null ? safeStr(paciente.numeroExpediente()) : "—";

        StringBuilder body = new StringBuilder();
        body.append(buildHeader(
                logo, clinicaNombre, clinicaDomicilio, clinicaTelefono,
                "CONSENTIMIENTO INFORMADO",
                doc.folio(),
                fecha
        ));

        // Document title bar
        body.append("<div class=\"doc-title-bar\">")
                .append(esc(doc.tituloDocumento()))
                .append("</div>");

        // Patient & Clinical metadata table
        body.append("<table class=\"meta-table\">");
        body.append("<tr>")
                .append("<td style=\"width:52%;\"><span class=\"lbl\">Paciente:</span> <strong>")
                .append(esc(firstNonBlank(doc.pacienteNombre(), paciente != null ? paciente.nombre() + " " + paciente.apellidos() : null, "—")))
                .append("</strong></td>")
                .append("<td style=\"width:24%;\"><span class=\"lbl\">Expediente:</span> <strong class=\"mono\">")
                .append(esc(expedienteNum))
                .append("</strong></td>")
                .append("<td style=\"width:24%;\"><span class=\"lbl\">Edad:</span> <strong>")
                .append(esc(firstNonBlank(doc.pacienteEdad(), paciente != null ? paciente.edad() + " años" : null, "—")))
                .append("</strong></td>")
                .append("</tr>");
        body.append("<tr>")
                .append("<td><span class=\"lbl\">Odontólogo tratante:</span> <strong>")
                .append(esc(firstNonBlank(doc.doctorNombre(), "—")))
                .append("</strong></td>")
                .append("<td><span class=\"lbl\">Profesión:</span> ")
                .append(esc(firstNonBlank(doc.doctorProfesion(), "Cirujano Dentista")))
                .append("</td>")
                .append("<td><span class=\"lbl\">Cédula Prof.:</span> <strong class=\"mono\">")
                .append(esc(firstNonBlank(doc.doctorCedula(), "—")))
                .append("</strong></td>")
                .append("</tr>");
        body.append("<tr>")
                .append("<td><span class=\"lbl\">Procedimiento:</span> <strong>")
                .append(esc(firstNonBlank(doc.procedimiento(), "Odontología General")))
                .append("</strong></td>")
                .append("<td colspan=\"2\"><span class=\"lbl\">Piezas FDI / Zona:</span> <strong class=\"mono\">")
                .append(esc(firstNonBlank(doc.piezasDentales(), "General")))
                .append("</strong></td>")
                .append("</tr>");
        if (hasText(doc.diagnostico())) {
            body.append("<tr><td colspan=\"3\"><span class=\"lbl\">Diagnóstico clínico:</span> ")
                    .append(esc(doc.diagnostico()))
                    .append("</td></tr>");
        }
        body.append("<tr><td colspan=\"3\"><span class=\"lbl\">Tratamiento propuesto:</span> <strong>")
                .append(esc(doc.tratamientoDescripcion()))
                .append("</strong></td></tr>");
        String alergias = firstNonBlank(doc.pacienteAlergias(), "NO REFIERE");
        boolean hasAlergia = !alergias.equalsIgnoreCase("NO REFIERE") && !alergias.equalsIgnoreCase("Sin alergias registradas");
        body.append("<tr><td colspan=\"3\" class=\"").append(hasAlergia ? "alert-cell" : "").append("\">")
                .append("<span class=\"lbl\">Alergias registradas:</span> <strong>")
                .append(esc(alergias))
                .append("</strong></td></tr>");
        body.append("</table>");

        // Resolved Legal Declaration
        body.append("<div class=\"section-box\">");
        body.append("<div class=\"section-head\">1. Declaración de Información y Consentimiento</div>");
        body.append("<div class=\"section-body\">").append(nl2br(doc.textoFinalResuelto())).append("</div>");
        body.append("</div>");

        // Risks (mandatory highlight)
        body.append("<div class=\"section-box risk-box\">");
        body.append("<div class=\"section-head risk-head\">2. Riesgos y Posibles Complicaciones</div>");
        body.append("<div class=\"section-body\">").append(nl2br(doc.riesgos())).append("</div>");
        body.append("</div>");

        if (hasText(doc.beneficios()) || hasText(doc.alternativas())) {
            body.append("<table class=\"two-col\"><tr>");
            if (hasText(doc.beneficios())) {
                body.append("<td style=\"width:50%; padding-right:6px; vertical-align:top;\">")
                        .append("<div class=\"section-box\"><div class=\"section-head\">3. Beneficios Esperados</div>")
                        .append("<div class=\"section-body\">").append(nl2br(doc.beneficios())).append("</div></div>")
                        .append("</td>");
            }
            if (hasText(doc.alternativas())) {
                body.append("<td style=\"width:50%; padding-left:6px; vertical-align:top;\">")
                        .append("<div class=\"section-box\"><div class=\"section-head\">4. Alternativas de Tratamiento</div>")
                        .append("<div class=\"section-body\">").append(nl2br(doc.alternativas())).append("</div></div>")
                        .append("</td>");
            }
            body.append("</tr></table>");
        }

        if (hasText(doc.cuidados())) {
            body.append("<div class=\"section-box\">");
            body.append("<div class=\"section-head\">5. Cuidados e Indicaciones al Paciente</div>");
            body.append("<div class=\"section-body\">").append(nl2br(doc.cuidados())).append("</div>");
            body.append("</div>");
        }

        // Legal closing line
        body.append("<p class=\"legal-note\">")
                .append("He leído (o me ha sido leído) este documento en su totalidad, comprendo los alcances del tratamiento y sus riesgos, y otorgo mi consentimiento de manera libre y voluntaria. Asimismo, conozco mi derecho a revocar este consentimiento antes de iniciar el procedimiento.")
                .append("</p>");

        // Signatures block (unbreakable)
        body.append("<div class=\"signatures-wrap\">");
        body.append("<table class=\"sig-table\"><tr>");
        String firmanteLabel = hasText(doc.nombreTutorLegal())
                ? "Padre, Madre o Tutor Legal" + (hasText(doc.parentescoTutor()) ? " (" + doc.parentescoTutor() + ")" : "")
                : "Firma del Paciente";
        String firmanteNombre = hasText(doc.nombreTutorLegal())
                ? doc.nombreTutorLegal()
                : firstNonBlank(doc.pacienteNombre(), "Nombre y firma del paciente");

        body.append("<td style=\"width:50%;\">")
                .append("<div class=\"sig-line\"></div>")
                .append("<div class=\"sig-name\">").append(esc(firmanteNombre)).append("</div>")
                .append("<div class=\"sig-role\">").append(esc(firmanteLabel)).append("</div>")
                .append("</td>");

        body.append("<td style=\"width:50%;\">")
                .append("<div class=\"sig-line\"></div>")
                .append("<div class=\"sig-name\">").append(esc(firstNonBlank(doc.doctorNombre(), "Odontólogo Tratante"))).append("</div>")
                .append("<div class=\"sig-role\">")
                .append(esc(firstNonBlank(doc.doctorProfesion(), "Odontólogo")))
                .append(hasText(doc.doctorCedula()) ? " · Céd. Prof. " + esc(doc.doctorCedula()) : "")
                .append("</div>")
                .append("</td>");
        body.append("</tr>");

        if (doc.requiereTestigos()) {
            body.append("<tr>");
            body.append("<td style=\"padding-top:26px;\">")
                    .append("<div class=\"sig-line\"></div>")
                    .append("<div class=\"sig-name\">").append(esc(firstNonBlank(doc.testigo1Nombre(), "Nombre y firma"))).append("</div>")
                    .append("<div class=\"sig-role\">Testigo 1</div>")
                    .append("</td>");
            body.append("<td style=\"padding-top:26px;\">")
                    .append("<div class=\"sig-line\"></div>")
                    .append("<div class=\"sig-name\">").append(esc(firstNonBlank(doc.testigo2Nombre(), "Nombre y firma"))).append("</div>")
                    .append("<div class=\"sig-role\">Testigo 2</div>")
                    .append("</td>");
            body.append("</tr>");
        }
        body.append("</table>");
        body.append("</div>");

        return wrapXhtml("Consentimiento Informado · " + safeStr(doc.folio()), "Folio: " + safeStr(doc.folio()), body.toString());
    }

    // -------------------------------------------------------------------------
    // 2. RECETA MÉDICA PDF (CON PLANTILLA CONFIGURABLE)
    // -------------------------------------------------------------------------
    public PdfFile generarRecetaPdf(UUID recetaId) {
        RecetaMedicaDto rx = repo.obtenerRecetaPorId(recetaId)
                .orElseThrow(() -> new NoSuchElementException("Receta médica no encontrada"));
        PacienteDetalleDto paciente = repo.obtenerPacientePorId(rx.pacienteId())
                .orElseThrow(() -> new NoSuchElementException("Paciente no encontrado"));
        List<AlergiaDto> alergias = repo.listarAlergiasPaciente(rx.pacienteId());
        ConfiguracionClinicaDto clinica = repo.obtenerConfiguracionClinica();
        PlantillaRecetaConfigDto plantilla = repo.obtenerPlantillaRecetaConfig();

        String xhtml = buildRecetaXhtml(rx, paciente, alergias, clinica, plantilla);
        byte[] bytes = renderXhtmlToPdf(xhtml);
        String safeFolio = sanitizeFilename(rx.folio() != null ? rx.folio() : "receta");
        return new PdfFile("Receta_" + safeFolio + ".pdf", bytes);
    }

    public PdfFile generarRecetaPreviewPdf(PlantillaRecetaConfigDto overrideConfig) {
        ConfiguracionClinicaDto clinica = repo != null
                ? repo.obtenerConfiguracionClinica()
                : new ConfiguracionClinicaDto("Muluc Clinic EHR · Consultorio Dental", "Av. Reforma #123, Col. Juárez, CDMX", "55 1234 5678", null);
        PlantillaRecetaConfigDto plantilla = overrideConfig != null
                ? overrideConfig
                : (repo != null ? repo.obtenerPlantillaRecetaConfig() : PlantillaRecetaConfigDto.defaults());

        UUID samplePacId = UUID.randomUUID();
        UUID sampleDocId = UUID.randomUUID();
        PacienteDetalleDto samplePaciente = new PacienteDetalleDto(
                samplePacId, "EXP-2026-0001", "Sofía", "Ramírez López",
                LocalDate.of(1992, 5, 14), 34, "femenino", null,
                "55 9876 5432", null, "sofia@ejemplo.com", null, "CDMX", null,
                "Arquitecta", "O+", null, null, null, null, null, null
        );
        List<AlergiaDto> sampleAlergias = List.of(
                new AlergiaDto(UUID.randomUUID(), samplePacId, "medicamento", "Penicilina", "Urticaria", "severa", true, OffsetDateTime.now())
        );
        RecetaMedicaDto sampleRx = new RecetaMedicaDto(
                UUID.randomUUID(), "REC-2026-0001", samplePacId, null, sampleDocId,
                "Dra. Elena Mendoza", "8765432", "Universidad Nacional Autónoma de México (UNAM)",
                "Cirujano Dentista", LocalDate.of(2016, 6, 15),
                firstNonBlank(clinica != null ? clinica.domicilioCompleto() : null, "Av. Reforma #123, Col. Juárez, CDMX"),
                "Dra. Elena Mendoza", 34, "62 kg", OffsetDateTime.now(),
                "K04.0 Pulpitis / Post-extracción dental",
                "Tomar con un vaso completo de agua.",
                "No suspender el tratamiento antes de concluir los días indicados.",
                "Ingerir preferentemente después de los alimentos.",
                "En caso de inflamación severa o fiebre, comunicarse al consultorio.",
                "Evitar escupir, fumar o usar popote durante las primeras 48 horas.",
                "Acudir a revisión clínica en 7 días.",
                null, 7,
                List.of(
                        new RecetaMedicamentoDto(UUID.randomUUID(), "Clindamicina 300 mg", "Cápsulas", "1 cápsula", "Cada 8 horas", "Durante 7 días", "Oral", "Con alimentos", 1),
                        new RecetaMedicamentoDto(UUID.randomUUID(), "Ibuprofeno 400 mg", "Tabletas", "1 tableta", "Cada 8 horas", "Durante 4 días", "Oral", "Solo en caso de dolor o inflamación", 2)
                )
        );
        String xhtml = buildRecetaXhtml(sampleRx, samplePaciente, sampleAlergias, clinica, plantilla);
        byte[] bytes = renderXhtmlToPdf(xhtml);
        return new PdfFile("VistaPrevia_Plantilla_Receta.pdf", bytes);
    }

    String buildRecetaXhtml(RecetaMedicaDto rx,
                            PacienteDetalleDto paciente,
                            List<AlergiaDto> alergias,
                            ConfiguracionClinicaDto clinica) {
        return buildRecetaXhtml(rx, paciente, alergias, clinica, PlantillaRecetaConfigDto.defaults());
    }

    String buildRecetaXhtml(RecetaMedicaDto rx,
                            PacienteDetalleDto paciente,
                            List<AlergiaDto> alergias,
                            ConfiguracionClinicaDto clinica,
                            PlantillaRecetaConfigDto rawPlantilla) {
        PlantillaRecetaConfigDto tpl = rawPlantilla != null ? rawPlantilla : PlantillaRecetaConfigDto.defaults();
        String colorPrimario = safeHex(tpl.colorPrimario(), "#0284c7");
        String colorSecundario = safeHex(tpl.colorSecundario(), "#0f172a");
        String colorFondoEnc = safeHex(tpl.colorFondoEncabezado(), "#f1f5f9");
        String tituloDoc = firstNonBlank(tpl.tituloDocumento(), "RECETA MÉDICA ODONTOLÓGICA");
        String subtitulo = tpl.subtituloEncabezado();
        String posLogo = firstNonBlank(tpl.posicionLogo(), "IZQUIERDA").toUpperCase(Locale.ROOT);

        String clinicaNombre = clinica != null ? firstNonBlank(clinica.nombreEstablecimiento(), "Muluc Clinic EHR") : "Muluc Clinic EHR";
        String domicilio = firstNonBlank(rx.domicilioEstablecimiento(), clinica != null ? clinica.domicilioCompleto() : null, "");
        String clinicaTel = clinica != null ? safeStr(clinica.telefonoEstablecimiento()) : "";
        String logo = tpl.mostrarLogo() && clinica != null ? clinica.logoBase64() : null;

        StringBuilder body = new StringBuilder();
        body.append(buildRecetaHeader(
                logo,
                posLogo,
                clinicaNombre,
                tpl.mostrarDomicilio() ? domicilio : "",
                tpl.mostrarTelefono() ? clinicaTel : "",
                tituloDoc,
                subtitulo,
                tpl.mostrarFolio() ? rx.folio() : null,
                tpl.mostrarFecha() ? formatDateTime(rx.fechaEmision()) : null
        ));

        // 1. Doctor Section
        body.append("<div class=\"section-box\">");
        body.append("<div class=\"section-head\">1. Datos del Médico Prescriptor</div>");
        body.append("<table class=\"inner-grid\">");
        body.append("<tr>")
                .append("<td style=\"width:52%;\"><span class=\"lbl\">Médico:</span> <strong>").append(esc(rx.odontologoNombre())).append("</strong></td>")
                .append("<td style=\"width:48%;\"><span class=\"lbl\">Profesión:</span> ").append(esc(firstNonBlank(rx.doctorProfesion(), "Cirujano Dentista"))).append("</td>")
                .append("</tr>");
        if (tpl.mostrarInstitucionCedula()) {
            body.append("<tr>")
                    .append("<td><span class=\"lbl\">Institución Educativa:</span> ").append(esc(firstNonBlank(rx.doctorInstitucionEducativa(), "—"))).append("</td>")
                    .append("<td><span class=\"lbl\">Cédula Profesional:</span> <strong class=\"mono\">").append(esc(firstNonBlank(rx.cedulaProfesional(), "—"))).append("</strong>")
                    .append(rx.doctorFechaExpedicionCedula() != null
                            ? " <span class=\"muted\">(Exp. " + esc(rx.doctorFechaExpedicionCedula().format(DATE_FMT)) + ")</span>"
                            : "")
                    .append("</td>")
                    .append("</tr>");
        }
        if (tpl.mostrarDomicilio() && hasText(domicilio)) {
            body.append("<tr><td colspan=\"2\"><span class=\"lbl\">Domicilio del Establecimiento:</span> ")
                    .append(esc(domicilio)).append("</td></tr>");
        }
        body.append("</table></div>");

        // 2. Patient Section
        String alergiasTexto = (alergias == null || alergias.isEmpty())
                ? "NO REFIERE"
                : alergias.stream().map(a -> a.sustancia() + " (" + a.severidad() + ")").reduce((a, b) -> a + ", " + b).orElse("NO REFIERE");
        boolean hasAlergias = alergias != null && !alergias.isEmpty();

        body.append("<div class=\"section-box\">");
        body.append("<div class=\"section-head\">2. Datos del Paciente</div>");
        body.append("<table class=\"inner-grid\">");
        if (tpl.mostrarPesoEdad()) {
            body.append("<tr>")
                    .append("<td style=\"width:46%;\"><span class=\"lbl\">Paciente:</span> <strong>")
                    .append(esc(paciente.nombre() + " " + paciente.apellidos())).append("</strong></td>")
                    .append("<td style=\"width:22%;\"><span class=\"lbl\">Expediente:</span> <strong class=\"mono\">")
                    .append(esc(paciente.numeroExpediente())).append("</strong></td>")
                    .append("<td style=\"width:16%;\"><span class=\"lbl\">Edad:</span> <strong>")
                    .append(rx.pacienteEdad() != null ? rx.pacienteEdad() + " años" : paciente.edad() + " años").append("</strong></td>")
                    .append("<td style=\"width:16%;\"><span class=\"lbl\">Peso:</span> <strong>")
                    .append(esc(firstNonBlank(rx.pacientePeso(), "—"))).append("</strong></td>")
                    .append("</tr>");
        } else {
            body.append("<tr>")
                    .append("<td colspan=\"3\"><span class=\"lbl\">Paciente:</span> <strong>")
                    .append(esc(paciente.nombre() + " " + paciente.apellidos())).append("</strong></td>")
                    .append("<td><span class=\"lbl\">Expediente:</span> <strong class=\"mono\">")
                    .append(esc(paciente.numeroExpediente())).append("</strong></td>")
                    .append("</tr>");
        }
        if (tpl.mostrarDiagnostico() && hasText(rx.diagnosticoResumen())) {
            body.append("<tr><td colspan=\"4\"><span class=\"lbl\">Diagnóstico:</span> <strong>")
                    .append(esc(rx.diagnosticoResumen())).append("</strong></td></tr>");
        }
        if (tpl.mostrarAlergias()) {
            body.append("<tr><td colspan=\"4\" class=\"").append(hasAlergias ? "alert-cell" : "").append("\">")
                    .append("<span class=\"lbl\">Alergias:</span> <strong>").append(esc(alergiasTexto)).append("</strong></td></tr>");
        }
        body.append("</table></div>");

        // 3. Medications Table
        body.append("<div class=\"section-box\">");
        body.append("<div class=\"section-head\">3. Prescripción de Medicamentos (Rx)</div>");
        body.append("<table class=\"data-table\">");
        body.append("<thead><tr>")
                .append("<th style=\"width:6%; text-align:center;\">#</th>")
                .append("<th style=\"width:32%;\">Denominación Genérica</th>")
                .append("<th style=\"width:20%;\">Presentación</th>")
                .append("<th style=\"width:22%;\">Frecuencia / Dosis</th>")
                .append("<th style=\"width:20%;\">Duración / Vía</th>")
                .append("</tr></thead><tbody>");
        int idx = 1;
        for (RecetaMedicamentoDto m : rx.medicamentos()) {
            body.append("<tr>")
                    .append("<td style=\"text-align:center; font-weight:bold;\">").append(idx++).append("</td>")
                    .append("<td><strong>").append(esc(m.medicamento())).append("</strong>")
                    .append(hasText(m.indicacionesEspecificas())
                            ? "<div class=\"subnote\">" + esc(m.indicacionesEspecificas()) + "</div>"
                            : "")
                    .append("</td>")
                    .append("<td>").append(esc(firstNonBlank(m.presentacion(), "—"))).append("</td>")
                    .append("<td>").append(esc(m.frecuencia()))
                    .append(hasText(m.dosis()) && !"Según indicación".equalsIgnoreCase(m.dosis())
                            ? "<div class=\"subnote\">Dosis: " + esc(m.dosis()) + "</div>"
                            : "")
                    .append("</td>")
                    .append("<td>").append(esc(m.duracion()))
                    .append(hasText(m.viaAdministracion())
                            ? "<div class=\"subnote\">Vía: " + esc(m.viaAdministracion()) + "</div>"
                            : "")
                    .append("</td>")
                    .append("</tr>");
        }
        body.append("</tbody></table></div>");

        // 4. Additional Instructions
        List<String[]> extras = new ArrayList<>();
        if (hasText(rx.instruccionesAdministracion())) extras.add(new String[]{"Instrucciones especiales de administración", rx.instruccionesAdministracion()});
        if (hasText(rx.advertenciasRelevantes())) extras.add(new String[]{"Advertencias relevantes", rx.advertenciasRelevantes()});
        if (hasText(rx.indicacionesAlimentos())) extras.add(new String[]{"Indicaciones sobre alimentos", rx.indicacionesAlimentos()});
        if (hasText(rx.indicacionesAdicionales())) extras.add(new String[]{"Indicaciones adicionales", rx.indicacionesAdicionales()});
        if (hasText(rx.recomendacionPostoperatoria())) extras.add(new String[]{"Recomendación postoperatoria", rx.recomendacionPostoperatoria()});
        String recGen = firstNonBlank(rx.recomendacionGeneral(), rx.indicacionesGenerales());
        if (hasText(recGen)) extras.add(new String[]{"Recomendación general", recGen});

        if (!extras.isEmpty()) {
            body.append("<div class=\"section-box\">");
            body.append("<div class=\"section-head\">4. Datos Adicionales e Indicaciones</div>");
            body.append("<div class=\"section-body\">");
            for (String[] pair : extras) {
                body.append("<div class=\"extra-row\"><span class=\"lbl\">")
                        .append(esc(pair[0])).append(":</span> ")
                        .append(nl2br(pair[1])).append("</div>");
            }
            body.append("</div></div>");
        }

        // Legal notice (configurable)
        if (hasText(tpl.textoLegal())) {
            body.append("<div class=\"rx-legal-box\">").append(nl2br(tpl.textoLegal())).append("</div>");
        }

        // Validity + Signature
        String etiquetaFirma = firstNonBlank(tpl.etiquetaFirma(), "Firma del Médico Prescriptor");
        body.append("<div class=\"signatures-wrap\">");
        body.append("<table class=\"sig-table\"><tr>")
                .append("<td style=\"width:45%; text-align:left; vertical-align:bottom;\">");
        if (tpl.mostrarVigencia()) {
            body.append("<div class=\"muted\">Vigencia de la receta: <strong>").append(rx.vigenciaDias()).append(" días</strong></div>");
        }
        if (tpl.mostrarFecha()) {
            body.append("<div class=\"muted\">Fecha de emisión: ").append(esc(formatDateTime(rx.fechaEmision()))).append("</div>");
        }
        body.append("</td>")
                .append("<td style=\"width:55%;\">")
                .append(hasText(rx.doctorFirma())
                        ? "<div class=\"sig-script\">" + esc(rx.doctorFirma()) + "</div>"
                        : "<div style=\"height:22px;\"></div>")
                .append("<div class=\"sig-line\"></div>")
                .append("<div class=\"sig-name\">").append(esc(rx.odontologoNombre())).append("</div>")
                .append("<div class=\"sig-role\">")
                .append(esc(firstNonBlank(rx.doctorProfesion(), "Cirujano Dentista")))
                .append(tpl.mostrarInstitucionCedula() && hasText(rx.cedulaProfesional())
                        ? " · Céd. Prof. " + esc(rx.cedulaProfesional())
                        : "")
                .append("</div>")
                .append("<div class=\"sig-label\">").append(esc(etiquetaFirma)).append("</div>")
                .append("</td>")
                .append("</tr></table>");
        body.append("</div>");

        String footerText = hasText(tpl.textoPiePagina())
                ? tpl.textoPiePagina().trim()
                : ("Receta Folio: " + safeStr(rx.folio()) + " · Muluc Clinic EHR");

        return wrapRecetaXhtml(
                tituloDoc + " · " + safeStr(rx.folio()),
                footerText,
                body.toString(),
                tpl,
                colorPrimario,
                colorSecundario,
                colorFondoEnc
        );
    }

    private String buildRecetaHeader(String logoBase64,
                                     String posicionLogo,
                                     String clinicaNombre,
                                     String clinicaDomicilio,
                                     String clinicaTelefono,
                                     String docTitle,
                                     String subtitulo,
                                     String folio,
                                     String fecha) {
        boolean hasLogo = isSafeImageDataUri(logoBase64);
        StringBuilder sb = new StringBuilder();
        if ("CENTRO".equals(posicionLogo)) {
            sb.append("<div class=\"header-center\">");
            if (hasLogo) {
                sb.append("<div style=\"margin-bottom:4px;\"><img src=\"").append(logoBase64.trim()).append("\" class=\"clinic-logo\" alt=\"Logo\" /></div>");
            }
            sb.append("<div class=\"clinic-name\">").append(esc(clinicaNombre)).append("</div>");
            if (hasText(subtitulo)) {
                sb.append("<div class=\"clinic-sub\">").append(esc(subtitulo)).append("</div>");
            }
            if (hasText(clinicaDomicilio)) {
                sb.append("<div class=\"clinic-meta\">").append(esc(clinicaDomicilio)).append("</div>");
            }
            if (hasText(clinicaTelefono)) {
                sb.append("<div class=\"clinic-meta\">Tel. ").append(esc(clinicaTelefono)).append("</div>");
            }
            sb.append("<div class=\"center-meta-row\">")
                    .append("<span class=\"doc-badge\">").append(esc(docTitle)).append("</span>");
            if (hasText(folio)) {
                sb.append(" <span class=\"folio-inline\">Folio: <strong class=\"mono\">").append(esc(folio)).append("</strong></span>");
            }
            if (hasText(fecha)) {
                sb.append(" <span class=\"date-inline\">").append(esc(fecha)).append("</span>");
            }
            sb.append("</div></div>");
            return sb.toString();
        }

        sb.append("<table class=\"header-table\"><tr>");
        if (hasLogo && !"DERECHA".equals(posicionLogo)) {
            sb.append("<td style=\"width:70px; vertical-align:middle; padding-right:10px;\">")
                    .append("<img src=\"").append(logoBase64.trim()).append("\" class=\"clinic-logo\" alt=\"Logo\" />")
                    .append("</td>");
        }
        sb.append("<td style=\"vertical-align:middle;\">")
                .append("<div class=\"clinic-name\">").append(esc(clinicaNombre)).append("</div>");
        if (hasText(subtitulo)) {
            sb.append("<div class=\"clinic-sub\">").append(esc(subtitulo)).append("</div>");
        }
        if (hasText(clinicaDomicilio)) {
            sb.append("<div class=\"clinic-meta\">").append(esc(clinicaDomicilio)).append("</div>");
        }
        if (hasText(clinicaTelefono)) {
            sb.append("<div class=\"clinic-meta\">Tel. ").append(esc(clinicaTelefono)).append("</div>");
        }
        sb.append("</td>");
        sb.append("<td style=\"width:190px; text-align:right; vertical-align:middle;\">")
                .append("<div class=\"doc-badge\">").append(esc(docTitle)).append("</div>");
        if (hasText(folio)) {
            sb.append("<div class=\"folio-line\">Folio: <strong class=\"mono\">").append(esc(folio)).append("</strong></div>");
        }
        if (hasText(fecha)) {
            sb.append("<div class=\"date-line\">").append(esc(fecha)).append("</div>");
        }
        sb.append("</td>");
        if (hasLogo && "DERECHA".equals(posicionLogo)) {
            sb.append("<td style=\"width:70px; vertical-align:middle; padding-left:10px; text-align:right;\">")
                    .append("<img src=\"").append(logoBase64.trim()).append("\" class=\"clinic-logo\" alt=\"Logo\" />")
                    .append("</td>");
        }
        sb.append("</tr></table>");
        return sb.toString();
    }

    private String wrapRecetaXhtml(String title,
                                   String footerLeft,
                                   String bodyContent,
                                   PlantillaRecetaConfigDto tpl,
                                   String colorPrimario,
                                   String colorSecundario,
                                   String colorFondoEnc) {
        String safeFooter = esc(footerLeft).replace("\"", "'");
        String paper = firstNonBlank(tpl.tamanoPapel(), "LETTER").toUpperCase(Locale.ROOT);
        boolean landscape = "LANDSCAPE".equalsIgnoreCase(tpl.orientacion());
        boolean compact = "HALF_LETTER".equals(paper) || "A5".equals(paper);
        int margin = Math.max(6, Math.min(30, tpl.margenMm()));
        int marginBottom = margin + 4;

        String pageSizeCss;
        switch (paper) {
            case "HALF_LETTER" -> pageSizeCss = landscape ? "215.9mm 139.7mm" : "139.7mm 215.9mm";
            case "A4" -> pageSizeCss = landscape ? "A4 landscape" : "A4 portrait";
            case "A5" -> pageSizeCss = landscape ? "A5 landscape" : "A5 portrait";
            default -> pageSizeCss = landscape ? "letter landscape" : "letter portrait";
        }

        String baseFont = compact ? "7.8pt" : "9.1pt";
        String headFont = compact ? "7.4pt" : "8.4pt";
        String cellPad = compact ? "3px 5px" : "4.5px 7px";
        String clinicTitleSize = compact ? "10.5pt" : "13pt";
        String logoMax = compact ? "46px" : "64px";

        return "<!DOCTYPE html>\n"
                + "<html xmlns=\"http://www.w3.org/1999/xhtml\" lang=\"es\">\n"
                + "<head>\n"
                + "<meta charset=\"UTF-8\" />\n"
                + "<title>" + esc(title) + "</title>\n"
                + "<style>\n"
                + "@page {\n"
                + "  size: " + pageSizeCss + ";\n"
                + "  margin: " + margin + "mm " + margin + "mm " + marginBottom + "mm " + margin + "mm;\n"
                + "  @bottom-left {\n"
                + "    content: \"" + safeFooter + "\";\n"
                + "    font-family: Helvetica, Arial, sans-serif;\n"
                + "    font-size: " + (compact ? "6.8pt" : "7.8pt") + ";\n"
                + "    color: #64748b;\n"
                + "  }\n"
                + "  @bottom-right {\n"
                + "    content: \"Página \" counter(page) \" de \" counter(pages);\n"
                + "    font-family: Helvetica, Arial, sans-serif;\n"
                + "    font-size: " + (compact ? "6.8pt" : "7.8pt") + ";\n"
                + "    color: #64748b;\n"
                + "  }\n"
                + "}\n"
                + "body {\n"
                + "  font-family: Helvetica, Arial, sans-serif;\n"
                + "  font-size: " + baseFont + ";\n"
                + "  line-height: 1.38;\n"
                + "  color: " + colorSecundario + ";\n"
                + "  margin: 0;\n"
                + "}\n"
                + ".header-table {\n"
                + "  width: 100%;\n"
                + "  border-collapse: collapse;\n"
                + "  border-bottom: 2px solid " + colorPrimario + ";\n"
                + "  margin-bottom: " + (compact ? "7px" : "10px") + ";\n"
                + "}\n"
                + ".header-table td { padding-bottom: " + (compact ? "5px" : "8px") + "; }\n"
                + ".header-center {\n"
                + "  text-align: center;\n"
                + "  border-bottom: 2px solid " + colorPrimario + ";\n"
                + "  padding-bottom: " + (compact ? "6px" : "8px") + ";\n"
                + "  margin-bottom: " + (compact ? "7px" : "10px") + ";\n"
                + "}\n"
                + ".center-meta-row { margin-top: 5px; }\n"
                + ".folio-inline, .date-inline { font-size: " + (compact ? "7.2pt" : "8pt") + "; color: #475569; margin-left: 8px; }\n"
                + ".clinic-logo { max-width: " + logoMax + "; max-height: " + logoMax + "; }\n"
                + ".clinic-name { font-size: " + clinicTitleSize + "; font-weight: bold; color: " + colorSecundario + "; }\n"
                + ".clinic-sub { font-size: " + (compact ? "7.4pt" : "8.4pt") + "; font-weight: bold; color: " + colorPrimario + "; margin-top: 1px; }\n"
                + ".clinic-meta { font-size: " + (compact ? "7pt" : "7.9pt") + "; color: #475569; margin-top: 2px; }\n"
                + ".doc-badge {\n"
                + "  display: inline-block;\n"
                + "  background: " + colorFondoEnc + ";\n"
                + "  color: " + colorPrimario + ";\n"
                + "  border: 1px solid " + colorPrimario + ";\n"
                + "  font-size: " + (compact ? "6.8pt" : "7.5pt") + ";\n"
                + "  font-weight: bold;\n"
                + "  padding: 2.5px 7px;\n"
                + "  border-radius: 4px;\n"
                + "}\n"
                + ".folio-line { font-size: " + (compact ? "7.4pt" : "8.4pt") + "; color: " + colorSecundario + "; margin-top: 4px; }\n"
                + ".date-line { font-size: " + (compact ? "6.8pt" : "7.7pt") + "; color: #64748b; margin-top: 2px; }\n"
                + ".alert-cell { background: #fff1f2; color: #9f1239; }\n"
                + ".lbl { color: #475569; font-weight: bold; }\n"
                + ".mono { font-family: Courier, monospace; }\n"
                + ".muted { color: #64748b; font-size: " + (compact ? "7pt" : "8pt") + "; }\n"
                + ".subnote { font-size: " + (compact ? "6.8pt" : "7.8pt") + "; color: #475569; margin-top: 2px; }\n"
                + ".section-box {\n"
                + "  border: 1px solid #cbd5e1;\n"
                + "  border-radius: 5px;\n"
                + "  margin-bottom: " + (compact ? "6px" : "9px") + ";\n"
                + "  overflow: hidden;\n"
                + "}\n"
                + ".section-head {\n"
                + "  background: " + colorFondoEnc + ";\n"
                + "  border-bottom: 1px solid #cbd5e1;\n"
                + "  padding: " + (compact ? "3.5px 6px" : "5px 8px") + ";\n"
                + "  font-size: " + headFont + ";\n"
                + "  font-weight: bold;\n"
                + "  text-transform: uppercase;\n"
                + "  color: " + colorPrimario + ";\n"
                + "}\n"
                + ".section-body { padding: " + (compact ? "5px 7px" : "7px 9px") + "; font-size: " + baseFont + "; text-align: justify; }\n"
                + ".inner-grid { width: 100%; border-collapse: collapse; }\n"
                + ".inner-grid td { padding: " + cellPad + "; border-bottom: 1px solid #f1f5f9; font-size: " + baseFont + "; }\n"
                + ".data-table { width: 100%; border-collapse: collapse; }\n"
                + ".data-table th {\n"
                + "  background: #f8fafc;\n"
                + "  border-bottom: 1px solid #cbd5e1;\n"
                + "  padding: " + cellPad + ";\n"
                + "  font-size: " + (compact ? "7pt" : "7.9pt") + ";\n"
                + "  text-align: left;\n"
                + "  color: " + colorSecundario + ";\n"
                + "}\n"
                + ".data-table td {\n"
                + "  border-bottom: 1px solid #e2e8f0;\n"
                + "  padding: " + cellPad + ";\n"
                + "  font-size: " + baseFont + ";\n"
                + "  vertical-align: top;\n"
                + "}\n"
                + ".extra-row { margin-bottom: 4px; }\n"
                + ".rx-legal-box {\n"
                + "  background: #f8fafc;\n"
                + "  border-left: 3px solid " + colorPrimario + ";\n"
                + "  padding: " + (compact ? "4px 7px" : "6px 9px") + ";\n"
                + "  margin: " + (compact ? "5px 0" : "8px 0") + ";\n"
                + "  font-size: " + (compact ? "6.8pt" : "7.8pt") + ";\n"
                + "  color: #475569;\n"
                + "  font-style: italic;\n"
                + "}\n"
                + ".signatures-wrap { page-break-inside: avoid; margin-top: " + (compact ? "10px" : "18px") + "; }\n"
                + ".sig-table { width: 100%; border-collapse: collapse; }\n"
                + ".sig-table td { text-align: center; padding: " + (compact ? "6px 10px 2px 10px" : "10px 18px 4px 18px") + "; vertical-align: bottom; }\n"
                + ".sig-line { border-top: 1px solid " + colorSecundario + "; margin-bottom: 3px; }\n"
                + ".sig-name { font-size: " + (compact ? "7.6pt" : "8.6pt") + "; font-weight: bold; color: " + colorSecundario + "; }\n"
                + ".sig-role { font-size: " + (compact ? "6.8pt" : "7.6pt") + "; color: #475569; }\n"
                + ".sig-label { font-size: " + (compact ? "6.5pt" : "7.2pt") + "; color: " + colorPrimario + "; margin-top: 2px; font-weight: bold; }\n"
                + ".sig-script { font-family: Georgia, serif; font-style: italic; font-size: " + (compact ? "10.5pt" : "12.5pt") + "; color: " + colorSecundario + "; margin-bottom: 3px; }\n"
                + "</style>\n"
                + "</head>\n"
                + "<body>\n"
                + bodyContent
                + "\n</body>\n"
                + "</html>";
    }

    private static String safeHex(String value, String fallback) {
        if (value == null) return fallback;
        String trimmed = value.trim();
        return trimmed.matches("^#[0-9A-Fa-f]{6}$") ? trimmed : fallback;
    }

    // -------------------------------------------------------------------------
    // 3. RESUMEN DE CONSULTA / EXPEDIENTE PDF
    // -------------------------------------------------------------------------
    public PdfFile generarResumenPdf(UUID pacienteId, UUID consultaId) {
        ExpedienteCompletoDto exp = clinicService.obtenerExpedienteCompleto(pacienteId);
        ConfiguracionClinicaDto clinica = repo.obtenerConfiguracionClinica();
        Map<String, String> cie10Map = buildCie10Map();

        ConsultaEvolucionDto targetConsulta = null;
        if (consultaId != null) {
            targetConsulta = exp.consultas().stream()
                    .filter(c -> consultaId.equals(c.id()))
                    .findFirst()
                    .orElseThrow(() -> new NoSuchElementException("Consulta no encontrada para este paciente"));
        }

        String xhtml = buildResumenXhtml(exp, clinica, targetConsulta, cie10Map);
        byte[] bytes = renderXhtmlToPdf(xhtml);
        String expCode = sanitizeFilename(exp.paciente().numeroExpediente());
        String filename = targetConsulta != null
                ? "Resumen_Consulta_" + expCode + "_" + targetConsulta.fechaConsulta().toLocalDate() + ".pdf"
                : "Resumen_Clinico_" + expCode + ".pdf";
        return new PdfFile(filename, bytes);
    }

    String buildResumenXhtml(ExpedienteCompletoDto exp,
                             ConfiguracionClinicaDto clinica,
                             ConsultaEvolucionDto singleConsulta,
                             Map<String, String> cie10Map) {
        PacienteDetalleDto p = exp.paciente();
        HistorialClinicoDto h = exp.historialClinico();
        String clinicaNombre = clinica != null ? firstNonBlank(clinica.nombreEstablecimiento(), "Muluc Clinic EHR") : "Muluc Clinic EHR";
        String clinicaDomicilio = clinica != null ? safeStr(clinica.domicilioCompleto()) : "";
        String clinicaTel = clinica != null ? safeStr(clinica.telefonoEstablecimiento()) : "";
        String logo = clinica != null ? clinica.logoBase64() : null;

        boolean isSingle = singleConsulta != null;
        String docHeading = isSingle ? "RESUMEN DE CONSULTA CLÍNICA" : "RESUMEN CLÍNICO INTEGRAL DEL PACIENTE";
        String docDate = isSingle ? formatDateTime(singleConsulta.fechaConsulta()) : formatDateTime(OffsetDateTime.now(CLINIC_ZONE));

        StringBuilder body = new StringBuilder();
        body.append(buildHeader(logo, clinicaNombre, clinicaDomicilio, clinicaTel, docHeading, p.numeroExpediente(), docDate));

        // Patient Demographics + Medical Alerts
        body.append("<div class=\"section-box\">");
        body.append("<div class=\"section-head\">1. Identificación del Paciente y Alertas Médicas</div>");
        body.append("<table class=\"inner-grid\">");
        body.append("<tr>")
                .append("<td style=\"width:44%;\"><span class=\"lbl\">Paciente:</span> <strong>").append(esc(p.nombre() + " " + p.apellidos())).append("</strong></td>")
                .append("<td style=\"width:20%;\"><span class=\"lbl\">Expediente:</span> <strong class=\"mono\">").append(esc(p.numeroExpediente())).append("</strong></td>")
                .append("<td style=\"width:18%;\"><span class=\"lbl\">Edad:</span> <strong>").append(p.edad()).append(" años</strong></td>")
                .append("<td style=\"width:18%;\"><span class=\"lbl\">Sangre:</span> <strong>").append(esc(firstNonBlank(p.grupoSanguineo(), "N/D"))).append("</strong></td>")
                .append("</tr>");
        body.append("<tr>")
                .append("<td><span class=\"lbl\">Teléfono:</span> ").append(esc(p.telefonoPrincipal())).append("</td>")
                .append("<td><span class=\"lbl\">Sexo:</span> ").append(esc(safeStr(p.sexo()))).append("</td>")
                .append("<td colspan=\"2\"><span class=\"lbl\">Aseguradora:</span> ").append(esc(firstNonBlank(p.aseguradora(), "Particular"))).append("</td>")
                .append("</tr>");

        String alergiasTexto = exp.alergias().isEmpty()
                ? "NO REFIERE"
                : exp.alergias().stream().map(a -> a.sustancia() + " (" + a.severidad() + ")").reduce((a, b) -> a + ", " + b).orElse("NO REFIERE");
        body.append("<tr><td colspan=\"4\" class=\"").append(exp.alergias().isEmpty() ? "" : "alert-cell").append("\">")
                .append("<span class=\"lbl\">Alergias:</span> <strong>").append(esc(alergiasTexto)).append("</strong></td></tr>");

        List<String> alertas = new ArrayList<>();
        if (h != null) {
            if (h.atencionUrgencia()) alertas.add("Urgencia: " + firstNonBlank(h.sintomaUrgencia(), "Sí"));
            if (h.enAtencionCancer()) alertas.add("Atención por Cáncer");
            if (h.esDiabetico()) alertas.add("Diabetes");
            if (h.esHipertenso()) alertas.add("Hipertensión");
            if (hasText(h.alertaMedica())) alertas.add(h.alertaMedica());
        }
        if (!alertas.isEmpty()) {
            body.append("<tr><td colspan=\"4\" class=\"alert-cell\"><span class=\"lbl\">Alertas Médicas:</span> <strong>")
                    .append(esc(String.join(" · ", alertas))).append("</strong></td></tr>");
        }
        body.append("</table></div>");

        // Consultations (either 1 specific consultation or recent history)
        List<ConsultaEvolucionDto> consultasToShow = isSingle
                ? List.of(singleConsulta)
                : exp.consultas().stream().limit(8).toList();

        body.append("<div class=\"section-box\">");
        body.append("<div class=\"section-head\">")
                .append(isSingle ? "2. Detalle de la Consulta Clínica" : "2. Notas de Evolución y Consultas (" + exp.consultas().size() + ")")
                .append("</div>");
        if (consultasToShow.isEmpty()) {
            body.append("<div class=\"section-body muted\">Sin notas de consulta registradas.</div>");
        } else {
            body.append("<div class=\"section-body\">");
            for (ConsultaEvolucionDto c : consultasToShow) {
                body.append("<div class=\"consult-card\">");
                body.append("<div class=\"consult-meta\">")
                        .append("<strong>").append(esc(c.odontologoNombre())).append("</strong>")
                        .append(" · <span class=\"mono\">").append(esc(formatDateTime(c.fechaConsulta()))).append("</span>");
                if (hasText(c.codigoCie10())) {
                    String cieLabel = resolveCie10(c.codigoCie10(), cie10Map);
                    body.append(" · <span class=\"badge\">CIE-10: ").append(esc(cieLabel)).append("</span>");
                }
                if (hasText(c.piezasDentales())) {
                    body.append(" · <span class=\"badge\">Piezas: ").append(esc(c.piezasDentales())).append("</span>");
                }
                body.append("</div>");
                body.append("<div class=\"consult-diag\">Diagnóstico: ").append(esc(c.diagnostico())).append("</div>");
                if (hasText(c.motivoConsulta())) {
                    body.append("<div><span class=\"lbl\">Motivo:</span> ").append(esc(c.motivoConsulta())).append("</div>");
                }
                if (c.signosVitales() != null && !c.signosVitales().isEmpty()) {
                    List<String> sv = new ArrayList<>();
                    if (c.signosVitales().get("presion_arterial") != null) sv.add("TA: " + c.signosVitales().get("presion_arterial"));
                    Object fc = c.signosVitales().getOrDefault("frecuencia_cardiaca", c.signosVitales().get("pulso_lpm"));
                    if (fc != null) sv.add("FC: " + fc + " lpm");
                    if (c.signosVitales().get("saturacion_oxigeno") != null) sv.add("SpO2: " + c.signosVitales().get("saturacion_oxigeno") + "%");
                    if (!sv.isEmpty()) {
                        body.append("<div><span class=\"lbl\">Signos Vitales:</span> <span class=\"mono\">")
                                .append(esc(String.join("  |  ", sv))).append("</span></div>");
                    }
                }
                if (hasText(c.exploracionClinica())) {
                    body.append("<div><span class=\"lbl\">Exploración:</span> ").append(nl2br(c.exploracionClinica())).append("</div>");
                }
                if (hasText(c.procedimientoRealizado())) {
                    body.append("<div><span class=\"lbl\">Procedimiento realizado:</span> <strong>").append(esc(c.procedimientoRealizado())).append("</strong></div>");
                }
                if (hasText(c.indicacionesPostoperatorias())) {
                    body.append("<div><span class=\"lbl\">Indicaciones:</span> ").append(nl2br(c.indicacionesPostoperatorias())).append("</div>");
                }
                body.append("</div>");
            }
            body.append("</div>");
        }
        body.append("</div>");

        // Odontogram Findings Summary
        if (exp.odontograma() != null && exp.odontograma().piezas() != null && !exp.odontograma().piezas().isEmpty()) {
            body.append("<div class=\"section-box\">");
            body.append("<div class=\"section-head\">3. Hallazgos del Odontograma Actual</div>");
            body.append("<table class=\"data-table\"><thead><tr>")
                    .append("<th style=\"width:14%;\">Pieza FDI</th>")
                    .append("<th style=\"width:36%;\">Hallazgo / Estado</th>")
                    .append("<th style=\"width:50%;\">Detalle / Superficies</th>")
                    .append("</tr></thead><tbody>");
            List<String> fdis = new ArrayList<>(exp.odontograma().piezas().keySet());
            fdis.sort(Comparator.comparingInt(k -> {
                try { return Integer.parseInt(k); } catch (Exception e) { return 999; }
            }));
            for (String fdi : fdis) {
                Object raw = exp.odontograma().piezas().get(fdi);
                String estado = "";
                String detalle = "";
                if (raw instanceof Map<?, ?> m) {
                    Object est = m.get("estado");
                    if (est != null && !est.toString().isBlank()) {
                        estado = ODONTO_LABELS.getOrDefault(est.toString(), est.toString());
                    }
                    Object sups = m.get("superficies");
                    List<String> supParts = new ArrayList<>();
                    if (sups instanceof Map<?, ?> sm) {
                        for (Map.Entry<?, ?> entry : sm.entrySet()) {
                            if (entry.getValue() != null && !entry.getValue().toString().isBlank()) {
                                String lbl = ODONTO_LABELS.getOrDefault(entry.getValue().toString(), entry.getValue().toString());
                                supParts.add(entry.getKey() + ": " + lbl);
                            }
                        }
                    }
                    Object nota = m.get("nota");
                    if (!supParts.isEmpty()) detalle = String.join(", ", supParts);
                    if (nota != null && !nota.toString().isBlank()) {
                        detalle = detalle.isEmpty() ? nota.toString() : detalle + " · " + nota;
                    }
                    if (estado.isEmpty() && !supParts.isEmpty()) {
                        estado = "Hallazgos en superficies";
                    }
                }
                if (!estado.isEmpty() || !detalle.isEmpty()) {
                    body.append("<tr>")
                            .append("<td class=\"mono\"><strong>").append(esc(fdi)).append("</strong></td>")
                            .append("<td>").append(esc(estado)).append("</td>")
                            .append("<td>").append(esc(firstNonBlank(detalle, "—"))).append("</td>")
                            .append("</tr>");
                }
            }
            body.append("</tbody></table></div>");
        }

        // Treatment Plans & Financial Summary
        if (!exp.planesTratamiento().isEmpty()) {
            body.append("<div class=\"section-box\">");
            body.append("<div class=\"section-head\">4. Planes de Tratamiento y Presupuestos</div>");
            body.append("<table class=\"data-table\"><thead><tr>")
                    .append("<th style=\"width:15%;\">Plan</th>")
                    .append("<th style=\"width:33%;\">Tratamiento</th>")
                    .append("<th style=\"width:14%;\">Procedimiento</th>")
                    .append("<th style=\"width:10%;\">Pieza</th>")
                    .append("<th style=\"width:12%; text-align:center;\">Estado</th>")
                    .append("<th style=\"width:16%; text-align:right;\">Subtotal</th>")
                    .append("</tr></thead><tbody>");
            BigDecimal grandTotal = BigDecimal.ZERO;
            for (PlanTratamientoDto plan : exp.planesTratamiento()) {
                for (PlanTratamientoItemDto it : plan.items()) {
                    BigDecimal sub = it.subtotal() != null ? it.subtotal() : BigDecimal.ZERO;
                    grandTotal = grandTotal.add(sub);
                    body.append("<tr>")
                            .append("<td class=\"mono\">").append(esc(plan.folio())).append("</td>")
                            .append("<td><strong>").append(esc(it.tratamientoNombre())).append("</strong></td>")
                            .append("<td>").append(esc(safeStr(it.tratamientoCategoria()))).append("</td>")
                            .append("<td class=\"mono\">").append(esc(firstNonBlank(it.piezaDental(), "—"))).append("</td>")
                            .append("<td style=\"text-align:center;\">").append(esc(safeStr(it.estado()))).append("</td>")
                            .append("<td class=\"mono\" style=\"text-align:right;\"><strong>").append(esc(formatCurrency(sub))).append("</strong></td>")
                            .append("</tr>");
                }
            }
            body.append("<tr><td colspan=\"5\" style=\"text-align:right; font-weight:bold;\">Total Tratamientos:</td>")
                    .append("<td class=\"mono\" style=\"text-align:right; font-weight:bold;\">").append(esc(formatCurrency(grandTotal))).append("</td></tr>");
            body.append("</tbody></table></div>");
        }

        // Prescriptions Summary (linked to single consultation if specified, otherwise recent)
        List<RecetaMedicaDto> recetasToShow = isSingle
                ? exp.recetas().stream().filter(r -> singleConsulta.id().equals(r.consultaId())).toList()
                : exp.recetas().stream().limit(5).toList();

        if (!recetasToShow.isEmpty()) {
            body.append("<div class=\"section-box\">");
            body.append("<div class=\"section-head\">5. Recetas Médicas Emitidas</div>");
            body.append("<div class=\"section-body\">");
            for (RecetaMedicaDto rx : recetasToShow) {
                body.append("<div class=\"consult-card\">")
                        .append("<div class=\"consult-meta\"><strong class=\"mono\">").append(esc(rx.folio())).append("</strong> · ")
                        .append(esc(rx.odontologoNombre())).append(" · ")
                        .append(esc(formatDateTime(rx.fechaEmision()))).append("</div>");
                for (RecetaMedicamentoDto m : rx.medicamentos()) {
                    body.append("<div>• <strong>").append(esc(m.medicamento())).append("</strong>")
                            .append(hasText(m.presentacion()) ? " (" + esc(m.presentacion()) + ")" : "")
                            .append(" — ").append(esc(m.frecuencia())).append(" · ").append(esc(m.duracion()))
                            .append("</div>");
                }
                body.append("</div>");
            }
            body.append("</div></div>");
        }

        // Doctor signature for single consultation summary
        if (isSingle) {
            body.append("<div class=\"signatures-wrap\" style=\"margin-top:20px;\">");
            body.append("<table class=\"sig-table\"><tr>")
                    .append("<td style=\"width:50%;\"></td>")
                    .append("<td style=\"width:50%;\">")
                    .append("<div class=\"sig-line\"></div>")
                    .append("<div class=\"sig-name\">").append(esc(singleConsulta.odontologoNombre())).append("</div>")
                    .append("<div class=\"sig-role\">Odontólogo Responsable</div>")
                    .append("</td></tr></table></div>");
        }

        return wrapXhtml(docHeading + " · " + p.numeroExpediente(), "Expediente: " + p.numeroExpediente(), body.toString());
    }

    // -------------------------------------------------------------------------
    // Shared XHTML / CSS Layout & Rendering
    // -------------------------------------------------------------------------
    byte[] renderXhtmlToPdf(String xhtml) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PdfRendererBuilder builder = new PdfRendererBuilder();
            builder.useFastMode();
            builder.withHtmlContent(xhtml, null);
            builder.toStream(out);
            builder.run();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("No se pudo generar el archivo PDF: " + e.getMessage(), e);
        }
    }

    private String buildHeader(String logoBase64,
                               String clinicaNombre,
                               String clinicaDomicilio,
                               String clinicaTelefono,
                               String docTypeLabel,
                               String folio,
                               String fecha) {
        StringBuilder sb = new StringBuilder();
        sb.append("<table class=\"header-table\"><tr>");
        if (isSafeImageDataUri(logoBase64)) {
            sb.append("<td style=\"width:72px; vertical-align:middle; padding-right:10px;\">")
                    .append("<img src=\"").append(logoBase64.trim()).append("\" class=\"clinic-logo\" alt=\"Logo\" />")
                    .append("</td>");
        }
        sb.append("<td style=\"vertical-align:middle;\">")
                .append("<div class=\"clinic-name\">").append(esc(clinicaNombre)).append("</div>");
        if (hasText(clinicaDomicilio)) {
            sb.append("<div class=\"clinic-meta\">").append(esc(clinicaDomicilio)).append("</div>");
        }
        if (hasText(clinicaTelefono)) {
            sb.append("<div class=\"clinic-meta\">Tel. ").append(esc(clinicaTelefono)).append("</div>");
        }
        sb.append("</td>");
        sb.append("<td style=\"width:190px; text-align:right; vertical-align:middle;\">")
                .append("<div class=\"doc-badge\">").append(esc(docTypeLabel)).append("</div>")
                .append("<div class=\"folio-line\">Folio: <strong class=\"mono\">").append(esc(firstNonBlank(folio, "—"))).append("</strong></div>")
                .append("<div class=\"date-line\">").append(esc(fecha)).append("</div>")
                .append("</td>");
        sb.append("</tr></table>");
        return sb.toString();
    }

    private String wrapXhtml(String title, String footerLeft, String bodyContent) {
        String safeFooter = esc(footerLeft).replace("\"", "'");
        return "<!DOCTYPE html>\n"
                + "<html xmlns=\"http://www.w3.org/1999/xhtml\" lang=\"es\">\n"
                + "<head>\n"
                + "<meta charset=\"UTF-8\" />\n"
                + "<title>" + esc(title) + "</title>\n"
                + "<style>\n"
                + "@page {\n"
                + "  size: letter;\n"
                + "  margin: 14mm 14mm 17mm 14mm;\n"
                + "  @bottom-left {\n"
                + "    content: \"" + safeFooter + " · Muluc Clinic EHR\";\n"
                + "    font-family: Helvetica, Arial, sans-serif;\n"
                + "    font-size: 8pt;\n"
                + "    color: #64748b;\n"
                + "  }\n"
                + "  @bottom-right {\n"
                + "    content: \"Página \" counter(page) \" de \" counter(pages);\n"
                + "    font-family: Helvetica, Arial, sans-serif;\n"
                + "    font-size: 8pt;\n"
                + "    color: #64748b;\n"
                + "  }\n"
                + "}\n"
                + "body {\n"
                + "  font-family: Helvetica, Arial, sans-serif;\n"
                + "  font-size: 9.2pt;\n"
                + "  line-height: 1.42;\n"
                + "  color: #0f172a;\n"
                + "  margin: 0;\n"
                + "}\n"
                + ".header-table {\n"
                + "  width: 100%;\n"
                + "  border-collapse: collapse;\n"
                + "  border-bottom: 2px solid #0284c7;\n"
                + "  padding-bottom: 8px;\n"
                + "  margin-bottom: 10px;\n"
                + "}\n"
                + ".header-table td { padding-bottom: 8px; }\n"
                + ".clinic-logo { max-width: 66px; max-height: 58px; }\n"
                + ".clinic-name { font-size: 13pt; font-weight: bold; color: #0f172a; }\n"
                + ".clinic-meta { font-size: 8pt; color: #475569; margin-top: 2px; }\n"
                + ".doc-badge {\n"
                + "  display: inline-block;\n"
                + "  background: #e0f2fe;\n"
                + "  color: #0369a1;\n"
                + "  border: 1px solid #7dd3fc;\n"
                + "  font-size: 7.5pt;\n"
                + "  font-weight: bold;\n"
                + "  padding: 3px 7px;\n"
                + "  border-radius: 4px;\n"
                + "}\n"
                + ".folio-line { font-size: 8.5pt; color: #0f172a; margin-top: 4px; }\n"
                + ".date-line { font-size: 7.8pt; color: #64748b; margin-top: 2px; }\n"
                + ".doc-title-bar {\n"
                + "  background: #0f172a;\n"
                + "  color: #ffffff;\n"
                + "  font-size: 10.5pt;\n"
                + "  font-weight: bold;\n"
                + "  text-align: center;\n"
                + "  padding: 6px 10px;\n"
                + "  border-radius: 5px;\n"
                + "  margin-bottom: 10px;\n"
                + "}\n"
                + ".meta-table {\n"
                + "  width: 100%;\n"
                + "  border-collapse: collapse;\n"
                + "  margin-bottom: 10px;\n"
                + "  border: 1px solid #cbd5e1;\n"
                + "}\n"
                + ".meta-table td {\n"
                + "  border: 1px solid #e2e8f0;\n"
                + "  padding: 5px 7px;\n"
                + "  font-size: 8.6pt;\n"
                + "}\n"
                + ".alert-cell { background: #fff1f2; color: #9f1239; }\n"
                + ".lbl { color: #475569; font-weight: bold; }\n"
                + ".mono { font-family: Courier, monospace; }\n"
                + ".muted { color: #64748b; font-size: 8.2pt; }\n"
                + ".subnote { font-size: 8pt; color: #475569; margin-top: 2px; }\n"
                + ".section-box {\n"
                + "  border: 1px solid #cbd5e1;\n"
                + "  border-radius: 5px;\n"
                + "  margin-bottom: 9px;\n"
                + "  overflow: hidden;\n"
                + "}\n"
                + ".section-head {\n"
                + "  background: #f1f5f9;\n"
                + "  border-bottom: 1px solid #cbd5e1;\n"
                + "  padding: 5px 8px;\n"
                + "  font-size: 8.5pt;\n"
                + "  font-weight: bold;\n"
                + "  text-transform: uppercase;\n"
                + "  color: #0369a1;\n"
                + "}\n"
                + ".risk-box { border-color: #fda4af; }\n"
                + ".risk-head { background: #fff1f2; border-bottom-color: #fda4af; color: #9f1239; }\n"
                + ".section-body { padding: 7px 9px; font-size: 8.8pt; text-align: justify; }\n"
                + ".inner-grid { width: 100%; border-collapse: collapse; }\n"
                + ".inner-grid td { padding: 4px 8px; border-bottom: 1px solid #f1f5f9; font-size: 8.6pt; }\n"
                + ".two-col { width: 100%; border-collapse: collapse; margin-bottom: 2px; }\n"
                + ".data-table { width: 100%; border-collapse: collapse; }\n"
                + ".data-table th {\n"
                + "  background: #f8fafc;\n"
                + "  border-bottom: 1px solid #cbd5e1;\n"
                + "  padding: 5px 7px;\n"
                + "  font-size: 8pt;\n"
                + "  text-align: left;\n"
                + "  color: #334155;\n"
                + "}\n"
                + ".data-table td {\n"
                + "  border-bottom: 1px solid #e2e8f0;\n"
                + "  padding: 5px 7px;\n"
                + "  font-size: 8.5pt;\n"
                + "  vertical-align: top;\n"
                + "}\n"
                + ".extra-row { margin-bottom: 5px; }\n"
                + ".consult-card {\n"
                + "  border: 1px solid #e2e8f0;\n"
                + "  border-radius: 4px;\n"
                + "  padding: 6px 8px;\n"
                + "  margin-bottom: 6px;\n"
                + "  background: #fcfdff;\n"
                + "  page-break-inside: avoid;\n"
                + "}\n"
                + ".consult-meta { font-size: 8pt; color: #475569; margin-bottom: 3px; }\n"
                + ".consult-diag { font-size: 9pt; font-weight: bold; color: #0f172a; margin-bottom: 3px; }\n"
                + ".badge {\n"
                + "  display: inline-block;\n"
                + "  background: #e0f2fe;\n"
                + "  color: #0369a1;\n"
                + "  padding: 1px 5px;\n"
                + "  border-radius: 3px;\n"
                + "  font-size: 7.5pt;\n"
                + "  font-weight: bold;\n"
                + "}\n"
                + ".legal-note {\n"
                + "  font-size: 8.2pt;\n"
                + "  color: #334155;\n"
                + "  font-style: italic;\n"
                + "  margin: 8px 0 12px 0;\n"
                + "  text-align: justify;\n"
                + "}\n"
                + ".signatures-wrap { page-break-inside: avoid; margin-top: 14px; }\n"
                + ".sig-table { width: 100%; border-collapse: collapse; }\n"
                + ".sig-table td { text-align: center; padding: 12px 18px 4px 18px; vertical-align: bottom; }\n"
                + ".sig-line { border-top: 1px solid #0f172a; margin-bottom: 4px; }\n"
                + ".sig-name { font-size: 8.6pt; font-weight: bold; color: #0f172a; }\n"
                + ".sig-role { font-size: 7.6pt; color: #475569; }\n"
                + ".sig-script { font-family: Georgia, serif; font-style: italic; font-size: 13pt; color: #0f172a; margin-bottom: 4px; }\n"
                + "</style>\n"
                + "</head>\n"
                + "<body>\n"
                + bodyContent
                + "\n</body>\n</html>";
    }

    private Map<String, String> buildCie10Map() {
        Map<String, String> map = new HashMap<>();
        try {
            for (Cie10CatalogoDto item : catalogosRepo.listarCie10(true)) {
                if (item.codigo() != null) {
                    String up = item.codigo().trim().toUpperCase();
                    map.put(up, item.nombre());
                    map.put(up.replace(".", ""), item.nombre());
                }
            }
        } catch (Exception ignored) {
            // Optional enrichment
        }
        return map;
    }

    private static String resolveCie10(String code, Map<String, String> map) {
        if (!hasText(code)) return "";
        String key = code.trim().toUpperCase();
        String desc = map.getOrDefault(key, map.get(key.replace(".", "")));
        return hasText(desc) ? code + " — " + desc : code;
    }

    private static boolean isSafeImageDataUri(String dataUri) {
        if (!hasText(dataUri)) return false;
        String trimmed = dataUri.trim();
        if (!(trimmed.startsWith("data:image/png;base64,")
                || trimmed.startsWith("data:image/jpeg;base64,")
                || trimmed.startsWith("data:image/jpg;base64,"))) {
            return false;
        }
        int comma = trimmed.indexOf(',');
        String b64 = trimmed.substring(comma + 1);
        return b64.length() > 16 && b64.matches("^[A-Za-z0-9+/=\\r\\n]+$");
    }

    private static String formatDateTime(OffsetDateTime dt) {
        if (dt == null) return LocalDate.now(CLINIC_ZONE).format(DATE_FMT);
        return dt.atZoneSameInstant(CLINIC_ZONE).format(DATETIME_FMT);
    }

    private static String formatCurrency(BigDecimal amount) {
        NumberFormat nf = NumberFormat.getCurrencyInstance(new Locale("es", "MX"));
        return nf.format(amount != null ? amount : BigDecimal.ZERO);
    }

    private static String sanitizeFilename(String raw) {
        return raw.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    private static String safeStr(String s) {
        return s == null ? "" : s;
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (hasText(v)) return v.trim();
        }
        return "";
    }

    private static String esc(String raw) {
        if (raw == null) return "";
        String cleaned = raw.replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]", "");
        return cleaned
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    private static String nl2br(String raw) {
        if (raw == null) return "";
        return esc(raw).replace("\r\n", "\n").replace("\n", "<br />");
    }
}
