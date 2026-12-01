package com.muluctech.consultorio.security;

import java.util.UUID;

public record AuthenticatedUser(
        UUID usuarioId,
        UUID personalId,
        String username,
        String nombreCompleto,
        String rol,
        String especialidad
) {}
