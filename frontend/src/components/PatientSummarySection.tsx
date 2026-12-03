import {
  Activity,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FileImage,
  FileSignature,
  HeartPulse,
  Pill,
  Printer,
  Stethoscope,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type { CatalogoCie10, CatalogoTipoArchivo, ExpedienteCompleto, RecetaMedica } from '../types/clinic';
import { ClinicalImageGallery } from './ClinicalImageGallery';
import { OdontogramaEditor } from './OdontogramaEditor';

interface Props {
  expediente: ExpedienteCompleto;
  tiposArchivo: CatalogoTipoArchivo[];
  cie10?: CatalogoCie10[];
  lang: Lang;
  onToast: (msg: string, isError?: boolean) => void;
  onStartConsultation: (initialStep?: number) => void;
  onGoToPreRegistro: () => void;
  onGoToPagos?: () => void;
  onOpenConsentimiento?: () => void;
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

export function printReceta(rx: RecetaMedica, pacienteNombre: string, expedienteFolio: string) {
  const win = window.open('', '_blank', 'width=820,height=960');
  if (!win) return;

  const esc = (s?: string | null) =>
    (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const medsHtml = rx.medicamentos
    .map(
      (m, i) => `
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:10px">
        <div style="font-weight:700;font-size:15px">${i + 1}. ${esc(m.medicamento)}${m.presentacion ? ` — ${esc(m.presentacion)}` : ''}</div>
        <div style="color:#0f172a;margin-top:4px;font-size:13px"><strong>Frecuencia:</strong> ${esc(m.frecuencia)} &nbsp;|&nbsp; <strong>Duración:</strong> ${esc(m.duracion)}</div>
        ${m.indicacionesEspecificas ? `<div style="color:#475569;margin-top:4px;font-size:12px">${esc(m.indicacionesEspecificas)}</div>` : ''}
      </div>`
    )
    .join('');

  const extraRows = [
    rx.instruccionesAdministracion && `<p><strong>Instrucciones especiales de administración:</strong> ${esc(rx.instruccionesAdministracion)}</p>`,
    rx.advertenciasRelevantes && `<p style="color:#991b1b"><strong>Advertencias relevantes:</strong> ${esc(rx.advertenciasRelevantes)}</p>`,
    rx.indicacionesAlimentos && `<p><strong>Indicaciones sobre alimentos:</strong> ${esc(rx.indicacionesAlimentos)}</p>`,
    rx.indicacionesAdicionales && `<p><strong>Indicaciones adicionales:</strong> ${esc(rx.indicacionesAdicionales)}</p>`,
    rx.recomendacionPostoperatoria && `<p style="white-space:pre-line"><strong>Recomendación postoperatoria:</strong><br/>${esc(rx.recomendacionPostoperatoria)}</p>`,
    (rx.recomendacionGeneral || (!rx.recomendacionPostoperatoria && rx.indicacionesGenerales)) &&
      `<p style="white-space:pre-line"><strong>Recomendación general:</strong><br/>${esc(rx.recomendacionGeneral || rx.indicacionesGenerales)}</p>`,
  ]
    .filter(Boolean)
    .join('');

  win.document.write(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <title>Receta ${esc(rx.folio)} — Muluc Clinic EHR</title>
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; padding: 28px; max-width: 760px; margin: 0 auto; font-size: 13px; }
        .head { display:flex; justify-content:space-between; border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px; }
        .section { background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px 14px; margin-bottom:14px; }
        .section-title { font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:.06em; color:#0284c7; margin:0 0 8px; }
        .grid2 { display:grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; }
        .extra p { margin: 5px 0; }
        .foot { margin-top: 42px; border-top: 1px solid #cbd5e1; padding-top: 16px; display:flex; justify-content:space-between; align-items:flex-end; font-size:12px; color:#475569; }
      </style>
    </head>
    <body>
      <div class="head">
        <div>
          <h2 style="margin:0;color:#0f172a">Muluc Clinic EHR</h2>
          <p style="margin:2px 0 0;font-size:12px;color:#475569">Receta Médica Odontológica</p>
        </div>
        <div style="text-align:right">
          <div style="font-family:monospace;font-weight:700;color:#0284c7">${esc(rx.folio)}</div>
          <div style="font-size:12px;color:#475569">${formatDateTime(rx.fechaEmision)}</div>
        </div>
      </div>

      <div class="section">
        <p class="section-title">1. Datos del Doctor</p>
        <div class="grid2">
          <div><strong>Nombre:</strong> Dr(a). ${esc(rx.odontologoNombre)}</div>
          <div><strong>Profesión:</strong> ${esc(rx.doctorProfesion) || 'N/D'}</div>
          <div><strong>Institución Educativa:</strong> ${esc(rx.doctorInstitucionEducativa) || 'N/D'}</div>
          <div><strong>Número de Cédula:</strong> ${esc(rx.cedulaProfesional) || 'N/D'}</div>
          <div><strong>Fecha de expedición cédula:</strong> ${esc(rx.doctorFechaExpedicionCedula) || 'N/D'}</div>
          <div><strong>Domicilio del Establecimiento:</strong> ${esc(rx.domicilioEstablecimiento) || 'N/D'}</div>
        </div>
      </div>

      <div class="section">
        <p class="section-title">2. Datos del Paciente</p>
        <div class="grid2">
          <div><strong>Nombre Completo:</strong> ${esc(pacienteNombre)}</div>
          <div><strong>Expediente:</strong> ${esc(expedienteFolio)}</div>
          <div><strong>Edad:</strong> ${rx.pacienteEdad ? `${rx.pacienteEdad} años` : 'N/D'}</div>
          <div><strong>Peso:</strong> ${esc(rx.pacientePeso) || 'N/D'}</div>
        </div>
        ${rx.diagnosticoResumen ? `<div style="margin-top:6px"><strong>Diagnóstico:</strong> ${esc(rx.diagnosticoResumen)}</div>` : ''}
      </div>

      <div style="margin-bottom:14px">
        <p class="section-title">3. Medicamentos Prescritos</p>
        ${medsHtml}
      </div>

      ${extraRows ? `<div class="section extra" style="background:#f0f9ff;border-color:#bae6fd"><p class="section-title">4. Datos Adicionales</p>${extraRows}</div>` : ''}

      <div class="foot">
        <div>Vigencia: ${rx.vigenciaDias} días</div>
        <div style="text-align:center">
          <div style="font-style:italic;font-size:14px;color:#0f172a;margin-bottom:4px">${esc(rx.doctorFirma || rx.odontologoNombre)}</div>
          _____________________________<br/>
          Firma del Médico
        </div>
      </div>
      <script>window.print();</script>
    </body>
    </html>
  `);
  win.document.close();
}

export function PatientSummarySection({
  expediente,
  tiposArchivo,
  cie10 = [],
  lang,
  onToast,
  onStartConsultation,
  onGoToPreRegistro,
  onGoToPagos,
  onOpenConsentimiento,
}: Props) {
  const isEs = lang === 'es';
  const resolveCie10Label = (code?: string | null) => {
    if (!code) return '';
    const key = code.trim().toUpperCase();
    const noDot = key.replace(/\./g, '');
    const match = cie10.find(
      (item) => item.codigo.toUpperCase() === key || item.codigo.toUpperCase().replace(/\./g, '') === noDot
    );
    return match ? `${code} — ${match.nombre}` : code;
  };
  const {
    paciente,
    historialClinico,
    alergias,
    citas,
    consultas,
    planesTratamiento,
    presupuestos,
    pagos,
    recetas,
    archivos,
    odontograma,
  } = expediente;

  const totalPresupuestado = presupuestos.reduce((acc, p) => acc + (p.totalPresupuestado || 0), 0);
  const totalPagado = pagos.filter((p) => p.estado === 'completado').reduce((acc, p) => acc + (p.monto || 0), 0);
  const saldoPendiente = presupuestos.reduce((acc, p) => acc + (p.saldoPendiente || 0), 0);
  const odontogramaHallazgos = odontograma?.piezas ? Object.keys(odontograma.piezas).length : 0;

  return (
    <div className="space-y-6">
      {/* Documentos y Exportación PDF del Resumen */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-obsidian/90 border border-cyanBrand/30">
        <span className="text-xs font-bold text-slate-200">
          {isEs ? 'Exportar e Imprimir Documentos Clínicos (PDF)' : 'Export & Print Clinical Documents (PDF)'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenConsentimiento && (
            <button
              type="button"
              onClick={onOpenConsentimiento}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigoBrand/25 hover:bg-indigoBrand/45 border border-indigoBrand/50 text-cyanBrand text-xs font-bold cursor-pointer"
            >
              <FileSignature className="w-3.5 h-3.5" />
              <span>{isEs ? 'Consentimiento Informado' : 'Informed Consent'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              api
                .descargarResumenPdf(paciente.id, paciente.numeroExpediente)
                .catch((err) => onToast((err as Error).message, true))
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/45 text-cyanBrand text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isEs ? 'Descargar Resumen PDF' : 'Download Summary PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              api
                .imprimirResumenPdf(paciente.id)
                .catch((err) => onToast((err as Error).message, true))
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isEs ? 'Imprimir Resumen' : 'Print Summary'}</span>
          </button>
        </div>
      </div>

      {/* Executive Patient KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-2xl bg-obsidian/90 border border-white/10">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isEs ? 'Consultas' : 'Visits'}
          </p>
          <p className="font-display font-extrabold text-2xl text-white mt-0.5">{consultas.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-obsidian/90 border border-white/10">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isEs ? 'Planes Trat.' : 'Plans'}
          </p>
          <p className="font-display font-extrabold text-2xl text-cyanBrand mt-0.5">{planesTratamiento.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-obsidian/90 border border-white/10">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isEs ? 'Pagado' : 'Paid'}
          </p>
          <p className="font-display font-extrabold text-lg text-emerald-300 mt-1">{currency(totalPagado)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-obsidian/90 border border-white/10">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isEs ? 'Saldo Pend.' : 'Balance'}
          </p>
          <p className="font-display font-extrabold text-lg text-amber-300 mt-1">{currency(saldoPendiente)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-obsidian/90 border border-white/10 col-span-2 lg:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isEs ? 'Recetas / Piezas' : 'Rx / Teeth'}
          </p>
          <p className="font-display font-extrabold text-xl text-indigo-300 mt-0.5">
            {recetas.length} <span className="text-xs text-slate-500">/</span> {odontogramaHallazgos}
          </p>
        </div>
      </div>

      {/* 1. Historial Clínico y Datos Clave */}
      <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-cyanBrand flex items-center gap-2">
            <HeartPulse className="w-4 h-4" />
            {isEs ? 'Historial Clínico y Antecedentes' : 'Clinical History & Anamnesis'}
          </h3>
          <button
            type="button"
            onClick={onGoToPreRegistro}
            className="text-xs font-semibold text-cyanBrand hover:underline cursor-pointer"
          >
            {isEs ? 'Editar en Datos del Paciente' : 'Edit in Patient Data'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
          <div className="p-3 rounded-xl bg-card border border-white/5">
            <p className="text-[11px] text-slate-400">{isEs ? 'Motivo de consulta inicial' : 'Initial complaint'}</p>
            <p className="text-white mt-0.5">
              {historialClinico?.motivoConsultaInicial || (isEs ? 'Sin registrar.' : 'Not recorded.')}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-card border border-white/5">
            <p className="text-[11px] text-slate-400">{isEs ? 'Antecedentes patológicos' : 'Pathological history'}</p>
            <p className="text-white mt-0.5">
              {historialClinico?.antecedentesMedicos || (isEs ? 'Sin antecedentes registrados.' : 'None recorded.')}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-card border border-white/5">
            <p className="text-[11px] text-slate-400">{isEs ? 'Medicamentos actuales' : 'Current medications'}</p>
            <p className="text-white mt-0.5">
              {historialClinico?.medicamentosActuales || (isEs ? 'Ninguno reportado.' : 'None reported.')}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-card border border-white/5">
            <p className="text-[11px] text-slate-400">{isEs ? 'Contacto de emergencia' : 'Emergency contact'}</p>
            <p className="text-white mt-0.5">
              {paciente.contactoEmergenciaNombre
                ? `${paciente.contactoEmergenciaNombre}${paciente.contactoEmergenciaRelacion ? ` (${paciente.contactoEmergenciaRelacion})` : ''} · ${paciente.contactoEmergenciaTelefono || ''}`
                : isEs
                  ? 'No registrado'
                  : 'Not recorded'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          {historialClinico?.atencionUrgencia && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold">
              {isEs ? 'Atención de Urgencia' : 'Urgent Care'}: {historialClinico.sintomaUrgencia || 'Dolor'}
            </span>
          )}
          {alergias.length > 0 ? (
            alergias.map((a) => (
              <span key={a.id} className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200 font-semibold">
                Alergia: {a.sustancia} ({a.severidad})
              </span>
            ))
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-400/20 text-emerald-200 font-semibold">
              {isEs ? 'Alergias: NO REFIERE' : 'Allergies: NO REFIERE'}
            </span>
          )}
          {historialClinico?.fuma && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-200">{isEs ? 'Fumador' : 'Smoker'}</span>
          )}
          {historialClinico?.usaHiloDental && (
            <span className="px-2.5 py-1 rounded-lg bg-cyanBrand/15 text-cyanBrand">{isEs ? 'Usa hilo dental' : 'Flosses'}</span>
          )}
        </div>
      </section>

      {/* 2. Odontograma Registrado (Vista rápida) */}
      <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-cyanBrand flex items-center gap-2">
            <Activity className="w-4 h-4" />
            {isEs ? 'Odontograma del Paciente' : 'Patient Odontogram'}
          </h3>
          <button
            type="button"
            onClick={() => onStartConsultation(3)}
            className="px-3 py-1.5 rounded-lg bg-cyanBrand/15 hover:bg-cyanBrand/25 border border-cyanBrand/40 text-cyanBrand text-xs font-bold cursor-pointer"
          >
            {isEs ? 'Editar en Consulta →' : 'Edit in Consultation →'}
          </button>
        </div>
        <OdontogramaEditor
          pacienteId={paciente.id}
          odontograma={odontograma}
          odontogramaHistorial={expediente.odontogramaHistorial || []}
          lang={lang}
          readOnly
        />
      </section>

      {/* 3. Consultas Anteriores */}
      <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-cyanBrand flex items-center gap-2">
            <Stethoscope className="w-4 h-4" />
            {isEs ? `Consultas Anteriores (${consultas.length})` : `Past Consultations (${consultas.length})`}
          </h3>
          <button
            type="button"
            onClick={() => onStartConsultation(6)}
            className="text-xs font-semibold text-cyanBrand hover:underline cursor-pointer"
          >
            {isEs ? '+ Nueva nota en Consulta' : '+ Add note in Consultation'}
          </button>
        </div>

        {consultas.length === 0 ? (
          <p className="text-xs text-slate-400">
            {isEs ? 'Aún no se han registrado consultas para este paciente.' : 'No consultations recorded yet.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {consultas.map((c) => (
              <article key={c.id} className="p-3.5 rounded-2xl bg-card border border-white/10 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-cyanBrand/15 text-cyanBrand text-[11px] font-bold">
                      {c.odontologoNombre}
                    </span>
                    {c.codigoCie10 && (
                      <span
                        title={resolveCie10Label(c.codigoCie10)}
                        className="px-2 py-0.5 rounded bg-indigoBrand/30 text-indigo-200 font-mono text-[10px] max-w-full truncate"
                      >
                        CIE-10: {resolveCie10Label(c.codigoCie10)}
                      </span>
                    )}
                    {c.piezasDentales && (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200 font-mono text-[10px]">
                        Piezas: {c.piezasDentales}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-slate-400">{formatDateTime(c.fechaConsulta)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .descargarResumenPdf(paciente.id, paciente.numeroExpediente, c.id)
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      title={isEs ? 'Descargar resumen de consulta PDF' : 'Download visit PDF'}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyanBrand/15 hover:bg-cyanBrand/30 text-cyanBrand text-[10px] font-bold cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .imprimirResumenPdf(paciente.id, c.id)
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      title={isEs ? 'Imprimir resumen de consulta' : 'Print visit PDF'}
                      className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    >
                      <Printer className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="font-bold text-sm text-white">{c.diagnostico}</p>
                {c.signosVitales && Object.keys(c.signosVitales).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                    {c.signosVitales.presion_arterial && (
                      <span className="px-2 py-0.5 rounded bg-obsidian border border-white/10 text-slate-200">
                        TA: {String(c.signosVitales.presion_arterial)}
                      </span>
                    )}
                    {(c.signosVitales.frecuencia_cardiaca || c.signosVitales.pulso_lpm) && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-200">
                        FC: {String(c.signosVitales.frecuencia_cardiaca || c.signosVitales.pulso_lpm)} lpm
                      </span>
                    )}
                    {c.signosVitales.saturacion_oxigeno && (
                      <span className="px-2 py-0.5 rounded bg-cyanBrand/15 border border-cyanBrand/35 text-cyanBrand">
                        SpO₂: {String(c.signosVitales.saturacion_oxigeno)}%
                      </span>
                    )}
                  </div>
                )}
                {c.procedimientoRealizado && (
                  <p className="text-xs text-cyanBrand">
                    <strong>{isEs ? 'Procedimiento:' : 'Procedure:'}</strong> {c.procedimientoRealizado}
                  </p>
                )}
                {c.indicacionesPostoperatorias && (
                  <p className="text-xs text-slate-300">{c.indicacionesPostoperatorias}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 4. Tratamientos y Presupuestos + 5. Pagos */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-cyanBrand flex items-center gap-2">
              <ClipboardList className="w-4 h-4" />
              {isEs ? `Tratamientos (${planesTratamiento.length})` : `Treatments (${planesTratamiento.length})`}
            </h3>
            <button
              type="button"
              onClick={() => onStartConsultation(4)}
              className="text-xs font-semibold text-cyanBrand hover:underline cursor-pointer"
            >
              {isEs ? 'Gestionar' : 'Manage'}
            </button>
          </div>

          {planesTratamiento.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isEs ? 'Sin planes de tratamiento registrados.' : 'No treatment plans recorded.'}
            </p>
          ) : (
            <div className="space-y-3">
              {planesTratamiento.map((plan) => (
                <div key={plan.id} className="p-3.5 rounded-xl bg-card border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-cyanBrand font-bold mr-2">{plan.folio}</span>
                      <span className="font-bold text-xs sm:text-sm text-white">{plan.nombre}</span>
                    </div>
                    <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-white/10 text-slate-200">
                      {plan.estado}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {plan.items.map((it) => (
                      <div key={it.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-200">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${it.estado === 'completado' ? 'text-emerald-400' : 'text-slate-600'}`}
                          />
                          <span className={it.estado === 'completado' ? 'line-through text-slate-400' : ''}>
                            {it.tratamientoNombre} {it.piezaDental ? `(Pieza ${it.piezaDental})` : ''} × {it.cantidad}
                          </span>
                        </span>
                        <span className="font-mono text-cyanBrand font-semibold">{currency(it.subtotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-emerald-300 flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              {isEs ? `Pagos y Presupuestos (${pagos.length})` : `Payments & Budgets (${pagos.length})`}
            </h3>
            {onGoToPagos && (
              <button
                type="button"
                onClick={onGoToPagos}
                className="text-xs font-semibold text-emerald-300 hover:underline cursor-pointer"
              >
                {isEs ? 'Ir a Pagos →' : 'Go to Payments →'}
              </button>
            )}
          </div>

          {presupuestos.length > 0 && (
            <div className="p-3 rounded-xl bg-card border border-white/10 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">{isEs ? 'Total presupuestado' : 'Total budgeted'}</span>
                <span className="font-mono font-bold text-white">{currency(totalPresupuestado)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">{isEs ? 'Total pagado' : 'Total paid'}</span>
                <span className="font-mono font-bold text-emerald-300">{currency(totalPagado)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">{isEs ? 'Saldo pendiente' : 'Remaining balance'}</span>
                <span className="font-mono font-bold text-amber-300">{currency(saldoPendiente)}</span>
              </div>
            </div>
          )}

          {pagos.length === 0 ? (
            <p className="text-xs text-slate-400">{isEs ? 'Sin pagos registrados.' : 'No payments recorded.'}</p>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {pagos.map((pg) => (
                <div
                  key={pg.id}
                  className="p-2.5 rounded-xl bg-card border border-white/5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-cyanBrand mr-1.5">{pg.folioRecibo}</span>
                    <span className="text-white font-semibold">{pg.concepto}</span>
                    <p className="text-[11px] text-slate-400">
                      {pg.metodoPago} · {formatDateTime(pg.fechaPago)}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-300 shrink-0">{currency(pg.monto)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 6. Recetas Médicas */}
      <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-cyanBrand flex items-center gap-2">
            <Pill className="w-4 h-4" />
            {isEs ? `Recetas Médicas (${recetas.length})` : `Prescriptions (${recetas.length})`}
          </h3>
          <button
            type="button"
            onClick={() => onStartConsultation(5)}
            className="text-xs font-semibold text-cyanBrand hover:underline cursor-pointer"
          >
            {isEs ? '+ Emitir receta' : '+ Issue Rx'}
          </button>
        </div>

        {recetas.length === 0 ? (
          <p className="text-xs text-slate-400">{isEs ? 'Sin recetas emitidas.' : 'No prescriptions issued.'}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recetas.map((rx) => (
              <div key={rx.id} className="p-3.5 rounded-2xl bg-card border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-cyanBrand">{rx.folio}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">{formatDateTime(rx.fechaEmision)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .descargarRecetaPdf(rx.id, rx.folio)
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyanBrand/20 hover:bg-cyanBrand/35 text-cyanBrand text-[11px] font-bold cursor-pointer"
                      title={isEs ? 'Descargar receta PDF' : 'Download Rx PDF'}
                    >
                      <Download className="w-3 h-3" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .imprimirRecetaPdf(rx.id)
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      title={isEs ? 'Imprimir receta PDF' : 'Print Rx PDF'}
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {rx.diagnosticoResumen && <p className="text-xs text-slate-300">{rx.diagnosticoResumen}</p>}
                <div className="space-y-1">
                  {rx.medicamentos.map((m) => (
                    <div key={m.id} className="p-2 rounded-lg bg-obsidian/80 text-xs">
                      <p className="font-bold text-white">
                        {m.medicamento} {m.presentacion ? `— ${m.presentacion}` : ''}
                      </p>
                      <p className="text-cyanBrand text-[11px]">
                        {m.dosis} · {m.frecuencia} · {m.duracion}
                      </p>
                    </div>
                  ))}
                </div>
                {rx.indicacionesGenerales && (
                  <div className="p-2.5 rounded-lg bg-cyanBrand/10 border border-cyanBrand/25 text-[11px] text-slate-200 whitespace-pre-line">
                    <strong className="text-cyanBrand block mb-0.5">
                      {isEs ? 'Recomendaciones postoperatorias:' : 'Post-op instructions:'}
                    </strong>
                    {rx.indicacionesGenerales}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6b. Consentimientos Informados */}
      <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-cyanBrand flex items-center gap-2">
            <FileSignature className="w-4 h-4" />
            {isEs
              ? `Consentimientos Informados (${expediente.consentimientos?.length || 0})`
              : `Informed Consents (${expediente.consentimientos?.length || 0})`}
          </h3>
          {onOpenConsentimiento && (
            <button
              type="button"
              onClick={onOpenConsentimiento}
              className="text-xs font-semibold text-cyanBrand hover:underline cursor-pointer"
            >
              {isEs ? '+ Nuevo consentimiento' : '+ New consent'}
            </button>
          )}
        </div>
        {!expediente.consentimientos || expediente.consentimientos.length === 0 ? (
          <p className="text-xs text-slate-400">
            {isEs ? 'Sin consentimientos informados emitidos.' : 'No informed consents issued.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {expediente.consentimientos.map((ci) => (
              <div key={ci.id} className="p-3.5 rounded-2xl bg-card border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-cyanBrand">{ci.folio}</span>
                    <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold uppercase text-slate-200">
                      {ci.estado}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .descargarConsentimientoPdf(ci.id, ci.folio)
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyanBrand/20 hover:bg-cyanBrand/35 text-cyanBrand text-[11px] font-bold cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .imprimirConsentimientoPdf(ci.id)
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      title={isEs ? 'Imprimir consentimiento' : 'Print consent'}
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="font-bold text-xs text-white">{ci.tituloDocumento}</p>
                <p className="text-[11px] text-slate-300 line-clamp-2">{ci.tratamientoDescripcion}</p>
                <p className="text-[10px] font-mono text-slate-400">{formatDateTime(ci.fechaEmision)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. Fotos, Radiografías y Citas Próximas */}
      <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-cyanBrand flex items-center gap-2">
            <FileImage className="w-4 h-4" />
            {isEs ? `Fotos Clínicas y Radiografías (${archivos.length})` : `Photos & Radiographs (${archivos.length})`}
          </h3>
          <button
            type="button"
            onClick={() => onStartConsultation(2)}
            className="text-xs font-semibold text-cyanBrand hover:underline cursor-pointer"
          >
            {isEs ? '+ Subir archivos' : '+ Upload files'}
          </button>
        </div>
        <ClinicalImageGallery archivos={archivos} tiposArchivo={tiposArchivo} lang={lang} onToast={onToast} />
      </section>

      {citas.length > 0 && (
        <section className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2.5">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-cyanBrand" />
            {isEs ? `Historial de Citas (${citas.length})` : `Appointments (${citas.length})`}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {citas.slice(0, 4).map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-card border border-white/5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-mono text-cyanBrand font-bold">{formatDateTime(c.fechaHoraInicio)}</p>
                  <p className="text-white font-semibold">{c.motivo}</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] uppercase font-bold text-slate-200">
                  {c.estado}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
