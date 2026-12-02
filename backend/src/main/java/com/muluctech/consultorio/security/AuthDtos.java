package com.muluctech.consultorio.security;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank(message = "Ingresa tu usuario o correo electrónico") String identificador,
            @NotBlank(message = "Ingresa tu contraseña") String password
    ) {}

    public record RefreshRequest(
            @NotBlank String refreshToken
    ) {}

    public record LogoutRequest(
            String refreshToken
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String passwordActual,
            @NotBlank @Size(min = 8, message = "La nueva contraseña debe tener al menos 8 caracteres") String passwordNueva
    ) {}

    public record CreateStaffUserRequest(
            @NotBlank String nombre,
            @NotBlank String apellidos,
            @NotBlank String rol,
            String especialidad,
            String cedulaProfesional,
            String institucionEducativa,
            String profesion,
            LocalDate fechaExpedicionCedula,
            String telefono,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 3, max = 80) String username,
            @NotBlank @Size(min = 8, message = "La contraseña inicial debe tener al menos 8 caracteres") String password
    ) {}

    public record UpdateStaffUserRequest(
            @NotBlank String nombre,
            @NotBlank String apellidos,
            @NotBlank String rol,
            String especialidad,
            String cedulaProfesional,
            String institucionEducativa,
            String profesion,
            LocalDate fechaExpedicionCedula,
            String telefono,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 3, max = 80) String username,
            boolean activo,
            String nuevaPassword,
            boolean desbloquearCuenta
    ) {}

    public record StaffUserAdminDto(
            UUID usuarioId,
            UUID personalId,
            String username,
            String nombre,
            String apellidos,
            String rol,
            String especialidad,
            String cedulaProfesional,
            String institucionEducativa,
            String profesion,
            LocalDate fechaExpedicionCedula,
            String telefono,
            String email,
            boolean activo,
            OffsetDateTime bloqueadoHasta,
            OffsetDateTime ultimoAcceso
    ) {}

    public record UserProfileDto(
            UUID usuarioId,
            UUID personalId,
            String username,
            String email,
            String nombre,
            String apellidos,
            String rol,
            String especialidad,
            String cedulaProfesional,
            String institucionEducativa,
            String profesion,
            LocalDate fechaExpedicionCedula,
            boolean debeCambiarPassword,
            OffsetDateTime ultimoAcceso
    ) {}

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresInSeconds,
            UserProfileDto user
    ) {}

    public record UsuarioSistemaRow(
            UUID usuarioId,
            UUID personalId,
            String username,
            String passwordHash,
            boolean usuarioActivo,
            boolean personalActivo,
            boolean debeCambiarPassword,
            int intentosFallidos,
            OffsetDateTime bloqueadoHasta,
            OffsetDateTime ultimoAcceso,
            String nombre,
            String apellidos,
            String rol,
            String especialidad,
            String cedulaProfesional,
            String institucionEducativa,
            String profesion,
            LocalDate fechaExpedicionCedula,
            String email
    ) {}

    public record AuditLogDto(
            UUID id,
            String identificadorIntentado,
            String evento,
            String ipAddress,
            String detalle,
            OffsetDateTime creadoEn
    ) {}
}
