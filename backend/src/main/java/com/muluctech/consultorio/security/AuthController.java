package com.muluctech.consultorio.security;

import com.muluctech.consultorio.security.AuthDtos.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req, HttpServletRequest request) {
        return authService.login(req, extractIp(request), extractUserAgent(request));
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest req, HttpServletRequest request) {
        return authService.refresh(req, extractIp(request), extractUserAgent(request));
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestBody(required = false) LogoutRequest req,
                       @AuthenticationPrincipal AuthenticatedUser user,
                       HttpServletRequest request) {
        authService.logout(req, user, extractIp(request), extractUserAgent(request));
    }

    @GetMapping("/me")
    public UserProfileDto me(@AuthenticationPrincipal AuthenticatedUser user) {
        return authService.me(user);
    }

    @PostMapping("/change-password")
    public Map<String, String> changePassword(@AuthenticationPrincipal AuthenticatedUser user,
                                              @Valid @RequestBody ChangePasswordRequest req,
                                              HttpServletRequest request) {
        authService.changePassword(user, req, extractIp(request), extractUserAgent(request));
        return Map.of("message", "Contraseña actualizada correctamente.");
    }

    @GetMapping("/usuarios")
    public List<StaffUserAdminDto> listStaffUsers() {
        return authService.listarPersonalConCuentas();
    }

    @PostMapping("/usuarios")
    @ResponseStatus(HttpStatus.CREATED)
    public UserProfileDto createStaffUser(@AuthenticationPrincipal AuthenticatedUser admin,
                                          @Valid @RequestBody CreateStaffUserRequest req,
                                          HttpServletRequest request) {
        return authService.createStaffUser(req, admin, extractIp(request), extractUserAgent(request));
    }

    @PutMapping("/usuarios/{usuarioId}")
    public StaffUserAdminDto updateStaffUser(@PathVariable java.util.UUID usuarioId,
                                             @AuthenticationPrincipal AuthenticatedUser admin,
                                             @Valid @RequestBody UpdateStaffUserRequest req,
                                             HttpServletRequest request) {
        return authService.updateStaffUser(usuarioId, req, admin, extractIp(request), extractUserAgent(request));
    }

    @GetMapping("/auditoria")
    public List<AuditLogDto> auditoria() {
        return authService.listarAuditoriaReciente();
    }

    private static String extractIp(HttpServletRequest req) {
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }

    private static String extractUserAgent(HttpServletRequest req) {
        String ua = req.getHeader("User-Agent");
        return ua != null ? ua.substring(0, Math.min(ua.length(), 250)) : null;
    }
}
