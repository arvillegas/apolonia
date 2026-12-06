import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  MessageCircle,
  Users,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { translations, type Lang } from '../i18n/translations';
import type { Cita, DashboardKpis, PacienteResumen, Personal } from '../types/clinic';
import { PatientSearchBar } from './PatientSearchBar';

interface Props {
  kpis: DashboardKpis | null;
  citas: Cita[];
  personal: Personal[];
  patients: PacienteResumen[];
  search: string;
  onSearchChange: (q: string) => void;
  selectedPatientId: string | null;
  loadingList: boolean;
  lang: Lang;
  onSelectPatient: (patientId: string) => void;
  onOpenNewPatient: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const currency = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n || 0);

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoToLocalDateKey(iso: string): string {
  try {
    return toLocalDateKey(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function formatTimeRange(startIso: string, endIso: string): string {
  try {
    const opts: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
    const s = new Date(startIso).toLocaleTimeString('es-MX', opts);
    const e = new Date(endIso).toLocaleTimeString('es-MX', opts);
    return `${s} – ${e}`;
  } catch {
    return startIso;
  }
}

function formatLongDate(dateKey: string, isEs: boolean): string {
  try {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(isEs ? 'es-MX' : 'en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return dateKey;
  }
}

const PENDING_STATES = new Set(['programada', 'confirmada', 'en_sala', 'en_atencion']);
const DONE_STATES = new Set(['completada']);

export function HomeDashboardSection({
  kpis,
  citas,
  personal,
  patients,
  search,
  onSearchChange,
  selectedPatientId,
  loadingList,
  lang,
  onSelectPatient,
  onOpenNewPatient,
  onRefresh,
  onToast,
}: Props) {
  const isEs = lang === 'es';
  const t = translations[lang];

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [statusFilter, setStatusFilter] = useState<'todas' | 'pendientes' | 'atendidas'>('todas');
  const [doctorFilter, setDoctorFilter] = useState<string>('todos');

  const odontologos = useMemo(
    () => personal.filter((p) => p.rol === 'odontologo' || p.rol === 'especialista'),
    [personal]
  );

  // Map dateKey -> counts for calendar indicators
  const countsByDate = useMemo(() => {
    const map: Record<string, { total: number; pending: number; done: number }> = {};
    for (const c of citas) {
      if (doctorFilter !== 'todos' && c.odontologoId !== doctorFilter) continue;
      const key = isoToLocalDateKey(c.fechaHoraInicio);
      if (!map[key]) map[key] = { total: 0, pending: 0, done: 0 };
      map[key].total++;
      if (PENDING_STATES.has(c.estado)) map[key].pending++;
      if (DONE_STATES.has(c.estado)) map[key].done++;
    }
    return map;
  }, [citas, doctorFilter]);

  // Appointments for selected date sorted chronologically
  const dayAppointments = useMemo(() => {
    return citas
      .filter((c) => {
        if (isoToLocalDateKey(c.fechaHoraInicio) !== selectedDate) return false;
        if (doctorFilter !== 'todos' && c.odontologoId !== doctorFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(a.fechaHoraInicio).getTime() - new Date(b.fechaHoraInicio).getTime());
  }, [citas, selectedDate, doctorFilter]);

  const pendingAppointments = useMemo(
    () => dayAppointments.filter((c) => PENDING_STATES.has(c.estado)),
    [dayAppointments]
  );
  const attendedAppointments = useMemo(
    () => dayAppointments.filter((c) => DONE_STATES.has(c.estado)),
    [dayAppointments]
  );
  const cancelledAppointments = useMemo(
    () => dayAppointments.filter((c) => !PENDING_STATES.has(c.estado) && !DONE_STATES.has(c.estado)),
    [dayAppointments]
  );

  // Build calendar cells (Monday-first grid)
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewMonth.year, viewMonth.month, 1);
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: Array<{ key: string; day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ key: `pad-${i}`, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ key: dateKey, day: d });
    }
    return cells;
  }, [viewMonth]);

  const monthTitle = useMemo(() => {
    const dt = new Date(viewMonth.year, viewMonth.month, 1);
    return dt.toLocaleDateString(isEs ? 'es-MX' : 'en-US', { month: 'long', year: 'numeric' });
  }, [viewMonth, isEs]);

  function shiftMonth(delta: number) {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  function jumpToDate(dateKey: string) {
    setSelectedDate(dateKey);
    const [y, m] = dateKey.split('-').map(Number);
    if (y && m) {
      setViewMonth({ year: y, month: m - 1 });
    }
  }

  async function handleQuickState(citaId: string, estado: string) {
    try {
      await api.actualizarEstadoCita(citaId, estado);
      await onRefresh();
      onToast(isEs ? `Cita actualizada a "${estado}".` : `Appointment updated to "${estado}".`);
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  function renderAppointmentCard(a: Cita, variant: 'pending' | 'done' | 'cancelled') {
    const borderClass =
      variant === 'done'
        ? 'border-emerald-400/35 bg-emerald-500/5 hover:border-emerald-400/60'
        : variant === 'cancelled'
          ? 'border-white/10 bg-obsidian/50 opacity-70 hover:opacity-100'
          : a.estado === 'en_atencion'
            ? 'border-cyanBrand bg-cyanBrand/10 shadow-cyan-glow'
            : a.estado === 'en_sala'
              ? 'border-indigoBrand/60 bg-indigoBrand/10 hover:border-cyanBrand/60'
              : 'border-white/10 bg-obsidian/85 hover:border-cyanBrand/50';

    const statusBadgeClass =
      variant === 'done'
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
        : variant === 'cancelled'
          ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
          : a.estado === 'en_atencion'
            ? 'bg-cyanBrand/25 text-cyanBrand border-cyanBrand/60'
            : a.estado === 'en_sala'
              ? 'bg-indigoBrand/30 text-indigo-200 border-indigoBrand/50'
              : 'bg-amber-500/20 text-amber-200 border-amber-400/40';

    return (
      <div
        key={a.id}
        className={`p-4 rounded-2xl border transition-all flex flex-col gap-3 ${borderClass}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="px-3 py-2 rounded-xl bg-card border border-white/10 text-center shrink-0">
              <p className="text-xs font-mono font-extrabold text-cyanBrand">
                {formatTimeRange(a.fechaHoraInicio, a.fechaHoraFin)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">{a.duracionMinutos} min</p>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono font-bold text-cyanBrand">{a.numeroExpediente}</span>
                <button
                  type="button"
                  onClick={() => onSelectPatient(a.pacienteId)}
                  className="font-display font-bold text-base text-white hover:text-cyanBrand transition-colors text-left cursor-pointer truncate"
                >
                  {a.pacienteNombre}
                </button>
                {a.origen === 'portal_publico' && (
                  <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 border border-indigoBrand/50 text-indigo-200 text-[10px] font-bold">
                    Portal Web
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">{a.motivo}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {a.odontologoNombre}
                {a.consultorioSala ? ` • ${a.consultorioSala}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase ${statusBadgeClass}`}>
              {a.estado.replace('_', ' ')}
            </span>
            <button
              type="button"
              onClick={() => onSelectPatient(a.pacienteId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-extrabold text-xs cursor-pointer"
            >
              <span>{variant === 'pending' ? (isEs ? 'Atender / Expediente' : 'Open / Treat') : isEs ? 'Ver Expediente' : 'Open Record'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Secondary actions row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {a.googleSyncStatus === 'sincronizada' && a.googleEventLink && (
              <a
                href={a.googleEventLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[10px] font-semibold"
              >
                <ExternalLink className="w-3 h-3" /> Google Calendar
              </a>
            )}
            {a.recordatorioEnviado && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[10px] font-semibold">
                <MessageCircle className="w-3 h-3" /> WhatsApp enviado
              </span>
            )}
          </div>

          {variant === 'pending' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {a.estado !== 'en_sala' && a.estado !== 'en_atencion' && (
                <button
                  type="button"
                  onClick={() => handleQuickState(a.id, 'en_sala')}
                  className="px-2.5 py-1 rounded-lg bg-indigoBrand/30 hover:bg-indigoBrand/50 text-indigo-100 text-[11px] font-bold cursor-pointer"
                >
                  {isEs ? 'En sala' : 'Checked in'}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleQuickState(a.id, 'completada')}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-[11px] font-bold cursor-pointer"
              >
                {isEs ? 'Marcar atendida' : 'Mark attended'}
              </button>
              <button
                type="button"
                onClick={() => handleQuickState(a.id, 'cancelada')}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] font-bold cursor-pointer"
              >
                {isEs ? 'Cancelar' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 1. Clinic KPI Summary Banner (moved from Expedientes to Home) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-card border border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t.kpiPatients}</p>
            <p className="font-display font-extrabold text-3xl text-white mt-1">
              {kpis?.totalPacientes ?? '—'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-cyanBrand/15 text-cyanBrand flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t.kpiAppts}</p>
            <p className="font-display font-extrabold text-3xl text-cyanBrand mt-1">
              {kpis?.citasProgramadas ?? '—'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigoBrand/25 text-cyanBrand flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t.kpiNotes}</p>
            <p className="font-display font-extrabold text-3xl text-white mt-1">
              {kpis?.totalConsultas ?? '—'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-cyanBrand/15 text-cyanBrand flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t.kpiBalance}</p>
            <p className="font-display font-extrabold text-2xl text-amber-300 mt-1">
              {kpis ? currency(kpis.saldoPendienteTotal) : '—'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigoBrand/25 text-amber-300 flex items-center justify-center">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 2. Duplicated Horizontal Search Patient Bar + New Patient Button */}
      <PatientSearchBar
        patients={patients}
        search={search}
        onSearchChange={onSearchChange}
        selectedId={selectedPatientId}
        loadingList={loadingList}
        lang={lang}
        onSelectPatient={onSelectPatient}
        onOpenNewPatient={onOpenNewPatient}
        inputId="homePatientSearchInput"
      />

      {/* 3. Interactive Calendar + Daily Appointments Board */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Interactive Calendar */}
        <div className="lg:col-span-4 p-5 rounded-3xl bg-card border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-cyanBrand" />
              <h2 className="font-display font-bold text-base text-white capitalize">{monthTitle}</h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label={isEs ? 'Mes anterior' : 'Previous month'}
                className="p-1.5 rounded-lg bg-obsidian border border-white/10 hover:border-cyanBrand text-slate-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToDate(todayKey)}
                className="px-2.5 py-1 rounded-lg bg-cyanBrand/15 hover:bg-cyanBrand/25 text-cyanBrand text-xs font-bold cursor-pointer"
              >
                {isEs ? 'Hoy' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label={isEs ? 'Mes siguiente' : 'Next month'}
                className="p-1.5 rounded-lg bg-obsidian border border-white/10 hover:border-cyanBrand text-slate-300 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Direct date input for fast jumps */}
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) jumpToDate(e.target.value);
            }}
            aria-label={isEs ? 'Seleccionar fecha' : 'Select date'}
            className="w-full px-3.5 py-2 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-xs font-mono"
          />

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {(isEs ? ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map(
              (d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              )
            )}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              if (cell.day === null) {
                return <div key={cell.key} className="h-10" />;
              }
              const info = countsByDate[cell.key];
              const isSelected = cell.key === selectedDate;
              const isToday = cell.key === todayKey;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDate(cell.key)}
                  className={`h-11 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-cyanBrand text-obsidian border-cyanBrand shadow-cyan-glow'
                      : isToday
                        ? 'bg-indigoBrand/25 border-cyanBrand/60 text-white'
                        : info
                          ? 'bg-obsidian/90 border-white/15 text-white hover:border-cyanBrand/50'
                          : 'bg-obsidian/40 border-white/5 text-slate-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span>{cell.day}</span>
                  {info && (
                    <span className="flex items-center gap-0.5">
                      {info.pending > 0 && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-obsidian' : 'bg-amber-400'}`}
                          title={`${info.pending} pendiente(s)`}
                        />
                      )}
                      {info.done > 0 && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-emerald-900' : 'bg-emerald-400'}`}
                          title={`${info.done} atendida(s)`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Counters */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
            <div className="p-2.5 rounded-xl bg-obsidian/80 border border-white/10">
              <p className="text-[10px] uppercase font-bold text-slate-400">{isEs ? 'Total' : 'Total'}</p>
              <p className="font-display font-extrabold text-lg text-white">{dayAppointments.length}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30">
              <p className="text-[10px] uppercase font-bold text-amber-300">{isEs ? 'Pendientes' : 'Pending'}</p>
              <p className="font-display font-extrabold text-lg text-amber-200">{pendingAppointments.length}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
              <p className="text-[10px] uppercase font-bold text-emerald-300">{isEs ? 'Atendidas' : 'Attended'}</p>
              <p className="font-display font-extrabold text-lg text-emerald-200">{attendedAppointments.length}</p>
            </div>
          </div>
        </div>

        {/* Right Column: Daily Appointments List (Pending + Attended) */}
        <div className="lg:col-span-8 p-6 rounded-3xl bg-card border border-white/10 space-y-5">
          {/* Day Header + Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-cyanBrand/15 text-cyanBrand text-[11px] font-bold uppercase tracking-wider">
                  {selectedDate === todayKey ? (isEs ? 'Agenda de Hoy' : "Today's Schedule") : isEs ? 'Agenda del Día' : 'Daily Schedule'}
                </span>
              </div>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white capitalize mt-1">
                {formatLongDate(selectedDate, isEs)}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5">
                <label className="text-[11px] font-semibold text-slate-400 shrink-0">
                  {isEs ? 'Odontólogo:' : 'Dentist:'}
                </label>
                <select
                  value={doctorFilter}
                  onChange={(e) => setDoctorFilter(e.target.value)}
                  aria-label={isEs ? 'Filtrar agenda por odontólogo' : 'Filter schedule by dentist'}
                  className="px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-xs text-white"
                >
                  <option value="todos">{isEs ? 'Todos los odontólogos' : 'All dentists'}</option>
                  {odontologos.map((o) => (
                    <option key={o.id} value={o.id}>
                      Dr(a). {o.nombre} {o.apellidos}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex p-1 rounded-xl bg-obsidian border border-white/10">
                {(
                  [
                    ['todas', isEs ? `Todas (${dayAppointments.length})` : `All (${dayAppointments.length})`],
                    ['pendientes', isEs ? `Pendientes (${pendingAppointments.length})` : `Pending (${pendingAppointments.length})`],
                    ['atendidas', isEs ? `Atendidas (${attendedAppointments.length})` : `Attended (${attendedAppointments.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      statusFilter === key
                        ? 'bg-cyanBrand/20 text-cyanBrand'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {dayAppointments.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Calendar className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-300">
                {isEs ? 'No hay citas programadas para esta fecha.' : 'No appointments scheduled for this date.'}
              </p>
              <p className="text-xs text-slate-400">
                {isEs
                  ? 'Selecciona otro día en el calendario (los días con punto tienen citas) o busca un paciente arriba.'
                  : 'Select another day on the calendar or search for a patient above.'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Section A: Citas Programadas / Pendientes */}
              {(statusFilter === 'todas' || statusFilter === 'pendientes') && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      {isEs
                        ? `Citas Programadas y Pendientes (${pendingAppointments.length})`
                        : `Scheduled & Pending (${pendingAppointments.length})`}
                    </h3>
                  </div>
                  {pendingAppointments.length === 0 ? (
                    <p className="text-xs text-slate-400 p-3.5 rounded-2xl bg-obsidian/60 border border-white/10">
                      {isEs ? 'No quedan citas pendientes para este día.' : 'No pending appointments left for this day.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {pendingAppointments.map((a) => renderAppointmentCard(a, 'pending'))}
                    </div>
                  )}
                </section>
              )}

              {/* Section B: Citas Ya Atendidas */}
              {(statusFilter === 'todas' || statusFilter === 'atendidas') && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {isEs
                        ? `Citas Ya Atendidas (${attendedAppointments.length})`
                        : `Attended Appointments (${attendedAppointments.length})`}
                    </h3>
                  </div>
                  {attendedAppointments.length === 0 ? (
                    <p className="text-xs text-slate-400 p-3.5 rounded-2xl bg-obsidian/60 border border-white/10">
                      {isEs ? 'Aún no hay citas atendidas en esta fecha.' : 'No attended appointments yet for this date.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {attendedAppointments.map((a) => renderAppointmentCard(a, 'done'))}
                    </div>
                  )}
                </section>
              )}

              {/* Section C: Canceladas / No asistió (only when present & viewing all) */}
              {statusFilter === 'todas' && cancelledAppointments.length > 0 && (
                <section className="space-y-2.5 pt-2 border-t border-white/10">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-400" />
                    {isEs
                      ? `Canceladas / No asistió (${cancelledAppointments.length})`
                      : `Cancelled / No-show (${cancelledAppointments.length})`}
                  </h3>
                  <div className="space-y-2.5">
                    {cancelledAppointments.map((a) => renderAppointmentCard(a, 'cancelled'))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
