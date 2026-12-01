package com.muluctech.consultorio.integrations;

import jakarta.validation.constraints.NotBlank;

import java.time.OffsetDateTime;
import java.util.UUID;

public final class GoogleCalendarDtos {

    private GoogleCalendarDtos() {}

    public record GoogleCalendarConfigDto(
            boolean habilitado,
            String googleClientId,
            boolean clientSecretConfigurado,
            boolean conectado,
            String googleEmail,
            String calendarId,
            String calendarNombre,
            String zonaHoraria,
            boolean enviarInvitacionPaciente,
            String redirectUri,
            OffsetDateTime conectadoEn,
            String ultimoError
    ) {}

    public record SaveGoogleCalendarConfigRequest(
            boolean habilitado,
            String googleClientId,
            String googleClientSecret,
            @NotBlank String calendarId,
            String calendarNombre,
            @NotBlank String zonaHoraria,
            boolean enviarInvitacionPaciente
    ) {}

    public record GoogleCalendarConfigRow(
            boolean habilitado,
            String googleClientId,
            String googleClientSecret,
            String googleEmail,
            String calendarId,
            String calendarNombre,
            String zonaHoraria,
            boolean enviarInvitacionPaciente,
            String accessToken,
            String refreshToken,
            OffsetDateTime tokenExpiraEn,
            OffsetDateTime conectadoEn,
            String ultimoError
    ) {}

    public record GoogleCalendarItemDto(
            String id,
            String summary,
            boolean primary,
            String timeZone
    ) {}

    public record GoogleSyncResultDto(
            String status,
            String eventId,
            String eventLink,
            String error
    ) {}

    public record CitaSyncInfoRow(
            UUID citaId,
            OffsetDateTime fechaHoraInicio,
            OffsetDateTime fechaHoraFin,
            String motivo,
            String consultorioSala,
            String notas,
            String googleEventId,
            String numeroExpediente,
            String pacienteNombre,
            String pacienteTelefono,
            String pacienteEmail,
            String odontologoNombre,
            String odontologoEmail,
            String especialidad
    ) {}
}
