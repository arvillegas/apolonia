import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Globe,
  Info,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type { AuthSession } from '../types/clinic';
import { RequiredMark } from './RequiredMark';

interface Props {
  lang: Lang;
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

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function LoginPage({ lang, onToggleLang, onLoginSuccess, onOpenPublicBooking }: Props) {
  const isEs = lang === 'es';

  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [slowWarmup, setSlowWarmup] = useState(false);
  const [serverStatus, setServerStatus] = useState<'checking' | 'ready' | 'waking'>('checking');
  const [error, setError] = useState<string | null>(null);

  // Silent background warm-up ping so Render wakes up while the user reads the demo guide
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

    return () => {
      active = false;
      window.clearTimeout(slowHintTimer);
    };
  }, []);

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

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-white circuit-bg overflow-x-clip">
      {/* Top Bar */}
      <header className="w-full border-b border-white/10 bg-obsidian/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src="/apolonia-icon.png"
              alt="Apolonia Logo"
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white p-1 object-contain border border-cyanBrand/40 shadow-cyan-glow shrink-0"
            />
            <div className="flex flex-col leading-none">
              <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-white">
                Apolonia
              </span>
              <span className="font-display font-bold text-[9px] sm:text-[10px] tracking-[0.16em] text-cyanBrand uppercase mt-0.5">
                {isEs ? 'CLÍNICAS DENTALES' : 'DENTAL CLINICS'}
              </span>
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
                <img
                  src="/apolonia-logo.png"
                  alt="Apolonia — Sistema para Clínicas Dentales"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-2 object-contain border border-cyanBrand/40 shadow-cyan-glow"
                />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-[11px] font-bold uppercase tracking-wider mb-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Acceso Multi-Odontólogo JWT' : 'Multi-Dentist JWT Access'}</span>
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

            {/* Compact 15s cloud cold-start notice (visible immediately on mobile too) */}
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
                    {isEs ? 'Prueba el portal público de auto-agendamiento sin cuenta →' : 'Try the public self-booking portal without login →'}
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
