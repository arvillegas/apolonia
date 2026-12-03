import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  MessageCircle,
  Play,
  Save,
  Send,
} from 'lucide-react';
import { api } from '../services/api';
import { RequiredMark } from './RequiredMark';
import type { Lang } from '../i18n/translations';
import type { WhatsappConfig, WhatsappLog } from '../types/clinic';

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
  'Europe/Madrid',
];

export function WhatsappSection({ lang, onToast }: Props) {
  const isEs = lang === 'es';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [runningBatch, setRunningBatch] = useState(false);

  const [config, setConfig] = useState<WhatsappConfig | null>(null);
  const [logs, setLogs] = useState<WhatsappLog[]>([]);

  // Form state
  const [habilitado, setHabilitado] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [apiVersion, setApiVersion] = useState('v21.0');
  const [nombrePlantilla, setNombrePlantilla] = useState('recordatorio_cita_dental');
  const [idiomaPlantilla, setIdiomaPlantilla] = useState('es_MX');
  const [usarPlantillaHolaMundo, setUsarPlantillaHolaMundo] = useState(false);
  const [horasAnticipacion, setHorasAnticipacion] = useState(24);
  const [enviarAlAgendar, setEnviarAlAgendar] = useState(false);
  const [codigoPaisDefault, setCodigoPaisDefault] = useState('52');
  const [zonaHoraria, setZonaHoraria] = useState('America/Mexico_City');

  // Test phone
  const [testPhone, setTestPhone] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, logList] = await Promise.all([api.getWhatsappConfig(), api.getWhatsappLogs()]);
      setConfig(cfg);
      setLogs(logList);
      setHabilitado(cfg.habilitado);
      setPhoneNumberId(cfg.phoneNumberId || '');
      setAccessToken('');
      setApiVersion(cfg.apiVersion || 'v21.0');
      setNombrePlantilla(cfg.nombrePlantilla || 'recordatorio_cita_dental');
      setIdiomaPlantilla(cfg.idiomaPlantilla || 'es_MX');
      setUsarPlantillaHolaMundo(cfg.usarPlantillaHolaMundo);
      setHorasAnticipacion(cfg.horasAnticipacion || 24);
      setEnviarAlAgendar(cfg.enviarAlAgendar);
      setCodigoPaisDefault(cfg.codigoPaisDefault || '52');
      setZonaHoraria(cfg.zonaHoraria || 'America/Mexico_City');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.saveWhatsappConfig({
        habilitado,
        phoneNumberId: phoneNumberId.trim() || null,
        accessToken: accessToken.trim() || null,
        apiVersion: apiVersion.trim() || 'v21.0',
        nombrePlantilla: nombrePlantilla.trim() || 'recordatorio_cita_dental',
        idiomaPlantilla: idiomaPlantilla.trim() || 'es_MX',
        usarPlantillaHolaMundo,
        horasAnticipacion: Number(horasAnticipacion) || 24,
        enviarAlAgendar,
        codigoPaisDefault: codigoPaisDefault.trim() || '52',
        zonaHoraria,
      });
      setConfig(updated);
      setAccessToken('');
      onToast(isEs ? 'Configuración de WhatsApp guardada.' : 'WhatsApp settings saved.');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  }

  async function handleTestSend(e: FormEvent) {
    e.preventDefault();
    if (!testPhone.trim()) return;
    setSendingTest(true);
    try {
      const res = await api.testWhatsapp(testPhone);
      await loadData();
      if (res.ok) {
        onToast(
          isEs
            ? `WhatsApp de prueba enviado a ${res.telefonoDestino} (ID: ${res.messageId || 'OK'}).`
            : `Test WhatsApp sent to ${res.telefonoDestino}.`
        );
      } else {
        onToast(`Error WhatsApp: ${res.error || 'revisa tus credenciales'}`, true);
      }
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSendingTest(false);
    }
  }

  async function handleRunNow() {
    setRunningBatch(true);
    try {
      const res = await api.runWhatsappSchedulerNow();
      await loadData();
      if (!res.ejecutado) {
        onToast(res.motivo || 'Integración deshabilitada.', true);
      } else {
        onToast(
          isEs
            ? `Revisión ejecutada: ${res.pendientesEncontradas ?? 0} pendientes, ${res.enviados} enviados, ${res.errores} errores.`
            : `Run completed: ${res.enviados} sent, ${res.errores} errors.`,
          res.errores > 0
        );
      }
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setRunningBatch(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 rounded-3xl bg-card border border-white/10 text-center text-sm text-slate-400">
        Cargando configuración de WhatsApp...
      </div>
    );
  }

  const isReady = Boolean(config?.habilitado && config?.phoneNumberId && config?.accessTokenConfigurado);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="p-6 rounded-3xl bg-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp Cloud API (Meta Oficial)</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            {isEs ? 'Recordatorios Automáticos de Citas por WhatsApp' : 'Automated WhatsApp Appointment Reminders'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            {isEs
              ? 'El sistema revisa cada 5 minutos las citas próximas y envía automáticamente el recordatorio al WhatsApp del paciente. Además, cada cita tiene un botón rápido wa.me gratuito.'
              : 'Checks upcoming appointments every 5 minutes and automatically sends WhatsApp reminders via Meta Cloud API.'}
          </p>
        </div>

        <div
          className={`px-4 py-3 rounded-2xl border flex items-center gap-2.5 shrink-0 ${
            isReady
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-obsidian border-white/15 text-slate-300'
          }`}
        >
          {isReady ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          )}
          <div className="text-xs">
            <p className="font-bold">{isReady ? 'Programador Activo' : 'Pendiente de configurar'}</p>
            <p className="text-[11px] opacity-80">
              {isReady ? `Envío ${config?.horasAnticipacion}h antes de cada cita` : 'Guarda Phone Number ID y Token'}
            </p>
          </div>
        </div>
      </div>

      {config?.ultimoError && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-100 text-xs sm:text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <strong>Último error de WhatsApp API:</strong> {config.ultimoError}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Form + Test + Logs (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={handleSave} className="p-6 rounded-3xl bg-card border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <h2 className="font-display font-bold text-lg text-white">Credenciales y Reglas de Envío</h2>
              <button
                type="button"
                onClick={handleRunNow}
                disabled={runningBatch}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                {runningBatch ? 'Revisando...' : 'Revisar citas pendientes ahora'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Phone Number ID (Meta)
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  placeholder="Ej. 482910384729104"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Access Token {config?.accessTokenConfigurado ? '(ya configurado)' : <RequiredMark />}
                </label>
                <input
                  type="password"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder={
                    config?.accessTokenConfigurado
                      ? '•••••••••• (deja vacío para conservar el actual)'
                      : 'EAAxxxxxxxxxxxxxxxx...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nombre de Plantilla
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={nombrePlantilla}
                  onChange={(e) => setNombrePlantilla(e.target.value)}
                  placeholder="recordatorio_cita_dental"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Idioma Plantilla
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={idiomaPlantilla}
                  onChange={(e) => setIdiomaPlantilla(e.target.value)}
                  placeholder="es_MX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Versión Graph API
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={apiVersion}
                  onChange={(e) => setApiVersion(e.target.value)}
                  placeholder="v21.0"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Anticipación (horas antes)
                  <RequiredMark />
                </label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  required
                  value={horasAnticipacion}
                  onChange={(e) => setHorasAnticipacion(Number(e.target.value) || 24)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Lada / País por defecto
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={codigoPaisDefault}
                  onChange={(e) => setCodigoPaisDefault(e.target.value)}
                  placeholder="52"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Zona horaria</label>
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

            <div className="space-y-2 pt-1 text-xs sm:text-sm text-slate-200">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={habilitado}
                  onChange={(e) => setHabilitado(e.target.checked)}
                  className="accent-emerald-400 w-4 h-4"
                />
                <span>Habilitar envío automático de recordatorios antes de cada cita</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enviarAlAgendar}
                  onChange={(e) => setEnviarAlAgendar(e.target.checked)}
                  className="accent-emerald-400 w-4 h-4"
                />
                <span>Enviar también WhatsApp de confirmación inmediatamente al crear una cita</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer text-amber-200">
                <input
                  type="checkbox"
                  checked={usarPlantillaHolaMundo}
                  onChange={(e) => setUsarPlantillaHolaMundo(e.target.checked)}
                  className="accent-amber-400 w-4 h-4"
                />
                <span>Modo prueba Sandbox (usar plantilla oficial "hello_world" de Meta sin parámetros)</span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-obsidian font-bold text-xs sm:text-sm cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Guardando...' : 'Guardar configuración'}
              </button>
            </div>
          </form>

          {/* Test Send Box */}
          <form onSubmit={handleTestSend} className="p-5 rounded-3xl bg-card border border-white/10 space-y-3">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-emerald-300">
              Enviar WhatsApp de Prueba
            </h3>
            <label className="block text-xs font-semibold text-slate-300">
              Teléfono destinatario
              <RequiredMark />
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="tel"
                required
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="Tu número con código de país (ej. +52 55 1234 5678)"
                className="flex-1 px-4 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
              <button
                type="submit"
                disabled={sendingTest}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                {sendingTest ? 'Enviando...' : 'Probar envío'}
              </button>
            </div>
          </form>

          {/* Recent Logs */}
          <div className="p-6 rounded-3xl bg-card border border-white/10 space-y-3">
            <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
              <History className="w-4 h-4 text-cyanBrand" />
              Bitácora de Envíos WhatsApp ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-slate-400">Aún no se han enviado mensajes vía WhatsApp Cloud API.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="p-3 rounded-xl bg-obsidian/80 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase mr-2 ${
                          l.estado === 'enviado'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-rose-500/20 text-rose-200'
                        }`}
                      >
                        {l.estado}
                      </span>
                      <span className="font-bold text-white">{l.pacienteNombre}</span>
                      <span className="text-cyanBrand font-mono ml-2">{l.telefonoDestino}</span>
                      <span className="text-slate-400 ml-2">({l.tipo})</span>
                      {l.detalleError && <p className="text-rose-300 text-[11px] mt-1">{l.detalleError}</p>}
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {new Date(l.enviadoEn).toLocaleString('es-MX')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Setup Guide (4 cols) */}
        <div className="lg:col-span-4 p-6 rounded-3xl bg-card border border-white/10 space-y-4">
          <h3 className="font-display font-bold text-base text-emerald-300">
            Guía de Configuración (Meta Cloud API)
          </h3>
          <ol className="space-y-2.5 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
            <li>
              Entra a{' '}
              <a
                href="https://developers.facebook.com/"
                target="_blank"
                rel="noreferrer"
                className="text-cyanBrand underline inline-flex items-center gap-0.5"
              >
                Meta for Developers <ExternalLink className="w-3 h-3" />
              </a>{' '}
              y crea una aplicación de tipo <strong>Business</strong>.
            </li>
            <li>
              Agrega el producto <strong>WhatsApp</strong> y entra a <em>API Setup</em> para copiar tu{' '}
              <strong>Phone Number ID</strong> y <strong>Access Token</strong>.
            </li>
            <li>
              Para probar gratis en 1 minuto, activa el checkbox <strong>Modo prueba Sandbox (hello_world)</strong>,
              agrega tu número en Meta y pulsa <strong>Probar envío</strong>.
            </li>
            <li>
              Para producción, crea una plantilla de tipo <strong>Utilidad</strong> llamada{' '}
              <code className="text-cyanBrand">recordatorio_cita_dental</code> (idioma <code className="text-cyanBrand">es_MX</code>) con 4 variables:
              <div className="mt-2 p-2.5 rounded-xl bg-obsidian border border-white/10 text-[11px] text-slate-200 italic">
                &ldquo;Hola {'{{1}}'}, te recordamos tu cita dental el {'{{2}}'} con {'{{3}}'} en {'{{4}}'}. ¡Te esperamos!&rdquo;
              </div>
            </li>
            <li>
              Desactiva el modo Sandbox, guarda y habilita el envío automático. El backend enviará los recordatorios
              automáticamente sin intervención manual.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
