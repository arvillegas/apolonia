import { useState, type FormEvent } from 'react';
import { AlertTriangle, Calendar, Eye, EyeOff, Globe, Lock, ShieldCheck, User } from 'lucide-react';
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
    roleEn: 'Front Desk',
  },
  {
    username: 'admin',
    label: 'Administrador',
    roleEs: 'Dirección / Gestión',
    roleEn: 'Clinic Admin',
  },
];

export function LoginPage({ lang, onToggleLang, onLoginSuccess, onOpenPublicBooking }: Props) {
  const isEs = lang === 'es';

  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await api.login(identificador, password);
      onLoginSuccess(session);
    } catch (err) {
      setError((err as Error).message || (isEs ? 'No se pudo iniciar sesión.' : 'Login failed.'));
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(username: string) {
    setIdentificador(username);
    setPassword('Muluc2026!');
    setError(null);
  }

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-white circuit-bg">
      {/* Top Bar */}
      <header className="w-full border-b border-white/10 bg-obsidian/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/apolonia-icon.png"
              alt="Apolonia Logo"
              className="w-11 h-11 rounded-xl bg-white p-1 object-contain border border-cyanBrand/40 shadow-cyan-glow shrink-0"
            />
            <div className="flex flex-col leading-none">
              <span className="font-display font-extrabold text-xl tracking-tight text-white">Apolonia</span>
              <span className="font-display font-bold text-[10px] tracking-[0.18em] text-cyanBrand uppercase mt-0.5">
                {isEs ? 'CLÍNICAS DENTALES' : 'DENTAL CLINICS'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold tracking-wider transition-all cursor-pointer"
          >
            <Globe className="w-4 h-4 text-cyanBrand" />
            <span className={lang === 'es' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>ES</span>
            <span className="text-slate-500">|</span>
            <span className={lang === 'en' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>EN</span>
          </button>
        </div>
      </header>

      {/* Center Login Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="p-6 sm:p-8 rounded-3xl bg-card/95 border border-white/15 shadow-2xl space-y-6">
            {/* Branding */}
            <div className="text-center space-y-3">
              <div className="inline-flex justify-center">
                <img
                  src="/apolonia-logo.png"
                  alt="Apolonia — Sistema para Clínicas Dentales"
                  className="w-28 h-28 rounded-2xl bg-white p-2 object-contain border border-cyanBrand/40 shadow-cyan-glow"
                />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-[11px] font-bold uppercase tracking-wider mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Acceso Multi-Odontólogo JWT' : 'Multi-Dentist JWT Access'}</span>
                </div>
                <h1 className="font-display font-extrabold text-2xl text-white">
                  {isEs ? 'Iniciar Sesión' : 'Sign In'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  {isEs
                    ? 'Ingresa con tu cuenta de odontólogo, especialista o recepción.'
                    : 'Sign in with your dentist, specialist, or front-desk account.'}
                </p>
              </div>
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
                    placeholder="dra.mendoza o dra.mendoza@consultorio.local"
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
                  ? isEs
                    ? 'Verificando credenciales...'
                    : 'Verifying credentials...'
                  : isEs
                    ? 'Entrar al Consultorio'
                    : 'Enter Clinic EHR'}
              </button>
            </form>

            {/* Quick demo multi-dentist selector */}
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {isEs ? 'Cuentas de prueba (clave: Muluc2026!)' : 'Demo accounts (password: Muluc2026!)'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => fillDemo(acc.username)}
                    className="text-left p-2.5 rounded-xl bg-obsidian/80 border border-white/10 hover:border-cyanBrand/60 transition-all cursor-pointer"
                  >
                    <p className="text-xs font-bold text-white truncate">{acc.label}</p>
                    <p className="text-[10px] text-cyanBrand truncate">{isEs ? acc.roleEs : acc.roleEn}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Public Patient Booking Banner */}
          <button
            type="button"
            onClick={onOpenPublicBooking}
            className="w-full p-4 rounded-2xl bg-cyanBrand/10 hover:bg-cyanBrand/20 border border-cyanBrand/45 flex items-center justify-between gap-3 transition-all cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyanBrand/20 text-cyanBrand flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  {isEs ? '¿Eres paciente? Agenda tu cita en línea' : 'Are you a patient? Book online'}
                </p>
                <p className="text-xs text-cyanBrand">
                  {isEs ? 'Consulta fechas y horarios disponibles sin cuenta →' : 'View available dates & times without login →'}
                </p>
              </div>
            </div>
          </button>

          <p className="text-center text-xs text-slate-500">
            Apolonia • {isEs ? 'Sesiones protegidas con BCrypt + JWT + Auditoría' : 'Protected with BCrypt + JWT + Audit Log'}
          </p>
        </div>
      </main>
    </div>
  );
}
