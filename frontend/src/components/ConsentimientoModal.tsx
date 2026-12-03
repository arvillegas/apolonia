import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileSignature,
  History,
  Printer,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type {
  CatalogoPlantillaConsentimiento,
  ConfiguracionClinica,
  ConsentimientoInformado,
  ExpedienteCompleto,
  Personal,
  UserProfile,
} from '../types/clinic';
import { RequiredMark } from './RequiredMark';

interface Props {
  open: boolean;
  expediente: ExpedienteCompleto;
  plantillas: CatalogoPlantillaConsentimiento[];
  personal: Personal[];
  configClinica?: ConfiguracionClinica | null;
  currentUser: UserProfile;
  lang: Lang;
  defaultConsultaId?: string | null;
  defaultDiagnostico?: string;
  defaultTratamiento?: string;
  defaultPiezas?: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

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

function resolveTemplateText(template: string, vars: Record<string, string>): string {
  let out = template;
  for (const [key, val] of Object.entries(vars)) {
    out = out.split(`{{${key}}}`).join(val || '—');
  }
  return out;
}

export function ConsentimientoModal({
  open,
  expediente,
  plantillas,
  personal,
  configClinica,
  currentUser,
  lang,
  defaultConsultaId = null,
  defaultDiagnostico = '',
  defaultTratamiento = '',
  defaultPiezas = '',
  onClose,
  onRefresh,
  onToast,
}: Props) {
  const isEs = lang === 'es';
  const canEdit =
    currentUser.rol === 'odontologo' ||
    currentUser.rol === 'especialista' ||
    currentUser.rol === 'administrador';

  const { paciente, alergias, consultas, planesTratamiento, odontograma } = expediente;
  const consentimientos = expediente.consentimientos || [];

  const [tab, setTab] = useState<'new' | 'history'>(canEdit ? 'new' : 'history');
  const [selectedPlantillaId, setSelectedPlantillaId] = useState('');
  const [tituloDocumento, setTituloDocumento] = useState('');
  const [procedimiento, setProcedimiento] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [tratamientoDescripcion, setTratamientoDescripcion] = useState('');
  const [piezasDentales, setPiezasDentales] = useState('');
  const [riesgos, setRiesgos] = useState('');
  const [beneficios, setBeneficios] = useState('');
  const [alternativas, setAlternativas] = useState('');
  const [cuidados, setCuidados] = useState('');
  const [cuerpoBase, setCuerpoBase] = useState('');
  const [nombreTutorLegal, setNombreTutorLegal] = useState('');
  const [parentescoTutor, setParentescoTutor] = useState('');
  const [requiereTestigos, setRequiereTestigos] = useState(true);
  const [testigo1Nombre, setTestigo1Nombre] = useState('');
  const [testigo2Nombre, setTestigo2Nombre] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<ConsentimientoInformado | null>(null);

  const doctorRecord = useMemo(
    () => personal.find((p) => p.id === currentUser.personalId) || personal[0] || null,
    [personal, currentUser.personalId]
  );

  const doctorNombre = `Dr(a). ${currentUser.nombre} ${currentUser.apellidos}`;
  const doctorProfesion = doctorRecord?.profesion || 'Cirujano Dentista';
  const doctorCedula = doctorRecord?.cedulaProfesional || '';
  const clinicaNombre = configClinica?.nombreEstablecimiento || 'Muluc Clinic EHR · Consultorio Dental';
  const clinicaDomicilio = configClinica?.domicilioCompleto || '';
  const pacienteNombre = `${paciente.nombre} ${paciente.apellidos}`;
  const pacienteEdad = `${paciente.edad} años`;
  const pacienteAlergias =
    alergias.length > 0
      ? alergias.map((a) => `${a.sustancia} (${a.severidad})`).join(', ')
      : 'NO REFIERE';

  const autoTratamiento = useMemo(() => {
    if (defaultTratamiento.trim()) return defaultTratamiento.trim();
    const latestPlan = planesTratamiento[0];
    if (latestPlan && latestPlan.items.length > 0) {
      return latestPlan.items
        .map((it) => `${it.tratamientoNombre}${it.piezaDental ? ` (Pieza ${it.piezaDental})` : ''}`)
        .join(', ');
    }
    return consultas[0]?.procedimientoRealizado || '';
  }, [defaultTratamiento, planesTratamiento, consultas]);

  const autoPiezas = useMemo(() => {
    if (defaultPiezas.trim()) return defaultPiezas.trim();
    if (consultas[0]?.piezasDentales) return consultas[0].piezasDentales;
    if (odontograma?.piezas) {
      const keys = Object.keys(odontograma.piezas).sort((a, b) => Number(a) - Number(b));
      if (keys.length > 0) return keys.join(', ');
    }
    return '';
  }, [defaultPiezas, consultas, odontograma]);

  const autoDiagnostico = useMemo(() => {
    if (defaultDiagnostico.trim()) return defaultDiagnostico.trim();
    return consultas[0]?.diagnostico || '';
  }, [defaultDiagnostico, consultas]);

  function applyPlantilla(tpl: CatalogoPlantillaConsentimiento) {
    setSelectedPlantillaId(tpl.id);
    setTituloDocumento(tpl.nombre);
    setProcedimiento(tpl.procedimientoRelacionado || '');
    setCuerpoBase(tpl.cuerpoPlantilla);
    setRiesgos(tpl.riesgosDefault);
    setBeneficios(tpl.beneficiosDefault || '');
    setAlternativas(tpl.alternativasDefault || '');
    setCuidados(tpl.cuidadosDefault || '');
    setRequiereTestigos(tpl.requiereTestigos);
  }

  useEffect(() => {
    if (!open) return;
    setTab(canEdit ? 'new' : 'history');
    setLastCreated(null);
    setShowPreview(false);
    setDiagnostico(autoDiagnostico);
    setTratamientoDescripcion(autoTratamiento);
    setPiezasDentales(autoPiezas);
    setNombreTutorLegal('');
    setParentescoTutor('');
    setTestigo1Nombre('');
    setTestigo2Nombre('');
    if (plantillas.length > 0) {
      applyPlantilla(plantillas[0]);
    }
  }, [open, paciente.id, canEdit, plantillas, autoDiagnostico, autoTratamiento, autoPiezas]);

  const resolvedText = useMemo(() => {
    const fechaActual = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: '2-digit',
    });
    const base =
      cuerpoBase ||
      'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), autorizo al/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} a realizar el tratamiento de: {{TRATAMIENTO}} en pieza(s) {{PIEZAS_FDI}}, bajo el diagnóstico: {{DIAGNOSTICO}}.';
    return resolveTemplateText(base, {
      CLINICA_NOMBRE: clinicaNombre,
      CLINICA_DOMICILIO: clinicaDomicilio || 'Domicilio del establecimiento',
      DOCTOR_NOMBRE: doctorNombre,
      DOCTOR_PROFESION: doctorProfesion,
      DOCTOR_CEDULA: doctorCedula || 'En trámite',
      PACIENTE_NOMBRE: pacienteNombre,
      PACIENTE_EXPEDIENTE: paciente.numeroExpediente,
      PACIENTE_EDAD: pacienteEdad,
      PACIENTE_ALERGIAS: pacienteAlergias,
      DIAGNOSTICO: diagnostico || 'Valoración clínica odontológica',
      TRATAMIENTO: tratamientoDescripcion || 'Procedimiento odontológico indicado',
      PIEZAS_FDI: piezasDentales || 'General',
      RIESGOS: riesgos,
      FECHA_ACTUAL: fechaActual,
    });
  }, [
    cuerpoBase,
    clinicaNombre,
    clinicaDomicilio,
    doctorNombre,
    doctorProfesion,
    doctorCedula,
    pacienteNombre,
    paciente.numeroExpediente,
    pacienteEdad,
    pacienteAlergias,
    diagnostico,
    tratamientoDescripcion,
    piezasDentales,
    riesgos,
  ]);

  if (!open) return null;

  async function saveConsent(postAction: 'none' | 'download' | 'print') {
    const doctorId = currentUser.personalId || doctorRecord?.id;
    if (!doctorId) {
      onToast(isEs ? 'No se encontró odontólogo asignado.' : 'No doctor assigned.', true);
      return;
    }
    if (!tituloDocumento.trim() || !tratamientoDescripcion.trim() || !riesgos.trim()) {
      onToast(
        isEs
          ? 'Completa los campos obligatorios: Título, Tratamiento y Riesgos.'
          : 'Please complete required fields: Title, Treatment, and Risks.',
        true
      );
      return;
    }
    setSaving(true);
    try {
      const created = await api.crearConsentimiento(paciente.id, {
        consultaId: defaultConsultaId || consultas[0]?.id || null,
        plantillaId: selectedPlantillaId || null,
        odontologoId: doctorId,
        tituloDocumento: tituloDocumento.trim(),
        procedimiento: procedimiento.trim() || null,
        diagnostico: diagnostico.trim() || null,
        tratamientoDescripcion: tratamientoDescripcion.trim(),
        piezasDentales: piezasDentales.trim() || null,
        riesgos: riesgos.trim(),
        beneficios: beneficios.trim() || null,
        alternativas: alternativas.trim() || null,
        cuidados: cuidados.trim() || null,
        textoFinalResuelto: resolvedText.trim(),
        clinicaNombre,
        clinicaDomicilio: clinicaDomicilio || null,
        doctorNombre,
        doctorProfesion,
        doctorCedula: doctorCedula || null,
        pacienteNombre,
        pacienteEdad,
        pacienteAlergias,
        nombreTutorLegal: nombreTutorLegal.trim() || null,
        parentescoTutor: parentescoTutor.trim() || null,
        requiereTestigos,
        testigo1Nombre: testigo1Nombre.trim() || null,
        testigo2Nombre: testigo2Nombre.trim() || null,
      });
      setLastCreated(created);
      await onRefresh();
      onToast(
        isEs
          ? `Consentimiento ${created.folio} guardado correctamente.`
          : `Consent ${created.folio} saved.`
      );
      if (postAction === 'download') {
        await api.descargarConsentimientoPdf(created.id, created.folio);
      } else if (postAction === 'print') {
        await api.imprimirConsentimientoPdf(created.id);
      }
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await saveConsent('download');
  }

  async function runPdfAction(id: string, fn: () => Promise<void>) {
    setPdfBusyId(id);
    try {
      await fn();
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setPdfBusyId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEs ? 'Consentimiento Informado' : 'Informed Consent'}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-card border border-cyanBrand/40 shadow-2xl p-5 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyanBrand/15 text-cyanBrand text-[11px] font-bold uppercase tracking-wider mb-1">
              <FileSignature className="w-3.5 h-3.5" />
              <span>{isEs ? 'Documento Médico-Legal' : 'Clinical Legal Document'}</span>
            </div>
            <h2 className="font-display font-extrabold text-xl text-white">
              {isEs ? 'Consentimiento Informado' : 'Informed Consent'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {pacienteNombre} · <span className="font-mono text-cyanBrand">{paciente.numeroExpediente}</span> ·{' '}
              {pacienteEdad}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEs ? 'Cerrar' : 'Close'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => setTab('new')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                tab === 'new'
                  ? 'bg-cyanBrand/20 border-cyanBrand text-cyanBrand'
                  : 'bg-obsidian border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <FileSignature className="w-3.5 h-3.5" />
              <span>{isEs ? 'Nuevo Consentimiento' : 'New Consent'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              tab === 'history'
                ? 'bg-cyanBrand/20 border-cyanBrand text-cyanBrand'
                : 'bg-obsidian border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>
              {isEs
                ? `Historial del Paciente (${consentimientos.length})`
                : `Patient History (${consentimientos.length})`}
            </span>
          </button>
        </div>

        {/* TAB: NUEVO CONSENTIMIENTO */}
        {tab === 'new' && canEdit && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Banner éxito tras guardar */}
            {lastCreated && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/45 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-emerald-100">
                  <strong className="font-mono text-emerald-300">{lastCreated.folio}</strong> ·{' '}
                  {lastCreated.tituloDocumento}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pdfBusyId === lastCreated.id}
                    onClick={() =>
                      runPdfAction(lastCreated.id, () =>
                        api.descargarConsentimientoPdf(lastCreated.id, lastCreated.folio)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400 text-obsidian font-bold text-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    disabled={pdfBusyId === lastCreated.id}
                    onClick={() =>
                      runPdfAction(lastCreated.id, () => api.imprimirConsentimientoPdf(lastCreated.id))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {isEs ? 'Imprimir' : 'Print'}
                  </button>
                </div>
              </div>
            )}

            {/* Selector de Plantilla */}
            <div className="p-4 rounded-2xl bg-obsidian/90 border border-cyanBrand/30 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-semibold text-cyanBrand mb-1">
                    {isEs ? 'Tipo de Consentimiento (Plantilla)' : 'Consent Type (Template)'}
                    <RequiredMark />
                  </label>
                  <select
                    value={selectedPlantillaId}
                    onChange={(e) => {
                      const found = plantillas.find((pl) => pl.id === e.target.value);
                      if (found) applyPlantilla(found);
                      else setSelectedPlantillaId('');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-card border border-cyanBrand/40 text-white text-xs sm:text-sm font-semibold"
                  >
                    {plantillas.length === 0 ? (
                      <option value="">
                        {isEs ? 'Sin plantillas (configura en Catálogos → Consentimientos)' : 'No templates'}
                      </option>
                    ) : (
                      plantillas.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          [{pl.codigo}] {pl.nombre}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="sm:col-span-6">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Título del documento' : 'Document title'}
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={tituloDocumento}
                    onChange={(e) => setTituloDocumento(e.target.value)}
                    placeholder="Ej. Consentimiento Informado para Extracción Dental"
                    className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Resumen autocompletado (solo lectura informativo) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-slate-300">
                <div className="px-3 py-2 rounded-xl bg-card/70 border border-white/10">
                  <span className="text-slate-400 block text-[10px]">Clínica</span>
                  <strong className="text-white truncate block">{clinicaNombre}</strong>
                </div>
                <div className="px-3 py-2 rounded-xl bg-card/70 border border-white/10">
                  <span className="text-slate-400 block text-[10px]">Odontólogo</span>
                  <strong className="text-white truncate block">
                    {doctorNombre} {doctorCedula ? `· Céd. ${doctorCedula}` : ''}
                  </strong>
                </div>
                <div className="px-3 py-2 rounded-xl bg-card/70 border border-white/10">
                  <span className="text-slate-400 block text-[10px]">Alergias paciente</span>
                  <strong className={alergias.length > 0 ? 'text-rose-300 block truncate' : 'text-emerald-300 block'}>
                    {pacienteAlergias}
                  </strong>
                </div>
              </div>
            </div>

            {/* Datos Clínicos del Caso */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Procedimiento' : 'Procedure'}
                </label>
                <input
                  type="text"
                  value={procedimiento}
                  onChange={(e) => setProcedimiento(e.target.value)}
                  placeholder="Ej. Cirugía / Endodoncia"
                  className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Diagnóstico clínico' : 'Clinical diagnosis'}
                </label>
                <input
                  type="text"
                  value={diagnostico}
                  onChange={(e) => setDiagnostico(e.target.value)}
                  placeholder="Ej. Caries profunda pieza 36"
                  className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Piezas FDI / Zona' : 'FDI Teeth / Area'}
                </label>
                <input
                  type="text"
                  value={piezasDentales}
                  onChange={(e) => setPiezasDentales(e.target.value)}
                  placeholder="Ej. 16, 36"
                  className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                {isEs ? 'Tratamiento a realizar (autocompletado · editable)' : 'Treatment description'}
                <RequiredMark />
              </label>
              <textarea
                rows={2}
                required
                value={tratamientoDescripcion}
                onChange={(e) => setTratamientoDescripcion(e.target.value)}
                placeholder="Describe el tratamiento o procedimiento clínico..."
                className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-rose-300 font-semibold mb-1">
                  {isEs ? 'Riesgos y posibles complicaciones' : 'Risks & complications'}
                  <RequiredMark />
                </label>
                <textarea
                  rows={4}
                  required
                  value={riesgos}
                  onChange={(e) => setRiesgos(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-obsidian border border-rose-400/35 text-white text-xs sm:text-sm"
                />
              </div>
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Beneficios esperados' : 'Expected benefits'}
                  </label>
                  <textarea
                    rows={2}
                    value={beneficios}
                    onChange={(e) => setBeneficios(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Alternativas de tratamiento' : 'Alternatives'}
                  </label>
                  <textarea
                    rows={2}
                    value={alternativas}
                    onChange={(e) => setAlternativas(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                {isEs ? 'Cuidados e indicaciones al paciente' : 'Care instructions'}
              </label>
              <textarea
                rows={2}
                value={cuidados}
                onChange={(e) => setCuidados(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
              />
            </div>

            {/* Firmantes opcionales (Tutor legal y Testigos) */}
            <div className="p-3.5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  {isEs ? 'Firmantes (Líneas de firma física en el PDF)' : 'Signatories (Physical signature lines in PDF)'}
                </span>
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requiereTestigos}
                    onChange={(e) => setRequiereTestigos(e.target.checked)}
                    className="accent-cyanBrand w-4 h-4"
                  />
                  <span>{isEs ? 'Incluir 2 testigos' : 'Include 2 witnesses'}</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Nombre Padre / Tutor Legal (solo si aplica)' : 'Legal Guardian Name (if applicable)'}
                  </label>
                  <input
                    type="text"
                    value={nombreTutorLegal}
                    onChange={(e) => setNombreTutorLegal(e.target.value)}
                    placeholder="Dejar vacío si firma el propio paciente"
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Parentesco del tutor' : 'Guardian relationship'}
                  </label>
                  <input
                    type="text"
                    value={parentescoTutor}
                    onChange={(e) => setParentescoTutor(e.target.value)}
                    placeholder="Ej. Madre, Padre, Tutor"
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
              </div>
              {requiereTestigos && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Nombre Testigo 1 (opcional)' : 'Witness 1 (optional)'}
                    </label>
                    <input
                      type="text"
                      value={testigo1Nombre}
                      onChange={(e) => setTestigo1Nombre(e.target.value)}
                      placeholder="Dejar vacío para llenar a mano"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Nombre Testigo 2 (opcional)' : 'Witness 2 (optional)'}
                    </label>
                    <input
                      type="text"
                      value={testigo2Nombre}
                      onChange={(e) => setTestigo2Nombre(e.target.value)}
                      placeholder="Dejar vacío para llenar a mano"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Vista previa del texto resuelto */}
            <div>
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-cyanBrand hover:underline cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {showPreview
                    ? isEs
                      ? 'Ocultar vista previa de la declaración autocompletada'
                      : 'Hide auto-filled declaration preview'
                    : isEs
                      ? 'Ver vista previa de la declaración autocompletada'
                      : 'Preview auto-filled declaration text'}
                </span>
              </button>
              {showPreview && (
                <div className="mt-2 p-4 rounded-2xl bg-obsidian border border-cyanBrand/30 text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                  {resolvedText}
                </div>
              )}
            </div>

            {/* Acciones */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={saving}
                onClick={() => saveConsent('print')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-60"
              >
                <Printer className="w-4 h-4" />
                <span>{saving ? '...' : isEs ? 'Guardar e Imprimir PDF' : 'Save & Print PDF'}</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-extrabold text-xs sm:text-sm cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{saving ? '...' : isEs ? 'Guardar y Descargar PDF' : 'Save & Download PDF'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB: HISTORIAL DEL PACIENTE */}
        {tab === 'history' && (
          <div className="space-y-3">
            {consentimientos.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">
                {isEs
                  ? 'Aún no se han emitido consentimientos informados para este paciente.'
                  : 'No informed consents have been issued for this patient yet.'}
              </p>
            ) : (
              consentimientos.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl bg-obsidian/85 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-xs font-bold">
                        {c.folio}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          c.estado === 'firmado'
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                            : c.estado === 'anulado'
                              ? 'bg-rose-500/20 text-rose-200 border border-rose-400/35'
                              : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                        }`}
                      >
                        {c.estado}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">{formatDateTime(c.fechaEmision)}</span>
                    </div>
                    <p className="font-bold text-sm text-white">{c.tituloDocumento}</p>
                    <p className="text-xs text-slate-300 line-clamp-2">{c.tratamientoDescripcion}</p>
                    {c.piezasDentales && (
                      <p className="text-[11px] font-mono text-slate-400">Piezas: {c.piezasDentales}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canEdit && c.estado === 'emitido' && (
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .actualizarEstadoConsentimiento(c.id, 'firmado')
                            .then(async () => {
                              await onRefresh();
                              onToast(isEs ? 'Consentimiento marcado como firmado.' : 'Consent marked as signed.');
                            })
                            .catch((err) => onToast((err as Error).message, true))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isEs ? 'Firmado' : 'Signed'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={pdfBusyId === c.id}
                      onClick={() =>
                        runPdfAction(c.id, () => api.descargarConsentimientoPdf(c.id, c.folio))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/45 text-cyanBrand text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      disabled={pdfBusyId === c.id}
                      onClick={() =>
                        runPdfAction(c.id, () => api.imprimirConsentimientoPdf(c.id))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isEs ? 'Imprimir' : 'Print'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
