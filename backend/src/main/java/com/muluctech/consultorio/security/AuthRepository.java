package com.muluctech.consultorio.security;

import com.muluctech.consultorio.security.AuthDtos.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class AuthRepository {

    private final JdbcClient jdbc;

    public AuthRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<UsuarioSistemaRow> buscarPorIdentificador(String identificador) {
        String normalized = identificador.trim().toLowerCase();
        return jdbc.sql("""
                SELECT
                    u.id AS usuario_id,
                    u.personal_id,
                    u.username,
                    u.password_hash,
                    u.activo AS usuario_activo,
                    p.activo AS personal_activo,
                    u.debe_cambiar_password,
                    u.intentos_fallidos,
                    u.bloqueado_hasta,
                    u.ultimo_acceso,
                    p.nombre,
                    p.apellidos,
                    p.rol::TEXT AS rol,
                    p.especialidad,
                    p.cedula_profesional,
                    p.institucion_educativa,
                    p.profesion,
                    p.fecha_expedicion_cedula,
                    p.email
                FROM usuarios_sistema u
                JOIN personal p ON p.id = u.personal_id
                WHERE LOWER(u.username) = :ident OR LOWER(p.email) = :ident
                """)
                .param("ident", normalized)
                .query(this::mapUsuarioRow)
                .optional();
    }

    public Optional<UsuarioSistemaRow> buscarPorUsuarioId(UUID usuarioId) {
        return jdbc.sql("""
                SELECT
                    u.id AS usuario_id,
                    u.personal_id,
                    u.username,
                    u.password_hash,
                    u.activo AS usuario_activo,
                    p.activo AS personal_activo,
                    u.debe_cambiar_password,
                    u.intentos_fallidos,
                    u.bloqueado_hasta,
                    u.ultimo_acceso,
                    p.nombre,
                    p.apellidos,
                    p.rol::TEXT AS rol,
                    p.especialidad,
                    p.cedula_profesional,
                    p.institucion_educativa,
                    p.profesion,
                    p.fecha_expedicion_cedula,
                    p.email
                FROM usuarios_sistema u
                JOIN personal p ON p.id = u.personal_id
                WHERE u.id = :usuarioId
                """)
                .param("usuarioId", usuarioId)
                .query(this::mapUsuarioRow)
                .optional();
    }

    public void registrarIntentoFallido(UUID usuarioId, int nuevosIntentos, OffsetDateTime bloqueadoHasta) {
        jdbc.sql("""
                UPDATE usuarios_sistema
                SET intentos_fallidos = :intentos,
                    bloqueado_hasta = :bloqueadoHasta
                WHERE id = :usuarioId
                """)
                .param("usuarioId", usuarioId)
                .param("intentos", nuevosIntentos)
                .param("bloqueadoHasta", bloqueadoHasta)
                .update();
    }

    public void registrarLoginExitoso(UUID usuarioId) {
        jdbc.sql("""
                UPDATE usuarios_sistema
                SET intentos_fallidos = 0,
                    bloqueado_hasta = NULL,
                    ultimo_acceso = NOW()
                WHERE id = :usuarioId
                """)
                .param("usuarioId", usuarioId)
                .update();
    }

    public void actualizarPassword(UUID usuarioId, String passwordHash) {
        jdbc.sql("""
                UPDATE usuarios_sistema
                SET password_hash = :hash,
                    debe_cambiar_password = FALSE
                WHERE id = :usuarioId
                """)
                .param("usuarioId", usuarioId)
                .param("hash", passwordHash)
                .update();
    }

    public void guardarRefreshToken(UUID usuarioId, String tokenHash, String ip, String userAgent, OffsetDateTime expiraEn) {
        jdbc.sql("""
                INSERT INTO sesiones_refresh_token (usuario_id, token_hash, ip_address, user_agent, expira_en)
                VALUES (:usuarioId, :tokenHash, :ip, :userAgent, :expiraEn)
                """)
                .param("usuarioId", usuarioId)
                .param("tokenHash", tokenHash)
                .param("ip", ip)
                .param("userAgent", userAgent)
                .param("expiraEn", expiraEn)
                .update();
    }

    public Optional<UUID> buscarUsuarioPorRefreshTokenValido(String tokenHash) {
        return jdbc.sql("""
                SELECT usuario_id
                FROM sesiones_refresh_token
                WHERE token_hash = :tokenHash
                  AND revocado = FALSE
                  AND expira_en > NOW()
                """)
                .param("tokenHash", tokenHash)
                .query(UUID.class)
                .optional();
    }

    public void revocarRefreshToken(String tokenHash) {
        jdbc.sql("UPDATE sesiones_refresh_token SET revocado = TRUE WHERE token_hash = :tokenHash")
                .param("tokenHash", tokenHash)
                .update();
    }

    public void revocarTodasLasSesionesUsuario(UUID usuarioId) {
        jdbc.sql("UPDATE sesiones_refresh_token SET revocado = TRUE WHERE usuario_id = :usuarioId AND revocado = FALSE")
                .param("usuarioId", usuarioId)
                .update();
    }

    public void registrarAuditoria(UUID usuarioId, String identificador, String evento, String ip, String userAgent, String detalle) {
        jdbc.sql("""
                INSERT INTO auditoria_accesos (usuario_id, identificador_intentado, evento, ip_address, user_agent, detalle)
                VALUES (:usuarioId, :identificador, :evento, :ip, :userAgent, :detalle)
                """)
                .param("usuarioId", usuarioId)
                .param("identificador", identificador)
                .param("evento", evento)
                .param("ip", ip)
                .param("userAgent", userAgent)
                .param("detalle", detalle)
                .update();
    }

    public List<AuditLogDto> listarAuditoriaReciente(int limite) {
        return jdbc.sql("""
                SELECT id, identificador_intentado, evento, ip_address, detalle, creado_en
                FROM auditoria_accesos
                ORDER BY creado_en DESC
                LIMIT :limite
                """)
                .param("limite", limite)
                .query((rs, rowNum) -> new AuditLogDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("identificador_intentado"),
                        rs.getString("evento"),
                        rs.getString("ip_address"),
                        rs.getString("detalle"),
                        rs.getObject("creado_en", OffsetDateTime.class)
                ))
                .list();
    }

    public UUID insertarPersonal(CreateStaffUserRequest req) {
        return jdbc.sql("""
                INSERT INTO personal (
                    nombre, apellidos, rol, especialidad, cedula_profesional,
                    institucion_educativa, profesion, fecha_expedicion_cedula, telefono, email
                )
                VALUES (
                    :nombre, :apellidos, CAST(:rol AS rol_personal), :especialidad, :cedula,
                    :institucionEducativa, :profesion, :fechaExpedicionCedula, :telefono, :email
                )
                RETURNING id
                """)
                .param("nombre", req.nombre().trim())
                .param("apellidos", req.apellidos().trim())
                .param("rol", req.rol().trim().toLowerCase())
                .param("especialidad", blankToNull(req.especialidad()))
                .param("cedula", blankToNull(req.cedulaProfesional()))
                .param("institucionEducativa", blankToNull(req.institucionEducativa()))
                .param("profesion", blankToNull(req.profesion()))
                .param("fechaExpedicionCedula", req.fechaExpedicionCedula())
                .param("telefono", blankToNull(req.telefono()))
                .param("email", req.email().trim().toLowerCase())
                .query(UUID.class)
                .single();
    }

    public UUID insertarUsuarioSistema(UUID personalId, String username, String passwordHash) {
        return jdbc.sql("""
                INSERT INTO usuarios_sistema (personal_id, username, password_hash, activo, debe_cambiar_password)
                VALUES (:personalId, :username, :passwordHash, TRUE, FALSE)
                RETURNING id
                """)
                .param("personalId", personalId)
                .param("username", username.trim().toLowerCase())
                .param("passwordHash", passwordHash)
                .query(UUID.class)
                .single();
    }

    public List<StaffUserAdminDto> listarPersonalConCuentas() {
        return jdbc.sql("""
                SELECT
                    u.id AS usuario_id,
                    p.id AS personal_id,
                    u.username,
                    p.nombre,
                    p.apellidos,
                    p.rol::TEXT AS rol,
                    p.especialidad,
                    p.cedula_profesional,
                    p.institucion_educativa,
                    p.profesion,
                    p.fecha_expedicion_cedula,
                    p.telefono,
                    p.email,
                    (p.activo AND u.activo) AS activo,
                    u.bloqueado_hasta,
                    u.ultimo_acceso
                FROM usuarios_sistema u
                JOIN personal p ON p.id = u.personal_id
                ORDER BY (p.activo AND u.activo) DESC, p.rol, p.apellidos, p.nombre
                """)
                .query((rs, rowNum) -> {
                    java.sql.Date fec = rs.getDate("fecha_expedicion_cedula");
                    return new StaffUserAdminDto(
                            rs.getObject("usuario_id", UUID.class),
                            rs.getObject("personal_id", UUID.class),
                            rs.getString("username"),
                            rs.getString("nombre"),
                            rs.getString("apellidos"),
                            rs.getString("rol"),
                            rs.getString("especialidad"),
                            rs.getString("cedula_profesional"),
                            rs.getString("institucion_educativa"),
                            rs.getString("profesion"),
                            fec != null ? fec.toLocalDate() : null,
                            rs.getString("telefono"),
                            rs.getString("email"),
                            rs.getBoolean("activo"),
                            rs.getObject("bloqueado_hasta", OffsetDateTime.class),
                            rs.getObject("ultimo_acceso", OffsetDateTime.class)
                    );
                })
                .list();
    }

    public Optional<StaffUserAdminDto> obtenerStaffUserPorUsuarioId(UUID usuarioId) {
        return jdbc.sql("""
                SELECT
                    u.id AS usuario_id,
                    p.id AS personal_id,
                    u.username,
                    p.nombre,
                    p.apellidos,
                    p.rol::TEXT AS rol,
                    p.especialidad,
                    p.cedula_profesional,
                    p.institucion_educativa,
                    p.profesion,
                    p.fecha_expedicion_cedula,
                    p.telefono,
                    p.email,
                    (p.activo AND u.activo) AS activo,
                    u.bloqueado_hasta,
                    u.ultimo_acceso
                FROM usuarios_sistema u
                JOIN personal p ON p.id = u.personal_id
                WHERE u.id = :usuarioId
                """)
                .param("usuarioId", usuarioId)
                .query((rs, rowNum) -> {
                    java.sql.Date fec = rs.getDate("fecha_expedicion_cedula");
                    return new StaffUserAdminDto(
                            rs.getObject("usuario_id", UUID.class),
                            rs.getObject("personal_id", UUID.class),
                            rs.getString("username"),
                            rs.getString("nombre"),
                            rs.getString("apellidos"),
                            rs.getString("rol"),
                            rs.getString("especialidad"),
                            rs.getString("cedula_profesional"),
                            rs.getString("institucion_educativa"),
                            rs.getString("profesion"),
                            fec != null ? fec.toLocalDate() : null,
                            rs.getString("telefono"),
                            rs.getString("email"),
                            rs.getBoolean("activo"),
                            rs.getObject("bloqueado_hasta", OffsetDateTime.class),
                            rs.getObject("ultimo_acceso", OffsetDateTime.class)
                    );
                })
                .optional();
    }

    public void actualizarPersonal(UUID personalId, UpdateStaffUserRequest req) {
        jdbc.sql("""
                UPDATE personal
                SET nombre = :nombre,
                    apellidos = :apellidos,
                    rol = CAST(:rol AS rol_personal),
                    especialidad = :especialidad,
                    cedula_profesional = :cedula,
                    institucion_educativa = :institucionEducativa,
                    profesion = :profesion,
                    fecha_expedicion_cedula = :fechaExpedicionCedula,
                    telefono = :telefono,
                    email = :email,
                    activo = :activo
                WHERE id = :personalId
                """)
                .param("personalId", personalId)
                .param("nombre", req.nombre().trim())
                .param("apellidos", req.apellidos().trim())
                .param("rol", req.rol().trim().toLowerCase())
                .param("especialidad", blankToNull(req.especialidad()))
                .param("cedula", blankToNull(req.cedulaProfesional()))
                .param("institucionEducativa", blankToNull(req.institucionEducativa()))
                .param("profesion", blankToNull(req.profesion()))
                .param("fechaExpedicionCedula", req.fechaExpedicionCedula())
                .param("telefono", blankToNull(req.telefono()))
                .param("email", req.email().trim().toLowerCase())
                .param("activo", req.activo())
                .update();
    }

    public void actualizarUsuarioSistema(UUID usuarioId, String username, boolean activo,
                                         String nuevoPasswordHash, boolean desbloquear) {
        jdbc.sql("""
                UPDATE usuarios_sistema
                SET username = :username,
                    activo = :activo,
                    password_hash = COALESCE(:nuevoPasswordHash, password_hash),
                    intentos_fallidos = CASE WHEN :desbloquear THEN 0 ELSE intentos_fallidos END,
                    bloqueado_hasta = CASE WHEN :desbloquear THEN NULL ELSE bloqueado_hasta END
                WHERE id = :usuarioId
                """)
                .param("usuarioId", usuarioId)
                .param("username", username.trim().toLowerCase())
                .param("activo", activo)
                .param("nuevoPasswordHash", nuevoPasswordHash)
                .param("desbloquear", desbloquear)
                .update();
    }

    private UsuarioSistemaRow mapUsuarioRow(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        java.sql.Date fec = rs.getDate("fecha_expedicion_cedula");
        return new UsuarioSistemaRow(
                rs.getObject("usuario_id", UUID.class),
                rs.getObject("personal_id", UUID.class),
                rs.getString("username"),
                rs.getString("password_hash"),
                rs.getBoolean("usuario_activo"),
                rs.getBoolean("personal_activo"),
                rs.getBoolean("debe_cambiar_password"),
                rs.getInt("intentos_fallidos"),
                rs.getObject("bloqueado_hasta", OffsetDateTime.class),
                rs.getObject("ultimo_acceso", OffsetDateTime.class),
                rs.getString("nombre"),
                rs.getString("apellidos"),
                rs.getString("rol"),
                rs.getString("especialidad"),
                rs.getString("cedula_profesional"),
                rs.getString("institucion_educativa"),
                rs.getString("profesion"),
                fec != null ? fec.toLocalDate() : null,
                rs.getString("email")
        );
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
