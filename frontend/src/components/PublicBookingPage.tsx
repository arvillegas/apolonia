import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Lock,
  Sparkles,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import { RequiredMark } from './RequiredMark';
import type { Lang } from '../i18n/translations';
import type {
  CitaPublicaConfirmada,
  DisponibilidadDia,
  PublicAgendaInfo,
  SlotDisponible,
} from '../types/clinic';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  onGoToHome?: () => void;
  onGoToLogin: () => void;
}

const WEEKDAY_KEYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const WEEKDAY_LABELS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const WEEKDAY_LABELS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function PublicBookingPage({ lang, onToggleLang, onGoToHome, onGoToLogin }: Props) {
  const isEs = lang === 'es';

  const [loadingInfo, setLoadingInfo] = useState(true);
  const [info, setInfo] = useState<PublicAgendaInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [viewMonth, setViewMonth] = useState<Date>(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [disponibilidad, setDisponibilidad] = useState<DisponibilidadDia | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<SlotDisponible | null>(null);

  // Patient form
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('1994-06-15');
  const [motivo, setMotivo] = useState('Consulta de valoración y diagnóstico');
  const [alergias, setAlergias] = useState('');
  const [notas, setNotas] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);

  const [confirmed, setConfirmed] = useState<CitaPublicaConfirmada | null>(null);

  const activeWeekdays = useMemo(() => {
    const set = new Set<string>();
    info?.horarioSemanal?.forEach((d) => {
      if (d.activo) set.add(d.dia.toUpperCase());
    });
    return set;
  }, [info]);

  const maxDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + (info?.diasAnticipacionMax ?? 30));
    return d;
  }, [today, info]);

  const isDateSelectable = useCallback(
    (d: Date) => {
      if (d < today || d > maxDate) return false;
      const key = WEEKDAY_KEYS[d.getDay()];
      return activeWeekdays.has(key);
    },
    [today, maxDate, activeWeekdays]
  );

  // Load clinic public info
  useEffect(() => {
    setLoadingInfo(true);
    setError(null);
    api
      .getPublicAgendaInfo()
      .then((data) => {
        setInfo(data);
        if (data.motivos.length > 0) {
          setMotivo(data.motivos[0].nombre);
        }
        // Pick first available date starting today
        const activeSet = new Set(data.horarioSemanal.filter((x) => x.activo).map((x) => x.dia.toUpperCase()));
        for (let offset = 0; offset <= data.diasAnticipacionMax; offset++) {
          const candidate = new Date(today);
          candidate.setDate(today.getDate() + offset);
          if (activeSet.has(WEEKDAY_KEYS[candidate.getDay()])) {
            setSelectedDate(toYmd(candidate));
            setViewMonth(new Date(candidate.getFullYear(), candidate.getMonth(), 1));
            break;
          }
        }
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoadingInfo(false));
  }, [today]);

  // Load real-time slots whenever date or dentist changes
  useEffect(() => {
    if (!selectedDate || !info?.habilitada) return;
    setLoadingSlots(true);
    setSelectedSlot(null);
    setError(null);
    api
      .getPublicDisponibilidad(selectedDate, selectedDoctorId || undefined)
      .then(setDisponibilidad)
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoadingSlots(false));
  }, [selectedDate, selectedDoctorId, info?.habilitada]);

  // Build calendar cells (Monday-first grid)
  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const jsDay = firstOfMonth.getDay(); // 0 Sun..6 Sat
    const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<Date | null> = [];
    for (let i = 0; i < mondayOffset; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) cells.push(new Date(year, month, day));
    return cells;
  }, [viewMonth]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedSlot) {
      setError(isEs ? 'Por favor selecciona un horario disponible.' : 'Please select an available time slot.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.crearCitaPublica({
        nombre,
        apellidos,
        telefono,
        email: email.trim() || null,
        fechaNacimiento,
        odontologoId: selectedSlot.odontologoId,
        fechaHoraInicio: selectedSlot.inicioIso,
        motivo,
        alergias: alergias.trim() || null,
        notas: notas.trim() || null,
        website,
      });
      setConfirmed(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function resetBooking() {
    setConfirmed(null);
    setSelectedSlot(null);
    setNombre('');
    setApellidos('');
    setTelefono('');
    setEmail('');
    setAlergias('');
    setNotas('');
    // Refresh slots
    if (selectedDate) {
      api.getPublicDisponibilidad(selectedDate, selectedDoctorId || undefined).then(setDisponibilidad).catch(() => {});
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-white circuit-bg">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-obsidian/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {onGoToHome && (
              <button
                type="button"
                onClick={onGoToHome}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-bold text-slate-200 hover:text-cyanBrand transition-all cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-cyanBrand" />
                <span className="hidden sm:inline">{isEs ? 'Inicio' : 'Home'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoToHome ?? onGoToLogin}
              className="flex items-center gap-2.5 sm:gap-3 text-left min-w-0 cursor-pointer"
            >
              <img
                src="/apolonia-icon.png"
                alt="Apolonia"
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white p-1 object-contain border border-cyanBrand/40 shadow-cyan-glow shrink-0"
              />
              <div className="flex flex-col leading-none min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-white truncate">
                    Apolonia
                  </span>
                  <span className="hidden md:inline-block px-2 py-0.5 rounded-full bg-cyanBrand/15 text-cyanBrand text-[10px] font-bold uppercase tracking-wider">
                    {isEs ? 'Agenda en Línea' : 'Online Booking'}
                  </span>
                </div>
                <span className="font-display font-bold text-[9px] sm:text-[10px] tracking-[0.18em] text-cyanBrand uppercase mt-0.5 truncate">
                  {isEs ? 'CLÍNICAS DENTALES' : 'DENTAL CLINICS'}
                </span>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold cursor-pointer"
            >
              <Globe className="w-4 h-4 text-cyanBrand" />
              <span className={lang === 'es' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>ES</span>
              <span className="text-slate-500">|</span>
              <span className={lang === 'en' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>EN</span>
            </button>
            <button
              type="button"
              onClick={onGoToLogin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold text-slate-200 hover:text-cyanBrand cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-cyanBrand" />
              <span>{isEs ? 'Acceso Personal' : 'Staff Login'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-8 sm:py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          {loadingInfo ? (
            <div className="p-12 rounded-3xl bg-card border border-white/10 text-center text-sm text-slate-400">
              {isEs ? 'Cargando disponibilidad del consultorio...' : 'Loading clinic availability...'}
            </div>
          ) : !info?.habilitada ? (
            <div className="p-10 rounded-3xl bg-card border border-white/10 text-center space-y-3">
              <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
              <h1 className="font-display font-bold text-2xl text-white">
                {isEs ? 'Agenda en línea pausada temporalmente' : 'Online booking temporarily paused'}
              </h1>
              <p className="text-sm text-slate-400">
                {isEs
                  ? 'Por favor comunícate directamente con el consultorio para agendar tu cita.'
                  : 'Please contact the clinic directly to schedule your visit.'}
              </p>
            </div>
          ) : confirmed ? (
            /* ============================================================= */
            /* PASO 3: CONFIRMACIÓN DE CITA                                  */
            /* ============================================================= */
            <div className="max-w-2xl mx-auto p-6 sm:p-8 rounded-3xl bg-card border border-emerald-400/40 shadow-2xl space-y-6">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                  {isEs ? '¡Tu cita ha sido confirmada!' : 'Your appointment is confirmed!'}
                </h1>
                <p className="text-sm text-slate-300">
                  {confirmed.pacienteNuevo
                    ? isEs
                      ? `Creamos tu expediente digital (${confirmed.numeroExpediente}) y registramos tu cita.`
                      : `Your digital patient record (${confirmed.numeroExpediente}) was created.`
                    : isEs
                      ? `Cita agregada a tu expediente (${confirmed.numeroExpediente}).`
                      : `Appointment added to your record (${confirmed.numeroExpediente}).`}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-obsidian/90 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-400">{isEs ? 'Paciente' : 'Patient'}</p>
                  <p className="font-bold text-white">{confirmed.pacienteNombre}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isEs ? 'Expediente' : 'Record ID'}</p>
                  <p className="font-mono font-bold text-cyanBrand">{confirmed.numeroExpediente}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isEs ? 'Fecha y hora' : 'Date & Time'}</p>
                  <p className="font-bold text-white">
                    {new Date(confirmed.fechaHoraInicio).toLocaleString(isEs ? 'es-MX' : 'en-US', {
                      dateStyle: 'full',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isEs ? 'Odontólogo / Consultorio' : 'Dentist / Room'}</p>
                  <p className="font-bold text-white">
                    {confirmed.odontologoNombre} · {confirmed.consultorioSala}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-slate-400">{isEs ? 'Motivo' : 'Reason'}</p>
                  <p className="font-semibold text-cyanBrand">{confirmed.motivo}</p>
                </div>
              </div>

              {confirmed.googleSyncStatus === 'sincronizada' && confirmed.googleEventLink && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
                  <span>{isEs ? 'Sincronizada automáticamente en Google Calendar.' : 'Synced to Google Calendar.'}</span>
                  <a
                    href={confirmed.googleEventLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold underline text-emerald-300"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {isEs ? 'Ver evento' : 'View event'}
                  </a>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetBooking}
                  className="px-5 py-3 rounded-2xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-sm cursor-pointer"
                >
                  {isEs ? 'Agendar otra cita' : 'Book another appointment'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Hero Welcome */}
              <div className="p-6 rounded-3xl bg-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-xs font-bold uppercase tracking-wider mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Auto-Agendamiento en Tiempo Real' : 'Real-Time Online Booking'}</span>
                  </div>
                  <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                    {isEs ? 'Agenda tu Cita Dental en Línea' : 'Book Your Dental Appointment Online'}
                  </h1>
                  <p className="text-slate-300 text-sm mt-1">{info.mensajeBienvenida}</p>
                </div>
                <div className="px-4 py-3 rounded-2xl bg-obsidian/90 border border-white/10 text-xs shrink-0 space-y-1">
                  <p className="text-slate-400">{isEs ? 'Duración estándar' : 'Duration'}</p>
                  <p className="font-display font-bold text-base text-cyanBrand">{info.duracionCitaMin} min</p>
                  {info.googleCalendarActivo && (
                    <p className="text-[11px] text-emerald-300 font-semibold">● Google Calendar en vivo</p>
                  )}
                </div>
              </div>

              {error && (
                <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-100 text-sm flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: PASO 1 — CALENDARIO + HORARIOS (6 cols) */}
                <div className="lg:col-span-6 p-6 rounded-3xl bg-card border border-white/10 space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-cyanBrand" />
                      <span>{isEs ? '1. Elige fecha, doctor y horario' : '1. Pick date, dentist & time'}</span>
                    </h2>
                  </div>

                  {/* Dentist filter */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {isEs ? 'Odontólogo de preferencia' : 'Preferred Dentist'}
                    </label>
                    <select
                      value={selectedDoctorId}
                      onChange={(e) => setSelectedDoctorId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
                    >
                      <option value="">
                        {isEs ? 'Cualquier odontólogo disponible' : 'Any available dentist'}
                      </option>
                      {info.odontologos.map((d) => (
                        <option key={d.id} value={d.id}>
                          Dr(a). {d.nombreCompleto} {d.especialidad ? `— ${d.especialidad}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Monthly Calendar Grid */}
                  <div className="p-4 rounded-2xl bg-obsidian/90 border border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                        }
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                        aria-label="Mes anterior"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <p className="font-display font-bold text-sm capitalize text-white">
                        {viewMonth.toLocaleString(isEs ? 'es-MX' : 'en-US', { month: 'long', year: 'numeric' })}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
                        }
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                        aria-label="Mes siguiente"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400">
                      {(isEs ? WEEKDAY_LABELS_ES : WEEKDAY_LABELS_EN).map((lbl) => (
                        <div key={lbl} className="py-1">
                          {lbl}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {calendarCells.map((d, idx) => {
                        if (!d) return <div key={`empty-${idx}`} />;
                        const ymd = toYmd(d);
                        const selectable = isDateSelectable(d);
                        const isSelected = ymd === selectedDate;
                        return (
                          <button
                            key={ymd}
                            type="button"
                            disabled={!selectable}
                            onClick={() => setSelectedDate(ymd)}
                            className={`h-10 rounded-xl text-xs font-bold transition-all ${
                              isSelected
                                ? 'bg-cyanBrand text-obsidian shadow-cyan-glow cursor-pointer'
                                : selectable
                                  ? 'bg-card hover:bg-cyanBrand/20 hover:text-cyanBrand text-white border border-white/10 cursor-pointer'
                                  : 'bg-transparent text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            {d.getDate()}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Available Time Slots */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {isEs ? `Horarios disponibles (${selectedDate || '—'})` : `Available Times (${selectedDate || '—'})`}
                      </p>
                      {disponibilidad?.fuenteGoogleActiva && (
                        <span className="text-[10px] text-emerald-300 font-semibold">Google Calendar ✓</span>
                      )}
                    </div>

                    {loadingSlots ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        {isEs ? 'Consultando calendario en tiempo real...' : 'Checking live availability...'}
                      </p>
                    ) : !disponibilidad || disponibilidad.slots.length === 0 ? (
                      <p className="text-xs text-slate-400 p-4 rounded-2xl bg-obsidian/70 border border-white/10 text-center">
                        {isEs
                          ? 'No hay horarios disponibles en esta fecha. Prueba seleccionando otro día.'
                          : 'No available time slots on this date. Please pick another day.'}
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {disponibilidad.slots.map((slot) => {
                          const active = selectedSlot?.inicioIso === slot.inicioIso;
                          return (
                            <button
                              key={slot.inicioIso}
                              type="button"
                              onClick={() => setSelectedSlot(slot)}
                              className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                active
                                  ? 'bg-cyanBrand text-obsidian border-cyanBrand shadow-cyan-glow'
                                  : 'bg-obsidian/80 border-white/15 text-white hover:border-cyanBrand/60'
                              }`}
                            >
                              {slot.horaEtiqueta}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {selectedSlot && (
                      <p className="text-xs text-slate-300 pt-1">
                        {isEs ? 'Horario elegido:' : 'Selected:'}{' '}
                        <strong className="text-cyanBrand">{selectedSlot.horaEtiqueta}</strong> ·{' '}
                        {selectedSlot.odontologoNombre}
                      </p>
                    )}
                  </div>
                </div>

                {/* RIGHT COLUMN: PASO 2 — DATOS DEL PACIENTE (6 cols) */}
                <form
                  onSubmit={handleSubmit}
                  className="lg:col-span-6 p-6 rounded-3xl bg-card border border-white/10 space-y-4"
                >
                  <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                    <User className="w-5 h-5 text-cyanBrand" />
                    <span>{isEs ? '2. Tus datos para confirmar' : '2. Your patient details'}</span>
                  </h2>

                  {/* Invisible anti-bot honeypot */}
                  <input
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="hidden"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        {isEs ? 'Nombre(s)' : 'First Name'}
                        <RequiredMark />
                      </label>
                      <input
                        type="text"
                        required
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        placeholder="Ej. Andrea"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        {isEs ? 'Apellidos' : 'Last Name'}
                        <RequiredMark />
                      </label>
                      <input
                        type="text"
                        required
                        value={apellidos}
                        onChange={(e) => setApellidos(e.target.value)}
                        placeholder="Ej. Morales Pérez"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        {isEs ? 'Teléfono / WhatsApp' : 'Phone / WhatsApp'}
                        <RequiredMark />
                      </label>
                      <input
                        type="tel"
                        required
                        value={telefono}
                        onChange={(e) => setTelefono(e.target.value)}
                        placeholder="+52 55 1234 5678"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        {isEs ? 'Correo electrónico (invitación Google)' : 'Email (calendar invite)'}
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tu.correo@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        {isEs ? 'Fecha de nacimiento' : 'Date of Birth'}
                        <RequiredMark />
                      </label>
                      <input
                        type="date"
                        required
                        value={fechaNacimiento}
                        onChange={(e) => setFechaNacimiento(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        {isEs ? 'Motivo de la consulta' : 'Reason for visit'}
                        <RequiredMark />
                      </label>
                      <select
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
                      >
                        {info.motivos.map((m) => (
                          <option key={m.id} value={m.nombre}>
                            {m.nombre}
                          </option>
                        ))}
                        <option value="Urgencia / Dolor dental">
                          {isEs ? 'Urgencia / Dolor dental' : 'Dental emergency / Pain'}
                        </option>
                        <option value="Consulta general">{isEs ? 'Otra consulta general' : 'General checkup'}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {isEs ? '¿Tienes alguna alergia a medicamentos o látex? (opcional)' : 'Any allergies? (optional)'}
                    </label>
                    <input
                      type="text"
                      value={alergias}
                      onChange={(e) => setAlergias(e.target.value)}
                      placeholder={isEs ? 'Ej. Penicilina / Ninguna' : 'e.g. Penicillin / None'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {isEs ? 'Comentarios adicionales (opcional)' : 'Additional notes (optional)'}
                    </label>
                    <textarea
                      rows={2}
                      value={notas}
                      onChange={(e) => setNotas(e.target.value)}
                      placeholder={isEs ? 'Cuéntanos brevemente qué molestia presentas...' : 'Brief notes...'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !selectedSlot}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-sm shadow-indigo-glow hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {submitting
                      ? isEs
                        ? 'Confirmando cita...'
                        : 'Confirming...'
                      : selectedSlot
                        ? isEs
                          ? `Confirmar cita (${selectedDate} · ${selectedSlot.horaEtiqueta})`
                          : `Confirm appointment (${selectedDate} · ${selectedSlot.horaEtiqueta})`
                        : isEs
                          ? 'Selecciona primero un horario a la izquierda'
                          : 'Select a time slot first'}
                  </button>

                  <button
                    type="button"
                    onClick={onGoToLogin}
                    className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-cyanBrand pt-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {isEs ? '¿Eres personal del consultorio? Iniciar sesión aquí' : 'Clinic staff? Sign in here'}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </main>

      <footer className="bg-card/85 border-t border-white/10 py-5 text-center text-xs text-slate-400">
        © 2026 Apolonia · {isEs ? 'Sistema para Clínicas Dentales' : 'Dental Clinic Management System'}
      </footer>
    </div>
  );
}
