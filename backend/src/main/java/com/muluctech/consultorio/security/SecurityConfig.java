package com.muluctech.consultorio.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtFilter;
    private final ObjectMapper objectMapper;

    @Value("${app.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}")
    private String allowedOriginsCsv;

    public SecurityConfig(JwtAuthenticationFilter jwtFilter, ObjectMapper objectMapper) {
        this.jwtFilter = jwtFilter;
        this.objectMapper = objectMapper;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(10);
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOriginsCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, authEx) ->
                                writeJsonError(res, HttpStatus.UNAUTHORIZED, "Sesión requerida. Inicia sesión para continuar."))
                        .accessDeniedHandler((req, res, deniedEx) ->
                                writeJsonError(res, HttpStatus.FORBIDDEN, "No tienes permisos suficientes para realizar esta acción."))
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/health").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/integraciones/google-calendar/callback").permitAll()
                        .requestMatchers("/api/publico/agenda/**").permitAll()
                        .requestMatchers("/api/auth/login", "/api/auth/refresh", "/api/auth/logout").permitAll()
                        // Gestión de cuentas, auditoría e integraciones exclusivas para administradores
                        .requestMatchers("/api/auth/usuarios", "/api/auth/usuarios/**", "/api/auth/auditoria").hasRole("ADMINISTRADOR")
                        .requestMatchers("/api/integraciones/google-calendar/**").hasRole("ADMINISTRADOR")
                        .requestMatchers("/api/integraciones/whatsapp/**").hasRole("ADMINISTRADOR")
                        .requestMatchers("/api/integraciones/agenda-publica/**").hasRole("ADMINISTRADOR")
                        // Catálogos: lectura para todos los autenticados; escritura para odontólogos, especialistas y administradores
                        .requestMatchers(HttpMethod.GET, "/api/catalogos/**").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/catalogos/**").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PUT, "/api/catalogos/**").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/catalogos/**").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        // Acciones clínicas exclusivas de odontólogos, especialistas y administradores
                        .requestMatchers(HttpMethod.PUT, "/api/pacientes/*/historial").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PUT, "/api/pacientes/*/odontograma").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.POST, "/api/pacientes/*/consultas").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PUT, "/api/consultas/*").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.POST, "/api/pacientes/*/recetas").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.POST, "/api/pacientes/*/consentimientos").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/consentimientos/*/estado").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.POST, "/api/pacientes/*/planes").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/plan-items/*/estado").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PUT, "/api/configuracion/clinica").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        .requestMatchers(HttpMethod.PUT, "/api/configuracion/plantilla-receta").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        // Pagos: exclusivo Administrador, Asistente y Recepcionista (doctores no acceden a caja)
                        .requestMatchers(HttpMethod.POST, "/api/pagos").hasAnyRole("ADMINISTRADOR", "ASISTENTE", "RECEPCIONISTA")
                        // Reportes y estadísticas: Finanzas exclusivo Administrador; Clínicos/Epidemiología para Admin, Odontólogo y Especialista
                        .requestMatchers(HttpMethod.GET, "/api/reportes/finanzas").hasRole("ADMINISTRADOR")
                        .requestMatchers(HttpMethod.GET, "/api/reportes/**").hasAnyRole("ODONTOLOGO", "ESPECIALISTA", "ADMINISTRADOR")
                        // El resto de la API requiere autenticación válida
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll()
                )
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    private void writeJsonError(HttpServletResponse response, HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(response.getWriter(), Map.of(
                "timestamp", OffsetDateTime.now().toString(),
                "status", status.value(),
                "error", status.getReasonPhrase(),
                "message", message
        ));
    }
}
