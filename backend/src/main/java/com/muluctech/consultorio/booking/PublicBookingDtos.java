package com.muluctech.consultorio.booking;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class PublicBookingDtos {

    private PublicBookingDtos() {}

    public record DiaHorarioDto(
            @NotBlank String dia,
            @NotBlank String etiqueta,
            boolean activo,
            @NotBlank String horaInicio,
            @NotBlank String horaFin,
            String descansoInicio,
            String descansoFin
    ) {}

    public record AgendaPublicaConfigDto(
            boolean habilitada,
            int duracionCitaMin,
            int anticipacionMinHoras,
            int diasAnticipacionMax,
            boolean consultarGoogleFreebusy,
            String consultorioDefault,
            String zonaHoraria,
            String mensajeBienvenida,
            List<DiaHorarioDto> horarioSemanal
    ) {}

    public record SaveAgendaPublicaConfigRequest(
            boolean habilitada,
            @Min(15) @Max(180) int duracionCitaMin,
            @Min(0) @Max(168) int anticipacionMinHoras,
            @Min(1) @Max(180) int diasAnticipacionMax,
            boolean consultarGoogleFreebusy,
            @NotBlank String consultorioDefault,
            @NotBlank String zonaHoraria,
            @NotBlank String mensajeBienvenida,
            @NotEmpty @Valid List<DiaHorarioDto> horarioSemanal
    ) {}

    public record PublicDoctorDto(
            UUID id,
            String nombreCompleto,
            String especialidad
    ) {}

    public record PublicMotivoDto(
            UUID id,
            String nombre,
            String categoria,
            int duracionEstimadaMin
    ) {}

    public record PublicAgendaInfoDto(
            boolean habilitada,
            String mensajeBienvenida,
            int duracionCitaMin,
            int anticipacionMinHoras,
            int diasAnticipacionMax,
            String zonaHoraria,
            boolean googleCalendarActivo,
            List<DiaHorarioDto> horarioSemanal,
            List<PublicDoctorDto> odontologos,
            List<PublicMotivoDto> motivos
    ) {}

    public record SlotDisponibleDto(
            String inicioIso,
            String finIso,
            String horaEtiqueta,
            UUID odontologoId,
            String odontologoNombre
    ) {}

    public record DisponibilidadDiaDto(
            LocalDate fecha,
            boolean diaActivo,
            boolean fuenteGoogleActiva,
            List<SlotDisponibleDto> slots
    ) {}

    public record CrearCitaPublicaRequest(
            @NotBlank String nombre,
            @NotBlank String apellidos,
            @NotBlank String telefono,
            @Email String email,
            @NotNull LocalDate fechaNacimiento,
            UUID odontologoId,
            @NotNull OffsetDateTime fechaHoraInicio,
            @NotBlank String motivo,
            String alergias,
            String notas,
            // Campo honeypot invisible anti-bots (debe llegar vacío)
            String website
    ) {}

    public record CitaPublicaConfirmadaDto(
            UUID citaId,
            String numeroExpediente,
            boolean pacienteNuevo,
            String pacienteNombre,
            String odontologoNombre,
            String consultorioSala,
            OffsetDateTime fechaHoraInicio,
            OffsetDateTime fechaHoraFin,
            String motivo,
            String googleSyncStatus,
            String googleEventLink
    ) {}

    public record CitaOcupadaRow(
            UUID odontologoId,
            OffsetDateTime inicio,
            OffsetDateTime fin
    ) {}

    public record PacienteMatchRow(
            UUID id,
            String numeroExpediente,
            String nombreCompleto
    ) {}
}
