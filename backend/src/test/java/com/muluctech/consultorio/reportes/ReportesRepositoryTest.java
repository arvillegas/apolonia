package com.muluctech.consultorio.reportes;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ReportesRepositoryTest {

    private final ReportesRepository repo = new ReportesRepository(null, new ObjectMapper());

    @Test
    void aggregatesOdontogramaFindingsCariesPctAndTopFdiTeeth() {
        String patient1 = """
                {
                  "16": { "estado": "normal", "superficies": { "center": "caries", "right": "caries" } },
                  "36": { "estado": "endodoncia", "superficies": { "center": "obturacion" } },
                  "48": { "estado": "extraccion_indicada", "superficies": {} }
                }
                """;
        String patient2 = """
                {
                  "16": { "estado": "corona", "superficies": {} },
                  "26": { "estado": "normal", "superficies": { "left": "obturacion" } }
                }
                """;

        ReportesRepository.OdontogramaAggregation agg = repo.agregarOdontogramas(
                Arrays.asList(patient1, patient2, null, "   ", "{invalid")
        );

        assertEquals(2, agg.odontogramasEvaluados());
        // Patient 1: 16(caries), 36(endodoncia + obturacion), 48(extraccion_indicada) = 4 findings
        // Patient 2: 16(corona), 26(obturacion) = 2 findings -> total 6 findings
        assertEquals(6, agg.totalHallazgos());
        assertEquals(3.0, agg.promedioHallazgosPorPaciente());
        // 1 of 2 patients has caries -> 50.0%
        assertEquals(50.0, agg.pacientesConCariesPct());

        // Top FDI tooth must be 16 (affected in both patients -> count 2)
        assertFalse(agg.topPiezasFdi().isEmpty());
        assertEquals("16", agg.topPiezasFdi().get(0).codigo());
        assertEquals(2, agg.topPiezasFdi().get(0).count());

        // Obturacion appears on 2 teeth (36 and 26)
        assertTrue(agg.hallazgosPorTipo().stream()
                .anyMatch(h -> "obturacion".equals(h.codigo()) && h.count() == 2));
        assertTrue(agg.hallazgosPorTipo().stream()
                .anyMatch(h -> "caries".equals(h.codigo()) && h.count() == 1));
    }

    @Test
    void handlesEmptyOdontogramListAndPctHelperSafely() {
        ReportesRepository.OdontogramaAggregation empty = repo.agregarOdontogramas(List.of());
        assertEquals(0, empty.odontogramasEvaluados());
        assertEquals(0, empty.totalHallazgos());
        assertEquals(0.0, empty.pacientesConCariesPct());
        assertTrue(empty.topPiezasFdi().isEmpty());

        assertEquals(0.0, ReportesRepository.pct(5, 0));
        assertEquals(75.0, ReportesRepository.pct(3, 4));
    }
}
