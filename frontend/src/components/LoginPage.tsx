import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Globe,
  HeartPulse,
  Info,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type { AuthSession, DiaHorario, PublicAgendaInfo } from '../types/clinic';
import { RequiredMark } from './RequiredMark';

interface Props {
  lang: Lang;
  initialView?: 'landing' | 'login';
  onViewChange?: (view: 'landing' | 'login') => void;
  onToggleLang: () => void;
  onLoginSuccess: (session: AuthSession) => void;
  onOpenPublicBooking: () => void;
}

const DEMO_ACCOUNTS = [
  {
    username: 'admin',
    label: 'Administrador',
    roleEs: 'Dirección / Acceso Total',
    roleEn: 'Clinic Admin / Full Access',
  },
  {
    username: 'dra.mendoza',
    label: 'Dra. Laura Mendoza',
    roleEs: 'Odontología General',
    roleEn: 'General Dentistry',
  },
  {
    username: 'dr.herrera',
    label: 'Dr. Carlos Herrera',
    roleEs: 'Especialista Endodoncia',
    roleEn: 'Endodontist',
  },
  {
    username: 'recepcion',
    label: 'Sofía Vargas',
    roleEs: 'Recepción y Agenda',
    roleEn: 'Front Desk & Schedule',
  },
];

const DEFAULT_SERVICES_ES = [
  { nombre: 'Valoración y Diagnóstico Digital', duracion: 30 },
  { nombre: 'Limpieza Dental Profesional (Profilaxis)', duracion: 45 },
  { nombre: 'Resinas Estéticas y Restauración', duracion: 45 },
  { nombre: 'Endodoncia (Tratamiento de Conductos)', duracion: 60 },
  { nombre: 'Blanqueamiento y Diseño de Sonrisa', duracion: 60 },
  { nombre: 'Atención de Urgencias Dentales', duracion: 30 },
];

const DEFAULT_SERVICES_EN = [
  { nombre: 'Digital Dental Evaluation & Diagnosis', duracion: 30 },
  { nombre: 'Professional Dental Cleaning', duracion: 45 },
  { nombre: 'Aesthetic Composite Restorations', duracion: 45 },
  { nombre: 'Endodontics (Root Canal Therapy)', duracion: 60 },
  { nombre: 'Whitening & Smile Aesthetics', duracion: 60 },
  { nombre: 'Same-Day Dental Emergencies', duracion: 30 },
];

const DEFAULT_DOCTORS = [
  {
    id: 'default-1',
    nombreCompleto: 'Dra. Laura Mendoza',
    especialidadEs: 'Odontología General y Estética',
    especialidadEn: 'General & Cosmetic Dentistry',
  },
  {
    id: 'default-2',
    nombreCompleto: 'Dr. Carlos Herrera',
    especialidadEs: 'Especialista en Endodoncia',
    especialidadEn: 'Endodontics Specialist',
  },
];

const DAY_LABELS: Record<string, { es: string; en: string; order: number }> = {
  MONDAY: { es: 'Lunes', en: 'Monday', order: 1 },
  TUESDAY: { es: 'Martes', en: 'Tuesday', order: 2 },
  WEDNESDAY: { es: 'Miércoles', en: 'Wednesday', order: 3 },
  THURSDAY: { es: 'Jueves', en: 'Thursday', order: 4 },
  FRIDAY: { es: 'Viernes', en: 'Friday', order: 5 },
  SATURDAY: { es: 'Sábado', en: 'Saturday', order: 6 },
  SUNDAY: { es: 'Domingo', en: 'Sunday', order: 7 },
};

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function formatScheduleGroups(
  horario: DiaHorario[] | undefined,
  isEs: boolean
): Array<{ label: string; hours: string }> {
  if (!horario || horario.length === 0) {
    return [
      { label: isEs ? 'Lunes a Viernes' : 'Monday – Friday', hours: '09:00 – 19:00' },
      { label: isEs ? 'Sábado' : 'Saturday', hours: '09:00 – 14:00' },
      { label: isEs ? 'Domingo' : 'Sunday', hours: isEs ? 'Cerrado' : 'Closed' },
    ];
  }

  const ordered = [...horario].sort(
    (a, b) => (DAY_LABELS[a.dia.toUpperCase()]?.order ?? 99) - (DAY_LABELS[b.dia.toUpperCase()]?.order ?? 99)
  );

  const groups: Array<{ days: string[]; hours: string }> = [];
  for (const item of ordered) {
    const meta = DAY_LABELS[item.dia.toUpperCase()];
    const dayName = meta ? (isEs ? meta.es : meta.en) : item.dia;
    const hours = item.activo
      ? `${item.horaInicio.slice(0, 5)} – ${item.horaFin.slice(0, 5)}`
      : isEs
        ? 'Cerrado'
        : 'Closed';
    const last = groups[groups.length - 1];
    if (last && last.hours === hours) {
      last.days.push(dayName);
    } else {
      groups.push({ days: [dayName], hours });
    }
  }

  return groups.map((g) => ({
    label:
      g.days.length > 1
        ? `${g.days[0]} ${isEs ? 'a' : '–'} ${g.days[g.days.length - 1]}`
        : g.days[0],
    hours: g.hours,
  }));
}

function getInitials(name: string): string {
  return name
    .replace(/^(?:Dra?\.|Dr\.|Lic\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function LoginPage({
  lang,
  initialView = 'landing',
  onViewChange,
  onToggleLang,
  onLoginSuccess,
  onOpenPublicBooking,
}: Props) {
  const isEs = lang === 'es';

  const [view, setView] = useState<'landing' | 'login'>(initialView);
  const [publicInfo, setPublicInfo] = useState<PublicAgendaInfo | null>(null);

  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [slowWarmup, setSlowWarmup] = useState(false);
  const [serverStatus, setServerStatus] = useState<'checking' | 'ready' | 'waking'>('checking');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  function switchView(next: 'landing' | 'login') {
    setView(next);
    setError(null);
    onViewChange?.(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Silent background warm-up + live public clinic info (hours, doctors, services)
  useEffect(() => {
    let active = true;
    const slowHintTimer = window.setTimeout(() => {
      if (active) setServerStatus((prev) => (prev === 'checking' ? 'waking' : prev));
    }, 2500);

    fetch(`${API_BASE}/health`)
      .then((res) => {
        if (active && res.ok) setServerStatus('ready');
      })
      .catch(() => {
        if (active) setServerStatus('waking');
      })
      .finally(() => {
        window.clearTimeout(slowHintTimer);
      });

    api
      .getPublicAgendaInfo()
      .then((data) => {
        if (active) {
          setPublicInfo(data);
          setServerStatus('ready');
        }
      })
      .catch(() => {
        // Keep clean fallback clinic details if server is waking up
      });

    return () => {
      active = false;
      window.clearTimeout(slowHintTimer);
    };
  }, []);

  const scheduleRows = useMemo(
    () => formatScheduleGroups(publicInfo?.horarioSemanal, isEs),
    [publicInfo?.horarioSemanal, isEs]
  );

  const servicesToShow = useMemo(() => {
    if (publicInfo?.motivos && publicInfo.motivos.length > 0) {
      return publicInfo.motivos.slice(0, 6).map((m) => ({
        nombre: m.nombre,
        duracion: m.duracionEstimadaMin,
      }));
    }
    return isEs ? DEFAULT_SERVICES_ES : DEFAULT_SERVICES_EN;
  }, [publicInfo?.motivos, isEs]);

  const doctorsToShow = useMemo(() => {
    if (publicInfo?.odontologos && publicInfo.odontologos.length > 0) {
      return publicInfo.odontologos.slice(0, 4).map((d) => ({
        id: d.id,
        nombreCompleto: d.nombreCompleto,
        especialidad: d.especialidad || (isEs ? 'Odontología Integral' : 'Comprehensive Dentistry'),
      }));
    }
    return DEFAULT_DOCTORS.map((d) => ({
      id: d.id,
      nombreCompleto: d.nombreCompleto,
      especialidad: isEs ? d.especialidadEs : d.especialidadEn,
    }));
  }, [publicInfo?.odontologos, isEs]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setSlowWarmup(false);

    const slowTimer = window.setTimeout(() => {
      setSlowWarmup(true);
    }, 3000);

    try {
      const session = await api.login(identificador, password);
      onLoginSuccess(session);
    } catch (err) {
      setError((err as Error).message || (isEs ? 'No se pudo iniciar sesión.' : 'Login failed.'));
    } finally {
      window.clearTimeout(slowTimer);
      setLoading(false);
      setSlowWarmup(false);
    }
  }

  function fillDemo(username: string) {
    setIdentificador(username);
    setPassword('Muluc2026!');
    setError(null);
  }

  // =========================================================================
  // VIEW 1: PUBLIC CLINIC HOME / LANDING PAGE (Default)
  // =========================================================================
  if (view === 'landing') {
    return (
      <div className="min-h-screen flex flex-col bg-obsidian text-white circuit-bg overflow-x-clip">
        {/* Top Bar */}
        <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-obsidian/88 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <img
                src="/apolonia-icon.png"
                alt="Clínica Dental Apolonia"
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white p-1 object-contain border border-cyanBrand/40 shadow-cyan-glow shrink-0"
              />
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-display font-extrabold text-base sm:text-xl tracking-tight text-white truncate">
                  {isEs ? 'Clínica Dental Apolonia' : 'Apolonia Dental Clinic'}
                </span>
                <span className="font-display font-bold text-[9px] sm:text-[10px] tracking-[0.16em] text-cyanBrand uppercase mt-0.5 truncate">
                  {isEs ? 'ODONTOLOGÍA INTEGRAL Y DIGITAL' : 'COMPREHENSIVE DIGITAL DENTISTRY'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenPublicBooking}
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white text-xs font-extrabold shadow-indigo-glow hover:opacity-95 transition-all cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{isEs ? 'Agendar Consulta' : 'Book Appointment'}</span>
              </button>

              <button
                type="button"
                onClick={() => switchView('login')}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold text-slate-200 hover:text-cyanBrand transition-all cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
                <span>{isEs ? 'Acceso Personal' : 'Staff Login'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleLang}
                aria-label={isEs ? 'Cambiar idioma' : 'Switch language'}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold tracking-wider transition-all cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-cyanBrand" />
                <span className={lang === 'es' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>ES</span>
                <span className="text-slate-500">|</span>
                <span className={lang === 'en' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>EN</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Clinic Landing Content */}
        <main className="flex-1">
          {/* HERO SECTION WITH ANIMATED LOGO + HIGH-VISIBILITY BOOKING CTA */}
          <section className="relative py-12 sm:py-16 lg:py-20 px-4 sm:px-6 lg:px-8">
            <div className="max-w-5xl mx-auto text-center space-y-7 sm:space-y-8">
              {/* Animated Logo Centerpiece */}
              <div className="relative mx-auto w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
                {/* Pulsing ambient aura */}
                <div
                  aria-hidden="true"
                  className="apolonia-halo-pulse absolute inset-1 rounded-full bg-gradient-to-tr from-indigoBrand/45 via-cyanBrand/35 to-emerald-400/25 blur-2xl"
                />
                {/* Outer slow rotating orbit ring */}
                <div
                  aria-hidden="true"
                  className="apolonia-orbit-ring absolute inset-0 rounded-full border border-cyanBrand/35 border-t-cyanBrand border-r-indigoBrand/60"
                >
                  <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-cyanBrand shadow-[0_0_12px_rgba(6,182,212,0.9)]" />
                </div>
                {/* Inner counter-rotating dashed orbit */}
                <div
                  aria-hidden="true"
                  className="apolonia-orbit-ring-reverse absolute inset-3.5 rounded-full border border-dashed border-indigoBrand/45"
                >
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-indigo-400" />
                </div>
                {/* Floating Logo Card with sheen sweep */}
                <div className="apolonia-logo-float apolonia-logo-sheen relative overflow-hidden w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-white p-3 border-2 border-cyanBrand/60 shadow-[0_14px_45px_rgba(6,182,212,0.32)] flex items-center justify-center">
                  <img
                    src="/apolonia-logo.png"
                    alt="Apolonia — Clínica Dental"
                    className="w-full h-full object-contain relative z-10"
                  />
                </div>
              </div>

              {/* Headline & Welcome Message */}
              <div className="space-y-4 max-w-3xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyanBrand/15 border border-cyanBrand/40 text-cyanBrand text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isEs
                      ? 'Atención Odontológica de Alta Precisión'
                      : 'Precision Modern Dental Care'}
                  </span>
                </div>

                <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-[52px] text-white tracking-tight leading-[1.1]">
                  {isEs ? (
                    <>
                      Tu sonrisa en manos de{' '}
                      <span className="bg-gradient-to-r from-cyanBrand via-sky-300 to-indigo-400 bg-clip-text text-transparent">
                        especialistas
                      </span>
                    </>
                  ) : (
                    <>
                      Your smile in the hands of{' '}
                      <span className="bg-gradient-to-r from-cyanBrand via-sky-300 to-indigo-400 bg-clip-text text-transparent">
                        specialists
                      </span>
                    </>
                  )}
                </h1>

                <p className="text-sm sm:text-base lg:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
                  {publicInfo?.mensajeBienvenida ||
                    (isEs
                      ? 'Diagnóstico digital con cámara intraoral HD, odontograma clínico y planes de tratamiento transparentes. Reserva tu horario en línea en menos de 1 minuto.'
                      : 'Digital diagnosis with HD intraoral camera, clinical odontogram, and transparent treatment plans. Reserve your appointment online in under 1 minute.')}
                </p>
              </div>

              {/* PRIMARY HIGH-VISIBILITY CTA: AGENDAR CONSULTA */}
              <div className="flex flex-col items-center gap-4 pt-1">
                <div className="relative group w-full sm:w-auto">
                  <div
                    aria-hidden="true"
                    className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-indigoBrand via-cyanBrand to-emerald-400 opacity-55 blur-md group-hover:opacity-85 transition duration-300"
                  />
                  <button
                    type="button"
                    onClick={onOpenPublicBooking}
                    className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 sm:px-10 py-4 sm:py-5 rounded-2xl bg-gradient-to-r from-indigoBrand via-sky-500 to-cyanBrand text-white font-display font-extrabold text-base sm:text-lg shadow-2xl hover:scale-[1.015] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <CalendarCheck2 className="w-6 h-6 shrink-0" />
                    <span>{isEs ? 'Agendar Consulta en Línea' : 'Book Your Consultation Online'}</span>
                    <ArrowRight className="w-5 h-5 shrink-0 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    {isEs ? 'Confirmación inmediata' : 'Instant confirmation'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyanBrand" />
                    {isEs
                      ? `Consultas de ${publicInfo?.duracionCitaMin ?? 30} min`
                      : `${publicInfo?.duracionCitaMin ?? 30}-min appointments`}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    {isEs ? 'Recordatorio por WhatsApp' : 'WhatsApp reminders'}
                  </span>
                </div>

                {/* Staff Access Link */}
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:text-cyanBrand hover:bg-white/5 border border-transparent hover:border-cyanBrand/35 transition-all cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-cyanBrand" />
                  <span>
                    {isEs
                      ? '¿Eres odontólogo o personal del consultorio? Acceso al sistema →'
                      : 'Are you a dentist or clinic staff? Staff system login →'}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* CLINIC INFORMATION CARDS (Services, Medical Team, Hours & Contact) */}
          <section className="px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
            <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {/* Card 1: Services & Specialties */}
              <div className="p-6 rounded-3xl bg-card/90 border border-white/12 shadow-xl flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-cyanBrand/15 border border-cyanBrand/40 text-cyanBrand flex items-center justify-center shrink-0">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display font-extrabold text-base sm:text-lg text-white">
                        {isEs ? 'Servicios y Especialidades' : 'Services & Specialties'}
                      </h2>
                      <p className="text-xs text-slate-400">
                        {isEs ? 'Tratamientos preventivos y restaurativos' : 'Preventive & restorative treatments'}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-2">
                    {servicesToShow.map((svc) => (
                      <li
                        key={svc.nombre}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-obsidian/70 border border-white/8 text-xs sm:text-[13px]"
                      >
                        <span className="flex items-center gap-2 text-slate-200 font-medium min-w-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
                          <span className="truncate">{svc.nombre}</span>
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 shrink-0">
                          {svc.duracion} min
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={onOpenPublicBooking}
                  className="w-full py-2.5 rounded-xl bg-cyanBrand/15 hover:bg-cyanBrand/25 border border-cyanBrand/40 text-cyanBrand text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Reservar un tratamiento' : 'Book a treatment'}</span>
                </button>
              </div>

              {/* Card 2: Medical Team */}
              <div className="p-6 rounded-3xl bg-card/90 border border-white/12 shadow-xl flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-indigoBrand/25 border border-indigoBrand/45 text-cyanBrand flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display font-extrabold text-base sm:text-lg text-white">
                        {isEs ? 'Nuestro Equipo Médico' : 'Our Dental Specialists'}
                      </h2>
                      <p className="text-xs text-slate-400">
                        {isEs ? 'Odontólogos certificados con trato humano' : 'Certified specialists with gentle care'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {doctorsToShow.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center gap-3 p-3 rounded-2xl bg-obsidian/70 border border-white/8"
                      >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigoBrand to-cyanBrand text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0 shadow-md">
                          {getInitials(doc.nombreCompleto)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{doc.nombreCompleto}</p>
                          <p className="text-xs text-cyanBrand truncate">{doc.especialidad}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-200 flex items-start gap-2.5">
                  <HeartPulse className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {isEs
                      ? 'Protocolos de bioseguridad y seguimiento personalizado para niños, adultos y pacientes con condiciones médicas especiales.'
                      : 'Strict biosafety protocols and personalized care for children, adults, and medically complex patients.'}
                  </p>
                </div>
              </div>

              {/* Card 3: Hours, Location & Contact */}
              <div className="p-6 rounded-3xl bg-card/90 border border-white/12 shadow-xl flex flex-col justify-between space-y-5 md:col-span-2 lg:col-span-1">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display font-extrabold text-base sm:text-lg text-white">
                        {isEs ? 'Horarios y Contacto' : 'Hours & Contact'}
                      </h2>
                      <p className="text-xs text-slate-400">
                        {isEs ? 'Agenda abierta las 24 horas en línea' : '24/7 online appointment scheduling'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {scheduleRows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-obsidian/70 border border-white/8 text-xs sm:text-[13px]"
                      >
                        <span className="text-slate-300 font-semibold">{row.label}</span>
                        <span
                          className={`font-mono font-bold ${
                            row.hours === 'Cerrado' || row.hours === 'Closed'
                              ? 'text-slate-500'
                              : 'text-cyanBrand'
                          }`}
                        >
                          {row.hours}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-white/10 text-xs text-slate-300">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-cyanBrand shrink-0 mt-0.5" />
                    <span>
                      {isEs
                        ? 'Consultorio Dental Apolonia • Atención con cita previa y urgencias'
                        : 'Apolonia Dental Clinic • By appointment & urgent care'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {isEs
                        ? 'Confirmación automática por correo y WhatsApp'
                        : 'Automatic confirmation via email & WhatsApp'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CLINIC TECHNOLOGY & TRUST HIGHLIGHTS */}
          <section className="px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
            <div className="max-w-6xl mx-auto p-6 sm:p-8 rounded-3xl bg-card/85 border border-cyanBrand/25 shadow-xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyanBrand/15 text-cyanBrand flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-white">
                      {isEs ? 'Cámara Intraoral HD' : 'HD Intraoral Camera'}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Visualiza tu diagnóstico dental con claridad desde la primera visita.'
                        : 'See your dental diagnosis clearly from your very first visit.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigoBrand/25 text-cyanBrand flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-white">
                      {isEs ? 'Expediente Digital Seguro' : 'Secure Digital Chart'}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Historial clínico, alergias, odontograma y recetas resguardadas.'
                        : 'Clinical history, allergies, odontogram, and prescriptions safely stored.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center shrink-0">
                    <CalendarCheck2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-white">
                      {isEs ? 'Citas sin Esperas' : 'Zero-Wait Scheduling'}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Elige especialista, fecha y hora disponible en tiempo real.'
                        : 'Choose your specialist, date, and open time slot in real time.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyanBrand/15 text-cyanBrand flex items-center justify-center shrink-0">
                    <Mic className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-white">
                      {isEs ? 'Tecnología Apolonia AI' : 'Apolonia AI Tech'}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Consulta más ágil y enfocada 100 % en tu atención y comodidad.'
                        : 'Streamlined visits focused 100% on your care and comfort.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* Footer with discrete Staff Login access */}
        <footer className="border-t border-white/10 bg-card/85 py-6 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <div className="flex items-center gap-2.5">
              <img
                src="/apolonia-icon.png"
                alt="Apolonia"
                className="w-7 h-7 rounded-lg bg-white p-0.5 object-contain border border-white/15"
              />
              <span>
                © {new Date().getFullYear()} {isEs ? 'Clínica Dental Apolonia • Powered by Muluc Tech' : 'Apolonia Dental Clinic • Powered by Muluc Tech'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={onOpenPublicBooking}
                className="inline-flex items-center gap-1.5 text-cyanBrand font-bold hover:underline cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{isEs ? 'Agendar Consulta' : 'Book Consultation'}</span>
              </button>
              <span className="text-slate-600">•</span>
              <button
                type="button"
                onClick={() => switchView('login')}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-cyanBrand font-semibold transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-cyanBrand" />
                <span>{isEs ? 'Acceso de personal al sistema' : 'Staff system access'}</span>
              </button>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: STAFF SYSTEM LOGIN PAGE
  // =========================================================================
  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-white circuit-bg overflow-x-clip">
      {/* Top Bar */}
      <header className="w-full border-b border-white/10 bg-obsidian/88 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => switchView('landing')}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-bold text-slate-200 hover:text-cyanBrand transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-cyanBrand" />
              <span className="hidden sm:inline">{isEs ? 'Inicio Consultorio' : 'Clinic Home'}</span>
              <span className="sm:hidden">{isEs ? 'Inicio' : 'Home'}</span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/apolonia-icon.png"
                alt="Apolonia Logo"
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white p-1 object-contain border border-cyanBrand/40 shadow-cyan-glow shrink-0"
              />
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-display font-extrabold text-base sm:text-lg tracking-tight text-white truncate">
                  Apolonia
                </span>
                <span className="font-display font-bold text-[9px] sm:text-[10px] tracking-[0.16em] text-cyanBrand uppercase mt-0.5 truncate">
                  {isEs ? 'ACCESO PERSONAL' : 'STAFF PORTAL'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${
                serverStatus === 'ready'
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
              }`}
            >
              {serverStatus === 'ready' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Servidor listo' : 'Server ready'}</span>
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5 animate-pulse" />
                  <span>{isEs ? 'Despertando demo...' : 'Waking demo...'}</span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={onToggleLang}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold tracking-wider transition-all cursor-pointer"
            >
              <Globe className="w-4 h-4 text-cyanBrand" />
              <span className={lang === 'es' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>ES</span>
              <span className="text-slate-500">|</span>
              <span className={lang === 'en' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>EN</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Content: 2 columns on desktop (lg+), stacked cleanly on tablet/mobile */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* LEFT COLUMN: Login Card */}
          <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-card/95 border border-white/15 shadow-2xl space-y-5">
            {/* Branding */}
            <div className="text-center space-y-2.5">
              <div className="inline-flex justify-center">
                <div className="apolonia-logo-float relative">
                  <img
                    src="/apolonia-logo.png"
                    alt="Apolonia — Sistema para Clínicas Dentales"
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-2 object-contain border border-cyanBrand/40 shadow-cyan-glow"
                  />
                </div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-[11px] font-bold uppercase tracking-wider mb-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Acceso Personal • Multi-Odontólogo JWT' : 'Staff Access • Multi-Dentist JWT'}</span>
                </div>
                <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                  {isEs ? 'Iniciar Sesión' : 'Sign In'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  {isEs
                    ? 'Ingresa con tu cuenta o selecciona un perfil demo abajo.'
                    : 'Sign in with your account or pick a demo role below.'}
                </p>
              </div>
            </div>

            {/* Compact 15s cloud cold-start notice */}
            <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-400/45 text-amber-100 text-xs flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <p className="leading-snug">
                {isEs ? (
                  <>
                    <strong className="text-amber-200">Primer acceso al demo (~15 segundos):</strong> si el
                    servidor en la nube estaba en reposo, el primer inicio de sesión puede tardar{' '}
                    <strong>15 a 30 seg</strong> en responder. Espera un momento sin cerrar la página; después
                    funcionará al instante.
                  </>
                ) : (
                  <>
                    <strong className="text-amber-200">First-time demo login (~15 seconds):</strong> if the
                    cloud demo server was idle, the first sign-in may take <strong>15–30 sec</strong> to wake
                    up. Please wait briefly; after that it responds immediately.
                  </>
                )}
              </p>
            </div>

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-100 text-xs sm:text-sm flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="loginIdentificador"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  {isEs ? 'Usuario o Correo Electrónico' : 'Username or Email'}
                  <RequiredMark />
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="loginIdentificador"
                    type="text"
                    required
                    autoComplete="username"
                    value={identificador}
                    onChange={(e) => setIdentificador(e.target.value)}
                    placeholder="admin o dra.mendoza"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm placeholder-slate-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="loginPassword" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isEs ? 'Contraseña' : 'Password'}
                  <RequiredMark />
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="loginPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm placeholder-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyanBrand cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-sm shadow-indigo-glow hover:opacity-95 disabled:opacity-60 transition-all cursor-pointer"
              >
                {loading
                  ? slowWarmup
                    ? isEs
                      ? 'Despertando servidor demo (~15–30 s)...'
                      : 'Waking cloud demo server (~15–30 s)...'
                    : isEs
                      ? 'Verificando credenciales...'
                      : 'Verifying credentials...'
                  : isEs
                    ? 'Entrar al Consultorio'
                    : 'Enter Clinic EHR'}
              </button>
            </form>

            {/* Quick demo multi-role selector */}
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isEs ? 'Cuentas demo (1 clic · clave: Muluc2026!)' : 'Demo accounts (1-click · pass: Muluc2026!)'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const selected = identificador === acc.username;
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() => fillDemo(acc.username)}
                      className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-cyanBrand/15 border-cyanBrand ring-1 ring-cyanBrand/40'
                          : 'bg-obsidian/80 border-white/10 hover:border-cyanBrand/60'
                      }`}
                    >
                      <p className="text-xs font-bold text-white truncate">{acc.label}</p>
                      <p className="text-[10px] text-cyanBrand truncate">
                        {isEs ? acc.roleEs : acc.roleEn} · <span className="font-mono text-slate-400">{acc.username}</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Demo Usage Instructions + Public Booking Banner */}
          <div className="lg:col-span-6 space-y-4">
            <div className="p-5 sm:p-6 rounded-3xl bg-card/90 border border-cyanBrand/30 shadow-xl space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyanBrand/20 border border-cyanBrand/45 text-cyanBrand flex items-center justify-center shrink-0">
                  <Info className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-extrabold text-base sm:text-lg text-white leading-tight">
                    {isEs ? 'Cómo probar el Demo de Apolonia' : 'How to test the Apolonia Demo'}
                  </h2>
                  <p className="text-[11px] text-cyanBrand font-semibold">
                    {isEs ? 'Guía rápida en 4 pasos' : 'Quick 4-step walkthrough'}
                  </p>
                </div>
              </div>

              <ol className="space-y-3 text-xs sm:text-[13px] text-slate-200">
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-obsidian/70 border border-white/10">
                  <span className="w-6 h-6 rounded-lg bg-cyanBrand text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-white">
                      {isEs ? 'Selecciona un perfil de prueba' : 'Choose a demo profile'}
                    </p>
                    <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Haz clic en Administrador (acceso total), Dra. Laura Mendoza, Dr. Carlos Herrera o Sofía Vargas (Recepción) y pulsa "Entrar al Consultorio".'
                        : 'Click Admin (full access), Dra. Laura Mendoza, Dr. Carlos Herrera, or Sofía Vargas (Front Desk), then click "Enter Clinic EHR".'}
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3 rounded-2xl bg-obsidian/70 border border-white/10">
                  <span className="w-6 h-6 rounded-lg bg-cyanBrand text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-white">
                      {isEs ? 'Explora los 3 pacientes precargados' : 'Explore the 3 preloaded patients'}
                    </p>
                    <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Abre a Camila Fernández, Alejandro Morales o Mateo Delgado para revisar citas, alertas médicas, alergias, odontogramas guardados, pagos y recetas PDF.'
                        : 'Open Camila Fernández, Alejandro Morales, or Mateo Delgado to explore appointments, medical alerts, saved odontograms, payments, and PDF prescriptions.'}
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3 rounded-2xl bg-obsidian/70 border border-white/10">
                  <span className="w-6 h-6 rounded-lg bg-emerald-400 text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-white flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{isEs ? 'Prueba el Agente de Voz y Cámara USB' : 'Try the Voice Agent & USB Camera'}</span>
                    </p>
                    <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Pulsa "Apolonia Voz" o "?" en la barra superior para ver la guía de comandos. En Consulta prueba dictar el Odontograma FDI ("Apolonia pieza 34 caries mesial") o la Cámara Intraoral.'
                        : 'Click "Apolonia Voice" or "?" in the top bar for the command guide. Inside a visit, try dictating the FDI Odontogram or USB Intraoral Camera.'}
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3 rounded-2xl bg-obsidian/70 border border-white/10">
                  <span className="w-6 h-6 rounded-lg bg-cyanBrand text-obsidian font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    4
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
                      <span>{isEs ? 'Reportes, Catálogos y Tema Claro/Oscuro' : 'Reports, Catalogs & Light/Dark Theme'}</span>
                    </p>
                    <p className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      {isEs
                        ? 'Con Administrador entra a Reportes (gráficas imprimibles), 11 Catálogos e Integraciones. Desde tu perfil arriba a la derecha puedes cambiar entre tema Oscuro/Claro e idioma ES/EN.'
                        : 'With Admin, visit Reports (printable charts), 11 Catalogs, and Integrations. Switch Dark/Light theme and ES/EN from the top-right account menu.'}
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            {/* Public Patient Booking Banner */}
            <button
              type="button"
              onClick={onOpenPublicBooking}
              className="w-full p-4 rounded-2xl bg-cyanBrand/10 hover:bg-cyanBrand/20 border border-cyanBrand/45 flex items-center justify-between gap-3 transition-all cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-cyanBrand/20 text-cyanBrand flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">
                    {isEs ? '¿Eres paciente? Agenda tu cita en línea' : 'Are you a patient? Book online'}
                  </p>
                  <p className="text-xs text-cyanBrand">
                    {isEs ? 'Ir al portal público de auto-agendamiento →' : 'Go to the public self-booking portal →'}
                  </p>
                </div>
              </div>
            </button>

            <p className="text-center text-xs text-slate-500">
              Apolonia • {isEs ? 'Sesiones protegidas con BCrypt + JWT + Auditoría' : 'Protected with BCrypt + JWT + Audit Log'}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
