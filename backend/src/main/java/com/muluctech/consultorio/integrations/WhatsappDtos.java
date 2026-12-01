package com.muluctech.consultorio.integrations;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.time.OffsetDateTime;
import java.util.UUID;

public final class WhatsappDtos {

    private WhatsappDtos() {}

    public record WhatsappConfigDto(
            boolean habilitado,
            String phoneNumberId,
            boolean accessTokenConfigurado,
            String apiVersion,
            String nombrePlantilla,
            String idiomaPlantilla,
            boolean usarPlantillaHolaMundo,
            int horasAnticipacion,
            boolean enviarAlAgendar,
            String codigoPaisDefault,
            String zonaHoraria,
            String ultimoError
    ) {}

    public record SaveWhatsappConfigRequest(
            boolean habilitado,
            String phoneNumberId,
            String accessToken,
            @NotBlank String apiVersion,
            @NotBlank String nombrePlantilla,
            @NotBlank String idiomaPlantilla,
            boolean usarPlantillaHolaMundo,
            @Min(1) @Max(168) int horasAnticipacion,
            boolean enviarAlAgendar,
            @NotBlank String codigoPaisDefault,
            @NotBlank String zonaHoraria
    ) {}

    public record WhatsappConfigRow(
            boolean habilitado,
            String phoneNumberId,
            String accessToken,
            String apiVersion,
            String nombrePlantilla,
            String idiomaPlantilla,
            boolean usarPlantillaHolaMundo,
            int horasAnticipacion,
            boolean enviarAlAgendar,
            String codigoPaisDefault,
            String zonaHoraria,
            String ultimoError
    ) {}

    public record TestWhatsappRequest(
            @NotBlank String telefonoDestino
    ) {}

    public record WhatsappSendResultDto(
            boolean ok,
            String messageId,
            String telefonoDestino,
            String error
    ) {}

    public record WhatsappLogDto(
            UUID id,
            UUID citaId,
            UUID pacienteId,
            String pacienteNombre,
            String telefonoDestino,
            String tipo,
            String estado,
            String whatsappMessageId,
            String detalleError,
            OffsetDateTime enviadoEn
    ) {}

    public record CitaWhatsappInfoRow(
            UUID citaId,
            UUID pacienteId,
            String pacienteNombre,
            String pacienteTelefono,
            String odontologoNombre,
            String consultorioSala,
            String motivo,
            OffsetDateTime fechaHoraInicio,
            boolean recordatorioEnviado
    ) {}
}
