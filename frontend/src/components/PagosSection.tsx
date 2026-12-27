import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  DollarSign,
  History,
  Lock,
  Receipt,
  RefreshCw,
  Search,
  TrendingUp,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type {
  DashboardKpis,
  ExpedienteCompleto,
  PacienteResumen,
  UserProfile,
} from '../types/clinic';
import { RequiredMark } from './RequiredMark';

interface Props {
  kpis?: DashboardKpis | null;
  patients: PacienteResumen[];
  initialPatientId?: string | null;
  currentUser: UserProfile;
  lang: Lang;
  onPaymentRecorded: () => Promise<void>;
  onOpenPatientRecord?: (patientId: string) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

const currency = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);

const formatDateTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleString('es-MX', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const METODO_LABELS: Record<string, { es: string; en: string }> = {
  efectivo: { es: 'Efectivo', en: 'Cash' },
  tarjeta_debito: { es: 'Tarjeta débito', en: 'Debit card' },
  tarjeta_credito: { es: 'Tarjeta crédito', en: 'Credit card' },
  transferencia: { es: 'Transferencia SPEI', en: 'Bank transfer' },
  seguro: { es: 'Seguro dental', en: 'Insurance' },
};

const ITEM_ESTADO_STYLES: Record<string, { labelEs: string; labelEn: string; cls: string }> = {
  pendiente: { labelEs: 'Pendiente', labelEn: 'Pending', cls: 'bg-amber-500/20 text-amber-200 border-amber-400/35' },
  en_proceso: { labelEs: 'En proceso', labelEn: 'In progress', cls: 'bg-cyanBrand/20 text-cyanBrand border-cyanBrand/35' },
  completado: { labelEs: 'Completado', labelEn: 'Completed', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35' },
  cancelado: { labelEs: 'Cancelado', labelEn: 'Cancelled', cls: 'bg-rose-500/20 text-rose-200 border-rose-400/35' },
};

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function PagosSection({
  kpis = null,
  patients,
  initialPatientId = null,
  currentUser,
  lang,
  onPaymentRecorded,
  onOpenPatientRecord,
  onToast,
}: Props) {
  const isEs = lang === 'es';
  const isAdmin = currentUser.rol === 'administrador';
  const isDoctor = currentUser.rol === 'odontologo' || currentUser.rol === 'especialista';
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(initialPatientId);
  const [expediente, setExpediente] = useState<ExpedienteCompleto | null>(null);
  const [loadingExpediente, setLoadingExpediente] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [lastRecordedReceipt, setLastRecordedReceipt] = useState<{
    patientName: string;
    monto: number;
    concepto: string;
    time: string;
  } | null>(null);

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const paymentFormRef = useRef<HTMLFormElement | null>(null);

  // Form state — Registrar Pago
  const [pagoPresupuestoId, setPagoPresupuestoId] = useState('');
  const [pagoMonto, setPagoMonto] = useState('');
  const [pagoMetodo, setPagoMetodo] = useState('tarjeta_debito');
  const [pagoReferencia, setPagoReferencia] = useState('');
  const [pagoConcepto, setPagoConcepto] = useState(isEs ? 'Pago de consulta dental' : 'Dental visit payment');
  const [pagoNotas, setPagoNotas] = useState('');

  useEffect(() => {
    if (initialPatientId) {
      setSelectedPatientId(initialPatientId);
    }
  }, [initialPatientId]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setDropdownOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const filteredPatients = useMemo(() => {
    const q = normalizeText(searchQuery.trim());
    if (!q) return patients;
    return patients.filter((p) => {
      const fullName = normalizeText(`${p.nombre} ${p.apellidos}`);
      const exp = normalizeText(p.numeroExpediente || '');
      const tel = normalizeText(p.telefonoPrincipal || '');
      const email = normalizeText(p.email || '');
      return fullName.includes(q) || exp.includes(q) || tel.includes(q) || email.includes(q);
    });
  }, [patients, searchQuery]);

  const loadPatientExpediente = useCallback(
    async (patientId: string) => {
      setLoadingExpediente(true);
      try {
        const data = await api.getExpediente(patientId);
        setExpediente(data);
        // Default to first budget with pending balance, otherwise first budget or general
        const firstPending = data.presupuestos.find((pr) => pr.saldoPendiente > 0);
        const defaultBudget = firstPending || data.presupuestos[0];
        setPagoPresupuestoId(defaultBudget ? defaultBudget.presupuestoId : '');
        setPagoConcepto(
          defaultBudget
            ? isEs
              ? `Abono · ${defaultBudget.planNombre}`
              : `Payment · ${defaultBudget.planNombre}`
            : isEs
              ? 'Pago de consulta dental'
              : 'Dental visit payment'
        );
      } catch (err) {
        onToast((err as Error).message, true);
      } finally {
        setLoadingExpediente(false);
      }
    },
    [isEs, onToast]
  );

  useEffect(() => {
    if (selectedPatientId) {
      loadPatientExpediente(selectedPatientId);
    } else {
      setExpediente(null);
    }
  }, [selectedPatientId, loadPatientExpediente]);

  const selectedBudget = useMemo(() => {
    if (!expediente || !pagoPresupuestoId) return null;
    return expediente.presupuestos.find((pr) => pr.presupuestoId === pagoPresupuestoId) || null;
  }, [expediente, pagoPresupuestoId]);

  const totals = useMemo(() => {
    if (!expediente) {
      return { totalPresupuestado: 0, totalPagado: 0, saldoPendiente: 0, totalPagosCount: 0 };
    }
    const totalPresupuestado = expediente.presupuestos.reduce(
      (acc, pr) => acc + (pr.totalPresupuestado || 0),
      0
    );
    const totalPagado = expediente.pagos
      .filter((pg) => pg.estado === 'completado')
      .reduce((acc, pg) => acc + (pg.monto || 0), 0);
    const saldoPendiente = expediente.presupuestos.reduce(
      (acc, pr) => acc + (pr.saldoPendiente || 0),
      0
    );
    return {
      totalPresupuestado,
      totalPagado,
      saldoPendiente,
      totalPagosCount: expediente.pagos.length,
    };
  }, [expediente]);

  const budgetByPlanId = useMemo(() => {
    const map = new Map<string, ExpedienteCompleto['presupuestos'][number]>();
    if (!expediente) return map;
    for (const pr of expediente.presupuestos) {
      map.set(pr.planId, pr);
    }
    return map;
  }, [expediente]);

  function handleSelectBudgetForPayment(presupuestoId: string, planNombre: string, saldoPendiente: number) {
    setPagoPresupuestoId(presupuestoId);
    setPagoMonto(saldoPendiente > 0 ? String(saldoPendiente) : '');
    setPagoConcepto(isEs ? `Pago · ${planNombre}` : `Payment · ${planNombre}`);
    paymentFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    if (!expediente) return;
    const montoNum = parseFloat(pagoMonto);
    if (Number.isNaN(montoNum) || montoNum <= 0) {
      onToast(isEs ? 'Ingresa un monto válido mayor a 0.' : 'Enter a valid amount greater than 0.', true);
      return;
    }
    setSavingPayment(true);
    try {
      const conceptSaved = pagoConcepto.trim() || (isEs ? 'Pago de consulta dental' : 'Dental visit payment');
      await api.registrarPago({
        pacienteId: expediente.paciente.id,
        presupuestoId: pagoPresupuestoId || null,
        citaId: null,
        monto: montoNum,
        metodoPago: pagoMetodo,
        referenciaTransaccion: pagoReferencia.trim() || null,
        concepto: conceptSaved,
        notas: pagoNotas.trim() || null,
        registradoPor: currentUser.personalId || null,
      });
      setLastRecordedReceipt({
        patientName: `${expediente.paciente.nombre} ${expediente.paciente.apellidos}`,
        monto: montoNum,
        concepto: conceptSaved,
        time: new Date().toLocaleTimeString(isEs ? 'es-MX' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
      setPagoMonto('');
      setPagoReferencia('');
      setPagoNotas('');
      await loadPatientExpediente(expediente.paciente.id);
      await onPaymentRecorded();
      onToast(
        isAdmin
          ? isEs
            ? 'Pago registrado y saldo actualizado.'
            : 'Payment recorded and balance updated.'
          : isEs
            ? 'Pago registrado correctamente.'
            : 'Payment recorded successfully.'
      );
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSavingPayment(false);
    }
  }

  if (isDoctor) {
    return (
      <div className="p-10 rounded-3xl bg-card border border-white/10 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-rose-300 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="font-display font-extrabold text-xl text-white">
          {isEs ? 'Acceso restringido' : 'Restricted Access'}
        </h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          {isEs
            ? 'El módulo de Pagos está reservado exclusivamente para Administración y personal de caja/asistencia.'
            : 'The Payments module is restricted to Administrators and front-desk/assistant staff.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="p-6 rounded-3xl bg-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
            <CreditCard className="w-3.5 h-3.5" />
            <span>
              {isAdmin
                ? isEs
                  ? 'Caja y Control Financiero'
                  : 'Billing & Financial Control'
                : isEs
                  ? 'Caja · Registro de Pagos'
                  : 'Front Desk · Record Payments'}
            </span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            {isAdmin
              ? isEs
                ? 'Pagos y Estado de Cuenta por Paciente'
                : 'Patient Payments & Account Statement'
              : isEs
                ? 'Registro de Pagos por Paciente'
                : 'Record Patient Payments'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            {isAdmin
              ? isEs
                ? 'Consulta el saldo general por cobrar, revisa presupuestos, historial de recibos y registra nuevos cobros o abonos.'
                : 'Review general receivables, patient budgets, payment history, and record new payments.'
              : isEs
                ? 'Busca y selecciona un paciente para registrar un nuevo pago o abono.'
                : 'Search and select a patient to record a new payment.'}
          </p>
        </div>

        {expediente && (
          <div className="flex items-center gap-2 shrink-0">
            {onOpenPatientRecord && (
              <button
                type="button"
                onClick={() => onOpenPatientRecord(expediente.paciente.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 hover:border-cyanBrand text-xs font-bold text-slate-200 hover:text-cyanBrand transition-all cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span>{isEs ? 'Ver Expediente' : 'Open Record'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => loadPatientExpediente(expediente.paciente.id)}
              disabled={loadingExpediente}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 hover:border-emerald-400 text-xs font-bold text-slate-200 hover:text-emerald-300 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingExpediente ? 'animate-spin' : ''}`} />
              <span>{isEs ? 'Actualizar' : 'Refresh'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Saldo por Cobrar General de la Clínica — EXCLUSIVO ADMINISTRADOR (movido desde Dashboard) */}
      {isAdmin && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 rounded-3xl bg-card border border-amber-400/35 flex items-center justify-between gap-4 shadow-lg">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                {isEs ? 'Saldo por Cobrar General' : 'Total Outstanding Balance'}
              </p>
              <p className="font-display font-extrabold text-3xl text-amber-300 mt-1">
                {kpis ? currency(kpis.saldoPendienteTotal) : '—'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {isEs ? 'Suma global pendiente de presupuestos activos' : 'Global pending balance across active budgets'}
              </p>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
              <CreditCard className="w-7 h-7" />
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-card border border-emerald-400/35 flex items-center justify-between gap-4 shadow-lg">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                {isEs ? 'Total Recaudado General' : 'Total Collected Revenue'}
              </p>
              <p className="font-display font-extrabold text-3xl text-emerald-300 mt-1">
                {kpis ? currency(kpis.totalRecaudado) : '—'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {isEs ? 'Pagos completados acumulados de la clínica' : 'Cumulative completed clinic payments'}
              </p>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
              <TrendingUp className="w-7 h-7" />
            </div>
          </div>
        </div>
      )}

      {/* Buscador de Paciente */}
      <div className="p-5 rounded-3xl bg-card border border-white/10 space-y-3">
        <label htmlFor="pagosPatientSearch" className="block text-xs font-bold uppercase tracking-wider text-cyanBrand">
          {isEs ? '1. Buscar y Seleccionar Paciente' : '1. Search & Select Patient'}
        </label>
        <div ref={searchBoxRef} className="relative">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-cyanBrand absolute left-4 pointer-events-none" />
            <input
              id="pagosPatientSearch"
              type="text"
              autoComplete="off"
              value={searchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder={
                isEs
                  ? 'Buscar paciente por nombre, apellidos, número de expediente o teléfono...'
                  : 'Search patient by name, record number, or phone...'
              }
              className="w-full pl-11 pr-24 py-3 rounded-2xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm placeholder-slate-400"
            />
            <div className="absolute right-3 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDropdownOpen(true);
                  }}
                  aria-label={isEs ? 'Limpiar búsqueda' : 'Clear search'}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="px-2 py-0.5 rounded-lg bg-card border border-white/10 text-[11px] font-mono text-slate-400">
                {filteredPatients.length}
              </span>
            </div>
          </div>

          {dropdownOpen && (
            <div
              role="listbox"
              className="absolute left-0 right-0 top-full mt-2 z-30 rounded-2xl bg-card border border-cyanBrand/40 shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-2 bg-obsidian/90 border-b border-white/10 flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase tracking-wider text-cyanBrand">
                  {isEs ? `Pacientes encontrados (${filteredPatients.length})` : `Patients (${filteredPatients.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {isEs ? 'Cerrar (Esc)' : 'Close (Esc)'}
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto p-2 space-y-1.5">
                {filteredPatients.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-5">
                    {isEs ? 'No se encontraron pacientes con ese criterio.' : 'No matching patients found.'}
                  </p>
                ) : (
                  filteredPatients.map((p) => {
                    const isSelected = p.id === selectedPatientId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedPatientId(p.id);
                          setSearchQuery(`${p.nombre} ${p.apellidos}`);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex flex-wrap items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-emerald-500/15 border-emerald-400/60'
                            : 'bg-obsidian/80 border-white/10 hover:border-cyanBrand/50 hover:bg-obsidian'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-cyanBrand">{p.numeroExpediente}</span>
                            <span className="font-display font-bold text-sm text-white truncate">
                              {p.nombre} {p.apellidos}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {p.telefonoPrincipal}
                            {p.email ? ` • ${p.email}` : ''}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-semibold text-slate-200 shrink-0">
                          {p.edad} {isEs ? 'años' : 'yrs'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Estado vacío o cargando */}
      {loadingExpediente && !expediente ? (
        <div className="p-12 rounded-3xl bg-card border border-white/10 text-center text-sm text-slate-400">
          {isEs ? 'Cargando tratamientos e historial de pagos...' : 'Loading treatments and payment history...'}
        </div>
      ) : !expediente ? (
        <div className="p-14 rounded-3xl bg-card border border-white/10 text-center space-y-3">
          <Wallet className="w-11 h-11 text-emerald-400/60 mx-auto" />
          <p className="text-base font-bold text-white">
            {isEs ? 'Selecciona un paciente para gestionar sus pagos' : 'Select a patient to manage payments'}
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {isEs
              ? 'Usa el buscador de arriba para elegir al paciente y consultar sus tratamientos, saldo pendiente e historial de recibos.'
              : 'Use the search box above to choose a patient and view their treatments, balance, and receipts.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Encabezado del Paciente + KPIs Financieros */}
          <div className="p-5 sm:p-6 rounded-3xl bg-card border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-xs font-bold">
                    {expediente.paciente.numeroExpediente}
                  </span>
                  <h2 className="font-display font-extrabold text-xl text-white">
                    {expediente.paciente.nombre} {expediente.paciente.apellidos}
                  </h2>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Tel: <strong className="text-slate-200">{expediente.paciente.telefonoPrincipal}</strong>
                  {expediente.paciente.email ? (
                    <>
                      {' '}
                      • <strong className="text-slate-200">{expediente.paciente.email}</strong>
                    </>
                  ) : null}
                  {expediente.paciente.aseguradora ? (
                    <>
                      {' '}
                      • {isEs ? 'Seguro' : 'Insurance'}:{' '}
                      <strong className="text-cyanBrand">{expediente.paciente.aseguradora}</strong>
                    </>
                  ) : null}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPatientId(null);
                  setSearchQuery('');
                }}
                className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                {isEs ? 'Cambiar paciente' : 'Change patient'}
              </button>
            </div>

            {isAdmin && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-obsidian/90 border border-white/10">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    {isEs ? 'Total Presupuestado' : 'Total Budgeted'}
                  </p>
                  <p className="font-display font-extrabold text-xl text-white mt-1">
                    {currency(totals.totalPresupuestado)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-obsidian/90 border border-emerald-400/30">
                  <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                    {isEs ? 'Total Pagado' : 'Total Paid'}
                  </p>
                  <p className="font-display font-extrabold text-xl text-emerald-300 mt-1">
                    {currency(totals.totalPagado)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-obsidian/90 border border-amber-400/30">
                  <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
                    {isEs ? 'Saldo Pendiente' : 'Remaining Balance'}
                  </p>
                  <p className="font-display font-extrabold text-xl text-amber-300 mt-1">
                    {currency(totals.saldoPendiente)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-obsidian/90 border border-cyanBrand/30">
                  <p className="text-[11px] uppercase tracking-wider text-cyanBrand font-semibold">
                    {isEs ? 'Pagos Registrados' : 'Recorded Payments'}
                  </p>
                  <p className="font-display font-extrabold text-xl text-cyanBrand mt-1">
                    {totals.totalPagosCount}
                  </p>
                </div>
              </div>
            )}
          </div>

          {!isAdmin && lastRecordedReceipt && (
            <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-100 text-xs sm:text-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                <p className="truncate">
                  <strong>{isEs ? 'Último cobro registrado:' : 'Last recorded payment:'}</strong>{' '}
                  {lastRecordedReceipt.patientName} · {currency(lastRecordedReceipt.monto)} ({lastRecordedReceipt.concepto}) · {lastRecordedReceipt.time}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLastRecordedReceipt(null)}
                className="text-emerald-200 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 2. Formulario: Registrar Nuevo Pago o Abono */}
          <form
            ref={paymentFormRef}
            onSubmit={handleAddPayment}
            className="p-5 sm:p-6 rounded-3xl bg-card border border-emerald-400/40 space-y-4 shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                <DollarSign className="w-5 h-5" />
                {isEs ? 'Registrar Pago o Abono' : 'Record Payment'}
              </h3>
              {isAdmin && selectedBudget && selectedBudget.saldoPendiente > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPagoMonto(String(selectedBudget.saldoPendiente));
                    setPagoConcepto(
                      isEs ? `Liquidación · ${selectedBudget.planNombre}` : `Full settlement · ${selectedBudget.planNombre}`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isEs
                    ? `Liquidar saldo exacto (${currency(selectedBudget.saldoPendiente)})`
                    : `Pay exact balance (${currency(selectedBudget.saldoPendiente)})`}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Tratamiento / Presupuesto' : 'Treatment / Budget'}
                </label>
                <select
                  value={pagoPresupuestoId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPagoPresupuestoId(nextId);
                    const found = expediente.presupuestos.find((pr) => pr.presupuestoId === nextId);
                    if (found) {
                      setPagoConcepto(isEs ? `Abono · ${found.planNombre}` : `Payment · ${found.planNombre}`);
                    } else {
                      setPagoConcepto(isEs ? 'Pago de consulta dental' : 'Dental visit payment');
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                >
                  <option value="">
                    {isEs ? 'Consulta general (sin presupuesto)' : 'General visit (no budget)'}
                  </option>
                  {expediente.presupuestos.map((pr) => (
                    <option key={pr.presupuestoId} value={pr.presupuestoId}>
                      {isAdmin
                        ? `${pr.presupuestoFolio} · ${pr.planNombre} (Saldo ${currency(pr.saldoPendiente)})`
                        : `${pr.presupuestoFolio} · ${pr.planNombre}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Monto MXN' : 'Amount MXN'}
                  <RequiredMark />
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={pagoMonto}
                  onChange={(e) => setPagoMonto(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-emerald-400 text-white text-xs sm:text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Método de pago' : 'Payment method'}
                  <RequiredMark />
                </label>
                <select
                  required
                  value={pagoMetodo}
                  onChange={(e) => setPagoMetodo(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                >
                  <option value="efectivo">{isEs ? 'Efectivo' : 'Cash'}</option>
                  <option value="tarjeta_debito">{isEs ? 'Tarjeta débito' : 'Debit card'}</option>
                  <option value="tarjeta_credito">{isEs ? 'Tarjeta crédito' : 'Credit card'}</option>
                  <option value="transferencia">{isEs ? 'Transferencia SPEI' : 'Bank transfer'}</option>
                  <option value="seguro">{isEs ? 'Seguro dental' : 'Insurance'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Referencia / Terminal (opcional)' : 'Reference (optional)'}
                </label>
                <input
                  type="text"
                  value={pagoReferencia}
                  onChange={(e) => setPagoReferencia(e.target.value)}
                  placeholder={isEs ? 'Ej. Auth 482910 / SPEI' : 'e.g. Auth #482910'}
                  className="w-full px-3 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Concepto del pago' : 'Payment description'}
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={pagoConcepto}
                  onChange={(e) => setPagoConcepto(e.target.value)}
                  placeholder={isEs ? 'Ej. Abono a rehabilitación pieza 16' : 'e.g. Installment payment'}
                  className="w-full px-3 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Notas adicionales (opcional)' : 'Notes (optional)'}
                </label>
                <input
                  type="text"
                  value={pagoNotas}
                  onChange={(e) => setPagoNotas(e.target.value)}
                  placeholder={isEs ? 'Observaciones de caja...' : 'Billing notes...'}
                  className="w-full px-3 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingPayment}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 text-obsidian font-extrabold text-xs sm:text-sm cursor-pointer h-[42px]"
              >
                <CreditCard className="w-4 h-4" />
                <span>{savingPayment ? '...' : isEs ? 'Registrar Pago' : 'Record'}</span>
              </button>
            </div>
          </form>

          {/* 3. Tratamientos y Presupuestos del Paciente — EXCLUSIVO ADMINISTRADOR */}
          {isAdmin && (
            <>
              <section className="p-5 sm:p-6 rounded-3xl bg-card border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base uppercase tracking-wider text-cyanBrand flex items-center gap-2">
                <ClipboardList className="w-5 h-5" />
                {isEs
                  ? `Tratamientos y Presupuestos (${expediente.planesTratamiento.length})`
                  : `Treatments & Budgets (${expediente.planesTratamiento.length})`}
              </h3>
            </div>

            {expediente.planesTratamiento.length === 0 ? (
              <div className="p-6 rounded-2xl bg-obsidian/70 border border-white/10 text-center text-xs sm:text-sm text-slate-400">
                {isEs
                  ? 'Este paciente aún no tiene planes de tratamiento registrados. Puedes registrar pagos de consulta general arriba.'
                  : 'This patient has no treatment plans yet. You can still record general consultation payments above.'}
              </div>
            ) : (
              <div className="space-y-4">
                {expediente.planesTratamiento.map((plan) => {
                  const budget = budgetByPlanId.get(plan.id);
                  const planSubtotal = plan.items.reduce((acc, it) => acc + (it.subtotal || 0), 0);
                  const pctPaid = budget ? Math.min(100, Math.max(0, Math.round(budget.porcentajePagado || 0))) : 0;

                  return (
                    <div
                      key={plan.id}
                      className="p-4 sm:p-5 rounded-2xl bg-obsidian/85 border border-white/10 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-xs font-bold">
                              {plan.folio}
                            </span>
                            {budget && (
                              <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-300 font-mono text-[11px]">
                                {budget.presupuestoFolio}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-cyanBrand/15 text-cyanBrand text-[11px] font-bold uppercase">
                              {plan.estado}
                            </span>
                          </div>
                          <h4 className="font-display font-bold text-base text-white">{plan.nombre}</h4>
                          <p className="text-xs text-slate-400">
                            {isEs ? 'Odontólogo' : 'Doctor'}: {plan.odontologoNombre}
                          </p>
                        </div>

                        {budget && (
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="grid grid-cols-3 gap-3 text-right text-xs bg-card px-3.5 py-2 rounded-xl border border-white/10">
                              <div>
                                <span className="block text-[10px] text-slate-400">Total</span>
                                <span className="font-mono font-bold text-white">
                                  {currency(budget.totalPresupuestado)}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-slate-400">{isEs ? 'Pagado' : 'Paid'}</span>
                                <span className="font-mono font-bold text-emerald-300">
                                  {currency(budget.totalPagado)}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-slate-400">{isEs ? 'Saldo' : 'Balance'}</span>
                                <span className="font-mono font-bold text-amber-300">
                                  {currency(budget.saldoPendiente)}
                                </span>
                              </div>
                            </div>
                            {budget.saldoPendiente > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleSelectBudgetForPayment(
                                    budget.presupuestoId,
                                    plan.nombre,
                                    budget.saldoPendiente
                                  )
                                }
                                className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 text-emerald-200 text-xs font-bold cursor-pointer"
                              >
                                {isEs ? 'Abonar / Cobrar' : 'Pay balance'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {budget && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>{isEs ? 'Avance de pago del presupuesto' : 'Payment progress'}</span>
                            <span className="font-mono font-bold text-emerald-300">{pctPaid}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-cyanBrand transition-all"
                              style={{ width: `${pctPaid}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Tabla de tratamientos del plan */}
                      {plan.items.length > 0 && (
                        <div className="overflow-x-auto rounded-xl border border-white/10">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-card/90 text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                              <tr>
                                <th className="py-2 px-3">{isEs ? 'Tratamiento' : 'Treatment'}</th>
                                <th className="py-2 px-3">{isEs ? 'Procedimiento' : 'Procedure'}</th>
                                <th className="py-2 px-3">{isEs ? 'Pieza' : 'Tooth'}</th>
                                <th className="py-2 px-3 text-center">{isEs ? 'Cant.' : 'Qty'}</th>
                                <th className="py-2 px-3 text-right">{isEs ? 'Precio Unit.' : 'Unit Price'}</th>
                                <th className="py-2 px-3 text-right">{isEs ? 'Subtotal' : 'Subtotal'}</th>
                                <th className="py-2 px-3 text-center">{isEs ? 'Estado' : 'Status'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {plan.items.map((it) => {
                                const st = ITEM_ESTADO_STYLES[it.estado] || ITEM_ESTADO_STYLES.pendiente;
                                return (
                                  <tr key={it.id} className="hover:bg-white/[0.02]">
                                    <td className="py-2.5 px-3 font-semibold text-white">
                                      {it.tratamientoNombre}
                                      {it.descripcionPersonalizada && (
                                        <span className="block text-[11px] font-normal text-slate-400">
                                          {it.descripcionPersonalizada}
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-300">{it.tratamientoCategoria}</td>
                                    <td className="py-2.5 px-3 font-mono text-cyanBrand">
                                      {it.piezaDental || '—'}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-mono text-slate-200">
                                      {it.cantidad}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                                      {currency(it.precioUnitario)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                                      {currency(it.subtotal)}
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                      <span
                                        className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${st.cls}`}
                                      >
                                        {isEs ? st.labelEs : st.labelEn}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                            <tfoot className="bg-card/60 border-t border-white/10">
                              <tr>
                                <td colSpan={5} className="py-2 px-3 text-right text-[11px] font-bold uppercase text-slate-300">
                                  {isEs ? 'Total del Plan' : 'Plan Total'}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-extrabold text-cyanBrand">
                                  {currency(budget ? budget.totalPresupuestado : planSubtotal)}
                                </td>
                                <td />
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. Historial de Pagos del Paciente */}
          <section className="p-5 sm:p-6 rounded-3xl bg-card border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                <History className="w-5 h-5" />
                {isEs
                  ? `Historial de Pagos (${expediente.pagos.length})`
                  : `Payment History (${expediente.pagos.length})`}
              </h3>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 font-mono text-xs font-bold">
                <Receipt className="w-3.5 h-3.5" />
                {isEs ? 'Total abonado:' : 'Total paid:'} {currency(totals.totalPagado)}
              </span>
            </div>

            {expediente.pagos.length === 0 ? (
              <div className="p-6 rounded-2xl bg-obsidian/70 border border-white/10 text-center text-xs sm:text-sm text-slate-400">
                {isEs
                  ? 'No hay pagos registrados para este paciente todavía.'
                  : 'No payments have been recorded for this patient yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-obsidian/95 text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3.5">{isEs ? 'Recibo' : 'Receipt'}</th>
                      <th className="py-2.5 px-3.5">{isEs ? 'Fecha y Hora' : 'Date & Time'}</th>
                      <th className="py-2.5 px-3.5">{isEs ? 'Concepto' : 'Description'}</th>
                      <th className="py-2.5 px-3.5">{isEs ? 'Presupuesto' : 'Budget'}</th>
                      <th className="py-2.5 px-3.5">{isEs ? 'Método / Ref.' : 'Method / Ref.'}</th>
                      <th className="py-2.5 px-3.5 text-center">{isEs ? 'Estado' : 'Status'}</th>
                      <th className="py-2.5 px-3.5 text-right">{isEs ? 'Monto' : 'Amount'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 bg-obsidian/60">
                    {expediente.pagos.map((pg) => {
                      const methodLabel = METODO_LABELS[pg.metodoPago]
                        ? isEs
                          ? METODO_LABELS[pg.metodoPago].es
                          : METODO_LABELS[pg.metodoPago].en
                        : pg.metodoPago;
                      return (
                        <tr key={pg.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-3.5 font-mono font-bold text-cyanBrand whitespace-nowrap">
                            {pg.folioRecibo}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-slate-300 whitespace-nowrap">
                            {formatDateTime(pg.fechaPago)}
                          </td>
                          <td className="py-3 px-3.5 text-white font-semibold">
                            {pg.concepto}
                            {pg.notas && (
                              <span className="block text-[11px] font-normal text-slate-400">{pg.notas}</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-slate-300 whitespace-nowrap">
                            {pg.presupuestoFolio || (
                              <span className="text-slate-500">{isEs ? 'General' : 'General'}</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-slate-200 whitespace-nowrap">
                            <span>{methodLabel}</span>
                            {pg.referenciaTransaccion && (
                              <span className="block text-[10px] font-mono text-slate-400">
                                Ref: {pg.referenciaTransaccion}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                pg.estado === 'completado'
                                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                              }`}
                            >
                              {pg.estado}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-right font-mono font-extrabold text-emerald-300 whitespace-nowrap">
                            {currency(pg.monto)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
