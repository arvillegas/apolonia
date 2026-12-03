import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, Copy, ExternalLink, Save } from 'lucide-react';
import { api } from '../services/api';
import { RequiredMark } from './RequiredMark';
import type { Lang } from '../i18n/translations';
import type { AgendaPublicaConfig, CatalogoConsultorio, DiaHorario } from '../types/clinic';

interface Props {
  consultorios: CatalogoConsultorio[];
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

export function PublicBookingConfigSection({ consultorios, lang, onToast }: Props) {
  const isEs = lang === 'es';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [habilitada, setHabilitada] = useState(true);
  const [duracionCitaMin, setDuracionCitaMin] = useState(45);
  const [anticipacionMinHoras, setAnticipacionMinHoras] = useState(2);
  const [diasAnticipacionMax, setDiasAnticipacionMax] = useState(30);
  const [consultarGoogleFreebusy, setConsultarGoogleFreebusy] = useState(true);
  const [consultorioDefault, setConsultorioDefault] = useState('Sillón 1');
  const [zonaHoraria, setZonaHoraria] = useState('America/Mexico_City');
  const [mensajeBienvenida, setMensajeBienvenida] = useState('');
  const [horarioSemanal, setHorarioSemanal] = useState<DiaHorario[]>([]);

  const publicUrl = `${window.location.origin}/agendar`;

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const cfg: AgendaPublicaConfig = await api.getAgendaPublicaConfig();
      setHabilitada(cfg.habilitada);
      setDuracionCitaMin(cfg.duracionCitaMin);
      setAnticipacionMinHoras(cfg.anticipacionMinHoras);
      setDiasAnticipacionMax(cfg.diasAnticipacionMax);
      setConsultarGoogleFreebusy(cfg.consultarGoogleFreebusy);
      setConsultorioDefault(cfg.consultorioDefault || 'Sillón 1');
      setZonaHoraria(cfg.zonaHoraria || 'America/Mexico_City');
      setMensajeBienvenida(cfg.mensajeBienvenida || '');
      setHorarioSemanal(cfg.horarioSemanal || []);
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  function updateDay(index: number, patch: Partial<DiaHorario>) {
    setHorarioSemanal((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.saveAgendaPublicaConfig({
        habilitada,
        duracionCitaMin: Number(duracionCitaMin) || 45,
        anticipacionMinHoras: Number(anticipacionMinHoras) || 0,
        diasAnticipacionMax: Number(diasAnticipacionMax) || 30,
        consultarGoogleFreebusy,
        consultorioDefault,
        zonaHoraria,
        mensajeBienvenida,
        horarioSemanal,
      });
      onToast(isEs ? 'Horario laboral y portal de citas actualizados.' : 'Business hours & booking portal saved.');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  }

  function copyLink() {
    navigator.clipboard?.writeText(publicUrl);
    onToast(isEs ? 'Enlace del portal público copiado.' : 'Public booking link copied.');
  }

  if (loading) {
    return (
      <div className="p-8 rounded-3xl bg-card border border-white/10 text-center text-sm text-slate-400">
        Cargando configuración del portal público...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero + Direct Link */}
      <div className="p-6 rounded-3xl bg-card border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-xs font-bold uppercase tracking-wider mb-2">
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{isEs ? 'Portal Público de Pacientes + Horario Laboral' : 'Public Patient Booking & Hours'}</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            {isEs ? 'Configuración de Agenda Pública y Horarios' : 'Public Booking & Business Hours'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            {isEs
              ? 'Define los días y horarios laborales disponibles. El portal cruza estos horarios con tus citas en PostgreSQL y con los eventos ocupados en Google Calendar.'
              : 'Configure clinic business hours. The public portal checks both PostgreSQL appointments and Google Calendar busy times.'}
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-obsidian border border-cyanBrand/40 space-y-2 shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
            Enlace para compartir con pacientes
          </p>
          <div className="flex items-center gap-2">
            <code className="text-xs text-white">{publicUrl}</code>
            <button
              type="button"
              onClick={copyLink}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Copiar enlace"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <a
              href="/agendar"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyanBrand text-obsidian text-xs font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Abrir
            </a>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* General Rules */}
        <div className="p-6 rounded-3xl bg-card border border-white/10 space-y-4">
          <h2 className="font-display font-bold text-lg text-white">Reglas Generales de Reserva</h2>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Duración de cada cita</label>
              <select
                value={duracionCitaMin}
                onChange={(e) => setDuracionCitaMin(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              >
                {[15, 20, 30, 45, 60, 90].map((m) => (
                  <option key={m} value={m}>
                    {m} minutos
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Anticipación mínima (horas)</label>
              <input
                type="number"
                min={0}
                max={168}
                value={anticipacionMinHoras}
                onChange={(e) => setAnticipacionMinHoras(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Días máximos hacia adelante</label>
              <input
                type="number"
                min={1}
                max={180}
                value={diasAnticipacionMax}
                onChange={(e) => setDiasAnticipacionMax(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Consultorio por defecto</label>
              <select
                value={consultorioDefault}
                onChange={(e) => setConsultorioDefault(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              >
                {consultorios.length > 0 ? (
                  consultorios.map((c) => (
                    <option key={c.id} value={c.nombre}>
                      {c.nombre}
                    </option>
                  ))
                ) : (
                  <option value="Sillón 1">Sillón 1</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Zona horaria</label>
              <select
                value={zonaHoraria}
                onChange={(e) => setZonaHoraria(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Mensaje de bienvenida al paciente
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={mensajeBienvenida}
                onChange={(e) => setMensajeBienvenida(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-xs sm:text-sm text-slate-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={habilitada}
                onChange={(e) => setHabilitada(e.target.checked)}
                className="accent-cyanBrand w-4 h-4"
              />
              <span>Portal público habilitado</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={consultarGoogleFreebusy}
                onChange={(e) => setConsultarGoogleFreebusy(e.target.checked)}
                className="accent-cyanBrand w-4 h-4"
              />
              <span>Bloquear horarios ocupados en Google Calendar (FreeBusy)</span>
            </label>
          </div>
        </div>

        {/* Configurable Weekly Schedule */}
        <div className="p-6 rounded-3xl bg-card border border-white/10 space-y-4">
          <div>
            <h2 className="font-display font-bold text-lg text-white">Horario Laboral Semanal</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Activa los días de atención, ajusta apertura/cierre y opcionalmente define un horario de comida (déjalo vacío para horario corrido).
            </p>
          </div>

          <div className="space-y-2.5">
            {horarioSemanal.map((day, idx) => (
              <div
                key={day.dia}
                className={`p-3.5 rounded-2xl border grid grid-cols-1 md:grid-cols-12 gap-3 items-center ${
                  day.activo ? 'bg-obsidian/85 border-white/15' : 'bg-obsidian/40 border-white/5 opacity-60'
                }`}
              >
                <div className="md:col-span-3 flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={day.activo}
                    onChange={(e) => updateDay(idx, { activo: e.target.checked })}
                    className="accent-cyanBrand w-4 h-4 cursor-pointer"
                  />
                  <span className="font-bold text-sm text-white">{day.etiqueta}</span>
                  {!day.activo && <span className="text-[11px] text-rose-300">(Cerrado)</span>}
                </div>

                <div className="md:col-span-4 flex items-center gap-2 text-xs">
                  <span className="text-slate-400">De</span>
                  <input
                    type="time"
                    disabled={!day.activo}
                    value={day.horaInicio}
                    onChange={(e) => updateDay(idx, { horaInicio: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white"
                  />
                  <span className="text-slate-400">a</span>
                  <input
                    type="time"
                    disabled={!day.activo}
                    value={day.horaFin}
                    onChange={(e) => updateDay(idx, { horaFin: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white"
                  />
                </div>

                <div className="md:col-span-5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-400">Comida:</span>
                  <input
                    type="time"
                    disabled={!day.activo}
                    value={day.descansoInicio || ''}
                    onChange={(e) => updateDay(idx, { descansoInicio: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white"
                  />
                  <span className="text-slate-400">a</span>
                  <input
                    type="time"
                    disabled={!day.activo}
                    value={day.descansoFin || ''}
                    onChange={(e) => updateDay(idx, { descansoFin: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white"
                  />
                  {(day.descansoInicio || day.descansoFin) && day.activo && (
                    <button
                      type="button"
                      onClick={() => updateDay(idx, { descansoInicio: '', descansoFin: '' })}
                      className="text-[11px] text-slate-400 hover:text-cyanBrand underline cursor-pointer"
                    >
                      Sin pausa
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-sm shadow-indigo-glow cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Guardando...' : 'Guardar horario laboral y portal'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
