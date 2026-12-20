import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  Download,
  FileSignature,
  HelpCircle,
  Maximize2,
  Mic,
  MicOff,
  Siren,
  Stethoscope,
  X,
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

  const modeRef = useRef<PatientMode>(mode);
  const currentStepRef = useRef<number>(defaultConsultStartStep);
  const defaultStartStepRef = useRef<number>(defaultConsultStartStep);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    defaultStartStepRef.current = defaultConsultStartStep;
  }, [defaultConsultStartStep]);

  const {
    voiceStatus,
    pendingDraft,
    activateAgent,
    openDock,
    registerConsultationBridge,
  } = useApoloniaVoice();

  function handleConsultVoiceTrigger() {
    if (voiceStatus === 'off') {
      activateAgent();
      openDock('live');
    } else {
      openDock('live');
    }
  }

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
  }, [voiceOpenConsultaReq?.nonce, paciente.id]);

  // Lock background page scroll while Fullscreen Consultation Mode is open
  useEffect(() => {
    if (mode !== 'consulta') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mode]);

  const openConsultation = useCallback((stepNum?: number) => {
    const target = stepNum ?? defaultStartStepRef.current;
    setConsultStartStep(target);
    currentStepRef.current = target;
    setVoiceStepCmd({ step: target, nonce: Date.now() });
    setMode('consulta');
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
    <div className="space-y-6">
      {/* Patient Header Banner */}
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
          <div>
            <h2 className="font-display font-extrabold text-2xl text-white">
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

      {/* 2 Primary Patient Sections: Prerregistro | Comenzar Consulta (8 Pasos) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setMode('preregistro')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
            mode === 'preregistro'
              ? 'bg-cyanBrand/15 border-cyanBrand shadow-cyan-glow'
              : 'bg-obsidian/80 border-white/10 hover:border-white/25'
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              mode === 'preregistro' ? 'bg-cyanBrand text-obsidian' : 'bg-white/10 text-cyanBrand'
            }`}
          >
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
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
            mode === 'consulta'
              ? 'bg-gradient-to-br from-indigoBrand/40 to-cyanBrand/25 border-cyanBrand shadow-cyan-glow'
              : 'bg-gradient-to-br from-indigoBrand/20 to-obsidian border-indigoBrand/45 hover:border-cyanBrand'
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              mode === 'consulta'
                ? 'bg-cyanBrand text-obsidian'
                : 'bg-gradient-to-br from-indigoBrand to-cyanBrand text-white'
            }`}
          >
            <Stethoscope className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
              {isEs ? 'Sección 2 · 8 Pasos' : 'Section 2 · 8 Steps'}
            </p>
            <p className="font-display font-bold text-sm text-white inline-flex items-center gap-1.5">
              <span>{isEs ? 'Comenzar Consulta' : 'Start Consultation'}</span>
              <Maximize2 className="w-3.5 h-3.5 text-cyanBrand" />
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
              {isEs
                ? 'Pantalla completa guiada: Historial, Fotos, Odontograma, Tratamientos, Recetas, Notas, Resumen y Pago'
                : 'Fullscreen guided flow: History, Photos, Odontogram, Treatments, Rx, Notes, Summary & Checkout'}
            </p>
          </div>
        </button>
      </div>

      {/* Section 1: Datos del Paciente (always mounted behind; blocked when Fullscreen Consultation is open) */}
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

      {/* Section 2: Fullscreen Consultation Overlay (covers 100% viewport, blocks background editing) */}
      {mode === 'consulta' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Consulta clínica en pantalla completa' : 'Fullscreen clinical consultation'}
          className="fixed inset-0 z-50 bg-obsidian circuit-bg flex flex-col overflow-hidden"
        >
          {/* Sticky Fullscreen Consultation Top Bar */}
          <div className="shrink-0 bg-card/98 backdrop-blur-md border-b border-white/15 px-4 sm:px-6 lg:px-8 py-3 shadow-lg">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/apolonia-icon.png"
                  alt="Apolonia"
                  className="w-9 h-9 rounded-xl bg-white p-0.5 object-contain border border-cyanBrand/40 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-[11px] font-bold">
                      {paciente.numeroExpediente}
                    </span>
                    <h2 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                      {paciente.nombre} {paciente.apellidos}
                    </h2>
                    <span className="hidden md:inline text-xs text-slate-400">
                      {paciente.edad} {isEs ? 'años' : 'yrs'} • {paciente.grupoSanguineo || 'N/D'}
                    </span>
                  </div>

                  {/* Always-visible critical alerts in fullscreen bar */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    {historialClinico?.atencionUrgencia && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-extrabold">
                        <Siren className="w-3 h-3" />
                        {isEs ? 'Urgencia' : 'Urgent'}: {historialClinico.sintomaUrgencia || 'Dolor'}
                      </span>
                    )}
                    {alergias.length > 0 ? (
                      alergias.map((a) => (
                        <span
                          key={a.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {a.sustancia}
                        </span>
                      ))
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[10px] font-semibold">
                        Alergias: NO REFIERE
                      </span>
                    )}
                    {historialClinico?.enAtencionCancer && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        {isEs ? 'Atención por Cáncer' : 'Cancer Care'}
                      </span>
                    )}
                    {historialClinico?.esDiabetico && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        {isEs ? 'Atención por Diabetes' : 'Diabetes Care'}
                      </span>
                    )}
                    {historialClinico?.alertaMedica && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[10px] font-semibold">
                        {historialClinico.alertaMedica}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Global Apolonia Voice Agent & Guide inside Fullscreen Consultation */}
                <div className="flex items-center rounded-xl bg-obsidian/90 border border-white/15 p-0.5">
                  <button
                    type="button"
                    onClick={handleConsultVoiceTrigger}
                    title={
                      isEs
                        ? 'Agente de Voz Apolonia (Alt+V · o di "Apolonia activar")'
                        : 'Apolonia Voice Agent (Alt+V · or say "Apolonia activate")'
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                      voiceStatus === 'active'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : voiceStatus === 'standby'
                          ? 'bg-cyanBrand/15 text-cyanBrand'
                          : 'text-slate-200 hover:text-cyanBrand hover:bg-white/5'
                    }`}
                  >
                    {voiceStatus === 'active' && (
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-80" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-300" />
                      </span>
                    )}
                    {voiceStatus === 'off' ? (
                      <MicOff className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="hidden sm:inline">
                      {pendingDraft
                        ? isEs
                          ? 'Esperando...'
                          : 'Waiting...'
                        : voiceStatus === 'active'
                          ? isEs
                            ? 'Apolonia Activa'
                            : 'Voice Active'
                          : voiceStatus === 'standby'
                            ? isEs
                              ? 'Apolonia Espera'
                              : 'Voice Standby'
                            : isEs
                              ? 'Apolonia Voz'
                              : 'Apolonia Voice'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openDock('guide')}
                    title={isEs ? 'Guía y configuración de comandos de voz' : 'Voice command guide & settings'}
                    aria-label={isEs ? 'Guía de comandos de voz' : 'Voice command guide'}
                    className="p-1.5 rounded-[10px] text-cyanBrand hover:bg-cyanBrand/15 transition-all cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setMode('preregistro')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-bold transition-all cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                  <span>{isEs ? 'Salir de Consulta' : 'Exit Consultation'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Scrollable Fullscreen Consultation Body */}
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <div className="p-5 sm:p-8 rounded-3xl bg-card border border-white/10 shadow-2xl">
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
            </div>
          </div>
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
