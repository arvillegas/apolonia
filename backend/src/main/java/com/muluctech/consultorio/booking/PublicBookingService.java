package com.muluctech.consultorio.booking;

import com.muluctech.consultorio.booking.PublicBookingDtos.*;
import com.muluctech.consultorio.dto.ClinicDtos.CrearAlergiaRequest;
import com.muluctech.consultorio.dto.ClinicDtos.CrearPacienteRequest;
import com.muluctech.consultorio.integrations.GoogleCalendarDtos.GoogleSyncResultDto;
import com.muluctech.consultorio.integrations.GoogleCalendarService;
import com.muluctech.consultorio.integrations.GoogleCalendarService.BusyInterval;
import com.muluctech.consultorio.integrations.WhatsappService;
import com.muluctech.consultorio.repository.ClinicRepository;
import org.springframework.stereotype.Service;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class PublicBookingService {

    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");
    private static final int MAX_BOOKINGS_PER_IP_PER_HOUR = 8;

    private final PublicBookingRepository bookingRepo;
    private final ClinicRepository clinicRepo;
    private final GoogleCalendarService googleCalendarService;
    private final WhatsappService whatsappService;
    private final Map<String, List<Instant>> ipRateBuckets = new ConcurrentHashMap<>();

    public PublicBookingService(PublicBookingRepository bookingRepo,
                                ClinicRepository clinicRepo,
                                GoogleCalendarService googleCalendarService,
                                WhatsappService whatsappService) {
        this.bookingRepo = bookingRepo;
        this.clinicRepo = clinicRepo;
        this.googleCalendarService = googleCalendarService;
        this.whatsappService = whatsappService;
    }

    public AgendaPublicaConfigDto obtenerConfigAdmin() {
        return bookingRepo.obtenerConfig();
    }

    public AgendaPublicaConfigDto guardarConfigAdmin(SaveAgendaPublicaConfigRequest req, UUID actualizadoPor) {
        validarHorarioSemanal(req.horarioSemanal());
        bookingRepo.guardarConfig(req, actualizadoPor);
        return bookingRepo.obtenerConfig();
    }

    public PublicAgendaInfoDto obtenerInfoPublica() {
        AgendaPublicaConfigDto cfg = bookingRepo.obtenerConfig();
        return new PublicAgendaInfoDto(
                cfg.habilitada(),
                cfg.mensajeBienvenida(),
                cfg.duracionCitaMin(),
                cfg.anticipacionMinHoras(),
                cfg.diasAnticipacionMax(),
                cfg.zonaHoraria(),
                cfg.consultarGoogleFreebusy() && googleCalendarService.estaConectadoYHabilitado(),
                cfg.horarioSemanal(),
                bookingRepo.listarOdontologosPublicos(),
                bookingRepo.listarMotivosPublicos()
        );
    }

    public DisponibilidadDiaDto obtenerDisponibilidadDia(LocalDate fecha, UUID odontologoId) {
        AgendaPublicaConfigDto cfg = bookingRepo.obtenerConfig();
        if (!cfg.habilitada()) {
            return new DisponibilidadDiaDto(fecha, false, false, List.of());
        }

        ZoneId zone = safeZone(cfg.zonaHoraria());
        LocalDate hoy = LocalDate.now(zone);
        if (fecha.isBefore(hoy) || fecha.isAfter(hoy.plusDays(cfg.diasAnticipacionMax()))) {
            return new DisponibilidadDiaDto(fecha, false, false, List.of());
        }

        String dayKey = fecha.getDayOfWeek().name();
        DiaHorarioDto diaCfg = cfg.horarioSemanal().stream()
                .filter(d -> d.dia().equalsIgnoreCase(dayKey))
                .findFirst()
                .orElse(null);

        if (diaCfg == null || !diaCfg.activo()) {
            return new DisponibilidadDiaDto(fecha, false, false, List.of());
        }

        List<PublicDoctorDto> doctores = bookingRepo.listarOdontologosPublicos();
        if (odontologoId != null) {
            doctores = doctores.stream().filter(d -> d.id().equals(odontologoId)).toList();
        }
        if (doctores.isEmpty()) {
            return new DisponibilidadDiaDto(fecha, true, false, List.of());
        }

        LocalTime apertura = LocalTime.parse(diaCfg.horaInicio());
        LocalTime cierre = LocalTime.parse(diaCfg.horaFin());
        LocalTime descInicio = isBlank(diaCfg.descansoInicio()) ? null : LocalTime.parse(diaCfg.descansoInicio());
        LocalTime descFin = isBlank(diaCfg.descansoFin()) ? null : LocalTime.parse(diaCfg.descansoFin());

        OffsetDateTime dayStart = fecha.atTime(apertura).atZone(zone).toOffsetDateTime();
        OffsetDateTime dayEnd = fecha.atTime(cierre).atZone(zone).toOffsetDateTime();
        OffsetDateTime minAllowed = OffsetDateTime.now(zone).plusHours(cfg.anticipacionMinHoras());

        // 1. Ocupación desde PostgreSQL
        List<CitaOcupadaRow> citasDb = bookingRepo.listarCitasOcupadasEnRango(dayStart, dayEnd);

        // 2. Ocupación desde Google Calendar (FreeBusy)
        boolean usarGoogle = cfg.consultarGoogleFreebusy() && googleCalendarService.estaConectadoYHabilitado();
        List<BusyInterval> googleBusy = usarGoogle
                ? googleCalendarService.consultarPeriodosOcupados(dayStart, dayEnd)
                : List.of();

        List<SlotDisponibleDto> slots = new ArrayList<>();
        int stepMin = cfg.duracionCitaMin();
        LocalTime cursor = apertura;

        while (!cursor.plusMinutes(stepMin).isAfter(cierre)) {
            LocalTime slotEndLocal = cursor.plusMinutes(stepMin);

            // Saltar bloque de comida/descanso si se solapa
            if (descInicio != null && descFin != null && cursor.isBefore(descFin) && slotEndLocal.isAfter(descInicio)) {
                cursor = descFin;
                continue;
            }

            OffsetDateTime slotStart = fecha.atTime(cursor).atZone(zone).toOffsetDateTime();
            OffsetDateTime slotEnd = fecha.atTime(slotEndLocal).atZone(zone).toOffsetDateTime();

            if (!slotStart.isBefore(minAllowed)) {
                boolean blockedByGoogle = googleBusy.stream()
                        .anyMatch(b -> overlaps(slotStart, slotEnd, b.start(), b.end()));

                if (!blockedByGoogle) {
                    // Elegir primer odontólogo libre en BD para este bloque
                    PublicDoctorDto libre = null;
                    for (PublicDoctorDto doc : doctores) {
                        boolean docBusy = citasDb.stream()
                                .filter(c -> c.odontologoId().equals(doc.id()))
                                .anyMatch(c -> overlaps(slotStart, slotEnd, c.inicio(), c.fin()));
                        if (!docBusy) {
                            libre = doc;
                            break;
                        }
                    }
                    if (libre != null) {
                        slots.add(new SlotDisponibleDto(
                                slotStart.toString(),
                                slotEnd.toString(),
                                cursor.format(HH_MM),
                                libre.id(),
                                libre.nombreCompleto()
                        ));
                    }
                }
            }
            cursor = cursor.plusMinutes(stepMin);
        }

        return new DisponibilidadDiaDto(fecha, true, usarGoogle, slots);
    }

    public CitaPublicaConfirmadaDto agendarCitaPublica(CrearCitaPublicaRequest req, String ip) {
        if (!isBlank(req.website())) {
            throw new IllegalArgumentException("Solicitud rechazada.");
        }
        verificarRateLimit(ip);

        AgendaPublicaConfigDto cfg = bookingRepo.obtenerConfig();
        if (!cfg.habilitada()) {
            throw new IllegalArgumentException("El portal de citas en línea se encuentra temporalmente pausado.");
        }

        ZoneId zone = safeZone(cfg.zonaHoraria());
        LocalDate fecha = req.fechaHoraInicio().atZoneSameInstant(zone).toLocalDate();

        // Revalidar disponibilidad en tiempo real (Google Calendar + BD)
        DisponibilidadDiaDto disp = obtenerDisponibilidadDia(fecha, req.odontologoId());
        SlotDisponibleDto chosenSlot = disp.slots().stream()
                .filter(s -> OffsetDateTime.parse(s.inicioIso()).isEqual(req.fechaHoraInicio()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Ese horario ya no está disponible. Por favor elige otra hora en el calendario."
                ));

        OffsetDateTime inicio = OffsetDateTime.parse(chosenSlot.inicioIso());
        OffsetDateTime fin = OffsetDateTime.parse(chosenSlot.finIso());

        // Buscar paciente existente por teléfono o correo, o crear uno nuevo automáticamente
        String telDigits = req.telefono().replaceAll("\\D", "");
        Optional<PacienteMatchRow> existing = bookingRepo.buscarPacienteExistente(telDigits, req.email());

        UUID pacienteId;
        String numeroExpediente;
        String pacienteNombre;
        boolean pacienteNuevo;

        if (existing.isPresent()) {
            pacienteId = existing.get().id();
            numeroExpediente = existing.get().numeroExpediente();
            pacienteNombre = existing.get().nombreCompleto();
            pacienteNuevo = false;
        } else {
            numeroExpediente = clinicRepo.siguienteFolio("pacientes", "numero_expediente", "EXP");
            CrearPacienteRequest crearReq = new CrearPacienteRequest(
                    req.nombre(),
                    req.apellidos(),
                    req.fechaNacimiento(),
                    "no_especificado",
                    null,
                    req.telefono(),
                    req.email(),
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    req.motivo(),
                    null,
                    false,
                    null,
                    false,
                    false,
                    false,
                    null,
                    null,
                    null,
                    null,
                    null
            );
            pacienteId = clinicRepo.insertarPaciente(numeroExpediente, crearReq);
            clinicRepo.insertarHistorialInicial(pacienteId, crearReq);
            if (!isBlank(req.alergias())) {
                clinicRepo.insertarAlergia(pacienteId, new CrearAlergiaRequest(
                        "otro", null, req.alergias().trim(), "Reportada por el paciente al agendar en línea", "moderada", null
                ));
            }
            pacienteNombre = req.nombre().trim() + " " + req.apellidos().trim();
            pacienteNuevo = true;
        }

        UUID citaId = bookingRepo.insertarCitaPublica(
                pacienteId,
                chosenSlot.odontologoId(),
                inicio,
                fin,
                req.motivo(),
                cfg.consultorioDefault(),
                pacienteNuevo,
                req.notas()
        );

        // Sincronizar con Google Calendar + WhatsApp (no bloquean la confirmación si fallan)
        GoogleSyncResultDto gcal = googleCalendarService.sincronizarCita(citaId);
        whatsappService.enviarConfirmacionSiAplica(citaId);

        return new CitaPublicaConfirmadaDto(
                citaId,
                numeroExpediente,
                pacienteNuevo,
                pacienteNombre,
                chosenSlot.odontologoNombre(),
                cfg.consultorioDefault(),
                inicio,
                fin,
                req.motivo().trim(),
                gcal.status(),
                gcal.eventLink()
        );
    }

    private void validarHorarioSemanal(List<DiaHorarioDto> horario) {
        for (DiaHorarioDto d : horario) {
            LocalTime ini = LocalTime.parse(d.horaInicio());
            LocalTime fin = LocalTime.parse(d.horaFin());
            if (!fin.isAfter(ini)) {
                throw new IllegalArgumentException("En " + d.etiqueta() + ", la hora de cierre debe ser posterior a la apertura.");
            }
            if (!isBlank(d.descansoInicio()) && !isBlank(d.descansoFin())) {
                LocalTime dIni = LocalTime.parse(d.descansoInicio());
                LocalTime dFin = LocalTime.parse(d.descansoFin());
                if (!dFin.isAfter(dIni)) {
                    throw new IllegalArgumentException("En " + d.etiqueta() + ", el fin del descanso debe ser posterior al inicio.");
                }
            }
        }
    }

    private void verificarRateLimit(String ip) {
        String key = isBlank(ip) ? "unknown" : ip;
        Instant cutoff = Instant.now().minusSeconds(3600);
        List<Instant> list = ipRateBuckets.computeIfAbsent(key, k -> Collections.synchronizedList(new ArrayList<>()));
        synchronized (list) {
            list.removeIf(t -> t.isBefore(cutoff));
            if (list.size() >= MAX_BOOKINGS_PER_IP_PER_HOUR) {
                throw new IllegalArgumentException(
                        "Has realizado demasiadas solicitudes en poco tiempo. Intenta de nuevo más tarde o llama al consultorio."
                );
            }
            list.add(Instant.now());
        }
    }

    private static boolean overlaps(OffsetDateTime aStart, OffsetDateTime aEnd, OffsetDateTime bStart, OffsetDateTime bEnd) {
        return aStart.isBefore(bEnd) && aEnd.isAfter(bStart);
    }

    private static ZoneId safeZone(String tz) {
        try {
            return ZoneId.of(tz);
        } catch (Exception e) {
            return ZoneId.of("America/Mexico_City");
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
