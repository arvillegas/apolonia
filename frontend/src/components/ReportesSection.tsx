import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  DollarSign,
  Download,
  FileSpreadsheet,
  HeartPulse,
  Pill,
  Printer,
  RefreshCw,
  Stethoscope,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { exportToCsv } from '../utils/csvExport';
import {
  AgeSexGroupedChart,
  CHART_PALETTE,
  DonutChart,
  HorizontalBarChart,
  VerticalBarChart,
} from './ReportCharts';
import type { Lang } from '../i18n/translations';
import type {
  AtencionReporte,
  ConfiguracionClinica,
  DemografiaRiesgoReporte,
  EpidemiologiaReporte,
  FarmacoLegalReporte,
  FinanzasReporte,
  Personal,
  ReporteFiltros,
  TratamientosReporte,
  UserProfile,
} from '../types/clinic';

type ReportTab =
  | 'atencion'
  | 'epidemiologia'
  | 'demografia'
  | 'tratamientos'
  | 'farmaco_legal'
  | 'finanzas';

type DatePreset = '30d' | 'month' | 'quarter' | 'year' | 'all' | 'custom';

interface Props {
  currentUser: UserProfile;
  personal: Personal[];
  configClinica: ConfiguracionClinica | null;
  lang: Lang;
  onToast: (msg: string, isError?: boolean) => void;
}

const currency = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);

const currencyCompact = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${Math.round(n)}`;
};

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getPresetRange(preset: DatePreset): { desde: string; hasta: string } {
  const now = new Date();
  const hasta = toIsoDate(now);
  if (preset === 'all') return { desde: '', hasta: '' };
  if (preset === 'month') {
    return { desde: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)), hasta };
  }
  if (preset === 'quarter') {
    const qStart = new Date(now);
    qStart.setDate(qStart.getDate() - 90);
    return { desde: toIsoDate(qStart), hasta };
  }
  if (preset === 'year') {
    return { desde: toIsoDate(new Date(now.getFullYear(), 0, 1)), hasta };
  }
  // 30d default
  const d30 = new Date(now);
  d30.setDate(d30.getDate() - 30);
  return { desde: toIsoDate(d30), hasta };
}

function KpiCard({
  label,
  value,
  sub,
  accent = 'text-cyanBrand',
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="p-4 rounded-2xl bg-card border border-white/10 print-card break-inside-avoid">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`font-display font-extrabold text-2xl mt-1 ${accent} print-dark`}>{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`p-5 rounded-2xl bg-card border border-white/10 print-card break-inside-avoid space-y-3 ${className}`}>
      <div>
        <h3 className="font-display font-bold text-sm text-white print-dark">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function ReportesSection({ currentUser, personal, configClinica, lang, onToast }: Props) {
  const isEs = lang === 'es';
  const isAdmin = currentUser.rol === 'administrador';

  const [tab, setTab] = useState<ReportTab>('atencion');
  const [preset, setPreset] = useState<DatePreset>('year');
  const initialRange = useMemo(() => getPresetRange('year'), []);
  const [desde, setDesde] = useState(initialRange.desde);
  const [hasta, setHasta] = useState(initialRange.hasta);
  const [odontologoId, setOdontologoId] = useState('');
  const [sexo, setSexo] = useState('todos');
  const [loading, setLoading] = useState(false);

  const [atencion, setAtencion] = useState<AtencionReporte | null>(null);
  const [epidemiologia, setEpidemiologia] = useState<EpidemiologiaReporte | null>(null);
  const [demografia, setDemografia] = useState<DemografiaRiesgoReporte | null>(null);
  const [tratamientos, setTratamientos] = useState<TratamientosReporte | null>(null);
  const [farmacoLegal, setFarmacoLegal] = useState<FarmacoLegalReporte | null>(null);
  const [finanzas, setFinanzas] = useState<FinanzasReporte | null>(null);

  const doctors = useMemo(
    () => personal.filter((p) => p.rol === 'odontologo' || p.rol === 'especialista' || p.rol === 'administrador'),
    [personal]
  );

  const filtros: ReporteFiltros = useMemo(
    () => ({
      desde: desde || undefined,
      hasta: hasta || undefined,
      odontologoId: odontologoId || undefined,
      sexo: sexo !== 'todos' ? sexo : undefined,
    }),
    [desde, hasta, odontologoId, sexo]
  );

  const loadActiveReport = useCallback(async () => {
    setLoading(true);
    try {
      switch (tab) {
        case 'atencion':
          setAtencion(await api.getReporteAtencion(filtros));
          break;
        case 'epidemiologia':
          setEpidemiologia(await api.getReporteEpidemiologia(filtros));
          break;
        case 'demografia':
          setDemografia(await api.getReporteDemografiaRiesgo(filtros));
          break;
        case 'tratamientos':
          setTratamientos(await api.getReporteTratamientos(filtros));
          break;
        case 'farmaco_legal':
          setFarmacoLegal(await api.getReporteFarmacoLegal(filtros));
          break;
        case 'finanzas':
          if (isAdmin) {
            setFinanzas(await api.getReporteFinanzas(filtros));
          }
          break;
      }
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  }, [tab, filtros, isAdmin, onToast]);

  useEffect(() => {
    loadActiveReport();
  }, [loadActiveReport]);

  function applyPreset(next: DatePreset) {
    setPreset(next);
    if (next !== 'custom') {
      const r = getPresetRange(next);
      setDesde(r.desde);
      setHasta(r.hasta);
    }
  }

  const tabs = useMemo(() => {
    const base: Array<{ key: ReportTab; labelEs: string; labelEn: string; icon: typeof Users }> = [
      { key: 'atencion', labelEs: 'Atención de Pacientes', labelEn: 'Patient Care', icon: Users },
      { key: 'epidemiologia', labelEs: 'Epidemiología Bucal', labelEn: 'Oral Epidemiology', icon: Activity },
      { key: 'demografia', labelEs: 'Demografía y Riesgo', labelEn: 'Demographics & Risk', icon: HeartPulse },
      { key: 'tratamientos', labelEs: 'Tratamientos', labelEn: 'Treatments', icon: Stethoscope },
      { key: 'farmaco_legal', labelEs: 'Farmacovigilancia y Legal', labelEn: 'Rx & Consents', icon: Pill },
    ];
    if (isAdmin) {
      base.push({ key: 'finanzas', labelEs: 'Finanzas y Cartera', labelEn: 'Finance & Receivables', icon: DollarSign });
    }
    return base;
  }, [isAdmin]);

  const activeTabMeta = tabs.find((t) => t.key === tab) || tabs[0];
  const selectedDoctorName = useMemo(() => {
    if (!odontologoId) return isEs ? 'Todos los odontólogos' : 'All dentists';
    const d = doctors.find((x) => x.id === odontologoId);
    return d ? `${d.nombre} ${d.apellidos}` : odontologoId;
  }, [odontologoId, doctors, isEs]);

  function handleExportCsv() {
    const stamp = toIsoDate(new Date());
    if (tab === 'atencion' && atencion) {
      const rows: Array<Array<string | number>> = [
        ['Resumen', 'Total Consultas', atencion.totalConsultas],
        ['Resumen', 'Total Citas', atencion.totalCitas],
        ['Resumen', 'Citas Completadas', atencion.citasCompletadas],
        ['Resumen', 'Citas Canceladas', atencion.citasCanceladas],
        ['Resumen', 'Inasistencias (No asistió)', atencion.citasNoAsistio],
        ['Resumen', 'Pacientes Únicos Atendidos', atencion.pacientesUnicosAtendidos],
        ['Resumen', 'Primera Vez', atencion.citasPrimeraVez],
        ['Resumen', 'Subsecuentes', atencion.citasSubsecuentes],
        ['Resumen', 'Tasa de Asistencia (%)', atencion.tasaAsistenciaPct],
        ...atencion.tendenciaMensual.map((m) => ['Tendencia Mensual (Citas / Consultas)', m.periodo, `${m.valor1} / ${m.valor2}`]),
        ...atencion.citasPorEstado.map((e) => ['Citas por Estado', e.label, e.count]),
        ...atencion.consultasPorOdontologo.map((d) => ['Consultas por Odontólogo', d.label, d.count]),
        ...atencion.citasPorConsultorio.map((s) => ['Citas por Consultorio', s.label, s.count]),
      ];
      exportToCsv(`Reporte_Atencion_${stamp}.csv`, ['Sección', 'Concepto', 'Valor'], rows);
    } else if (tab === 'epidemiologia' && epidemiologia) {
      const rows: Array<Array<string | number>> = [
        ['KPI', 'Consultas con CIE-10', epidemiologia.totalConsultasConCie10],
        ['KPI', 'Odontogramas evaluados', epidemiologia.totalOdontogramasEvaluados],
        ['KPI', 'Total hallazgos odontograma', epidemiologia.totalHallazgosOdontograma],
        ['KPI', 'Promedio hallazgos por paciente', epidemiologia.promedioHallazgosPorPaciente],
        ['KPI', 'Pacientes con caries (%)', epidemiologia.pacientesConCariesPct],
        ['KPI', 'Casos de urgencia', epidemiologia.casosUrgencia],
        ...epidemiologia.topDiagnosticosCie10.map((c) => ['Top CIE-10', c.label, c.count]),
        ...epidemiologia.hallazgosPorTipo.map((h) => ['Hallazgos Odontograma', h.label, h.count]),
        ...epidemiologia.topPiezasFdiAfectadas.map((p) => ['Piezas FDI Afectadas', p.label, p.count]),
      ];
      exportToCsv(`Reporte_Epidemiologia_${stamp}.csv`, ['Sección', 'Indicador', 'Cantidad'], rows);
    } else if (tab === 'demografia' && demografia) {
      const rows: Array<Array<string | number>> = [
        ['KPI', 'Pacientes Activos', demografia.totalPacientesActivos, ''],
        ['KPI', 'Pacientes Nuevos en Periodo', demografia.pacientesNuevosPeriodo, ''],
        ['KPI', 'Edad Promedio', demografia.edadPromedio, 'años'],
        ['KPI', 'Con Comorbilidad (%)', demografia.pacientesConComorbilidadPct, '%'],
        ['KPI', 'Con Alergias Activas (%)', demografia.pacientesConAlergiasPct, '%'],
        ...demografia.distribucionEdadSexo.map((g) => [
          'Edad y Sexo',
          g.rangoEdad,
          g.femenino + g.masculino + g.otro,
          `F:${g.femenino} / M:${g.masculino} / Otro:${g.otro}`,
        ]),
        ...demografia.prevalenciaPatologias.map((p) => ['Antecedentes Patológicos', p.label, p.count, '']),
        ...demografia.topAlergias.map((a) => ['Alergias Frecuentes', a.label, a.count, '']),
        ...demografia.distribucionAseguradoras.map((a) => ['Aseguradoras', a.label, a.count, '']),
      ];
      exportToCsv(`Reporte_Demografia_Riesgo_${stamp}.csv`, ['Sección', 'Concepto', 'Valor', 'Detalle'], rows);
    } else if (tab === 'finanzas' && finanzas && isAdmin) {
      const rows: Array<Array<string | number>> = [
        ['KPI', 'Total Cobrado en Periodo', finanzas.totalCobradoPeriodo, ''],
        ['KPI', 'Total Presupuestado', finanzas.totalPresupuestadoPeriodo, ''],
        ['KPI', 'Saldo Pendiente Total', finanzas.saldoPendienteTotal, ''],
        ['KPI', 'Ticket Promedio', finanzas.ticketPromedioPago, ''],
        ['KPI', 'Tasa Aceptación Presupuestos (%)', finanzas.tasaAceptacionPct, ''],
        ...finanzas.ingresosMensuales.map((m) => ['Ingresos Mensuales', m.periodo, m.monto, `${m.valor1} pagos`]),
        ...finanzas.ingresosPorMetodoPago.map((m) => ['Método de Pago', m.label, m.monto, `${m.count} pagos`]),
        ...finanzas.ingresosPorOdontologo.map((d) => ['Ingresos por Odontólogo', d.label, d.monto, `${d.count} pagos`]),
        ...finanzas.carteraPendiente.map((c) => [
          'Cartera Pendiente',
          `${c.numeroExpediente} - ${c.pacienteNombre}`,
          c.saldoPendiente,
          `Presup: ${c.presupuestado} | Pagado: ${c.pagado} | Tel: ${c.telefono}`,
        ]),
      ];
      exportToCsv(`Reporte_Finanzas_${stamp}.csv`, ['Sección', 'Concepto', 'Monto / Valor', 'Detalle'], rows);
    } else if (tab === 'tratamientos' && tratamientos) {
      const headers = tratamientos.incluyeMontos
        ? ['Sección', 'Concepto', 'Cantidad', 'Monto (MXN)']
        : ['Sección', 'Concepto', 'Cantidad'];
      const rows: Array<Array<string | number>> = [
        ...tratamientos.topTratamientos.map((t) =>
          tratamientos.incluyeMontos ? ['Top Tratamientos', t.label, t.count, t.monto] : ['Top Tratamientos', t.label, t.count]
        ),
        ...tratamientos.porCategoriaProcedimiento.map((c) =>
          tratamientos.incluyeMontos ? ['Por Procedimiento', c.label, c.count, c.monto] : ['Por Procedimiento', c.label, c.count]
        ),
        ...tratamientos.porEstadoItem.map((s) =>
          tratamientos.incluyeMontos ? ['Estado de Ítems', s.label, s.count, 0] : ['Estado de Ítems', s.label, s.count]
        ),
      ];
      exportToCsv(`Reporte_Tratamientos_${stamp}.csv`, headers, rows);
    } else if (tab === 'farmaco_legal' && farmacoLegal) {
      const rows: Array<Array<string | number>> = [
        ['KPI', 'Total Recetas Emitidas', farmacoLegal.totalRecetas],
        ['KPI', 'Total Medicamentos Prescritos', farmacoLegal.totalMedicamentosPrescritos],
        ['KPI', 'Total Consentimientos', farmacoLegal.totalConsentimientos],
        ['KPI', 'Consentimientos Firmados', farmacoLegal.consentimientosFirmados],
        ['KPI', 'Tasa de Firma (%)', farmacoLegal.tasaFirmaPct],
        ...farmacoLegal.topMedicamentos.map((m) => ['Top Medicamentos', m.label, m.count]),
        ...farmacoLegal.recetasPorVia.map((v) => ['Vía de Administración', v.label, v.count]),
        ...farmacoLegal.consentimientosPorEstado.map((c) => ['Estado Consentimientos', c.label, c.count]),
      ];
      exportToCsv(`Reporte_Farmacovigilancia_Legal_${stamp}.csv`, ['Sección', 'Concepto', 'Valor'], rows);
    }
    onToast(isEs ? 'Archivo CSV exportado correctamente.' : 'CSV file exported successfully.');
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-5 report-print-root">
      {/* ==================== OFFICIAL PRINT-ONLY LETTERHEAD ==================== */}
      <div className="print-only border-b-2 border-sky-600 pb-3 mb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={configClinica?.logoBase64 || '/apolonia-icon.png'}
              alt="Logo"
              className="w-12 h-12 object-contain"
            />
            <div>
              <h1 className="font-display font-extrabold text-lg text-slate-900">
                {configClinica?.nombreEstablecimiento || 'Apolonia · Clínica Dental'}
              </h1>
              {configClinica?.domicilioCompleto && (
                <p className="text-[11px] text-slate-600">{configClinica.domicilioCompleto}</p>
              )}
              {configClinica?.telefonoEstablecimiento && (
                <p className="text-[11px] text-slate-600">Tel. {configClinica.telefonoEstablecimiento}</p>
              )}
            </div>
          </div>
          <div className="text-right text-[11px] text-slate-600">
            <p className="font-extrabold text-xs uppercase text-sky-700">
              {isEs ? `Reporte: ${activeTabMeta.labelEs}` : `Report: ${activeTabMeta.labelEn}`}
            </p>
            <p>
              {isEs ? 'Periodo:' : 'Period:'}{' '}
              <strong>
                {desde || 'Inicio'} — {hasta || 'Hoy'}
              </strong>
            </p>
            <p>
              {isEs ? 'Odontólogo:' : 'Dentist:'} <strong>{selectedDoctorName}</strong>
            </p>
            <p>
              {isEs ? 'Emitido por:' : 'Issued by:'} {currentUser.nombre} {currentUser.apellidos} ·{' '}
              {new Date().toLocaleString(isEs ? 'es-MX' : 'en-US')}
            </p>
          </div>
        </div>
      </div>

      {/* ==================== SCREEN HERO & ACTIONS (.no-print) ==================== */}
      <div className="no-print p-5 sm:p-6 rounded-3xl bg-card border border-white/10 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-xs font-bold uppercase tracking-wider mb-2">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Apolonia • {isEs ? 'Inteligencia Clínica y Estadísticas' : 'Clinical Analytics'}</span>
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
              {isEs ? 'Centro de Reportes y Gráficas' : 'Reports & Analytics Center'}
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-1">
              {isEs
                ? 'Indicadores reales de atención de pacientes, epidemiología bucal (CIE-10 y odontograma), perfil demográfico, tratamientos y cumplimiento.'
                : 'Real-time statistics for patient care, oral epidemiology (ICD-10 & odontogram), demographics, treatments, and compliance.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadActiveReport}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{isEs ? 'Actualizar' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-bold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isEs ? 'Exportar CSV (Excel)' : 'Export CSV'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian text-xs font-extrabold cursor-pointer shadow-cyan-glow"
            >
              <Printer className="w-4 h-4" />
              <span>{isEs ? 'Imprimir / Guardar PDF' : 'Print / Save PDF'}</span>
            </button>
          </div>
        </div>

        {/* Global Filters */}
        <div className="p-3.5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: '30d', labelEs: 'Últimos 30 días', labelEn: 'Last 30 days' },
                { id: 'month', labelEs: 'Este mes', labelEn: 'This month' },
                { id: 'quarter', labelEs: 'Últimos 90 días', labelEn: 'Last 90 days' },
                { id: 'year', labelEs: 'Este año', labelEn: 'This year' },
                { id: 'all', labelEs: 'Todo el histórico', labelEn: 'All time' },
              ] as Array<{ id: DatePreset; labelEs: string; labelEn: string }>
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  preset === p.id
                    ? 'bg-cyanBrand/20 border-cyanBrand text-cyanBrand'
                    : 'bg-card border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {isEs ? p.labelEs : p.labelEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {isEs ? 'Desde' : 'From'}
              </label>
              <input
                type="date"
                value={desde}
                onChange={(e) => {
                  setPreset('custom');
                  setDesde(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {isEs ? 'Hasta' : 'To'}
              </label>
              <input
                type="date"
                value={hasta}
                onChange={(e) => {
                  setPreset('custom');
                  setHasta(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {isEs ? 'Odontólogo' : 'Dentist'}
              </label>
              <select
                value={odontologoId}
                onChange={(e) => setOdontologoId(e.target.value)}
                disabled={tab === 'demografia'}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs disabled:opacity-50"
              >
                <option value="">{isEs ? 'Todos los odontólogos' : 'All dentists'}</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre} {d.apellidos}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {isEs ? 'Sexo del paciente' : 'Patient sex'}
              </label>
              <select
                value={sexo}
                onChange={(e) => setSexo(e.target.value)}
                disabled={tab === 'finanzas' || tab === 'tratamientos' || tab === 'farmaco_legal'}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs disabled:opacity-50"
              >
                <option value="todos">{isEs ? 'Todos' : 'All'}</option>
                <option value="femenino">{isEs ? 'Femenino' : 'Female'}</option>
                <option value="masculino">{isEs ? 'Masculino' : 'Male'}</option>
                <option value="otro">{isEs ? 'Otro' : 'Other'}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Report Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map(({ key, labelEs, labelEn, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                tab === key
                  ? key === 'finanzas'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand shadow-cyan-glow'
                  : 'bg-obsidian/80 border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{isEs ? labelEs : labelEn}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ==================== REPORT BODY ==================== */}
      {loading && (
        <div className="no-print p-10 text-center text-sm text-slate-400">
          {isEs ? 'Calculando estadísticas desde PostgreSQL...' : 'Computing statistics...'}
        </div>
      )}

      {/* 1. ATENCIÓN DE PACIENTES */}
      {!loading && tab === 'atencion' && atencion && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard label={isEs ? 'Consultas Realizadas' : 'Consultations'} value={atencion.totalConsultas} />
            <KpiCard label={isEs ? 'Pacientes Únicos' : 'Unique Patients'} value={atencion.pacientesUnicosAtendidos} accent="text-emerald-300" />
            <KpiCard
              label={isEs ? 'Citas Agendadas' : 'Appointments'}
              value={atencion.totalCitas}
              sub={`${atencion.citasPrimeraVez} ${isEs ? '1ª vez' : 'new'} · ${atencion.citasSubsecuentes} ${isEs ? 'subsec.' : 'follow-up'}`}
            />
            <KpiCard
              label={isEs ? 'Tasa de Asistencia' : 'Attendance Rate'}
              value={`${atencion.tasaAsistenciaPct}%`}
              sub={`${atencion.citasCompletadas} ${isEs ? 'completadas' : 'completed'}`}
              accent="text-emerald-300"
            />
            <KpiCard
              label={isEs ? 'Inasistencia / Cancel.' : 'No-show / Cancel'}
              value={`${atencion.tasaInasistenciaPct}%`}
              sub={`${atencion.citasNoAsistio} no asistió · ${atencion.citasCanceladas} cancel.`}
              accent="text-amber-300"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title={isEs ? 'Evolución Mensual: Citas vs. Consultas' : 'Monthly Trend: Appointments vs. Consultations'}
              subtitle={isEs ? 'Volumen de actividad clínica por mes' : 'Monthly clinical volume'}
              className="lg:col-span-2"
            >
              <VerticalBarChart
                data={atencion.tendenciaMensual.map((m) => ({
                  label: m.periodo,
                  value1: m.valor1,
                  value2: m.valor2,
                }))}
                series1Label={isEs ? 'Citas' : 'Appointments'}
                series2Label={isEs ? 'Consultas de evolución' : 'Consultations'}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Distribución de Citas por Estado' : 'Appointments by Status'}>
              <DonutChart
                centerLabel={isEs ? 'Citas' : 'Appts'}
                items={atencion.citasPorEstado.map((e, i) => ({
                  label: e.label,
                  value: e.count,
                  color:
                    e.codigo === 'completada'
                      ? '#10B981'
                      : e.codigo === 'cancelada'
                        ? '#F43F5E'
                        : e.codigo === 'no_asistio'
                          ? '#F59E0B'
                          : CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Consultas Atendidas por Odontólogo' : 'Consultations by Dentist'}>
              <HorizontalBarChart
                items={atencion.consultasPorOdontologo.map((d, i) => ({
                  label: d.label,
                  value: d.count,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Ocupación por Consultorio / Sillón' : 'Usage by Clinic Room'}>
              <HorizontalBarChart
                items={atencion.citasPorConsultorio.map((s) => ({
                  label: s.label,
                  value: s.count,
                  color: '#6366F1',
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Origen de las Citas' : 'Booking Source'}>
              <DonutChart
                centerLabel={isEs ? 'Origen' : 'Source'}
                items={atencion.citasPorOrigen.map((o, i) => ({
                  label: o.label,
                  value: o.count,
                  color: i === 0 ? '#06B6D4' : '#10B981',
                }))}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* 2. EPIDEMIOLOGÍA BUCAL */}
      {!loading && tab === 'epidemiologia' && epidemiologia && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard
              label={isEs ? 'Consultas con CIE-10' : 'ICD-10 Diagnoses'}
              value={epidemiologia.totalConsultasConCie10}
            />
            <KpiCard
              label={isEs ? 'Odontogramas Evaluados' : 'Odontograms'}
              value={epidemiologia.totalOdontogramasEvaluados}
            />
            <KpiCard
              label={isEs ? 'Hallazgos Totales' : 'Total Findings'}
              value={epidemiologia.totalHallazgosOdontograma}
              sub={`${epidemiologia.promedioHallazgosPorPaciente} ${isEs ? 'por paciente' : 'per patient'}`}
              accent="text-amber-300"
            />
            <KpiCard
              label={isEs ? 'Prevalencia de Caries' : 'Caries Prevalence'}
              value={`${epidemiologia.pacientesConCariesPct}%`}
              sub={isEs ? 'Sobre odontogramas evaluados' : 'Of evaluated odontograms'}
              accent="text-rose-300"
            />
            <KpiCard
              label={isEs ? 'Casos de Urgencia' : 'Urgent Cases'}
              value={epidemiologia.casosUrgencia}
              accent="text-rose-300"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title={isEs ? 'Top 10 Diagnósticos CIE-10 Más Frecuentes' : 'Top 10 ICD-10 Diagnoses'}
              subtitle={isEs ? 'Basado en consultas codificadas con el catálogo CIE-10 Odontología' : 'Based on coded consultations'}
              className="lg:col-span-2"
            >
              <HorizontalBarChart
                items={epidemiologia.topDiagnosticosCie10.map((c, i) => ({
                  label: c.label,
                  value: c.count,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard
              title={isEs ? 'Distribución de Hallazgos del Odontograma' : 'Odontogram Findings by Type'}
              subtitle={isEs ? 'Conteo por patología / condición dental' : 'Counts by dental condition'}
            >
              <HorizontalBarChart
                items={epidemiologia.hallazgosPorTipo.map((h) => ({
                  label: h.label,
                  value: h.count,
                  color:
                    h.codigo === 'caries'
                      ? '#EF4444'
                      : h.codigo === 'obturacion'
                        ? '#3B82F6'
                        : h.codigo === 'endodoncia'
                          ? '#A855F7'
                          : h.codigo === 'extraccion_indicada'
                            ? '#F43F5E'
                            : h.codigo === 'corona'
                              ? '#EAB308'
                              : h.codigo === 'implante'
                                ? '#10B981'
                                : '#06B6D4',
                }))}
              />
            </ChartCard>

            <ChartCard
              title={isEs ? 'Top 10 Piezas Dentales (FDI) Más Afectadas' : 'Top 10 Most Affected FDI Teeth'}
              subtitle={isEs ? 'Número de pacientes con hallazgo activo en cada pieza' : 'Patients with active findings per tooth'}
            >
              <VerticalBarChart
                data={epidemiologia.topPiezasFdiAfectadas.map((p) => ({
                  label: p.codigo || p.label,
                  value1: p.count,
                }))}
                series1Label={isEs ? 'Pacientes afectados' : 'Affected patients'}
                series1Color="#F59E0B"
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* 3. DEMOGRÁFICO Y RIESGO SISTÉMICO */}
      {!loading && tab === 'demografia' && demografia && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard label={isEs ? 'Pacientes Activos' : 'Active Patients'} value={demografia.totalPacientesActivos} />
            <KpiCard label={isEs ? 'Altas en el Periodo' : 'New in Period'} value={demografia.pacientesNuevosPeriodo} accent="text-emerald-300" />
            <KpiCard label={isEs ? 'Edad Promedio' : 'Avg Age'} value={`${demografia.edadPromedio} ${isEs ? 'años' : 'yrs'}`} />
            <KpiCard
              label={isEs ? 'Con Comorbilidad' : 'With Comorbidity'}
              value={`${demografia.pacientesConComorbilidadPct}%`}
              accent="text-amber-300"
            />
            <KpiCard
              label={isEs ? 'Con Alergias Activas' : 'With Active Allergies'}
              value={`${demografia.pacientesConAlergiasPct}%`}
              accent="text-rose-300"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title={isEs ? 'Distribución Poblacional por Grupo de Edad y Sexo' : 'Age & Sex Distribution'}
              subtitle={isEs ? 'Pediátricos, adolescentes, adultos jóvenes, adultos y adultos mayores' : 'Age brackets by sex'}
            >
              <AgeSexGroupedChart data={demografia.distribucionEdadSexo} isEs={isEs} />
            </ChartCard>

            <ChartCard
              title={isEs ? 'Prevalencia de Antecedentes Patológicos y Hábitos' : 'Systemic Conditions & Habits'}
              subtitle={isEs ? 'Factores de riesgo registrados en la anamnesis clínica' : 'Risk factors from clinical history'}
            >
              <HorizontalBarChart
                items={demografia.prevalenciaPatologias
                  .filter((p) => p.count > 0)
                  .map((p, i) => ({
                    label: p.label,
                    value: p.count,
                    color: i < 2 ? '#F43F5E' : i < 4 ? '#F59E0B' : '#6366F1',
                  }))}
                emptyText={isEs ? 'Sin antecedentes patológicos marcados.' : 'No recorded systemic conditions.'}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Alergias Activas Más Frecuentes' : 'Most Frequent Active Allergies'}>
              <HorizontalBarChart
                items={demografia.topAlergias.map((a) => ({
                  label: a.label,
                  value: a.count,
                  color: '#F43F5E',
                }))}
                emptyText={isEs ? 'Sin alergias registradas.' : 'No active allergies recorded.'}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Distribución por Aseguradora vs. Particular' : 'Insurers vs. Self-Pay'}>
              <DonutChart
                centerLabel={isEs ? 'Pacientes' : 'Patients'}
                items={demografia.distribucionAseguradoras.map((a, i) => ({
                  label: a.label,
                  value: a.count,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* 4. TRATAMIENTOS Y PROCEDIMIENTOS */}
      {!loading && tab === 'tratamientos' && tratamientos && (
        <div className="space-y-4">
          <div className={`grid grid-cols-2 ${tratamientos.incluyeMontos ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3`}>
            <KpiCard label={isEs ? 'Ítems Planeados' : 'Planned Items'} value={tratamientos.totalItemsPlaneados} />
            <KpiCard label={isEs ? 'Completados' : 'Completed'} value={tratamientos.itemsCompletados} accent="text-emerald-300" />
            <KpiCard label={isEs ? 'Pendientes / En Prog.' : 'Pending / In Progress'} value={tratamientos.itemsPendientes + tratamientos.itemsEnProgreso} accent="text-amber-300" />
            <KpiCard label={isEs ? 'Avance Clínico' : 'Completion Rate'} value={`${tratamientos.tasaCompletadoPct}%`} accent="text-cyanBrand" />
            {tratamientos.incluyeMontos && tratamientos.montoTotalPlaneado !== null && tratamientos.montoTotalPlaneado !== undefined && (
              <KpiCard label={isEs ? 'Monto Planeado' : 'Planned Amount'} value={currency(tratamientos.montoTotalPlaneado)} accent="text-emerald-300" />
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title={isEs ? 'Top 10 Tratamientos Más Demandados' : 'Top 10 Most Demanded Treatments'}
              className="lg:col-span-2"
            >
              <HorizontalBarChart
                items={tratamientos.topTratamientos.map((t, i) => ({
                  label: t.codigo ? `${t.codigo} — ${t.label}` : t.label,
                  value: t.count,
                  secondaryLabel: tratamientos.incluyeMontos ? currency(t.monto) : undefined,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Distribución por Procedimiento / Categoría' : 'By Procedure Category'}>
              <DonutChart
                centerLabel={isEs ? 'Ítems' : 'Items'}
                items={tratamientos.porCategoriaProcedimiento.map((c, i) => ({
                  label: c.label,
                  value: c.count,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Estatus de Avance de Tratamientos' : 'Treatment Item Status'}>
              <DonutChart
                centerLabel={isEs ? 'Total' : 'Total'}
                items={tratamientos.porEstadoItem.map((s) => ({
                  label: s.label,
                  value: s.count,
                  color:
                    s.codigo === 'completado'
                      ? '#10B981'
                      : s.codigo === 'en_progreso'
                        ? '#06B6D4'
                        : s.codigo === 'cancelado'
                          ? '#F43F5E'
                          : '#F59E0B',
                }))}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* 5. FARMACOVIGILANCIA Y CUMPLIMIENTO LEGAL */}
      {!loading && tab === 'farmaco_legal' && farmacoLegal && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard label={isEs ? 'Recetas Emitidas' : 'Prescriptions'} value={farmacoLegal.totalRecetas} />
            <KpiCard label={isEs ? 'Medicamentos Prescritos' : 'Medications Prescribed'} value={farmacoLegal.totalMedicamentosPrescritos} accent="text-indigo-300" />
            <KpiCard label={isEs ? 'Consentimientos Emitidos' : 'Consents Issued'} value={farmacoLegal.totalConsentimientos} />
            <KpiCard label={isEs ? 'Consentimientos Firmados' : 'Signed Consents'} value={farmacoLegal.consentimientosFirmados} accent="text-emerald-300" />
            <KpiCard
              label={isEs ? 'Cumplimiento de Firma' : 'Signature Compliance'}
              value={`${farmacoLegal.tasaFirmaPct}%`}
              sub={`${farmacoLegal.consentimientosEmitidos} ${isEs ? 'pendientes' : 'pending'}`}
              accent="text-cyanBrand"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title={isEs ? 'Top 10 Medicamentos Más Prescritos' : 'Top 10 Prescribed Medications'}>
              <HorizontalBarChart
                items={farmacoLegal.topMedicamentos.map((m, i) => ({
                  label: m.label,
                  value: m.count,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Estatus de Consentimientos Informados' : 'Informed Consent Status'}>
              <DonutChart
                centerLabel={isEs ? 'Docs' : 'Docs'}
                items={farmacoLegal.consentimientosPorEstado.map((c) => ({
                  label: c.label,
                  value: c.count,
                  color:
                    c.codigo === 'firmado'
                      ? '#10B981'
                      : c.codigo === 'anulado'
                        ? '#F43F5E'
                        : '#F59E0B',
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Prescripciones por Vía de Administración' : 'By Route of Administration'}>
              <DonutChart
                centerLabel={isEs ? 'Vías' : 'Routes'}
                items={farmacoLegal.recetasPorVia.map((v, i) => ({
                  label: v.label,
                  value: v.count,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Consentimientos por Procedimiento' : 'Consents by Procedure'}>
              <HorizontalBarChart
                items={farmacoLegal.consentimientosPorProcedimiento.map((p, i) => ({
                  label: p.label,
                  value: p.count,
                  color: CHART_PALETTE[(i + 2) % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* 6. FINANZAS Y CARTERA (SOLO ADMINISTRADOR) */}
      {!loading && tab === 'finanzas' && isAdmin && finanzas && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard
              label={isEs ? 'Ingresos Cobrados' : 'Collected Revenue'}
              value={currency(finanzas.totalCobradoPeriodo)}
              sub={`${finanzas.totalPagosPeriodo} ${isEs ? 'pagos' : 'payments'}`}
              accent="text-emerald-300"
            />
            <KpiCard
              label={isEs ? 'Total Presupuestado' : 'Budgeted Total'}
              value={currency(finanzas.totalPresupuestadoPeriodo)}
              sub={`${finanzas.presupuestosEmitidos} ${isEs ? 'presupuestos' : 'quotes'}`}
            />
            <KpiCard
              label={isEs ? 'Cartera por Cobrar' : 'Receivables Balance'}
              value={currency(finanzas.saldoPendienteTotal)}
              sub={`${finanzas.carteraPendiente.length} ${isEs ? 'pacientes con saldo' : 'patients with balance'}`}
              accent="text-amber-300"
            />
            <KpiCard
              label={isEs ? 'Ticket Promedio' : 'Avg Ticket'}
              value={currency(finanzas.ticketPromedioPago)}
            />
            <KpiCard
              label={isEs ? 'Aceptación Presupuestos' : 'Quote Acceptance'}
              value={`${finanzas.tasaAceptacionPct}%`}
              sub={`${finanzas.presupuestosAprobados}/${finanzas.presupuestosEmitidos} ${isEs ? 'aprobados' : 'approved'}`}
              accent="text-cyanBrand"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard
              title={isEs ? 'Ingresos Cobrados por Mes (MXN)' : 'Monthly Collected Revenue (MXN)'}
              className="lg:col-span-2"
            >
              <VerticalBarChart
                data={finanzas.ingresosMensuales.map((m) => ({
                  label: m.periodo,
                  value1: m.monto,
                }))}
                series1Label={isEs ? 'Cobrado (MXN)' : 'Collected (MXN)'}
                series1Color="#10B981"
                formatValue={currencyCompact}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Ingresos por Método de Pago' : 'Revenue by Payment Method'}>
              <DonutChart
                centerLabel="MXN"
                formatValue={currencyCompact}
                items={finanzas.ingresosPorMetodoPago.map((m, i) => ({
                  label: m.label,
                  value: m.monto,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>

            <ChartCard title={isEs ? 'Ingresos por Odontólogo' : 'Revenue by Dentist'}>
              <HorizontalBarChart
                formatValue={currency}
                items={finanzas.ingresosPorOdontologo.map((d, i) => ({
                  label: d.label,
                  value: d.monto,
                  secondaryLabel: `${d.count} ${isEs ? 'pagos' : 'tx'}`,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </ChartCard>
          </div>

          {/* Printable Receivables Table */}
          <ChartCard
            title={isEs ? 'Cartera Pendiente de Cobro (Top 20 Pacientes)' : 'Outstanding Receivables (Top 20 Patients)'}
            subtitle={isEs ? 'Pacientes con saldo activo pendiente en presupuestos vigentes' : 'Patients with active unpaid balances'}
          >
            {finanzas.carteraPendiente.length === 0 ? (
              <p className="text-xs text-slate-400">
                {isEs ? 'No existen saldos pendientes por cobrar.' : 'No outstanding receivables.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/15 text-[11px] uppercase text-slate-400">
                      <th className="py-2 pr-3">{isEs ? 'Expediente' : 'Record'}</th>
                      <th className="py-2 pr-3">{isEs ? 'Paciente' : 'Patient'}</th>
                      <th className="py-2 pr-3">{isEs ? 'Teléfono' : 'Phone'}</th>
                      <th className="py-2 pr-3 text-right">{isEs ? 'Presupuestado' : 'Budgeted'}</th>
                      <th className="py-2 pr-3 text-right">{isEs ? 'Pagado' : 'Paid'}</th>
                      <th className="py-2 text-right">{isEs ? 'Saldo Pendiente' : 'Balance Due'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {finanzas.carteraPendiente.map((row) => (
                      <tr key={row.pacienteId} className="border-b border-white/10">
                        <td className="py-2 pr-3 font-mono text-cyanBrand print-dark">{row.numeroExpediente}</td>
                        <td className="py-2 pr-3 font-semibold text-white print-dark">{row.pacienteNombre}</td>
                        <td className="py-2 pr-3 text-slate-300 print-dark">{row.telefono}</td>
                        <td className="py-2 pr-3 text-right font-mono text-slate-300 print-dark">
                          {currency(row.presupuestado)}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-emerald-300 print-dark">
                          {currency(row.pagado)}
                        </td>
                        <td className="py-2 text-right font-mono font-bold text-amber-300 print-dark">
                          {currency(row.saldoPendiente)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ChartCard>
        </div>
      )}

      {/* Subtle download hint */}
      <div className="no-print flex items-center justify-end gap-2 text-[11px] text-slate-400">
        <Download className="w-3.5 h-3.5" />
        <span>
          {isEs
            ? 'Tip: Al presionar "Imprimir / Guardar PDF", activa "Gráficos de fondo" si tu navegador lo solicita para conservar los colores de las barras.'
            : 'Tip: Enable "Background graphics" in your browser print dialog to preserve full chart colors.'}
        </span>
      </div>
    </div>
  );
}
