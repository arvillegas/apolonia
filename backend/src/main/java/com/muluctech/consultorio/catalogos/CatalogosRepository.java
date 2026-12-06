package com.muluctech.consultorio.catalogos;

import com.muluctech.consultorio.catalogos.CatalogosDtos.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Repository
public class CatalogosRepository {

    private final JdbcClient jdbc;

    public CatalogosRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // -------------------------------------------------------------------------
    // 1. TRATAMIENTOS
    // -------------------------------------------------------------------------
    public List<TratamientoCatalogoDto> listarTratamientos(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, categoria, herramienta_activa, descripcion, precio_base, duracion_estimada_min, activo
                FROM catalogo_tratamientos
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, categoria, nombre
                """;
        return jdbc.sql(sql)
                .query((rs, rowNum) -> new TratamientoCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("categoria"),
                        rs.getString("herramienta_activa"),
                        rs.getString("descripcion"),
                        rs.getBigDecimal("precio_base"),
                        rs.getInt("duracion_estimada_min"),
                        rs.getBoolean("activo")
                ))
                .list();
    }

    public TratamientoCatalogoDto crearTratamiento(TratamientoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_tratamientos (codigo, nombre, categoria, herramienta_activa, descripcion, precio_base, duracion_estimada_min)
                VALUES (:codigo, :nombre, :categoria, :herramientaActiva, :descripcion, :precioBase, :duracion)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("categoria", req.categoria().trim())
                .param("herramientaActiva", blankToNull(req.herramientaActiva()))
                .param("descripcion", blankToNull(req.descripcion()))
                .param("precioBase", req.precioBase())
                .param("duracion", req.duracionEstimadaMin())
                .query(UUID.class)
                .single();
        return obtenerTratamiento(id);
    }

    public TratamientoCatalogoDto actualizarTratamiento(UUID id, TratamientoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_tratamientos
                SET codigo = :codigo,
                    nombre = :nombre,
                    categoria = :categoria,
                    herramienta_activa = :herramientaActiva,
                    descripcion = :descripcion,
                    precio_base = :precioBase,
                    duracion_estimada_min = :duracion
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("categoria", req.categoria().trim())
                .param("herramientaActiva", blankToNull(req.herramientaActiva()))
                .param("descripcion", blankToNull(req.descripcion()))
                .param("precioBase", req.precioBase())
                .param("duracion", req.duracionEstimadaMin())
                .update();
        if (rows == 0) throw new NoSuchElementException("Tratamiento no encontrado");
        return obtenerTratamiento(id);
    }

    public void cambiarEstadoTratamiento(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_tratamientos SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Tratamiento no encontrado");
    }

    private TratamientoCatalogoDto obtenerTratamiento(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, categoria, herramienta_activa, descripcion, precio_base, duracion_estimada_min, activo
                FROM catalogo_tratamientos WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new TratamientoCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("categoria"),
                        rs.getString("herramienta_activa"),
                        rs.getString("descripcion"),
                        rs.getBigDecimal("precio_base"),
                        rs.getInt("duracion_estimada_min"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 2. CONSULTORIOS
    // -------------------------------------------------------------------------
    public List<ConsultorioCatalogoDto> listarConsultorios(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, ubicacion, equipamiento, activo
                FROM catalogo_consultorios
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, codigo, nombre
                """;
        return jdbc.sql(sql)
                .query((rs, rowNum) -> new ConsultorioCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("ubicacion"),
                        rs.getString("equipamiento"),
                        rs.getBoolean("activo")
                ))
                .list();
    }

    public ConsultorioCatalogoDto crearConsultorio(ConsultorioRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_consultorios (codigo, nombre, ubicacion, equipamiento)
                VALUES (:codigo, :nombre, :ubicacion, :equipamiento)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("ubicacion", blankToNull(req.ubicacion()))
                .param("equipamiento", blankToNull(req.equipamiento()))
                .query(UUID.class)
                .single();
        return obtenerConsultorio(id);
    }

    public ConsultorioCatalogoDto actualizarConsultorio(UUID id, ConsultorioRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_consultorios
                SET codigo = :codigo,
                    nombre = :nombre,
                    ubicacion = :ubicacion,
                    equipamiento = :equipamiento
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("ubicacion", blankToNull(req.ubicacion()))
                .param("equipamiento", blankToNull(req.equipamiento()))
                .update();
        if (rows == 0) throw new NoSuchElementException("Consultorio no encontrado");
        return obtenerConsultorio(id);
    }

    public void cambiarEstadoConsultorio(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_consultorios SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Consultorio no encontrado");
    }

    private ConsultorioCatalogoDto obtenerConsultorio(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, ubicacion, equipamiento, activo
                FROM catalogo_consultorios WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new ConsultorioCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("ubicacion"),
                        rs.getString("equipamiento"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 3. MEDICAMENTOS
    // -------------------------------------------------------------------------
    public List<MedicamentoCatalogoDto> listarMedicamentos(boolean incluirInactivos, UUID clasificacionId) {
        StringBuilder sql = new StringBuilder("""
                SELECT m.id, m.codigo, m.nombre,
                       m.clasificacion_id,
                       cm.codigo AS clasificacion_codigo,
                       cm.nombre AS clasificacion_nombre,
                       m.principio_activo, m.presentacion,
                       m.dosis_sugerida, m.frecuencia_sugerida, m.duracion_sugerida,
                       m.via_administracion, m.indicaciones_default, m.activo
                FROM catalogo_medicamentos m
                LEFT JOIN catalogo_clasificacion_medicamentos cm ON cm.id = m.clasificacion_id
                WHERE 1 = 1
                """);
        if (!incluirInactivos) {
            sql.append(" AND m.activo = TRUE ");
        }
        if (clasificacionId != null) {
            sql.append(" AND m.clasificacion_id = :clasificacionId ");
        }
        sql.append(" ORDER BY m.activo DESC, cm.nombre NULLS LAST, m.nombre ");

        var query = jdbc.sql(sql.toString());
        if (clasificacionId != null) {
            query = query.param("clasificacionId", clasificacionId);
        }
        return query
                .query((rs, rowNum) -> new MedicamentoCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getObject("clasificacion_id", UUID.class),
                        rs.getString("clasificacion_codigo"),
                        rs.getString("clasificacion_nombre"),
                        rs.getString("principio_activo"),
                        rs.getString("presentacion"),
                        rs.getString("dosis_sugerida"),
                        rs.getString("frecuencia_sugerida"),
                        rs.getString("duracion_sugerida"),
                        rs.getString("via_administracion"),
                        rs.getString("indicaciones_default"),
                        rs.getBoolean("activo")
                ))
                .list();
    }

    public MedicamentoCatalogoDto crearMedicamento(MedicamentoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_medicamentos (
                    codigo, nombre, clasificacion_id, principio_activo, presentacion,
                    dosis_sugerida, frecuencia_sugerida, duracion_sugerida,
                    via_administracion, indicaciones_default
                )
                VALUES (
                    :codigo, :nombre, :clasificacionId, :principio, :presentacion,
                    :dosis, :frecuencia, :duracion, :via, :indicaciones
                )
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("clasificacionId", req.clasificacionId())
                .param("principio", blankToNull(req.principioActivo()))
                .param("presentacion", blankToNull(req.presentacion()))
                .param("dosis", blankToNull(req.dosisSugerida()))
                .param("frecuencia", blankToNull(req.frecuenciaSugerida()))
                .param("duracion", blankToNull(req.duracionSugerida()))
                .param("via", (req.viaAdministracion() == null || req.viaAdministracion().isBlank()) ? "Oral" : req.viaAdministracion().trim())
                .param("indicaciones", blankToNull(req.indicacionesDefault()))
                .query(UUID.class)
                .single();
        return obtenerMedicamento(id);
    }

    public MedicamentoCatalogoDto actualizarMedicamento(UUID id, MedicamentoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_medicamentos
                SET codigo = :codigo,
                    nombre = :nombre,
                    clasificacion_id = :clasificacionId,
                    principio_activo = :principio,
                    presentacion = :presentacion,
                    dosis_sugerida = :dosis,
                    frecuencia_sugerida = :frecuencia,
                    duracion_sugerida = :duracion,
                    via_administracion = :via,
                    indicaciones_default = :indicaciones
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("clasificacionId", req.clasificacionId())
                .param("principio", blankToNull(req.principioActivo()))
                .param("presentacion", blankToNull(req.presentacion()))
                .param("dosis", blankToNull(req.dosisSugerida()))
                .param("frecuencia", blankToNull(req.frecuenciaSugerida()))
                .param("duracion", blankToNull(req.duracionSugerida()))
                .param("via", (req.viaAdministracion() == null || req.viaAdministracion().isBlank()) ? "Oral" : req.viaAdministracion().trim())
                .param("indicaciones", blankToNull(req.indicacionesDefault()))
                .update();
        if (rows == 0) throw new NoSuchElementException("Medicamento no encontrado");
        return obtenerMedicamento(id);
    }

    public void cambiarEstadoMedicamento(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_medicamentos SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Medicamento no encontrado");
    }

    private MedicamentoCatalogoDto obtenerMedicamento(UUID id) {
        return jdbc.sql("""
                SELECT m.id, m.codigo, m.nombre,
                       m.clasificacion_id,
                       cm.codigo AS clasificacion_codigo,
                       cm.nombre AS clasificacion_nombre,
                       m.principio_activo, m.presentacion,
                       m.dosis_sugerida, m.frecuencia_sugerida, m.duracion_sugerida,
                       m.via_administracion, m.indicaciones_default, m.activo
                FROM catalogo_medicamentos m
                LEFT JOIN catalogo_clasificacion_medicamentos cm ON cm.id = m.clasificacion_id
                WHERE m.id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new MedicamentoCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getObject("clasificacion_id", UUID.class),
                        rs.getString("clasificacion_codigo"),
                        rs.getString("clasificacion_nombre"),
                        rs.getString("principio_activo"),
                        rs.getString("presentacion"),
                        rs.getString("dosis_sugerida"),
                        rs.getString("frecuencia_sugerida"),
                        rs.getString("duracion_sugerida"),
                        rs.getString("via_administracion"),
                        rs.getString("indicaciones_default"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 4. TIPOS DE ARCHIVO CLÍNICO
    // -------------------------------------------------------------------------
    public List<TipoArchivoCatalogoDto> listarTiposArchivo(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, descripcion, extensiones_permitidas, activo
                FROM catalogo_tipos_archivo
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, nombre
                """;
        return jdbc.sql(sql)
                .query((rs, rowNum) -> new TipoArchivoCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("descripcion"),
                        rs.getString("extensiones_permitidas"),
                        rs.getBoolean("activo")
                ))
                .list();
    }

    public TipoArchivoCatalogoDto crearTipoArchivo(TipoArchivoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_tipos_archivo (codigo, nombre, descripcion, extensiones_permitidas)
                VALUES (:codigo, :nombre, :descripcion, :extensiones)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toLowerCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .param("extensiones", (req.extensionesPermitidas() == null || req.extensionesPermitidas().isBlank())
                        ? "image/*,.pdf" : req.extensionesPermitidas().trim())
                .query(UUID.class)
                .single();
        return obtenerTipoArchivo(id);
    }

    public TipoArchivoCatalogoDto actualizarTipoArchivo(UUID id, TipoArchivoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_tipos_archivo
                SET codigo = :codigo,
                    nombre = :nombre,
                    descripcion = :descripcion,
                    extensiones_permitidas = :extensiones
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toLowerCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .param("extensiones", (req.extensionesPermitidas() == null || req.extensionesPermitidas().isBlank())
                        ? "image/*,.pdf" : req.extensionesPermitidas().trim())
                .update();
        if (rows == 0) throw new NoSuchElementException("Tipo de archivo no encontrado");
        return obtenerTipoArchivo(id);
    }

    public void cambiarEstadoTipoArchivo(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_tipos_archivo SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Tipo de archivo no encontrado");
    }

    private TipoArchivoCatalogoDto obtenerTipoArchivo(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, descripcion, extensiones_permitidas, activo
                FROM catalogo_tipos_archivo WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new TipoArchivoCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("descripcion"),
                        rs.getString("extensiones_permitidas"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 5. RECOMENDACIONES POSTOPERATORIAS (PARA RECETAS)
    // -------------------------------------------------------------------------
    public List<RecomendacionPostopDto> listarRecomendacionesPostop(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, titulo, categoria, contenido, activo
                FROM catalogo_recomendaciones_postop
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, categoria, titulo
                """;
        try {
            return jdbc.sql(sql)
                    .query((rs, rowNum) -> new RecomendacionPostopDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("codigo"),
                            rs.getString("titulo"),
                            rs.getString("categoria"),
                            rs.getString("contenido"),
                            rs.getBoolean("activo")
                    ))
                    .list();
        } catch (Exception ignored) {
            // Permite operar aun si la migración 007 no se ha ejecutado todavía
            return List.of();
        }
    }

    public RecomendacionPostopDto crearRecomendacionPostop(RecomendacionPostopRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_recomendaciones_postop (codigo, titulo, categoria, contenido)
                VALUES (:codigo, :titulo, :categoria, :contenido)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("titulo", req.titulo().trim())
                .param("categoria", req.categoria().trim())
                .param("contenido", req.contenido().trim())
                .query(UUID.class)
                .single();
        return obtenerRecomendacionPostop(id);
    }

    public RecomendacionPostopDto actualizarRecomendacionPostop(UUID id, RecomendacionPostopRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_recomendaciones_postop
                SET codigo = :codigo,
                    titulo = :titulo,
                    categoria = :categoria,
                    contenido = :contenido
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("titulo", req.titulo().trim())
                .param("categoria", req.categoria().trim())
                .param("contenido", req.contenido().trim())
                .update();
        if (rows == 0) throw new NoSuchElementException("Recomendación postoperatoria no encontrada");
        return obtenerRecomendacionPostop(id);
    }

    public void cambiarEstadoRecomendacionPostop(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_recomendaciones_postop SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Recomendación postoperatoria no encontrada");
    }

    private RecomendacionPostopDto obtenerRecomendacionPostop(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, titulo, categoria, contenido, activo
                FROM catalogo_recomendaciones_postop WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new RecomendacionPostopDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("titulo"),
                        rs.getString("categoria"),
                        rs.getString("contenido"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 6. ASEGURADORAS
    // -------------------------------------------------------------------------
    public List<AseguradoraCatalogoDto> listarAseguradoras(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, telefono_contacto, notas, activo
                FROM catalogo_aseguradoras
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, nombre
                """;
        try {
            return jdbc.sql(sql)
                    .query((rs, rowNum) -> new AseguradoraCatalogoDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("codigo"),
                            rs.getString("nombre"),
                            rs.getString("telefono_contacto"),
                            rs.getString("notas"),
                            rs.getBoolean("activo")
                    ))
                    .list();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public AseguradoraCatalogoDto crearAseguradora(AseguradoraRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_aseguradoras (codigo, nombre, telefono_contacto, notas)
                VALUES (:codigo, :nombre, :telefonoContacto, :notas)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("telefonoContacto", blankToNull(req.telefonoContacto()))
                .param("notas", blankToNull(req.notas()))
                .query(UUID.class)
                .single();
        return obtenerAseguradora(id);
    }

    public AseguradoraCatalogoDto actualizarAseguradora(UUID id, AseguradoraRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_aseguradoras
                SET codigo = :codigo,
                    nombre = :nombre,
                    telefono_contacto = :telefonoContacto,
                    notas = :notas
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("telefonoContacto", blankToNull(req.telefonoContacto()))
                .param("notas", blankToNull(req.notas()))
                .update();
        if (rows == 0) throw new NoSuchElementException("Aseguradora no encontrada");
        return obtenerAseguradora(id);
    }

    public void cambiarEstadoAseguradora(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_aseguradoras SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Aseguradora no encontrada");
    }

    private AseguradoraCatalogoDto obtenerAseguradora(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, telefono_contacto, notas, activo
                FROM catalogo_aseguradoras WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new AseguradoraCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("telefono_contacto"),
                        rs.getString("notas"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 7. ANTECEDENTES PATOLÓGICOS
    // -------------------------------------------------------------------------
    public List<AntecedentePatologicoDto> listarAntecedentesPatologicos(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, descripcion, activo
                FROM catalogo_antecedentes_patologicos
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, nombre
                """;
        try {
            return jdbc.sql(sql)
                    .query((rs, rowNum) -> new AntecedentePatologicoDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("codigo"),
                            rs.getString("nombre"),
                            rs.getString("descripcion"),
                            rs.getBoolean("activo")
                    ))
                    .list();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public AntecedentePatologicoDto crearAntecedentePatologico(AntecedentePatologicoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_antecedentes_patologicos (codigo, nombre, descripcion)
                VALUES (:codigo, :nombre, :descripcion)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .query(UUID.class)
                .single();
        return obtenerAntecedentePatologico(id);
    }

    public AntecedentePatologicoDto actualizarAntecedentePatologico(UUID id, AntecedentePatologicoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_antecedentes_patologicos
                SET codigo = :codigo,
                    nombre = :nombre,
                    descripcion = :descripcion
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .update();
        if (rows == 0) throw new NoSuchElementException("Antecedente patológico no encontrado");
        return obtenerAntecedentePatologico(id);
    }

    public void cambiarEstadoAntecedentePatologico(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_antecedentes_patologicos SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Antecedente patológico no encontrado");
    }

    private AntecedentePatologicoDto obtenerAntecedentePatologico(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, descripcion, activo
                FROM catalogo_antecedentes_patologicos WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new AntecedentePatologicoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("descripcion"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 8. CLASIFICACIÓN GENERAL DE MEDICAMENTOS ACTUALES
    // -------------------------------------------------------------------------
    public List<ClasificacionMedicamentoDto> listarClasificacionMedicamentos(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, descripcion, activo
                FROM catalogo_clasificacion_medicamentos
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, nombre
                """;
        try {
            return jdbc.sql(sql)
                    .query((rs, rowNum) -> new ClasificacionMedicamentoDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("codigo"),
                            rs.getString("nombre"),
                            rs.getString("descripcion"),
                            rs.getBoolean("activo")
                    ))
                    .list();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public ClasificacionMedicamentoDto crearClasificacionMedicamento(ClasificacionMedicamentoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_clasificacion_medicamentos (codigo, nombre, descripcion)
                VALUES (:codigo, :nombre, :descripcion)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .query(UUID.class)
                .single();
        return obtenerClasificacionMedicamento(id);
    }

    public ClasificacionMedicamentoDto actualizarClasificacionMedicamento(UUID id, ClasificacionMedicamentoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_clasificacion_medicamentos
                SET codigo = :codigo,
                    nombre = :nombre,
                    descripcion = :descripcion
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .update();
        if (rows == 0) throw new NoSuchElementException("Clasificación de medicamento no encontrada");
        return obtenerClasificacionMedicamento(id);
    }

    public void cambiarEstadoClasificacionMedicamento(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_clasificacion_medicamentos SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Clasificación de medicamento no encontrada");
    }

    private ClasificacionMedicamentoDto obtenerClasificacionMedicamento(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, descripcion, activo
                FROM catalogo_clasificacion_medicamentos WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new ClasificacionMedicamentoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("descripcion"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 9. PROCEDIMIENTOS REALIZADOS (NOTAS DE CONSULTA)
    // -------------------------------------------------------------------------
    public List<ProcedimientoCatalogoDto> listarProcedimientos(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, descripcion, activo
                FROM catalogo_procedimientos
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, nombre
                """;
        try {
            return jdbc.sql(sql)
                    .query((rs, rowNum) -> new ProcedimientoCatalogoDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("codigo"),
                            rs.getString("nombre"),
                            rs.getString("descripcion"),
                            rs.getBoolean("activo")
                    ))
                    .list();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public ProcedimientoCatalogoDto crearProcedimiento(ProcedimientoCatalogoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_procedimientos (codigo, nombre, descripcion)
                VALUES (:codigo, :nombre, :descripcion)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .query(UUID.class)
                .single();
        return obtenerProcedimiento(id);
    }

    public ProcedimientoCatalogoDto actualizarProcedimiento(UUID id, ProcedimientoCatalogoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_procedimientos
                SET codigo = :codigo,
                    nombre = :nombre,
                    descripcion = :descripcion
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("descripcion", blankToNull(req.descripcion()))
                .update();
        if (rows == 0) throw new NoSuchElementException("Procedimiento no encontrado");
        return obtenerProcedimiento(id);
    }

    public void cambiarEstadoProcedimiento(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_procedimientos SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Procedimiento no encontrado");
    }

    private ProcedimientoCatalogoDto obtenerProcedimiento(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, descripcion, activo
                FROM catalogo_procedimientos WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new ProcedimientoCatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("descripcion"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 10. CATÁLOGO CIE-10 (RESUMEN PARA ODONTÓLOGOS)
    // -------------------------------------------------------------------------
    public List<Cie10CatalogoDto> listarCie10(boolean incluirInactivos) {
        String sql = """
                WITH usos_cie10 AS (
                    SELECT REPLACE(UPPER(TRIM(codigo_cie10)), '.', '') AS codigo_norm,
                           COUNT(*)::BIGINT AS total_usos
                    FROM consultas_evolucion
                    WHERE codigo_cie10 IS NOT NULL AND TRIM(codigo_cie10) <> ''
                    GROUP BY REPLACE(UPPER(TRIM(codigo_cie10)), '.', '')
                )
                SELECT c.id, c.codigo, c.nombre, c.activo,
                       COALESCE(u.total_usos, 0) AS total_usos
                FROM catalogo_cie10 c
                LEFT JOIN usos_cie10 u
                       ON u.codigo_norm = REPLACE(UPPER(TRIM(c.codigo)), '.', '')
                """ + (incluirInactivos ? "" : " WHERE c.activo = TRUE ") + """
                ORDER BY c.activo DESC, COALESCE(u.total_usos, 0) DESC, c.codigo ASC
                """;
        try {
            return jdbc.sql(sql)
                    .query((rs, rowNum) -> new Cie10CatalogoDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("codigo"),
                            rs.getString("nombre"),
                            rs.getBoolean("activo"),
                            rs.getLong("total_usos")
                    ))
                    .list();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public Cie10CatalogoDto crearCie10(Cie10CatalogoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_cie10 (codigo, nombre)
                VALUES (:codigo, :nombre)
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .query(UUID.class)
                .single();
        return obtenerCie10(id);
    }

    public Cie10CatalogoDto actualizarCie10(UUID id, Cie10CatalogoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_cie10
                SET codigo = :codigo,
                    nombre = :nombre
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .update();
        if (rows == 0) throw new NoSuchElementException("Código CIE-10 no encontrado");
        return obtenerCie10(id);
    }

    public void cambiarEstadoCie10(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_cie10 SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Código CIE-10 no encontrado");
    }

    private Cie10CatalogoDto obtenerCie10(UUID id) {
        return jdbc.sql("""
                SELECT c.id, c.codigo, c.nombre, c.activo,
                       (
                           SELECT COUNT(*)::BIGINT
                           FROM consultas_evolucion ce
                           WHERE ce.codigo_cie10 IS NOT NULL
                             AND REPLACE(UPPER(TRIM(ce.codigo_cie10)), '.', '') = REPLACE(UPPER(TRIM(c.codigo)), '.', '')
                       ) AS total_usos
                FROM catalogo_cie10 c
                WHERE c.id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new Cie10CatalogoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getBoolean("activo"),
                        rs.getLong("total_usos")
                ))
                .single();
    }

    // -------------------------------------------------------------------------
    // 11. PLANTILLAS DE CONSENTIMIENTO INFORMADO
    // -------------------------------------------------------------------------
    public List<PlantillaConsentimientoDto> listarPlantillasConsentimiento(boolean incluirInactivos) {
        String sql = """
                SELECT id, codigo, nombre, procedimiento_relacionado, cuerpo_plantilla,
                       riesgos_default, beneficios_default, alternativas_default,
                       cuidados_default, requiere_testigos, activo
                FROM catalogo_plantillas_consentimiento
                """ + (incluirInactivos ? "" : " WHERE activo = TRUE ") + """
                ORDER BY activo DESC, nombre ASC
                """;
        try {
            return jdbc.sql(sql)
                    .query((rs, rowNum) -> new PlantillaConsentimientoDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("codigo"),
                            rs.getString("nombre"),
                            rs.getString("procedimiento_relacionado"),
                            rs.getString("cuerpo_plantilla"),
                            rs.getString("riesgos_default"),
                            rs.getString("beneficios_default"),
                            rs.getString("alternativas_default"),
                            rs.getString("cuidados_default"),
                            rs.getBoolean("requiere_testigos"),
                            rs.getBoolean("activo")
                    ))
                    .list();
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public PlantillaConsentimientoDto crearPlantillaConsentimiento(PlantillaConsentimientoRequest req) {
        UUID id = jdbc.sql("""
                INSERT INTO catalogo_plantillas_consentimiento (
                    codigo, nombre, procedimiento_relacionado, cuerpo_plantilla,
                    riesgos_default, beneficios_default, alternativas_default,
                    cuidados_default, requiere_testigos
                )
                VALUES (
                    :codigo, :nombre, :procedimientoRelacionado, :cuerpoPlantilla,
                    :riesgosDefault, :beneficiosDefault, :alternativasDefault,
                    :cuidadosDefault, :requiereTestigos
                )
                RETURNING id
                """)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("procedimientoRelacionado", blankToNull(req.procedimientoRelacionado()))
                .param("cuerpoPlantilla", req.cuerpoPlantilla().trim())
                .param("riesgosDefault", req.riesgosDefault().trim())
                .param("beneficiosDefault", blankToNull(req.beneficiosDefault()))
                .param("alternativasDefault", blankToNull(req.alternativasDefault()))
                .param("cuidadosDefault", blankToNull(req.cuidadosDefault()))
                .param("requiereTestigos", req.requiereTestigos() == null || req.requiereTestigos())
                .query(UUID.class)
                .single();
        return obtenerPlantillaConsentimiento(id);
    }

    public PlantillaConsentimientoDto actualizarPlantillaConsentimiento(UUID id, PlantillaConsentimientoRequest req) {
        int rows = jdbc.sql("""
                UPDATE catalogo_plantillas_consentimiento
                SET codigo = :codigo,
                    nombre = :nombre,
                    procedimiento_relacionado = :procedimientoRelacionado,
                    cuerpo_plantilla = :cuerpoPlantilla,
                    riesgos_default = :riesgosDefault,
                    beneficios_default = :beneficiosDefault,
                    alternativas_default = :alternativasDefault,
                    cuidados_default = :cuidadosDefault,
                    requiere_testigos = :requiereTestigos
                WHERE id = :id
                """)
                .param("id", id)
                .param("codigo", req.codigo().trim().toUpperCase())
                .param("nombre", req.nombre().trim())
                .param("procedimientoRelacionado", blankToNull(req.procedimientoRelacionado()))
                .param("cuerpoPlantilla", req.cuerpoPlantilla().trim())
                .param("riesgosDefault", req.riesgosDefault().trim())
                .param("beneficiosDefault", blankToNull(req.beneficiosDefault()))
                .param("alternativasDefault", blankToNull(req.alternativasDefault()))
                .param("cuidadosDefault", blankToNull(req.cuidadosDefault()))
                .param("requiereTestigos", req.requiereTestigos() == null || req.requiereTestigos())
                .update();
        if (rows == 0) throw new NoSuchElementException("Plantilla de consentimiento no encontrada");
        return obtenerPlantillaConsentimiento(id);
    }

    public void cambiarEstadoPlantillaConsentimiento(UUID id, boolean activo) {
        int rows = jdbc.sql("UPDATE catalogo_plantillas_consentimiento SET activo = :activo WHERE id = :id")
                .param("id", id).param("activo", activo).update();
        if (rows == 0) throw new NoSuchElementException("Plantilla de consentimiento no encontrada");
    }

    private PlantillaConsentimientoDto obtenerPlantillaConsentimiento(UUID id) {
        return jdbc.sql("""
                SELECT id, codigo, nombre, procedimiento_relacionado, cuerpo_plantilla,
                       riesgos_default, beneficios_default, alternativas_default,
                       cuidados_default, requiere_testigos, activo
                FROM catalogo_plantillas_consentimiento WHERE id = :id
                """)
                .param("id", id)
                .query((rs, rowNum) -> new PlantillaConsentimientoDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nombre"),
                        rs.getString("procedimiento_relacionado"),
                        rs.getString("cuerpo_plantilla"),
                        rs.getString("riesgos_default"),
                        rs.getString("beneficios_default"),
                        rs.getString("alternativas_default"),
                        rs.getString("cuidados_default"),
                        rs.getBoolean("requiere_testigos"),
                        rs.getBoolean("activo")
                ))
                .single();
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
