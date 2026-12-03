import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  RefreshCw,
  Save,
  Unlink,
} from 'lucide-react';
import { api } from '../services/api';
import { RequiredMark } from './RequiredMark';
import type { Lang } from '../i18n/translations';
import type { GoogleCalendarConfig, GoogleCalendarItem } from '../types/clinic';

interface Props {
  lang: Lang;
  onToast: (msg: string, isError?: boolean) => void;
}

const TIMEZONES = [
  'America/Mexico_City',
  'America/Monterrey',
  'America/Cancun',
  'America/Tijuana',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/Madrid',
];

export function GoogleCalendarSection({ lang, onToast }: Props) {
  const isEs = lang === 'es';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [loadingCals, setLoadingCals] = useState(false);

  const [config, setConfig] = useState<GoogleCalendarConfig | null>(null);
  const [calendars, setCalendars] = useState<GoogleCalendarItem[]>([]);

  // Form fields
  const [habilitado, setHabilitado] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const [googleClientSecret, setGoogleClientSecret] = useState('');
  const [calendarId, setCalendarId] = useState('primary');
  const [calendarNombre, setCalendarNombre] = useState('');
  const [zonaHoraria, setZonaHoraria] = useState('America/Mexico_City');
  const [enviarInvitacionPaciente, setEnviarInvitacionPaciente] = useState(true);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await api.getGoogleCalendarConfig();
      setConfig(cfg);
      setHabilitado(cfg.habilitado);
      setGoogleClientId(cfg.googleClientId || '');
      setGoogleClientSecret('');
      setCalendarId(cfg.calendarId || 'primary');
      setCalendarNombre(cfg.calendarNombre || '');
      setZonaHoraria(cfg.zonaHoraria || 'America/Mexico_City');
      setEnviarInvitacionPaciente(cfg.enviarInvitacionPaciente);

      if (cfg.conectado) {
        setLoadingCals(true);
        try {
          const list = await api.getGoogleCalendars();
          setCalendars(list);
        } catch {
          // ignore if token needs reconnect
        } finally {
          setLoadingCals(false);
        }
      } else {
        setCalendars([]);
      }
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const selectedCal = calendars.find((c) => c.id === calendarId);
      const updated = await api.saveGoogleCalendarConfig({
        habilitado,
        googleClientId: googleClientId.trim() || null,
        googleClientSecret: googleClientSecret.trim() || null,
        calendarId: calendarId.trim() || 'primary',
        calendarNombre: selectedCal ? selectedCal.summary : calendarNombre || null,
        zonaHoraria,
        enviarInvitacionPaciente,
      });
      setConfig(updated);
      setGoogleClientSecret('');
      onToast(isEs ? 'Configuración de Google Calendar guardada.' : 'Google Calendar settings saved.');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  }

  async function handleConnectGoogle() {
    try {
      // Guarda primero las credenciales si el usuario acaba de escribirlas
      if (googleClientId.trim() || googleClientSecret.trim()) {
        await api.saveGoogleCalendarConfig({
          habilitado: true,
          googleClientId: googleClientId.trim() || null,
          googleClientSecret: googleClientSecret.trim() || null,
          calendarId: calendarId.trim() || 'primary',
          calendarNombre: calendarNombre || null,
          zonaHoraria,
          enviarInvitacionPaciente,
        });
      }
      const { authUrl } = await api.getGoogleCalendarOAuthUrl();
      window.location.href = authUrl;
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleTest() {
    setTesting(true);
    try {
      const res = await api.testGoogleCalendar();
      onToast(
        isEs
          ? `Conexión verificada: ${res.googleEmail} · Calendario "${res.calendarSummary}".`
          : `Verified: ${res.googleEmail} · Calendar "${res.calendarSummary}".`
      );
      await loadConfig();
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setTesting(false);
    }
  }

  async function handleDisconnect() {
    try {
      await api.disconnectGoogleCalendar();
      await loadConfig();
      onToast(isEs ? 'Cuenta de Google Calendar desconectada.' : 'Google Calendar disconnected.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  function copyRedirectUri() {
    if (!config?.redirectUri) return;
    navigator.clipboard?.writeText(config.redirectUri);
    onToast(isEs ? 'URI de redirección copiada al portapapeles.' : 'Redirect URI copied.');
  }

  if (loading) {
    return (
      <div className="p-8 rounded-3xl bg-card border border-white/10 text-center text-sm text-slate-400">
        {isEs ? 'Cargando configuración de Google Calendar...' : 'Loading Google Calendar settings...'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="p-6 rounded-3xl bg-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-xs font-bold uppercase tracking-wider mb-2">
            <Calendar className="w-3.5 h-3.5" />
            <span>{isEs ? 'Integración Google Calendar (OAuth 2.0)' : 'Google Calendar Integration'}</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            {isEs ? 'Sincronización Automática de Citas con Google' : 'Automatic Appointment Sync with Google'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            {isEs
              ? 'Conecta la cuenta de Google del consultorio: cada cita agendada se creará automáticamente en el calendario elegido y se cancelará si cambias su estado a Cancelada.'
              : 'Connect your clinic Google account so every new appointment is created automatically in Google Calendar.'}
          </p>
        </div>

        {/* Status badge */}
        <div
          className={`px-4 py-3 rounded-2xl border flex items-center gap-2.5 shrink-0 ${
            config?.conectado && config?.habilitado
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : config?.conectado
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                : 'bg-obsidian border-white/15 text-slate-300'
          }`}
        >
          {config?.conectado ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          )}
          <div className="text-xs">
            <p className="font-bold">
              {config?.conectado
                ? config.habilitado
                  ? isEs
                    ? 'Conectado y Activo'
                    : 'Connected & Active'
                  : isEs
                    ? 'Conectado (Pausado)'
                    : 'Connected (Paused)'
                : isEs
                  ? 'Cuenta no conectada'
                  : 'Not connected'}
            </p>
            <p className="text-[11px] opacity-80">{config?.googleEmail || 'Sin cuenta autorizada'}</p>
          </div>
        </div>
      </div>

      {config?.ultimoError && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-100 text-xs sm:text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <strong>{isEs ? 'Último aviso de Google Calendar:' : 'Latest Google Calendar error:'}</strong>{' '}
            {config.ultimoError}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration Form (8 cols) */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-8 p-6 rounded-3xl bg-card border border-white/10 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <h2 className="font-display font-bold text-lg text-white">
              {isEs ? 'Configuración de la Cuenta de Google' : 'Google Account Configuration'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {config?.conectado && (
                <>
                  <button
                    type="button"
                    onClick={handleTest}
                    disabled={testing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
                    {isEs ? 'Probar conexión' : 'Test connection'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    {isEs ? 'Desconectar' : 'Disconnect'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleConnectGoogle}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white text-xs font-bold shadow-indigo-glow hover:opacity-95 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                {config?.conectado
                  ? isEs
                    ? 'Reconectar cuenta Google'
                    : 'Reconnect Google'
                  : isEs
                    ? 'Conectar con Google'
                    : 'Connect with Google'}
              </button>
            </div>
          </div>

          {/* Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Google Client ID
                <RequiredMark />
              </label>
              <input
                type="text"
                value={googleClientId}
                onChange={(e) => setGoogleClientId(e.target.value)}
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Google Client Secret {config?.clientSecretConfigurado ? '(ya configurado)' : <RequiredMark />}
              </label>
              <input
                type="password"
                value={googleClientSecret}
                onChange={(e) => setGoogleClientSecret(e.target.value)}
                placeholder={
                  config?.clientSecretConfigurado
                    ? '•••••••••• (deja vacío para conservar el actual)'
                    : 'GOCSPX-xxxxxxxxxxxxxxxx'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm font-mono"
              />
            </div>
          </div>

          {/* Redirect URI helper */}
          <div className="p-3.5 rounded-2xl bg-obsidian/90 border border-white/10 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand">
              {isEs ? 'URI de redirección autorizada (copiar en Google Cloud Console)' : 'Authorized Redirect URI'}
            </p>
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs text-slate-200 break-all">{config?.redirectUri}</code>
              <button
                type="button"
                onClick={copyRedirectUri}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copiar
              </button>
            </div>
          </div>

          {/* Calendar destination & Timezone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Calendario destino' : 'Target Calendar'}
              </label>
              {calendars.length > 0 ? (
                <select
                  value={calendarId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setCalendarId(id);
                    const found = calendars.find((c) => c.id === id);
                    if (found) setCalendarNombre(found.summary);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.summary} {c.primary ? '(Principal)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={calendarId}
                  onChange={(e) => setCalendarId(e.target.value)}
                  placeholder="primary"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm font-mono"
                />
              )}
              <p className="text-[11px] text-slate-500 mt-1">
                {loadingCals
                  ? 'Cargando calendarios de tu cuenta...'
                  : isEs
                    ? 'Usa "primary" para el calendario principal o selecciona uno al conectar tu cuenta.'
                    : 'Use "primary" or select a calendar once connected.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Zona horaria del consultorio' : 'Clinic Timezone'}
              </label>
              <select
                value={zonaHoraria}
                onChange={(e) => setZonaHoraria(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 pt-1 text-xs sm:text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={habilitado}
                onChange={(e) => setHabilitado(e.target.checked)}
                className="accent-cyanBrand w-4 h-4"
              />
              <span>
                {isEs
                  ? 'Sincronizar automáticamente cada cita nueva (y eliminar evento al cancelar)'
                  : 'Automatically sync every new appointment (and remove on cancellation)'}
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={enviarInvitacionPaciente}
                onChange={(e) => setEnviarInvitacionPaciente(e.target.checked)}
                className="accent-cyanBrand w-4 h-4"
              />
              <span>
                {isEs
                  ? 'Enviar invitación de Google Calendar al correo del paciente (si tiene email válido)'
                  : 'Send Google Calendar invite to patient email when available'}
              </span>
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-bold text-xs sm:text-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Guardando...' : isEs ? 'Guardar configuración' : 'Save settings'}
            </button>
          </div>
        </form>

        {/* Right: Quick 5-step setup guide (4 cols) */}
        <div className="lg:col-span-4 p-6 rounded-3xl bg-card border border-white/10 space-y-4">
          <h3 className="font-display font-bold text-base text-cyanBrand">
            {isEs ? '¿Cómo obtener Client ID y Secret? (3 min)' : 'How to get OAuth credentials (3 min)'}
          </h3>
          <ol className="space-y-2.5 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
            <li>
              Entra a{' '}
              <a
                href="https://console.cloud.google.com/"
                target="_blank"
                rel="noreferrer"
                className="text-cyanBrand underline inline-flex items-center gap-0.5"
              >
                Google Cloud Console <ExternalLink className="w-3 h-3" />
              </a>{' '}
              y crea o selecciona un proyecto.
            </li>
            <li>
              En <strong>APIs y servicios → Biblioteca</strong>, busca y habilita <strong>Google Calendar API</strong>.
            </li>
            <li>
              En <strong>Pantalla de consentimiento de OAuth</strong>, elige <em>Externo</em> y agrega tu correo en{' '}
              <em>Usuarios de prueba</em>.
            </li>
            <li>
              En <strong>Credenciales → Crear credenciales → ID de cliente de OAuth</strong>, elige{' '}
              <em>Aplicación web</em> y pega la <strong>URI de redirección autorizada</strong> mostrada a la izquierda.
            </li>
            <li>
              Copia aquí el <strong>Client ID</strong> y <strong>Client Secret</strong>, guarda y haz clic en{' '}
              <strong>Conectar con Google</strong>.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
