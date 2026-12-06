package com.muluctech.consultorio.catalogos;

import com.muluctech.consultorio.catalogos.CatalogosDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/catalogos")
public class CatalogosController {

    private final CatalogosRepository repo;

    public CatalogosController(CatalogosRepository repo) {
        this.repo = repo;
    }

    // 1. Tratamientos
    @GetMapping("/tratamientos")
    public List<TratamientoCatalogoDto> listarTratamientos(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarTratamientos(incluirInactivos);
    }

    @PostMapping("/tratamientos")
    @ResponseStatus(HttpStatus.CREATED)
    public TratamientoCatalogoDto crearTratamiento(@Valid @RequestBody TratamientoRequest req) {
        return repo.crearTratamiento(req);
    }

    @PutMapping("/tratamientos/{id}")
    public TratamientoCatalogoDto actualizarTratamiento(@PathVariable UUID id,
                                                        @Valid @RequestBody TratamientoRequest req) {
        return repo.actualizarTratamiento(id, req);
    }

    @PatchMapping("/tratamientos/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoTratamiento(@PathVariable UUID id,
                                         @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoTratamiento(id, req.activo());
    }

    // 2. Consultorios
    @GetMapping("/consultorios")
    public List<ConsultorioCatalogoDto> listarConsultorios(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarConsultorios(incluirInactivos);
    }

    @PostMapping("/consultorios")
    @ResponseStatus(HttpStatus.CREATED)
    public ConsultorioCatalogoDto crearConsultorio(@Valid @RequestBody ConsultorioRequest req) {
        return repo.crearConsultorio(req);
    }

    @PutMapping("/consultorios/{id}")
    public ConsultorioCatalogoDto actualizarConsultorio(@PathVariable UUID id,
                                                        @Valid @RequestBody ConsultorioRequest req) {
        return repo.actualizarConsultorio(id, req);
    }

    @PatchMapping("/consultorios/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoConsultorio(@PathVariable UUID id,
                                         @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoConsultorio(id, req.activo());
    }

    // 3. Medicamentos
    @GetMapping("/medicamentos")
    public List<MedicamentoCatalogoDto> listarMedicamentos(
            @RequestParam(defaultValue = "false") boolean incluirInactivos,
            @RequestParam(required = false) UUID clasificacionId) {
        return repo.listarMedicamentos(incluirInactivos, clasificacionId);
    }

    @PostMapping("/medicamentos")
    @ResponseStatus(HttpStatus.CREATED)
    public MedicamentoCatalogoDto crearMedicamento(@Valid @RequestBody MedicamentoRequest req) {
        return repo.crearMedicamento(req);
    }

    @PutMapping("/medicamentos/{id}")
    public MedicamentoCatalogoDto actualizarMedicamento(@PathVariable UUID id,
                                                        @Valid @RequestBody MedicamentoRequest req) {
        return repo.actualizarMedicamento(id, req);
    }

    @PatchMapping("/medicamentos/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoMedicamento(@PathVariable UUID id,
                                         @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoMedicamento(id, req.activo());
    }

    // 4. Tipos de Archivo Clínico
    @GetMapping("/tipos-archivo")
    public List<TipoArchivoCatalogoDto> listarTiposArchivo(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarTiposArchivo(incluirInactivos);
    }

    @PostMapping("/tipos-archivo")
    @ResponseStatus(HttpStatus.CREATED)
    public TipoArchivoCatalogoDto crearTipoArchivo(@Valid @RequestBody TipoArchivoRequest req) {
        return repo.crearTipoArchivo(req);
    }

    @PutMapping("/tipos-archivo/{id}")
    public TipoArchivoCatalogoDto actualizarTipoArchivo(@PathVariable UUID id,
                                                        @Valid @RequestBody TipoArchivoRequest req) {
        return repo.actualizarTipoArchivo(id, req);
    }

    @PatchMapping("/tipos-archivo/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoTipoArchivo(@PathVariable UUID id,
                                         @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoTipoArchivo(id, req.activo());
    }

    // 5. Recomendaciones Postoperatorias (para Recetas)
    @GetMapping("/recomendaciones-postop")
    public List<RecomendacionPostopDto> listarRecomendacionesPostop(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarRecomendacionesPostop(incluirInactivos);
    }

    @PostMapping("/recomendaciones-postop")
    @ResponseStatus(HttpStatus.CREATED)
    public RecomendacionPostopDto crearRecomendacionPostop(@Valid @RequestBody RecomendacionPostopRequest req) {
        return repo.crearRecomendacionPostop(req);
    }

    @PutMapping("/recomendaciones-postop/{id}")
    public RecomendacionPostopDto actualizarRecomendacionPostop(@PathVariable UUID id,
                                                                @Valid @RequestBody RecomendacionPostopRequest req) {
        return repo.actualizarRecomendacionPostop(id, req);
    }

    @PatchMapping("/recomendaciones-postop/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoRecomendacionPostop(@PathVariable UUID id,
                                                 @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoRecomendacionPostop(id, req.activo());
    }

    // 6. Aseguradoras
    @GetMapping("/aseguradoras")
    public List<AseguradoraCatalogoDto> listarAseguradoras(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarAseguradoras(incluirInactivos);
    }

    @PostMapping("/aseguradoras")
    @ResponseStatus(HttpStatus.CREATED)
    public AseguradoraCatalogoDto crearAseguradora(@Valid @RequestBody AseguradoraRequest req) {
        return repo.crearAseguradora(req);
    }

    @PutMapping("/aseguradoras/{id}")
    public AseguradoraCatalogoDto actualizarAseguradora(@PathVariable UUID id,
                                                        @Valid @RequestBody AseguradoraRequest req) {
        return repo.actualizarAseguradora(id, req);
    }

    @PatchMapping("/aseguradoras/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoAseguradora(@PathVariable UUID id,
                                         @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoAseguradora(id, req.activo());
    }

    // 7. Antecedentes Patológicos
    @GetMapping("/antecedentes-patologicos")
    public List<AntecedentePatologicoDto> listarAntecedentesPatologicos(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarAntecedentesPatologicos(incluirInactivos);
    }

    @PostMapping("/antecedentes-patologicos")
    @ResponseStatus(HttpStatus.CREATED)
    public AntecedentePatologicoDto crearAntecedentePatologico(
            @Valid @RequestBody AntecedentePatologicoRequest req) {
        return repo.crearAntecedentePatologico(req);
    }

    @PutMapping("/antecedentes-patologicos/{id}")
    public AntecedentePatologicoDto actualizarAntecedentePatologico(
            @PathVariable UUID id,
            @Valid @RequestBody AntecedentePatologicoRequest req) {
        return repo.actualizarAntecedentePatologico(id, req);
    }

    @PatchMapping("/antecedentes-patologicos/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoAntecedentePatologico(@PathVariable UUID id,
                                                   @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoAntecedentePatologico(id, req.activo());
    }

    // 8. Clasificación General de Medicamentos Actuales
    @GetMapping("/clasificacion-medicamentos")
    public List<ClasificacionMedicamentoDto> listarClasificacionMedicamentos(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarClasificacionMedicamentos(incluirInactivos);
    }

    @PostMapping("/clasificacion-medicamentos")
    @ResponseStatus(HttpStatus.CREATED)
    public ClasificacionMedicamentoDto crearClasificacionMedicamento(
            @Valid @RequestBody ClasificacionMedicamentoRequest req) {
        return repo.crearClasificacionMedicamento(req);
    }

    @PutMapping("/clasificacion-medicamentos/{id}")
    public ClasificacionMedicamentoDto actualizarClasificacionMedicamento(
            @PathVariable UUID id,
            @Valid @RequestBody ClasificacionMedicamentoRequest req) {
        return repo.actualizarClasificacionMedicamento(id, req);
    }

    @PatchMapping("/clasificacion-medicamentos/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoClasificacionMedicamento(@PathVariable UUID id,
                                                      @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoClasificacionMedicamento(id, req.activo());
    }

    // 9. Procedimientos Realizados (para notas de consulta)
    @GetMapping("/procedimientos")
    public List<ProcedimientoCatalogoDto> listarProcedimientos(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarProcedimientos(incluirInactivos);
    }

    @PostMapping("/procedimientos")
    @ResponseStatus(HttpStatus.CREATED)
    public ProcedimientoCatalogoDto crearProcedimiento(
            @Valid @RequestBody ProcedimientoCatalogoRequest req) {
        return repo.crearProcedimiento(req);
    }

    @PutMapping("/procedimientos/{id}")
    public ProcedimientoCatalogoDto actualizarProcedimiento(
            @PathVariable UUID id,
            @Valid @RequestBody ProcedimientoCatalogoRequest req) {
        return repo.actualizarProcedimiento(id, req);
    }

    @PatchMapping("/procedimientos/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoProcedimiento(@PathVariable UUID id,
                                           @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoProcedimiento(id, req.activo());
    }

    // 10. Catálogo CIE-10 (Resumen para Odontólogos)
    @GetMapping("/cie10")
    public List<Cie10CatalogoDto> listarCie10(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarCie10(incluirInactivos);
    }

    @PostMapping("/cie10")
    @ResponseStatus(HttpStatus.CREATED)
    public Cie10CatalogoDto crearCie10(@Valid @RequestBody Cie10CatalogoRequest req) {
        return repo.crearCie10(req);
    }

    @PutMapping("/cie10/{id}")
    public Cie10CatalogoDto actualizarCie10(@PathVariable UUID id,
                                            @Valid @RequestBody Cie10CatalogoRequest req) {
        return repo.actualizarCie10(id, req);
    }

    @PatchMapping("/cie10/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoCie10(@PathVariable UUID id,
                                   @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoCie10(id, req.activo());
    }

    // 11. Plantillas de Consentimiento Informado
    @GetMapping("/consentimientos")
    public List<PlantillaConsentimientoDto> listarPlantillasConsentimiento(
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return repo.listarPlantillasConsentimiento(incluirInactivos);
    }

    @PostMapping("/consentimientos")
    @ResponseStatus(HttpStatus.CREATED)
    public PlantillaConsentimientoDto crearPlantillaConsentimiento(
            @Valid @RequestBody PlantillaConsentimientoRequest req) {
        return repo.crearPlantillaConsentimiento(req);
    }

    @PutMapping("/consentimientos/{id}")
    public PlantillaConsentimientoDto actualizarPlantillaConsentimiento(
            @PathVariable UUID id,
            @Valid @RequestBody PlantillaConsentimientoRequest req) {
        return repo.actualizarPlantillaConsentimiento(id, req);
    }

    @PatchMapping("/consentimientos/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarEstadoPlantillaConsentimiento(@PathVariable UUID id,
                                                     @RequestBody EstadoCatalogoRequest req) {
        repo.cambiarEstadoPlantillaConsentimiento(id, req.activo());
    }
}
