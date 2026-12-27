import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardCheck,
  Download,
  FileSignature,
  Siren,
  Stethoscope,
} from 'lucide-react';
import { api } from '../services/api';
import { useApoloniaVoice } from '../context/ApoloniaVoiceContext';
import type { Lang } from '../i18n/translations';
import type {
  CatalogoAntecedentePatologico,
  CatalogoAseguradora,
  CatalogoCie10,
  CatalogoClasificacionMedicamento,
  CatalogoConsultorio,
  CatalogoMedicamento,
  CatalogoPlantillaConsentimiento,
  CatalogoProcedimiento,
  CatalogoRecomendacionPostop,
  CatalogoTipoArchivo,
  CatalogoTratamiento,
  ConfiguracionClinica,
  ExpedienteCompleto,
  Personal,
  UserProfile,
} from '../types/clinic';
import { ConsentimientoModal } from './ConsentimientoModal';
import { ConsultationFlow } from './ConsultationFlow';
import { PreRegistroSection } from './PreRegistroSection';

type PatientMode = 'preregistro' | 'consulta';

interface Props {
  expediente: ExpedienteCompleto;
  personal: Personal[];
  catalogo: CatalogoTratamiento[];
  consultorios: CatalogoConsultorio[];
  medicamentos: CatalogoMedicamento[];
  tiposArchivo: CatalogoTipoArchivo[];
  recomendacionesPostop: CatalogoRecomendacionPostop[];
  aseguradoras: CatalogoAseguradora[];
  antecedentesPatologicos: CatalogoAntecedentePatologico[];
  clasificacionMedicamentos: CatalogoClasificacionMedicamento[];
  procedimientos: CatalogoProcedimiento[];
  cie10: CatalogoCie10[];
  plantillasConsentimiento: CatalogoPlantillaConsentimiento[];
  configClinica?: ConfiguracionClinica | null;
  currentUser: UserProfile;
  lang: Lang;
  voiceOpenConsultaReq?: { patientId: string; step?: number; nonce: number } | null;
  onConsultaModeChange?: (inConsultation: boolean) => void;
  onRefresh: () => Promise<void>;
  onGoToPagos?: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}

export function PatientDetailPanel({
  expediente,
  personal,
  catalogo,
  consultorios,
  medicamentos,
  tiposArchivo,
  recomendacionesPostop,
  aseguradoras,
  antecedentesPatologicos,
  clasificacionMedicamentos,
  procedimientos,
  cie10,
  plantillasConsentimiento,
  configClinica,
  currentUser,
  lang,
  voiceOpenConsultaReq,
  onConsultaModeChange,
  onRefresh,
  onGoToPagos,
  onToast,
}: Props) {
  const isEs = lang === 'es';
  const { paciente, historialClinico, alergias, consultas } = expediente;
  const defaultConsultStartStep = consultas.length === 0 ? 2 : 1;

  // Default to "preregistro" (Section 1: Datos del Paciente)
  const [mode, setMode] = useState<PatientMode>('preregistro');
  const [consultStartStep, setConsultStartStep] = useState<number>(defaultConsultStartStep);
  const [voiceStepCmd, setVoiceStepCmd] = useState<{ step: number; nonce: number } | null>(null);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [consultConsentTrigger, setConsultConsentTrigger] = useState(0);

  const modeRef = useRef<PatientMode>(mode);
  const currentStepRef = useRef<number>(defaultConsultStartStep);
  const defaultStartStepRef = useRef<number>(defaultConsultStartStep);

  useEffect(() => {
    modeRef.current = mode;
    onConsultaModeChange?.(mode === 'consulta');
  }, [mode, onConsultaModeChange]);

  useEffect(() => {
    return () => {
      onConsultaModeChange?.(false);
    };
  }, [onConsultaModeChange]);

  useEffect(() => {
    defaultStartStepRef.current = defaultConsultStartStep;
  }, [defaultConsultStartStep]);

  const { registerConsultationBridge } = useApoloniaVoice();

  // Reset to Datos del Paciente whenever a different patient is selected
  useEffect(() => {
    setMode('preregistro');
    setConsultStartStep(consultas.length === 0 ? 2 : 1);
    currentStepRef.current = consultas.length === 0 ? 2 : 1;
  }, [paciente.id]);

  // Honor pending voice request to open Consultation (e.g. "Apolonia abrir consulta Camila")
  useEffect(() => {
    if (!voiceOpenConsultaReq || voiceOpenConsultaReq.patientId !== paciente.id) return;
    const target = voiceOpenConsultaReq.step ?? defaultStartStepRef.current;
    setConsultStartStep(target);
    currentStepRef.current = target;
    setVoiceStepCmd({ step: target, nonce: voiceOpenConsultaReq.nonce });
    setMode('consulta');
    window.setTimeout(() => {
      document.getElementById('patientConsultationSection')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  }, [voiceOpenConsultaReq?.nonce, paciente.id]);

  const openConsultation = useCallback((stepNum?: number) => {
    const target = stepNum ?? defaultStartStepRef.current;
    setConsultStartStep(target);
    currentStepRef.current = target;
    setVoiceStepCmd({ step: target, nonce: Date.now() });
    setMode('consulta');
    window.setTimeout(() => {
      document.getElementById('patientConsultationSection')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 60);
  }, []);

  const handleStepChange = useCallback((nextStep: number) => {
    currentStepRef.current = nextStep;
  }, []);

  // Register global Apolonia Consultation bridge (open/close consultation + switch steps 1..8)
  useEffect(() => {
    return registerConsultationBridge({
      isConsultaOpen: () => modeRef.current === 'consulta',
      getCurrentStep: () => currentStepRef.current,
      openExpedienteView: () => setMode('preregistro'),
      openConsultaView: (stepNum?: number) => openConsultation(stepNum),
      goToStep: (stepNum: number) => {
        const clamped = Math.max(1, Math.min(8, stepNum));
        currentStepRef.current = clamped;
        setConsultStartStep(clamped);
        setVoiceStepCmd({ step: clamped, nonce: Date.now() });
        if (modeRef.current !== 'consulta') {
          setMode('consulta');
        }
      },
    });
  }, [registerConsultationBridge, openConsultation, mode]);

  const riskBadges = [
    historialClinico?.enAtencionCancer && (isEs ? 'Atención por Cáncer' : 'Cancer Care'),
    historialClinico?.esDiabetico && (isEs ? 'Atención por Diabetes' : 'Diabetes Care'),
    historialClinico?.esHipertenso && (isEs ? 'Hipertensión' : 'Hypertension'),
    historialClinico?.tieneCardiopatia && (isEs ? 'Cardiopatía' : 'Heart Condition'),
    historialClinico?.tieneProblemasCoagulacion && (isEs ? 'Coagulación' : 'Coagulation'),
    historialClinico?.estaEmbarazada && (isEs ? 'Embarazo' : 'Pregnancy'),
  ].filter(Boolean) as string[];

  return (
    <div className={mode === 'consulta' ? 'space-y-3.5' : 'space-y-6'}>
      {mode === 'consulta' ? (
        /* ==================== ULTRA-COMPACT CONSULTATION PATIENT BAR ==================== */
        <div className="pb-3 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-[11px] font-bold shrink-0">
              {paciente.numeroExpediente}
            </span>
            <h2 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
              {paciente.nombre} {paciente.apellidos}
            </h2>
            <span className="text-xs text-slate-400 shrink-0">
              {paciente.edad} {isEs ? 'años' : 'yrs'} • {paciente.grupoSanguineo || 'N/D'}
            </span>

            {historialClinico?.atencionUrgencia && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-extrabold">
                <Siren className="w-3 h-3" />
                {isEs ? 'Urgencia' : 'Urgent'}: {historialClinico.sintomaUrgencia || 'Dolor'}
              </span>
            )}

            {alergias.length > 0 ? (
              alergias.map((a) => (
                <span
                  key={a.id}
                  title={`${a.sustancia} (${a.severidad})`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-semibold"
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  {a.sustancia}
                </span>
              ))
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[11px] font-semibold">
                {isEs ? 'Alergias: NO REFIERE' : 'Allergies: NONE'}
              </span>
            )}

            {riskBadges.map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-semibold"
              >
                <AlertTriangle className="w-3 h-3 shrink-0" />
                {b}
              </span>
            ))}

            {historialClinico?.alertaMedica && (
              <span
                title={historialClinico.alertaMedica}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[11px] font-semibold max-w-full sm:max-w-xs truncate"
              >
                <AlertTriangle className="w-3 h-3 shrink-0 text-rose-400" />
                {historialClinico.alertaMedica}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setConsultConsentTrigger((n) => n + 1)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigoBrand/25 hover:bg-indigoBrand/40 border border-indigoBrand/50 text-cyanBrand text-xs font-bold cursor-pointer"
            >
              <FileSignature className="w-3.5 h-3.5 shrink-0" />
              <span>{isEs ? 'Consentimiento Informado' : 'Informed Consent'}</span>
              {(expediente.consentimientos?.length || 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-cyanBrand/20 text-[10px]">
                  {expediente.consentimientos?.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMode('preregistro')}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
              <span>{isEs ? 'Volver al Expediente' : 'Back to Record'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Full Patient Header Banner (Section 1: Datos del Paciente) */}
          <div className="pb-5 border-b border-white/10 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-xs font-bold">
                {paciente.numeroExpediente}
              </span>
              {historialClinico?.atencionUrgencia && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-extrabold">
                  <Siren className="w-3.5 h-3.5" />
                  {isEs ? 'Urgencia' : 'Urgent'}: {historialClinico.sintomaUrgencia || 'Dolor'}
                </span>
              )}
              {alergias.length > 0 ? (
                alergias.map((a) => (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-semibold"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {a.sustancia} ({a.severidad})
                  </span>
                ))
              ) : (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
                  {isEs ? 'Alergias: NO REFIERE' : 'Allergies: NO REFIERE'}
                </span>
              )}
              {riskBadges.map((b) => (
                <span
                  key={b}
                  className="px-2.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold"
                >
                  {b}
                </span>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white break-words">
                  {paciente.nombre} {paciente.apellidos}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  {isEs ? 'Edad' : 'Age'}: <strong>{paciente.edad}</strong> •{' '}
                  {isEs ? 'Sangre' : 'Blood'}: <strong>{paciente.grupoSanguineo || 'N/D'}</strong> • Tel:{' '}
                  <strong>{paciente.telefonoPrincipal}</strong>
                  {paciente.aseguradora ? (
                    <>
                      {' '}
                      • {isEs ? 'Seguro' : 'Insurance'}: <strong>{paciente.aseguradora}</strong>
                    </>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConsentModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigoBrand/25 hover:bg-indigoBrand/40 border border-indigoBrand/50 text-cyanBrand text-xs font-bold cursor-pointer"
                >
                  <FileSignature className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Consentimiento Informado' : 'Informed Consent'}</span>
                  {(expediente.consentimientos?.length || 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-cyanBrand/20 text-[10px]">
                      {expediente.consentimientos?.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    api
                      .descargarResumenPdf(paciente.id, paciente.numeroExpediente)
                      .catch((err) => onToast((err as Error).message, true))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyanBrand" />
                  <span>{isEs ? 'Resumen PDF' : 'Summary PDF'}</span>
                </button>
                <span className="text-xs text-slate-400 ml-1">
                  {consultas.length === 0
                    ? isEs
                      ? 'Paciente sin consultas previas'
                      : 'No prior visits'
                    : isEs
                      ? `${consultas.length} consulta(s) registrada(s)`
                      : `${consultas.length} visit(s) recorded`}
                </span>
              </div>
            </div>

            {historialClinico?.alertaMedica && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-400/30 text-rose-100 text-xs sm:text-sm flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  <strong>{isEs ? 'Alerta médica:' : 'Medical alert:'}</strong> {historialClinico.alertaMedica}
                </span>
              </div>
            )}

            {(historialClinico?.enAtencionCancer || historialClinico?.esDiabetico) && (
              <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-xs sm:text-sm space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 font-bold text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {isEs
                      ? 'Sección de Alerta · Atención Especial por Cáncer o Diabetes'
                      : 'Alert Section · Cancer / Diabetes Special Care'}
                  </span>
                </div>
                {historialClinico.enAtencionCancer && (
                  <p className="text-rose-200">
                    <strong>{isEs ? 'Atención por Cáncer (Oncología):' : 'Cancer Care:'}</strong>{' '}
                    {historialClinico.detalleAtencionCancer ||
                      (isEs
                        ? 'Paciente en atención oncológica — verificar autorización médica, quimio/radioterapia y bifosfonatos.'
                        : 'Active oncology care — check medical clearance, chemo/radiotherapy & bisphosphonates.')}
                  </p>
                )}
                {historialClinico.esDiabetico && (
                  <p className="text-amber-200">
                    <strong>{isEs ? 'Atención por Diabetes:' : 'Diabetes Care:'}</strong>{' '}
                    {historialClinico.detalleAtencionDiabetes ||
                      (isEs
                        ? 'Paciente con diabetes — validar control glucémico / HbA1c y medicación antes de procedimientos.'
                        : 'Diabetic patient — verify glycemic control / HbA1c and medications before procedures.')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 2 Primary Patient Sections: Prerregistro | Consulta Clínica (hidden while inside Consultation) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('preregistro')}
              className="p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 bg-cyanBrand/15 border-cyanBrand shadow-cyan-glow"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-cyanBrand text-obsidian">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
                  {isEs ? 'Sección 1' : 'Section 1'}
                </p>
                <p className="font-display font-bold text-sm text-white">
                  {isEs ? 'Datos del Paciente' : 'Patient Data'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {isEs
                    ? 'Datos personales, contacto, anamnesis inicial, hábitos y signos vitales'
                    : 'Demographics, intake, habits & vital signs'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openConsultation()}
              className="p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 bg-gradient-to-br from-indigoBrand/20 to-obsidian border-indigoBrand/45 hover:border-cyanBrand"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-gradient-to-br from-indigoBrand to-cyanBrand text-white">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
                  {isEs ? 'Sección 2 · 8 Pasos' : 'Section 2 · 8 Steps'}
                </p>
                <p className="font-display font-bold text-sm text-white inline-flex items-center gap-1.5">
                  <span>{isEs ? 'Consulta Clínica' : 'Clinical Consultation'}</span>
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {isEs
                    ? 'Flujo clínico completo: Historial, Fotos, Odontograma, Tratamientos, Recetas, Notas, Resumen y Pago'
                    : 'Complete clinical flow: History, Photos, Odontogram, Treatments, Rx, Notes, Summary & Checkout'}
                </p>
              </div>
            </button>
          </div>
        </>
      )}

      {/* Section 1 (Datos del Paciente) or Section 2 (Consulta Clínica) rendered inline at full page width */}
      {mode === 'preregistro' ? (
        <PreRegistroSection
          expediente={expediente}
          personal={personal}
          aseguradoras={aseguradoras}
          antecedentesPatologicos={antecedentesPatologicos}
          clasificacionMedicamentos={clasificacionMedicamentos}
          medicamentos={medicamentos}
          currentUser={currentUser}
          lang={lang}
          onRefresh={onRefresh}
          onToast={onToast}
          onStartConsultation={() => openConsultation()}
        />
      ) : (
        <div id="patientConsultationSection" className="scroll-mt-20">
          <ConsultationFlow
            expediente={expediente}
            personal={personal}
            catalogo={catalogo}
            consultorios={consultorios}
            medicamentos={medicamentos}
            tiposArchivo={tiposArchivo}
            recomendacionesPostop={recomendacionesPostop}
            antecedentesPatologicos={antecedentesPatologicos}
            procedimientos={procedimientos}
            cie10={cie10}
            plantillasConsentimiento={plantillasConsentimiento}
            configClinica={configClinica}
            currentUser={currentUser}
            lang={lang}
            initialStep={consultStartStep}
            externalStepCommand={voiceStepCmd}
            externalConsentTrigger={consultConsentTrigger}
            hideTopConsentButton
            onStepChange={handleStepChange}
            onRefresh={onRefresh}
            onToast={onToast}
            onFinishToSummary={() => setMode('preregistro')}
            onGoToPreRegistro={() => setMode('preregistro')}
            onGoToPagos={
              onGoToPagos
                ? () => {
                    setMode('preregistro');
                    onGoToPagos();
                  }
                : undefined
            }
          />
        </div>
      )}

      <ConsentimientoModal
        open={consentModalOpen}
        expediente={expediente}
        plantillas={plantillasConsentimiento}
        personal={personal}
        configClinica={configClinica}
        currentUser={currentUser}
        lang={lang}
        onClose={() => setConsentModalOpen(false)}
        onRefresh={onRefresh}
        onToast={onToast}
      />
    </div>
  );
}
