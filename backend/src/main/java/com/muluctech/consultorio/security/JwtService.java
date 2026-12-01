package com.muluctech.consultorio.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;

@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long accessTokenMinutes;

    public JwtService(
            @Value("${app.security.jwt-secret}") String secret,
            @Value("${app.security.access-token-minutes:480}") long accessTokenMinutes) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException("app.security.jwt-secret debe tener al menos 32 bytes");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.accessTokenMinutes = accessTokenMinutes;
    }

    public long getAccessTokenSeconds() {
        return accessTokenMinutes * 60L;
    }

    public String generateAccessToken(AuthDtos.UserProfileDto user) {
        Instant now = Instant.now();
        Instant exp = now.plusSeconds(getAccessTokenSeconds());

        return Jwts.builder()
                .subject(user.usuarioId().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(exp))
                .claim("personalId", user.personalId().toString())
                .claim("username", user.username())
                .claim("nombreCompleto", user.nombre() + " " + user.apellidos())
                .claim("rol", user.rol())
                .claim("especialidad", user.especialidad() != null ? user.especialidad() : "")
                .signWith(signingKey)
                .compact();
    }

    public Optional<AuthenticatedUser> parseToken(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(signingKey)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            UUID usuarioId = UUID.fromString(claims.getSubject());
            UUID personalId = UUID.fromString(claims.get("personalId", String.class));
            String username = claims.get("username", String.class);
            String nombreCompleto = claims.get("nombreCompleto", String.class);
            String rol = claims.get("rol", String.class);
            String especialidad = claims.get("especialidad", String.class);

            return Optional.of(new AuthenticatedUser(
                    usuarioId, personalId, username, nombreCompleto, rol, especialidad
            ));
        } catch (JwtException | IllegalArgumentException ex) {
            return Optional.empty();
        }
    }
}
