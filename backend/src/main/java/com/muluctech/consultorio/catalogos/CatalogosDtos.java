package com.muluctech.consultorio.catalogos;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.UUID;

public final class CatalogosDtos {

    private CatalogosDtos() {}

    public record EstadoCatalogoRequest(boolean activo) {}

    // 1. Tratamientos
    public record TratamientoCatalogoDto(
            UUID id,
            String codigo,
            String nombre,
            String categoria,
            String herramientaActiva,
            String descripcion,
            BigDecimal precioBase,
            int duracionEstimadaMin,
            boolean activo
    ) {}

    public record TratamientoRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 150) String nombre,
            @NotBlank @Size(max = 80) String categoria,
            @NotBlank(message = "Selecciona la herramienta activa del odontograma") @Size(max = 40) String herramientaActiva,
            String descripcion,
            @NotNull @DecimalMin("0.00") BigDecimal precioBase,
            @Min(5) int duracionEstimadaMin
    ) {}

    // 2. Consultorios
    public record ConsultorioCatalogoDto(
            UUID id,
            String codigo,
            String nombre,
            String ubicacion,
            String equipamiento,
            boolean activo
    ) {}

    public record ConsultorioRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 120) String nombre,
            @Size(max = 120) String ubicacion,
            String equipamiento
    ) {}

    // 3. Medicamentos
    public record MedicamentoCatalogoDto(
            UUID id,
            String codigo,
            String nombre,
            UUID clasificacionId,
            String clasificacionCodigo,
            String clasificacionNombre,
            String principioActivo,
            String presentacion,
            String dosisSugerida,
            String frecuenciaSugerida,
            String duracionSugerida,
            String viaAdministracion,
            String indicacionesDefault,
            boolean activo
    ) {}

    public record MedicamentoRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 150) String nombre,
            @NotNull(message = "Selecciona la clasificación del medicamento") UUID clasificacionId,
            @Size(max = 150) String principioActivo,
            @Size(max = 120) String presentacion,
            @Size(max = 100) String dosisSugerida,
            @Size(max = 100) String frecuenciaSugerida,
            @Size(max = 100) String duracionSugerida,
            @Size(max = 60) String viaAdministracion,
            String indicacionesDefault
    ) {}

    // 4. Tipos de Archivo Clínico
    public record TipoArchivoCatalogoDto(
            UUID id,
            String codigo,
            String nombre,
            String descripcion,
            String extensionesPermitidas,
            boolean activo
    ) {}

    public record TipoArchivoRequest(
            @NotBlank @Pattern(regexp = "^[a-z0-9_\\-]+$", message = "Usa solo letras minúsculas, números, guion o guion bajo (ej. escaneo_3d)")
            @Size(max = 60) String codigo,
            @NotBlank @Size(max = 120) String nombre,
            String descripcion,
            @Size(max = 120) String extensionesPermitidas
    ) {}

    // 5. Recomendaciones Postoperatorias (para recetas)
    public record RecomendacionPostopDto(
            UUID id,
            String codigo,
            String titulo,
            String categoria,
            String contenido,
            boolean activo
    ) {}

    public record RecomendacionPostopRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 150) String titulo,
            @NotBlank @Size(max = 80) String categoria,
            @NotBlank String contenido
    ) {}

    // 6. Aseguradoras
    public record AseguradoraCatalogoDto(
            UUID id,
            String codigo,
            String nombre,
            String telefonoContacto,
            String notas,
            boolean activo
    ) {}

    public record AseguradoraRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 120) String nombre,
            @Size(max = 40) String telefonoContacto,
            String notas
    ) {}

    // 7. Antecedentes Patológicos
    public record AntecedentePatologicoDto(
            UUID id,
            String codigo,
            String nombre,
            String descripcion,
            boolean activo
    ) {}

    public record AntecedentePatologicoRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 120) String nombre,
            String descripcion
    ) {}

    // 8. Clasificación General de Medicamentos Actuales
    public record ClasificacionMedicamentoDto(
            UUID id,
            String codigo,
            String nombre,
            String descripcion,
            boolean activo
    ) {}

    public record ClasificacionMedicamentoRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 120) String nombre,
            String descripcion
    ) {}

    // 9. Procedimientos Realizados (para notas de consulta)
    public record ProcedimientoCatalogoDto(
            UUID id,
            String codigo,
            String nombre,
            String descripcion,
            boolean activo
    ) {}

    public record ProcedimientoCatalogoRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 120) String nombre,
            String descripcion
    ) {}

    // 10. Catálogo CIE-10 (Resumen para Odontólogos)
    public record Cie10CatalogoDto(
            UUID id,
            String codigo,
            String nombre,
            boolean activo,
            long totalUsos
    ) {}

    public record Cie10CatalogoRequest(
            @NotBlank @Size(max = 20) String codigo,
            @NotBlank @Size(max = 500) String nombre
    ) {}

    // 11. Plantillas de Consentimiento Informado
    public record PlantillaConsentimientoDto(
            UUID id,
            String codigo,
            String nombre,
            String procedimientoRelacionado,
            String cuerpoPlantilla,
            String riesgosDefault,
            String beneficiosDefault,
            String alternativasDefault,
            String cuidadosDefault,
            boolean requiereTestigos,
            boolean activo
    ) {}

    public record PlantillaConsentimientoRequest(
            @NotBlank @Size(max = 30) String codigo,
            @NotBlank @Size(max = 150) String nombre,
            @Size(max = 80) String procedimientoRelacionado,
            @NotBlank String cuerpoPlantilla,
            @NotBlank String riesgosDefault,
            String beneficiosDefault,
            String alternativasDefault,
            String cuidadosDefault,
            Boolean requiereTestigos
    ) {}
}
