package com.muluctech.consultorio.security;

import com.muluctech.consultorio.security.AuthDtos.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private final AuthRepository repo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${app.security.refresh-token-days:7}")
    private long refreshTokenDays;

    @Value("${app.security.max-failed-attempts:5}")
    private int maxFailedAttempts;

    @Value("${app.security.lockout-minutes:15}")
    private long lockoutMinutes;

    public AuthService(AuthRepository repo, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.repo = repo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public AuthResponse login(LoginRequest req, String ip, String userAgent) {
        String ident = req.identificador().trim();
        UsuarioSistemaRow row = repo.buscarPorIdentificador(ident).orElse(null);

        if (row == null) {
            repo.registrarAuditoria(null, ident, "LOGIN_FALLIDO", ip, userAgent, "Usuario no encontrado");
            throw new AuthException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas. Verifica tu usuario y contraseña.");
        }

        if (!row.usuarioActivo() || !row.personalActivo()) {
            repo.registrarAuditoria(row.usuarioId(), ident, "LOGIN_FALLIDO", ip, userAgent, "Cuenta inactiva");
            throw new AuthException(HttpStatus.FORBIDDEN, "Esta cuenta se encuentra desactivada. Contacta al administrador.");
        }

        if (row.bloqueadoHasta() != null && row.bloqueadoHasta().isAfter(OffsetDateTime.now())) {
            repo.registrarAuditoria(row.usuarioId(), ident, "CUENTA_BLOQUEADA", ip, userAgent, "Intento durante bloqueo temporal");
            throw new AuthException(
                    HttpStatus.LOCKED,
                    "Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intenta nuevamente en unos minutos."
            );
        }

        if (!passwordEncoder.matches(req.password(), row.passwordHash())) {
            int intentos = row.intentosFallidos() + 1;
            OffsetDateTime bloqueadoHasta = intentos >= maxFailedAttempts
                    ? OffsetDateTime.now().plusMinutes(lockoutMinutes)
                    : null;
            repo.registrarIntentoFallido(row.usuarioId(), intentos, bloqueadoHasta);
            String evento = bloqueadoHasta != null ? "CUENTA_BLOQUEADA" : "LOGIN_FALLIDO";
            repo.registrarAuditoria(row.usuarioId(), ident, evento, ip, userAgent, "Contraseña incorrecta (" + intentos + ")");

            if (bloqueadoHasta != null) {
                throw new AuthException(
                        HttpStatus.LOCKED,
                        "Demasiados intentos fallidos. La cuenta se ha bloqueado por " + lockoutMinutes + " minutos."
                );
            }
            throw new AuthException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas. Verifica tu usuario y contraseña.");
        }

        repo.registrarLoginExitoso(row.usuarioId());
        UserProfileDto profile = toProfile(row, OffsetDateTime.now());
        String accessToken = jwtService.generateAccessToken(profile);
        String refreshToken = generateOpaqueToken();
        repo.guardarRefreshToken(
                row.usuarioId(),
                sha256Hex(refreshToken),
                ip,
                userAgent,
                OffsetDateTime.now().plusDays(refreshTokenDays)
        );
        repo.registrarAuditoria(row.usuarioId(), ident, "LOGIN_EXITOSO", ip, userAgent, "Rol: " + row.rol());

        return new AuthResponse(accessToken, refreshToken, "Bearer", jwtService.getAccessTokenSeconds(), profile);
    }

    public AuthResponse refresh(RefreshRequest req, String ip, String userAgent) {
        String tokenHash = sha256Hex(req.refreshToken().trim());
        UUID usuarioId = repo.buscarUsuarioPorRefreshTokenValido(tokenHash)
                .orElseThrow(() -> new AuthException(HttpStatus.UNAUTHORIZED, "Sesión expirada. Vuelve a iniciar sesión."));

        UsuarioSistemaRow row = repo.buscarPorUsuarioId(usuarioId)
                .filter(u -> u.usuarioActivo() && u.personalActivo())
                .orElseThrow(() -> new AuthException(HttpStatus.UNAUTHORIZED, "Cuenta inactiva o inexistente."));

        // Rotación del refresh token
        repo.revocarRefreshToken(tokenHash);
        String newRefreshToken = generateOpaqueToken();
        repo.guardarRefreshToken(
                usuarioId,
                sha256Hex(newRefreshToken),
                ip,
                userAgent,
                OffsetDateTime.now().plusDays(refreshTokenDays)
        );

        UserProfileDto profile = toProfile(row, row.ultimoAcceso());
        String newAccessToken = jwtService.generateAccessToken(profile);
        repo.registrarAuditoria(usuarioId, row.username(), "REFRESH_TOKEN", ip, userAgent, "Token renovado");

        return new AuthResponse(newAccessToken, newRefreshToken, "Bearer", jwtService.getAccessTokenSeconds(), profile);
    }

    public void logout(LogoutRequest req, AuthenticatedUser user, String ip, String userAgent) {
        if (req != null && req.refreshToken() != null && !req.refreshToken().isBlank()) {
            repo.revocarRefreshToken(sha256Hex(req.refreshToken().trim()));
        }
        if (user != null) {
            repo.registrarAuditoria(user.usuarioId(), user.username(), "LOGOUT", ip, userAgent, "Cierre de sesión");
        }
    }

    public UserProfileDto me(AuthenticatedUser user) {
        UsuarioSistemaRow row = repo.buscarPorUsuarioId(user.usuarioId())
                .orElseThrow(() -> new AuthException(HttpStatus.UNAUTHORIZED, "Usuario no encontrado."));
        return toProfile(row, row.ultimoAcceso());
    }

    @Transactional
    public void changePassword(AuthenticatedUser user, ChangePasswordRequest req, String ip, String userAgent) {
        UsuarioSistemaRow row = repo.buscarPorUsuarioId(user.usuarioId())
                .orElseThrow(() -> new AuthException(HttpStatus.UNAUTHORIZED, "Usuario no encontrado."));

        if (!passwordEncoder.matches(req.passwordActual(), row.passwordHash())) {
            throw new AuthException(HttpStatus.BAD_REQUEST, "La contraseña actual no es correcta.");
        }

        String newHash = passwordEncoder.encode(req.passwordNueva());
        repo.actualizarPassword(user.usuarioId(), newHash);
        repo.revocarTodasLasSesionesUsuario(user.usuarioId());
        repo.registrarAuditoria(user.usuarioId(), row.username(), "CAMBIO_PASSWORD", ip, userAgent, "Contraseña actualizada");
    }

    @Transactional
    public UserProfileDto createStaffUser(CreateStaffUserRequest req, AuthenticatedUser admin, String ip, String userAgent) {
        UUID personalId = repo.insertarPersonal(req);
        String passwordHash = passwordEncoder.encode(req.password());
        UUID usuarioId = repo.insertarUsuarioSistema(personalId, req.username(), passwordHash);

        repo.registrarAuditoria(
                admin.usuarioId(),
                req.username(),
                "USUARIO_CREADO",
                ip,
                userAgent,
                "Creado por " + admin.username() + " con rol " + req.rol()
        );

        UsuarioSistemaRow row = repo.buscarPorUsuarioId(usuarioId)
                .orElseThrow(() -> new IllegalStateException("No se pudo recuperar el usuario recién creado"));
        return toProfile(row, null);
    }

    public List<StaffUserAdminDto> listarPersonalConCuentas() {
        return repo.listarPersonalConCuentas();
    }

    @Transactional
    public StaffUserAdminDto updateStaffUser(UUID usuarioId, UpdateStaffUserRequest req,
                                             AuthenticatedUser admin, String ip, String userAgent) {
        StaffUserAdminDto existing = repo.obtenerStaffUserPorUsuarioId(usuarioId)
                .orElseThrow(() -> new java.util.NoSuchElementException("Usuario de personal no encontrado"));

        if (usuarioId.equals(admin.usuarioId()) && !req.activo()) {
            throw new AuthException(HttpStatus.BAD_REQUEST, "No puedes desactivar tu propia cuenta de administrador.");
        }
        if (usuarioId.equals(admin.usuarioId()) && !"administrador".equalsIgnoreCase(req.rol())) {
            throw new AuthException(HttpStatus.BAD_REQUEST, "No puedes quitarte el rol de administrador a ti mismo.");
        }

        String nuevoHash = null;
        if (req.nuevaPassword() != null && !req.nuevaPassword().isBlank()) {
            if (req.nuevaPassword().trim().length() < 8) {
                throw new AuthException(HttpStatus.BAD_REQUEST, "La nueva contraseña debe tener al menos 8 caracteres.");
            }
            nuevoHash = passwordEncoder.encode(req.nuevaPassword().trim());
        }

        repo.actualizarPersonal(existing.personalId(), req);
        repo.actualizarUsuarioSistema(usuarioId, req.username(), req.activo(), nuevoHash, req.desbloquearCuenta());

        if (!req.activo() || nuevoHash != null) {
            repo.revocarTodasLasSesionesUsuario(usuarioId);
        }

        repo.registrarAuditoria(
                admin.usuarioId(),
                req.username(),
                "USUARIO_ACTUALIZADO",
                ip,
                userAgent,
                "Editado por " + admin.username() + " (rol=" + req.rol() + ", activo=" + req.activo() + ")"
        );

        return repo.obtenerStaffUserPorUsuarioId(usuarioId)
                .orElseThrow(() -> new IllegalStateException("No se pudo recuperar el usuario actualizado"));
    }

    public List<AuditLogDto> listarAuditoriaReciente() {
        return repo.listarAuditoriaReciente(50);
    }

    private UserProfileDto toProfile(UsuarioSistemaRow row, OffsetDateTime ultimoAcceso) {
        return new UserProfileDto(
                row.usuarioId(),
                row.personalId(),
                row.username(),
                row.email(),
                row.nombre(),
                row.apellidos(),
                row.rol(),
                row.especialidad(),
                row.cedulaProfesional(),
                row.institucionEducativa(),
                row.profesion(),
                row.fechaExpedicionCedula(),
                row.debeCambiarPassword(),
                ultimoAcceso
        );
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
