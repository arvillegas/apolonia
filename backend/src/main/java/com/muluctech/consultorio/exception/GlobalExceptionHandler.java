package com.muluctech.consultorio.exception;

import com.muluctech.consultorio.security.AuthException;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(AuthException.class)
    public ResponseEntity<Map<String, Object>> handleAuth(AuthException ex) {
        return build(ex.getStatus(), ex.getMessage());
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(NoSuchElementException ex) {
        return build(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleBadRequest(IllegalArgumentException ex) {
        return build(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String details = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .collect(Collectors.joining("; "));
        return build(HttpStatus.BAD_REQUEST, details);
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<Map<String, Object>> handleDataAccess(DataAccessException ex) {
        Throwable root = ex.getMostSpecificCause();
        if (root instanceof SQLException sqlEx) {
            String sqlState = sqlEx.getSQLState();
            if ("23P01".equals(sqlState)) {
                return build(
                        HttpStatus.CONFLICT,
                        "El odontólogo ya tiene una cita programada en ese horario. Selecciona otro horario o especialista."
                );
            }
            if ("23505".equals(sqlState)) {
                return build(
                        HttpStatus.CONFLICT,
                        "Ya existe un registro con ese dato único (expediente, documento o folio)."
                );
            }
            if ("23514".equals(sqlState)) {
                return build(
                        HttpStatus.BAD_REQUEST,
                        "Los datos no cumplen con las reglas de validación de la base de datos: " + sqlEx.getMessage()
                );
            }
            if ("23503".equals(sqlState)) {
                return build(
                        HttpStatus.BAD_REQUEST,
                        "Referencia inválida: verifica que el paciente, odontólogo o registro asociado exista."
                );
            }
        }
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Error de base de datos: " + root.getMessage());
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGeneral(Exception ex) {
        return build(HttpStatus.INTERNAL_SERVER_ERROR, ex.getMessage());
    }

    private ResponseEntity<Map<String, Object>> build(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of(
                "timestamp", OffsetDateTime.now().toString(),
                "status", status.value(),
                "error", status.getReasonPhrase(),
                "message", message != null ? message : "Error inesperado"
        ));
    }
}
