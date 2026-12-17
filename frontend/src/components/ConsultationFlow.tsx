import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileSignature,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  History,
  Lock,
  Mic,
  MicOff,
  Pill,
  Plus,
  Printer,
  Save,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type {
  CatalogoAntecedentePatologico,
  CatalogoCie10,
  CatalogoConsultorio,
  CatalogoMedicamento,
  CatalogoPlantillaConsentimiento,
  CatalogoProcedimiento,
  CatalogoRecomendacionPostop,
  CatalogoTipoArchivo,
  CatalogoTratamiento,
  ConfiguracionClinica,
  ConsultaEvolucion,
  ExpedienteCompleto,
  Odontograma,
  Personal,
  PlantillaRecetaConfig,
  UserProfile,
} from '../types/clinic';
import { Cie10Combobox } from './Cie10Combobox';
import { ClinicalImageGallery } from './ClinicalImageGallery';
import { ConsentimientoModal } from './ConsentimientoModal';
import { IntraoralCameraModal, type IntraoralCameraModalHandle } from './IntraoralCameraModal';
import { MedicamentoCombobox } from './MedicamentoCombobox';
import { RequiredMark } from './RequiredMark';
import { OdontogramaEditor } from './OdontogramaEditor';
import { PatientSummarySection } from './PatientSummarySection';
import { useApoloniaVoice } from '../context/ApoloniaVoiceContext';
import type { CameraVoiceAction } from '../utils/cameraVoiceParser';

interface Props {
  expediente: ExpedienteCompleto;
  personal: Personal[];
  catalogo: CatalogoTratamiento[];
  consultorios: CatalogoConsultorio[];
  medicamentos: CatalogoMedicamento[];
  tiposArchivo: CatalogoTipoArchivo[];
  recomendacionesPostop: CatalogoRecomendacionPostop[];
  antecedentesPatologicos: CatalogoAntecedentePatologico[];
  procedimientos: CatalogoProcedimiento[];
  cie10: CatalogoCie10[];
  plantillasConsentimiento: CatalogoPlantillaConsentimiento[];
  configClinica?: ConfiguracionClinica | null;
  currentUser: UserProfile;
  lang: Lang;
  initialStep?: number;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onFinishToSummary: () => void;
  onGoToPreRegistro: () => void;
  onGoToPagos?: () => void;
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

const STEPS = [
  { num: 1, key: 'history', labelEs: 'Historial Consultas', labelEn: 'Visit History', icon: History },
  { num: 2, key: 'photos_history', labelEs: 'Fotos Clínicas', labelEn: 'Clinical Photos', icon: Camera },
  { num: 3, key: 'odontogram', labelEs: 'Odontograma', labelEn: 'Odontogram', icon: Activity },
  { num: 4, key: 'treatments', labelEs: 'Tratamientos', labelEn: 'Treatments', icon: ClipboardList },
  { num: 5, key: 'rx', labelEs: 'Generar Recetas', labelEn: 'Prescriptions', icon: Pill },
  { num: 6, key: 'notes', labelEs: 'Notas de Consulta', labelEn: 'Clinical Notes', icon: FileText },
  { num: 7, key: 'summary', labelEs: 'Resumen Paciente', labelEn: 'Patient Summary', icon: FileSpreadsheet },
  { num: 8, key: 'finish', labelEs: 'Finalizar', labelEn: 'Finish', icon: CheckCircle2 },
] as const;

const DEFAULT_PROCEDIMIENTOS: CatalogoProcedimiento[] = [
  { id: 'f-prev', codigo: 'PROC-PREV', nombre: 'Preventivo', descripcion: null, activo: true },
  { id: 'f-cir', codigo: 'PROC-CIR', nombre: 'Cirugía', descripcion: null, activo: true },
  { id: 'f-prot', codigo: 'PROC-PROT', nombre: 'Prótesis', descripcion: null, activo: true },
  { id: 'f-endo', codigo: 'PROC-ENDO', nombre: 'Endodoncia', descripcion: null, activo: true },
  { id: 'f-peri', codigo: 'PROC-PERI', nombre: 'Periodoncia', descripcion: null, activo: true },
  { id: 'f-oper', codigo: 'PROC-OPER', nombre: 'Operatoria', descripcion: null, activo: true },
];

const ODONTOGRAMA_TOOL_META: Record<string, { labelEs: string; labelEn: string; color: string }> = {
  caries: { labelEs: 'Caries', labelEn: 'Caries', color: '#EF4444' },
  obturacion: { labelEs: 'Obturación / Resina', labelEn: 'Filling / Resin', color: '#3B82F6' },
  sellante: { labelEs: 'Sellante', labelEn: 'Sealant', color: '#06B6D4' },
  fractura: { labelEs: 'Fractura', labelEn: 'Fracture', color: '#F59E0B' },
  corona: { labelEs: 'Corona', labelEn: 'Crown', color: '#EAB308' },
  endodoncia: { labelEs: 'Endodoncia', labelEn: 'Root Canal', color: '#A855F7' },
  extraccion_indicada: { labelEs: 'Extracción ind.', labelEn: 'Extraction', color: '#F43F5E' },
  ausente: { labelEs: 'Ausente', labelEn: 'Missing', color: '#64748B' },
  implante: { labelEs: 'Implante', labelEn: 'Implant', color: '#10B981' },
  protesis: { labelEs: 'Prótesis', labelEn: 'Prosthesis', color: '#6366F1' },
};

export function ConsultationFlow({
  expediente,
  personal,
  catalogo,
  consultorios,
  medicamentos,
  tiposArchivo,
  recomendacionesPostop,
  procedimientos,
  cie10,
  plantillasConsentimiento,
  configClinica,
  currentUser,
  lang,
  initialStep,
  onRefresh,
  onToast,
  onFinishToSummary,
  onGoToPreRegistro,
  onGoToPagos,
}: Props) {
  const isEs = lang === 'es';
  const {
    paciente,
    historialClinico,
    citas,
    consultas,
    planesTratamiento,
    recetas,
    archivos,
    odontograma,
  } = expediente;

  const canEditClinical =
    currentUser.rol === 'odontologo' ||
    currentUser.rol === 'especialista' ||
    currentUser.rol === 'administrador';

  const odontologos = personal.filter((p) => p.rol === 'odontologo' || p.rol === 'especialista');
  const loggedInDentist = odontologos.find((o) => o.id === currentUser.personalId);
  const defaultOdontologoId = loggedInDentist?.id || odontologos[0]?.id || personal[0]?.id || '';
  const loggedInDoctorId = currentUser.personalId || defaultOdontologoId;
  const loggedInDoctorLabel = `Dr(a). ${currentUser.nombre} ${currentUser.apellidos}`;
  const procedimientoOptions = procedimientos.length > 0 ? procedimientos : DEFAULT_PROCEDIMIENTOS;

  const cie10NameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of cie10) {
      map.set(item.codigo.toUpperCase(), item.nombre);
      map.set(item.codigo.toUpperCase().replace(/\./g, ''), item.nombre);
    }
    return map;
  }, [cie10]);

  const resolveCie10Label = (code?: string | null) => {
    if (!code) return '';
    const key = code.trim().toUpperCase();
    const desc = cie10NameByCode.get(key) || cie10NameByCode.get(key.replace(/\./g, ''));
    return desc ? `${code} — ${desc}` : code;
  };

  const isNewPatient = consultas.length === 0;
  const resolvedInitialStep = initialStep ?? (isNewPatient ? 2 : 1);
  const activeAppointments = useMemo(
    () => citas.filter((c) => c.estado !== 'cancelada' && c.estado !== 'completada' && c.estado !== 'no_asistio'),
    [citas]
  );

  // --- Wizard session state ---
  const [step, setStep] = useState<number>(resolvedInitialStep);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [activeCitaId, setActiveCitaId] = useState<string>(() => activeAppointments[0]?.id || '');
  const [sessionConsultaId, setSessionConsultaId] = useState<string | null>(null);
  const [sessionDone, setSessionDone] = useState({
    photoUploaded: false,
    noteCreated: false,
    odontogramSaved: false,
    treatmentUpdated: false,
    rxIssued: false,
  });
  const [suggestedTeeth, setSuggestedTeeth] = useState<string[]>([]);

  useEffect(() => {
    setStep(resolvedInitialStep);
  }, [resolvedInitialStep]);

  useEffect(() => {
    setSessionConsultaId(null);
    setSessionDone({
      photoUploaded: false,
      noteCreated: false,
      odontogramSaved: false,
      treatmentUpdated: false,
      rxIssued: false,
    });
    setActiveCitaId(activeAppointments[0]?.id || '');
    setFileConsultaId('');
  }, [paciente.id]);

  // --- Step 2: Clinical Photos & X-Rays upload + USB Intraoral Camera ---
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [fileTipo, setFileTipo] = useState(tiposArchivo[0]?.codigo || 'fotografia_intraoral');
  const [fileTitulo, setFileTitulo] = useState('');
  const [filePiezas, setFilePiezas] = useState('');
  const [fileDesc, setFileDesc] = useState('');
  const [fileConsultaId, setFileConsultaId] = useState('');
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const cameraModalOpenRef = useRef(false);
  const cameraModalRef = useRef<IntraoralCameraModalHandle | null>(null);
  const cameraVoiceSpeakRef = useRef<(text: string) => void>(() => {});

  useEffect(() => {
    cameraModalOpenRef.current = cameraModalOpen;
  }, [cameraModalOpen]);

  // Close intraoral camera modal cleanly if user leaves Step 2 or switches patient
  useEffect(() => {
    if (step !== 2) {
      setCameraModalOpen(false);
    }
  }, [step, paciente.id]);

  const handleCameraVoiceCommand = useCallback(
    (action: CameraVoiceAction) => {
      switch (action.type) {
        case 'ACTIVATE_CAMERA': {
          setCameraModalOpen(true);
          cameraVoiceSpeakRef.current(isEs ? 'Cámara activada' : 'Camera activated');
          break;
        }
        case 'DEACTIVATE_CAMERA': {
          setCameraModalOpen(false);
          cameraVoiceSpeakRef.current(isEs ? 'Cámara desactivada' : 'Camera deactivated');
          break;
        }
        case 'CAPTURE_PHOTO': {
          if (!cameraModalOpenRef.current) {
            setCameraModalOpen(true);
            cameraVoiceSpeakRef.current(
              isEs
                ? 'Activando cámara, di Apolonia toma foto cuando esté lista'
                : 'Opening camera, say Apolonia take photo when ready'
            );
            return;
          }
          const ok = cameraModalRef.current?.capturePhoto(action.fdis);
          if (ok) {
            const fdiNote =
              action.fdis.length > 0
                ? isEs
                  ? `, pieza ${action.fdis.join(' y ')}`
                  : `, tooth ${action.fdis.join(' and ')}`
                : '';
            cameraVoiceSpeakRef.current(
              isEs ? `Foto capturada${fdiNote}` : `Photo captured${fdiNote}`
            );
          }
          break;
        }
        case 'SAVE_PHOTO': {
          if (!cameraModalOpenRef.current) return;
          void cameraModalRef.current?.savePhoto(action.fdis);
          break;
        }
        case 'RETAKE_PHOTO': {
          if (!cameraModalOpenRef.current) return;
          const ok = cameraModalRef.current?.retakePhoto();
          if (ok) {
            cameraVoiceSpeakRef.current(
              isEs ? 'Foto descartada, lista para repetir' : 'Photo discarded, ready to retake'
            );
          }
          break;
        }
        case 'SET_TOOTH': {
          if (!cameraModalOpenRef.current || action.fdis.length === 0) return;
          cameraModalRef.current?.setTeeth(action.fdis);
          cameraVoiceSpeakRef.current(
            isEs
              ? `Pieza ${action.fdis.join(' y ')}`
              : `Tooth ${action.fdis.join(' and ')}`
          );
          break;
        }
      }
    },
    [isEs]
  );

  const cameraVoice = useApoloniaVoice();

  // Register Camera voice bridge in global Apolonia agent while Step 2 (Fotos Clínicas) is active
  useEffect(() => {
    if (step !== 2) return;
    return cameraVoice.registerCameraBridge({
      isCameraOpen: () => cameraModalOpenRef.current,
      onCameraCommand: handleCameraVoiceCommand,
    });
  }, [step, cameraVoice.registerCameraBridge, handleCameraVoiceCommand]);

  useEffect(() => {
    cameraVoiceSpeakRef.current = cameraVoice.speakConfirmation;
  }, [cameraVoice.speakConfirmation]);

  // --- Step 6: Clinical Consultation Note (create & edit per visit) ---
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteOdonId, setNoteOdonId] = useState(loggedInDoctorId);
  const [noteOdonLabel, setNoteOdonLabel] = useState(loggedInDoctorLabel);
  const [noteMotivo, setNoteMotivo] = useState('');
  const [noteExploracion, setNoteExploracion] = useState('');
  const [noteDiagnostico, setNoteDiagnostico] = useState('');
  const [noteCie10, setNoteCie10] = useState('');
  const [noteProcedimiento, setNoteProcedimiento] = useState('');
  const [notePiezas, setNotePiezas] = useState('');
  const [notePresion, setNotePresion] = useState('');
  const [noteFrecuenciaCardiaca, setNoteFrecuenciaCardiaca] = useState('');
  const [noteSaturacionOxigeno, setNoteSaturacionOxigeno] = useState('');
  const [noteIndicaciones, setNoteIndicaciones] = useState('');

  // --- Step 4: Treatment Plans & Odontogram-linked treatments ---
  const [selectedFindingTreats, setSelectedFindingTreats] = useState<Record<string, boolean>>({});
  const [savingOdontoPlan, setSavingOdontoPlan] = useState(false);
  const [planNombre, setPlanNombre] = useState('');
  const [planOdonId, setPlanOdonId] = useState(defaultOdontologoId);
  const [planTratId, setPlanTratId] = useState(catalogo[0]?.id || '');
  const [planPieza, setPlanPieza] = useState('');
  const [planCantidad, setPlanCantidad] = useState(1);
  const [planItemsDraft, setPlanItemsDraft] = useState<
    Array<{ tratamientoId: string; nombre: string; piezaDental: string; cantidad: number; precioUnitario: number }>
  >([]);

  // --- Step 5: Prescriptions (4 sections: Doctor, Paciente, Medicamentos, Datos Adicionales) ---
  const doctorInstitucionAuto =
    currentUser.institucionEducativa || loggedInDentist?.institucionEducativa || '';
  const doctorProfesionAuto =
    currentUser.profesion || loggedInDentist?.profesion || currentUser.especialidad || '';
  const doctorCedulaAuto =
    currentUser.cedulaProfesional || loggedInDentist?.cedulaProfesional || '';
  const doctorFechaCedulaAuto =
    currentUser.fechaExpedicionCedula || loggedInDentist?.fechaExpedicionCedula || '';
  const establecimientoDomicilioAuto = configClinica?.domicilioCompleto || '';
  const pacientePesoAuto = historialClinico?.signosVitalesIniciales?.peso || '';

  const [rxDoctorInstitucion, setRxDoctorInstitucion] = useState(doctorInstitucionAuto);
  const [rxDoctorProfesion, setRxDoctorProfesion] = useState(doctorProfesionAuto);
  const [rxDoctorFechaCedula, setRxDoctorFechaCedula] = useState(doctorFechaCedulaAuto);
  const [rxDomicilioEstab, setRxDomicilioEstab] = useState(establecimientoDomicilioAuto);
  const [rxDoctorFirma, setRxDoctorFirma] = useState(loggedInDoctorLabel);

  const [rxPacientePeso, setRxPacientePeso] = useState(pacientePesoAuto);
  const [rxDiagnostico, setRxDiagnostico] = useState(() => consultas[0]?.diagnostico || '');

  const [rxSelectedMedId, setRxSelectedMedId] = useState('');
  const [rxMedNombre, setRxMedNombre] = useState('');
  const [rxMedPres, setRxMedPres] = useState('');
  const [rxMedDosis, setRxMedDosis] = useState('');
  const [rxMedFrec, setRxMedFrec] = useState('Cada 8 horas');
  const [rxMedDur, setRxMedDur] = useState('Durante 5 días');
  const [rxMedVia, setRxMedVia] = useState('Oral');
  const [rxDraftMeds, setRxDraftMeds] = useState<
    Array<{
      medicamento: string;
      presentacion: string | null;
      dosis: string;
      frecuencia: string;
      duracion: string;
      viaAdministracion: string;
    }>
  >([]);

  const [rxInstruccionesAdmin, setRxInstruccionesAdmin] = useState('');
  const [rxAdvertencias, setRxAdvertencias] = useState('');
  const [rxIndicacionesAlimentos, setRxIndicacionesAlimentos] = useState('');
  const [rxIndicacionesAdicionales, setRxIndicacionesAdicionales] = useState('');
  const [rxRecomendacionPostop, setRxRecomendacionPostop] = useState('');
  const [rxRecomendacionGeneral, setRxRecomendacionGeneral] = useState('');
  const [rxPlantillaConfig, setRxPlantillaConfig] = useState<PlantillaRecetaConfig | null>(null);
  const [issuingRx, setIssuingRx] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getPlantillaRecetaConfig()
      .then((cfg) => {
        if (active) setRxPlantillaConfig(cfg);
      })
      .catch(() => {
        // Fallback to default behavior (ABRIR) if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-sync Doctor, Clinic Address, and Patient Peso/Diagnosis when data updates
  useEffect(() => {
    setRxDoctorInstitucion(doctorInstitucionAuto);
    setRxDoctorProfesion(doctorProfesionAuto);
    setRxDoctorFechaCedula(doctorFechaCedulaAuto);
    setRxDomicilioEstab(establecimientoDomicilioAuto);
    setRxDoctorFirma(loggedInDoctorLabel);
  }, [
    doctorInstitucionAuto,
    doctorProfesionAuto,
    doctorFechaCedulaAuto,
    establecimientoDomicilioAuto,
    loggedInDoctorLabel,
  ]);

  useEffect(() => {
    setRxPacientePeso(pacientePesoAuto);
  }, [pacientePesoAuto, paciente.id]);

  useEffect(() => {
    setRxDiagnostico(consultas[0]?.diagnostico || '');
  }, [paciente.id]);

  // --- Step 8: Finalizar + Follow-up Appointment ---
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [nextApptInicio, setNextApptInicio] = useState('');
  const [nextApptDuracion, setNextApptDuracion] = useState(45);
  const [nextApptMotivo, setNextApptMotivo] = useState('');
  const [nextApptSala, setNextApptSala] = useState(consultorios[0]?.nombre || 'Sillón 1');
  const [finishing, setFinishing] = useState(false);

  const odontogramTeeth = useMemo(() => {
    const keys = odontograma?.piezas ? Object.keys(odontograma.piezas) : [];
    const merged = Array.from(new Set([...suggestedTeeth, ...keys]));
    return merged.sort((a, b) => Number(a) - Number(b));
  }, [odontograma, suggestedTeeth]);

  const odontogramFindingGroups = useMemo(() => {
    const piezasMap = odontograma?.piezas || {};
    const sortedFdis = Object.keys(piezasMap).sort((a, b) => Number(a) - Number(b));
    const groups: Array<{
      groupKey: string;
      fdi: string;
      tool: string;
      toolLabel: string;
      toolColor: string;
      tratamientos: CatalogoTratamiento[];
    }> = [];

    for (const fdi of sortedFdis) {
      const piece = piezasMap[fdi];
      if (!piece) continue;
      const toolsSet = new Set<string>();
      if (piece.estado && piece.estado !== 'normal') {
        toolsSet.add(piece.estado);
      }
      if (piece.superficies) {
        for (const cond of Object.values(piece.superficies)) {
          if (cond) toolsSet.add(cond);
        }
      }
      for (const tool of toolsSet) {
        const meta = ODONTOGRAMA_TOOL_META[tool] || { labelEs: tool, labelEn: tool, color: '#06B6D4' };
        const matched = catalogo.filter(
          (t) => t.activo !== false && (t.herramientaActiva || '').toLowerCase() === tool.toLowerCase()
        );
        groups.push({
          groupKey: `${fdi}:${tool}`,
          fdi,
          tool,
          toolLabel: isEs ? meta.labelEs : meta.labelEn,
          toolColor: meta.color,
          tratamientos: matched,
        });
      }
    }
    return groups;
  }, [odontograma, catalogo, isEs]);

  const selectedSuggestedItems = useMemo(() => {
    const list: Array<{
      key: string;
      fdi: string;
      toolLabel: string;
      tratamiento: CatalogoTratamiento;
    }> = [];
    for (const g of odontogramFindingGroups) {
      for (const t of g.tratamientos) {
        const key = `${g.fdi}:${g.tool}:${t.id}`;
        if (selectedFindingTreats[key]) {
          list.push({ key, fdi: g.fdi, toolLabel: g.toolLabel, tratamiento: t });
        }
      }
    }
    return list;
  }, [odontogramFindingGroups, selectedFindingTreats]);

  const selectedSuggestedTotal = useMemo(
    () => selectedSuggestedItems.reduce((acc, item) => acc + (item.tratamiento.precioBase || 0), 0),
    [selectedSuggestedItems]
  );

  useEffect(() => {
    setSelectedFindingTreats({});
  }, [paciente.id]);

  // --- Handlers ---
  async function handleMarkCitaInProgress(citaId: string) {
    setActiveCitaId(citaId);
    try {
      await api.actualizarEstadoCita(citaId, 'en_atencion');
      await onRefresh();
      onToast(isEs ? 'Cita marcada como "En atención".' : 'Appointment marked "In progress".');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleUploadPhoto(e: FormEvent) {
    e.preventDefault();
    if (!fileObj) {
      onToast(isEs ? 'Selecciona una foto o radiografía primero.' : 'Select a file first.', true);
      return;
    }
    try {
      const fd = new FormData();
      fd.append('archivo', fileObj);
      fd.append('tipo', fileTipo);
      fd.append('titulo', fileTitulo || fileObj.name);
      if (fileDesc) fd.append('descripcion', fileDesc);
      if (filePiezas) fd.append('piezasDentales', filePiezas);
      const targetConsultaId = fileConsultaId || sessionConsultaId;
      if (targetConsultaId) fd.append('consultaId', targetConsultaId);
      if (defaultOdontologoId) fd.append('subidoPor', defaultOdontologoId);
      await api.subirArchivo(paciente.id, fd);
      setFileObj(null);
      setFileTitulo('');
      setFilePiezas('');
      setFileDesc('');
      setSessionDone((s) => ({ ...s, photoUploaded: true }));
      await onRefresh();
      onToast(isEs ? 'Foto / archivo clínico agregado al expediente.' : 'Clinical file uploaded.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  function resetNoteForm() {
    setEditingNoteId(null);
    setNoteOdonId(loggedInDoctorId);
    setNoteOdonLabel(loggedInDoctorLabel);
    setNoteMotivo('');
    setNoteExploracion('');
    setNoteDiagnostico('');
    setNoteCie10('');
    setNoteProcedimiento('');
    setNotePiezas('');
    setNotePresion('');
    setNoteFrecuenciaCardiaca('');
    setNoteSaturacionOxigeno('');
    setNoteIndicaciones('');
  }

  function startEditNote(entry: ConsultaEvolucion) {
    setEditingNoteId(entry.id);
    setNoteOdonId(entry.odontologoId || loggedInDoctorId);
    setNoteOdonLabel(entry.odontologoNombre ? `Dr(a). ${entry.odontologoNombre}` : loggedInDoctorLabel);
    setNoteMotivo(entry.motivoConsulta || '');
    setNoteExploracion(entry.exploracionClinica || '');
    setNoteDiagnostico(entry.diagnostico || '');
    setNoteCie10(entry.codigoCie10 || '');
    setNoteProcedimiento(entry.procedimientoRealizado || '');
    setNotePiezas(entry.piezasDentales || '');
    setNotePresion(entry.signosVitales?.presion_arterial ? String(entry.signosVitales.presion_arterial) : '');
    setNoteFrecuenciaCardiaca(
      entry.signosVitales?.frecuencia_cardiaca
        ? String(entry.signosVitales.frecuencia_cardiaca)
        : entry.signosVitales?.pulso_lpm
          ? String(entry.signosVitales.pulso_lpm)
          : ''
    );
    setNoteSaturacionOxigeno(
      entry.signosVitales?.saturacion_oxigeno ? String(entry.signosVitales.saturacion_oxigeno) : ''
    );
    setNoteIndicaciones(entry.indicacionesPostoperatorias || '');
  }

  async function handleSaveNote(e: FormEvent) {
    e.preventDefault();
    try {
      const signosVitales: Record<string, string> = {};
      if (notePresion.trim()) signosVitales.presion_arterial = notePresion.trim();
      if (noteFrecuenciaCardiaca.trim()) signosVitales.frecuencia_cardiaca = noteFrecuenciaCardiaca.trim();
      if (noteSaturacionOxigeno.trim()) signosVitales.saturacion_oxigeno = noteSaturacionOxigeno.trim();

      const payload = {
        citaId: activeCitaId || null,
        odontologoId: editingNoteId ? noteOdonId || loggedInDoctorId : loggedInDoctorId,
        motivoConsulta: noteMotivo || noteDiagnostico,
        signosVitales: Object.keys(signosVitales).length > 0 ? signosVitales : null,
        exploracionClinica: noteExploracion || null,
        diagnostico: noteDiagnostico,
        codigoCie10: noteCie10 || null,
        procedimientoRealizado: noteProcedimiento || null,
        piezasDentales: notePiezas || null,
        indicacionesPostoperatorias: noteIndicaciones || null,
      };

      if (editingNoteId) {
        await api.actualizarConsulta(editingNoteId, payload);
        resetNoteForm();
        setSessionDone((s) => ({ ...s, noteCreated: true }));
        await onRefresh();
        onToast(isEs ? 'Nota de consulta actualizada.' : 'Consultation note updated.');
      } else {
        const res = await api.crearConsulta(paciente.id, payload);
        setSessionConsultaId(res.id);
        setSessionDone((s) => ({ ...s, noteCreated: true }));
        resetNoteForm();
        await onRefresh();
        onToast(isEs ? 'Nota de consulta registrada.' : 'Consultation note recorded.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleOdontogramSaved(_saved: Odontograma) {
    setSessionDone((s) => ({ ...s, odontogramSaved: true }));
    await onRefresh();
  }

  async function handleSaveSelectedOdontoPlan() {
    if (selectedSuggestedItems.length === 0) {
      onToast(isEs ? 'Selecciona al menos un tratamiento con checkbox.' : 'Select at least one treatment.', true);
      return;
    }
    setSavingOdontoPlan(true);
    try {
      const uniquePieces = Array.from(new Set(selectedSuggestedItems.map((i) => i.fdi))).join(', ');
      await api.crearPlan(paciente.id, {
        odontologoId: loggedInDoctorId,
        nombre: isEs
          ? `Tratamientos por hallazgos del odontograma (Piezas ${uniquePieces})`
          : `Odontogram findings plan (Teeth ${uniquePieces})`,
        generarPresupuesto: true,
        descuentoAdicional: 0,
        condicionesPago: 'Pago por sesión o en exhibiciones.',
        items: selectedSuggestedItems.map((i) => ({
          tratamientoId: i.tratamiento.id,
          piezaDental: i.fdi,
          descripcionPersonalizada: `${i.toolLabel} · ${i.tratamiento.categoria}`,
          cantidad: 1,
          precioUnitario: i.tratamiento.precioBase,
          descuentoPorcentaje: 0,
        })),
      });
      setSelectedFindingTreats({});
      setSessionDone((s) => ({ ...s, treatmentUpdated: true }));
      await onRefresh();
      onToast(
        isEs
          ? `Plan creado con ${selectedSuggestedItems.length} tratamiento(s) por ${currency(selectedSuggestedTotal)}.`
          : `Plan created with ${selectedSuggestedItems.length} treatment(s).`
      );
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSavingOdontoPlan(false);
    }
  }

  function addDraftTreatmentItem() {
    const selected = catalogo.find((c) => c.id === (planTratId || catalogo[0]?.id));
    if (!selected) return;
    setPlanItemsDraft((prev) => [
      ...prev,
      {
        tratamientoId: selected.id,
        nombre: selected.nombre,
        piezaDental: planPieza.trim(),
        cantidad: planCantidad,
        precioUnitario: selected.precioBase,
      },
    ]);
    setPlanPieza('');
    setPlanCantidad(1);
  }

  async function handleCreatePlan(e: FormEvent) {
    e.preventDefault();
    if (planItemsDraft.length === 0) {
      onToast(isEs ? 'Agrega al menos un procedimiento al plan.' : 'Add at least one procedure.', true);
      return;
    }
    try {
      await api.crearPlan(paciente.id, {
        odontologoId: planOdonId || defaultOdontologoId,
        nombre: planNombre,
        generarPresupuesto: true,
        descuentoAdicional: 0,
        condicionesPago: 'Pago por sesión o en exhibiciones.',
        items: planItemsDraft.map((i) => ({
          tratamientoId: i.tratamientoId,
          piezaDental: i.piezaDental || null,
          cantidad: i.cantidad,
          precioUnitario: i.precioUnitario,
          descuentoPorcentaje: 0,
        })),
      });
      setPlanNombre('');
      setPlanItemsDraft([]);
      setSessionDone((s) => ({ ...s, treatmentUpdated: true }));
      await onRefresh();
      onToast(isEs ? 'Plan de tratamiento y presupuesto creados.' : 'Treatment plan & budget created.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleTogglePlanItem(itemId: string, currentEstado: string) {
    const next = currentEstado === 'completado' ? 'pendiente' : 'completado';
    try {
      await api.actualizarEstadoItemPlan(itemId, next);
      setSessionDone((s) => ({ ...s, treatmentUpdated: true }));
      await onRefresh();
      onToast(isEs ? `Procedimiento marcado como ${next}.` : `Procedure marked ${next}.`);
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  function addMedToRxDraft() {
    if (!rxSelectedMedId || !rxMedNombre.trim()) {
      onToast(
        isEs
          ? 'Selecciona un medicamento del catálogo para agregarlo a la receta.'
          : 'Select a medication from the catalog to add it to the prescription.',
        true
      );
      return;
    }
    setRxDraftMeds((prev) => [
      ...prev,
      {
        medicamento: rxMedNombre.trim(),
        presentacion: rxMedPres.trim() || null,
        dosis: rxMedDosis.trim() || 'Según indicación',
        frecuencia: rxMedFrec.trim() || 'Cada 8 horas',
        duracion: rxMedDur.trim() || 'Durante 5 días',
        viaAdministracion: rxMedVia.trim() || 'Oral',
      },
    ]);
    setRxSelectedMedId('');
    setRxMedNombre('');
    setRxMedPres('');
    setRxMedDosis('');
  }

  async function handleCreateReceta(e: FormEvent) {
    e.preventDefault();
    if (issuingRx) return;
    const medsPayload = [...rxDraftMeds];
    if (rxSelectedMedId && rxMedNombre.trim()) {
      medsPayload.push({
        medicamento: rxMedNombre.trim(),
        presentacion: rxMedPres.trim() || null,
        dosis: rxMedDosis.trim() || 'Según indicación',
        frecuencia: rxMedFrec.trim() || 'Cada 8 horas',
        duracion: rxMedDur.trim() || 'Durante 5 días',
        viaAdministracion: rxMedVia.trim() || 'Oral',
      });
    }
    if (medsPayload.length === 0) {
      onToast(
        isEs
          ? 'Selecciona y agrega al menos un medicamento del catálogo a la receta.'
          : 'Select and add at least one catalog medication.',
        true
      );
      return;
    }

    const accionAlEmitir = rxPlantillaConfig?.accionAlEmitir ?? 'ABRIR';
    const shouldOpen = accionAlEmitir === 'ABRIR' || accionAlEmitir === 'ABRIR_Y_DESCARGAR';
    const shouldDownload = accionAlEmitir === 'DESCARGAR' || accionAlEmitir === 'ABRIR_Y_DESCARGAR';
    // Pre-open tab synchronously on user gesture so browsers never block the PDF popup
    const preOpenedWin = shouldOpen ? window.open('about:blank', '_blank') : null;

    setIssuingRx(true);
    try {
      const created = await api.crearReceta(paciente.id, {
        consultaId: sessionConsultaId,
        odontologoId: loggedInDoctorId,
        doctorInstitucionEducativa: rxDoctorInstitucion.trim() || null,
        doctorProfesion: rxDoctorProfesion.trim() || null,
        doctorFechaExpedicionCedula: rxDoctorFechaCedula || null,
        domicilioEstablecimiento: rxDomicilioEstab.trim() || null,
        doctorFirma: rxDoctorFirma.trim() || loggedInDoctorLabel,
        pacienteEdad: paciente.edad,
        pacientePeso: rxPacientePeso.trim() || null,
        diagnosticoResumen: rxDiagnostico.trim() || null,
        instruccionesAdministracion: rxInstruccionesAdmin.trim() || null,
        advertenciasRelevantes: rxAdvertencias.trim() || null,
        indicacionesAlimentos: rxIndicacionesAlimentos.trim() || null,
        indicacionesAdicionales: rxIndicacionesAdicionales.trim() || null,
        recomendacionPostoperatoria: rxRecomendacionPostop.trim() || null,
        recomendacionGeneral: rxRecomendacionGeneral.trim() || null,
        indicacionesGenerales: rxRecomendacionGeneral.trim() || rxRecomendacionPostop.trim() || null,
        vigenciaDias: 7,
        medicamentos: medsPayload,
      });
      setRxDraftMeds([]);
      setRxSelectedMedId('');
      setRxMedNombre('');
      setRxMedPres('');
      setRxMedDosis('');
      setRxInstruccionesAdmin('');
      setRxAdvertencias('');
      setRxIndicacionesAlimentos('');
      setRxIndicacionesAdicionales('');
      setRxRecomendacionPostop('');
      setRxRecomendacionGeneral('');
      setSessionDone((s) => ({ ...s, rxIssued: true }));

      const folioSafe = created.folio || created.id.slice(0, 8);
      try {
        if (shouldOpen) {
          await api.imprimirRecetaPdf(created.id, preOpenedWin);
        }
        if (shouldDownload) {
          await api.descargarRecetaPdf(created.id, folioSafe);
        }
      } catch (pdfErr) {
        if (preOpenedWin && !preOpenedWin.closed) preOpenedWin.close();
        onToast(
          isEs
            ? `Receta guardada, pero hubo un error al generar el PDF: ${(pdfErr as Error).message}`
            : `Prescription saved, PDF error: ${(pdfErr as Error).message}`,
          true
        );
      }

      await onRefresh();
      onToast(
        isEs
          ? accionAlEmitir === 'NINGUNA'
            ? 'Receta médica emitida correctamente.'
            : accionAlEmitir === 'DESCARGAR'
              ? 'Receta médica emitida y descargada en PDF.'
              : accionAlEmitir === 'ABRIR_Y_DESCARGAR'
                ? 'Receta médica emitida, abierta y descargada en PDF.'
                : 'Receta médica emitida y abierta en PDF.'
          : 'Prescription issued and PDF generated.'
      );
    } catch (err) {
      if (preOpenedWin && !preOpenedWin.closed) preOpenedWin.close();
      onToast((err as Error).message, true);
    } finally {
      setIssuingRx(false);
    }
  }

  async function handleScheduleFollowUp(e: FormEvent) {
    e.preventDefault();
    try {
      const start = new Date(nextApptInicio);
      const end = new Date(start.getTime() + nextApptDuracion * 60000);
      await api.crearCita({
        pacienteId: paciente.id,
        odontologoId: defaultOdontologoId,
        fechaHoraInicio: start.toISOString(),
        fechaHoraFin: end.toISOString(),
        motivo: nextApptMotivo,
        consultorioSala: nextApptSala || consultorios[0]?.nombre || 'Sillón 1',
        esPrimeraVez: false,
      });
      setNextApptMotivo('');
      setShowFollowUp(false);
      await onRefresh();
      onToast(isEs ? 'Próxima cita de seguimiento agendada.' : 'Follow-up appointment scheduled.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleFinalizeConsultation() {
    setFinishing(true);
    try {
      if (activeCitaId) {
        const linked = citas.find((c) => c.id === activeCitaId);
        if (linked && linked.estado !== 'completada' && linked.estado !== 'cancelada') {
          await api.actualizarEstadoCita(activeCitaId, 'completada');
        }
      }
      await onRefresh();
      onToast(
        isEs
          ? `Consulta de ${paciente.nombre} ${paciente.apellidos} finalizada correctamente.`
          : `Consultation for ${paciente.nombre} completed.`
      );
      onFinishToSummary();
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setFinishing(false);
    }
  }

  function isStepComplete(num: number): boolean {
    if (num === 1) return step > 1;
    if (num === 2) return sessionDone.photoUploaded;
    if (num === 3) return sessionDone.odontogramSaved;
    if (num === 4) return sessionDone.treatmentUpdated;
    if (num === 5) return sessionDone.rxIssued;
    if (num === 6) return sessionDone.noteCreated;
    if (num === 7) return step > 7;
    return false;
  }

  return (
    <div className="space-y-5">
      {/* Consultation Top Session Bar */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-indigoBrand/25 via-obsidian to-cyanBrand/15 border border-cyanBrand/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyanBrand/20 text-cyanBrand text-xs font-extrabold">
              <Stethoscope className="w-3.5 h-3.5" />
              {isEs ? 'Consulta en Curso' : 'Active Consultation'}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                isNewPatient
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                  : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              }`}
            >
              {isNewPatient
                ? isEs
                  ? 'Paciente nuevo · Primera consulta'
                  : 'New patient · First visit'
                : isEs
                  ? `Paciente registrado · ${consultas.length} consulta(s) previa(s)`
                  : `Returning patient · ${consultas.length} prior visit(s)`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConsentModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigoBrand/30 hover:bg-indigoBrand/50 border border-indigoBrand/60 text-cyanBrand text-xs font-bold cursor-pointer"
            >
              <FileSignature className="w-3.5 h-3.5" />
              <span>{isEs ? 'Consentimiento Informado' : 'Informed Consent'}</span>
              {(expediente.consentimientos?.length || 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-cyanBrand/20 text-[10px]">
                  {expediente.consentimientos?.length}
                </span>
              )}
            </button>
            <span className="text-xs font-mono text-slate-300">
              {isEs ? `Paso ${step} de 8` : `Step ${step} of 8`}
            </span>
          </div>
        </div>

        {/* 8-Step Interactive Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = step === s.num;
            const done = isStepComplete(s.num);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setStep(s.num)}
                className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  active
                    ? 'bg-cyanBrand/20 border-cyanBrand text-white shadow-cyan-glow'
                    : done
                      ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200 hover:border-emerald-400/60'
                      : 'bg-obsidian/80 border-white/10 text-slate-400 hover:border-white/25 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center ${
                      active
                        ? 'bg-cyanBrand text-obsidian'
                        : done
                          ? 'bg-emerald-400 text-obsidian'
                          : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {done && !active ? <Check className="w-3 h-3" /> : s.num}
                  </span>
                  <Icon className="w-3.5 h-3.5 opacity-80" />
                </div>
                <span className="text-[11px] font-bold leading-tight">
                  {isEs ? s.labelEs : s.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* PASO 1: VER HISTORIAL DE CONSULTAS                                    */}
      {/* ===================================================================== */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-lg text-white">
                {isEs ? 'Paso 1 · Historial de Consultas' : 'Step 1 · Consultation History'}
              </h3>
              <p className="text-xs text-slate-400">
                {isEs
                  ? 'Revisa las visitas anteriores del paciente y vincula la cita activa de hoy si corresponde.'
                  : 'Review past patient visits and link today’s scheduled appointment if applicable.'}
              </p>
            </div>
          </div>

          {/* Link active appointment if any */}
          {activeAppointments.length > 0 && (
            <div className="p-4 rounded-2xl bg-indigoBrand/15 border border-indigoBrand/40 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                {isEs ? 'Citas activas del paciente (vincular a esta consulta)' : 'Active appointments'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeAppointments.map((a) => {
                  const selected = activeCitaId === a.id;
                  return (
                    <div
                      key={a.id}
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                        selected ? 'bg-cyanBrand/15 border-cyanBrand' : 'bg-obsidian/80 border-white/10'
                      }`}
                    >
                      <div>
                        <p className="font-mono font-bold text-cyanBrand">{formatDateTime(a.fechaHoraInicio)}</p>
                        <p className="text-white font-semibold">{a.motivo}</p>
                        <p className="text-[11px] text-slate-400">
                          {a.odontologoNombre} · {a.estado}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleMarkCitaInProgress(a.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                          selected
                            ? 'bg-cyanBrand text-obsidian'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        {selected ? (isEs ? 'En atención' : 'Active') : isEs ? 'Atender cita' : 'Select'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isNewPatient ? (
            <div className="p-6 rounded-2xl bg-obsidian/90 border border-amber-400/30 space-y-3">
              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-sm text-white">
                    {isEs ? 'Primera consulta de este paciente' : 'First consultation for this patient'}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isEs
                      ? 'Todavía no existen consultas previas en el expediente. En los siguientes pasos podrás capturar en este momento su historial clínico, fotos/radiografías, nota clínica, odontograma inicial, plan de tratamiento y receta.'
                      : 'No prior visits exist yet. In the following steps you can record medical history, photos/radiographs, clinical note, initial odontogram, treatment plan, and prescription.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={onGoToPreRegistro}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                >
                  {isEs ? 'Revisar Datos del Paciente' : 'Review Patient Data'}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian text-xs font-extrabold cursor-pointer"
                >
                  {isEs ? 'Continuar a Fotos Clínicas →' : 'Continue to Clinical Photos →'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {consultas.map((entry, idx) => (
                <article
                  key={entry.id}
                  className={`p-4 rounded-2xl border space-y-2 ${
                    idx === 0 ? 'bg-obsidian/95 border-cyanBrand/40' : 'bg-obsidian/75 border-white/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {idx === 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-cyanBrand text-obsidian text-[10px] font-extrabold uppercase">
                          {isEs ? 'Última consulta' : 'Latest'}
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyanBrand/20 text-cyanBrand">
                        {entry.odontologoNombre}
                      </span>
                      {entry.codigoCie10 && (
                        <span
                          title={resolveCie10Label(entry.codigoCie10)}
                          className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-indigoBrand/30 text-indigo-200 max-w-full truncate"
                        >
                          CIE-10: {resolveCie10Label(entry.codigoCie10)}
                        </span>
                      )}
                      {entry.piezasDentales && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-white/10 text-slate-200">
                          {isEs ? 'Piezas' : 'Teeth'}: {entry.piezasDentales}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">{formatDateTime(entry.fechaConsulta)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .descargarResumenPdf(paciente.id, paciente.numeroExpediente, entry.id)
                            .catch((err) => onToast((err as Error).message, true))
                        }
                        title={isEs ? 'Descargar resumen de esta consulta en PDF' : 'Download visit summary PDF'}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyanBrand/15 hover:bg-cyanBrand/30 text-cyanBrand text-[11px] font-bold cursor-pointer"
                      >
                        <Download className="w-3 h-3" /> PDF
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .imprimirResumenPdf(paciente.id, entry.id)
                            .catch((err) => onToast((err as Error).message, true))
                        }
                        title={isEs ? 'Imprimir resumen de esta consulta' : 'Print visit summary'}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <p className="font-bold text-sm sm:text-base text-white">{entry.diagnostico}</p>
                  {entry.signosVitales && Object.keys(entry.signosVitales).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                      {entry.signosVitales.presion_arterial && (
                        <span className="px-2 py-0.5 rounded bg-card border border-white/10 text-slate-200">
                          TA: {String(entry.signosVitales.presion_arterial)}
                        </span>
                      )}
                      {(entry.signosVitales.frecuencia_cardiaca || entry.signosVitales.pulso_lpm) && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-200">
                          FC: {String(entry.signosVitales.frecuencia_cardiaca || entry.signosVitales.pulso_lpm)} lpm
                        </span>
                      )}
                      {entry.signosVitales.saturacion_oxigeno && (
                        <span className="px-2 py-0.5 rounded bg-cyanBrand/15 border border-cyanBrand/35 text-cyanBrand">
                          SpO₂: {String(entry.signosVitales.saturacion_oxigeno)}%
                        </span>
                      )}
                    </div>
                  )}
                  {entry.motivoConsulta && (
                    <p className="text-xs text-slate-400">
                      <strong>{isEs ? 'Motivo:' : 'Reason:'}</strong> {entry.motivoConsulta}
                    </p>
                  )}
                  {entry.procedimientoRealizado && (
                    <p className="text-xs sm:text-sm text-cyanBrand">
                      <strong>{isEs ? 'Procedimiento:' : 'Procedure:'}</strong> {entry.procedimientoRealizado}
                    </p>
                  )}
                  {entry.indicacionesPostoperatorias && (
                    <p className="text-xs text-slate-300">{entry.indicacionesPostoperatorias}</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 2: FOTOS CLÍNICAS Y RADIOGRAFÍAS (ANCHO COMPLETO)                */}
      {/* ===================================================================== */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 2 · Fotos Clínicas' : 'Step 2 · Clinical Photos'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Explora las fotos clínicas y radiografías organizadas por fecha y motivo de consulta, amplíalas para navegar entre todas las imágenes o sube nuevos estudios.'
                : 'Browse clinical photos and radiographs grouped by consultation date and reason, enlarge to navigate across all photos, or upload new files.'}
            </p>
          </div>

          <div className="w-full p-4 sm:p-5 rounded-2xl bg-obsidian/85 border border-white/10 space-y-5">
            {/* USB Intraoral Camera & Apolonia Voice Control Bar */}
            <div
              className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                cameraVoice.isListening
                  ? 'bg-emerald-500/10 border-emerald-400/45'
                  : 'bg-card/85 border-cyanBrand/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCameraModalOpen(true);
                      if (cameraVoice.supported && !cameraVoice.isListening) {
                        cameraVoice.activateAgent();
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian text-xs font-extrabold shadow-cyan-glow cursor-pointer transition-all shrink-0"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{isEs ? 'Abrir Cámara Intraoral USB' : 'Open USB Intraoral Camera'}</span>
                  </button>

                  {cameraVoice.supported && (
                    <button
                      type="button"
                      onClick={cameraVoice.toggleListening}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all shrink-0 ${
                        cameraVoice.isListening
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                          : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-200'
                      }`}
                    >
                      {cameraVoice.isListening ? (
                        <Mic className="w-3.5 h-3.5 animate-pulse" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {cameraVoice.isListening
                          ? isEs
                            ? 'Voz Apolonia Activa'
                            : 'Apolonia Voice Active'
                          : isEs
                            ? 'Activar Voz Cámara'
                            : 'Enable Camera Voice'}
                      </span>
                    </button>
                  )}

                  {cameraVoice.supported && (
                    <button
                      type="button"
                      onClick={() => cameraVoice.setVoiceFeedback(!cameraVoice.voiceFeedback)}
                      title={
                        isEs
                          ? 'Activar o silenciar confirmación hablada'
                          : 'Toggle spoken confirmation'
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                        cameraVoice.voiceFeedback
                          ? 'bg-cyanBrand/15 border-cyanBrand/45 text-cyanBrand'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {cameraVoice.voiceFeedback ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => cameraVoice.openDock('guide')}
                    title={isEs ? 'Abrir Guía de Comandos de Voz' : 'Open Voice Command Guide'}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border bg-white/5 hover:bg-cyanBrand/15 border-white/15 hover:border-cyanBrand/50 text-cyanBrand cursor-pointer transition-all"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isEs ? 'Guía' : 'Guide'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-300 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
                  {cameraVoice.errorMessage ? (
                    <span className="text-rose-300 font-semibold">{cameraVoice.errorMessage}</span>
                  ) : cameraVoice.interimTranscript ? (
                    <span
                      className={
                        cameraVoice.interimHasApolonia
                          ? 'text-emerald-300 font-semibold italic truncate'
                          : 'text-slate-400 italic truncate'
                      }
                    >
                      “{cameraVoice.interimTranscript}”
                    </span>
                  ) : (
                    <span className="text-slate-300">
                      {isEs
                        ? 'Comandos: “Apolonia activa cámara” · “Apolonia toma foto” · “Apolonia guarda foto” · “Apolonia desactiva cámara”'
                        : 'Commands: “Apolonia open camera” · “Apolonia take photo” · “Apolonia save photo” · “Apolonia close camera”'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
              <Camera className="w-4 h-4" />
              {isEs ? `Fotos Clínicas y Radiografías (${archivos.length})` : `Clinical Photos & X-Rays (${archivos.length})`}
            </h4>

            <ClinicalImageGallery
              archivos={archivos}
              tiposArchivo={tiposArchivo}
              consultas={consultas}
              motivoDefault={
                noteMotivo ||
                activeAppointments.find((a) => a.id === activeCitaId)?.motivo ||
                historialClinico?.motivoConsultaInicial ||
                null
              }
              groupByConsulta
              lang={lang}
              onToast={onToast}
            />

            <form onSubmit={handleUploadPhoto} className="p-4 rounded-xl bg-card border border-white/10 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {isEs ? 'Agregar Foto, Radiografía o Estudio' : 'Upload Photo, X-Ray or PDF'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Tipo de estudio' : 'Study type'}
                  </label>
                  <select
                    value={fileTipo}
                    onChange={(e) => setFileTipo(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  >
                    {tiposArchivo.length > 0 ? (
                      tiposArchivo.map((ta) => (
                        <option key={ta.id} value={ta.codigo}>
                          {ta.nombre}
                        </option>
                      ))
                    ) : (
                      <option value="fotografia_intraoral">Fotografía intraoral</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Título' : 'Title'}
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={fileTitulo}
                    onChange={(e) => setFileTitulo(e.target.value)}
                    placeholder={isEs ? 'Ej. Foto oclusal inicial' : 'e.g. Initial occlusal photo'}
                    className="w-full px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Piezas FDI (opcional)' : 'Teeth FDI (optional)'}
                  </label>
                  <input
                    type="text"
                    value={filePiezas}
                    onChange={(e) => setFilePiezas(e.target.value)}
                    placeholder={isEs ? 'Ej. 16, 36' : 'e.g. 16, 36'}
                    className="w-full px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Observación breve' : 'Short note'}
                  </label>
                  <input
                    type="text"
                    value={fileDesc}
                    onChange={(e) => setFileDesc(e.target.value)}
                    placeholder={isEs ? 'Observación breve' : 'Short note'}
                    className="w-full px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                {consultas.length > 0 && (
                  <div className="w-full sm:w-72 shrink-0">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Asociar a consulta' : 'Link to consultation'}
                    </label>
                    <select
                      value={fileConsultaId}
                      onChange={(e) => setFileConsultaId(e.target.value)}
                      aria-label={isEs ? 'Asociar a consulta' : 'Link to consultation'}
                      className="w-full px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                    >
                      <option value="">
                        {isEs ? 'Consulta actual / Fecha de hoy' : 'Current visit / Today'}
                      </option>
                      {consultas.map((c) => (
                        <option key={c.id} value={c.id}>
                          {formatDateTime(c.fechaConsulta)} — {c.motivoConsulta || c.diagnostico}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex-1 w-full">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Archivo clínico (imagen o PDF)' : 'Clinical file (image or PDF)'}
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setFileObj(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-300 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-cyanBrand/20 file:text-cyanBrand file:font-bold"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-bold text-xs cursor-pointer shrink-0 h-[34px]"
                >
                  {isEs ? 'Subir archivo' : 'Upload'}
                </button>
              </div>
            </form>
          </div>

          <IntraoralCameraModal
            ref={cameraModalRef}
            open={cameraModalOpen}
            lang={lang}
            pacienteId={paciente.id}
            pacienteNombre={`${paciente.nombre} ${paciente.apellidos}`}
            consultaId={fileConsultaId || sessionConsultaId}
            subidoPor={defaultOdontologoId}
            tiposArchivo={tiposArchivo}
            voiceSupported={cameraVoice.supported}
            voiceListening={cameraVoice.isListening}
            interimTranscript={cameraVoice.interimTranscript}
            interimHasApolonia={cameraVoice.interimHasApolonia}
            onToggleVoice={cameraVoice.toggleListening}
            onSpeak={cameraVoice.speakConfirmation}
            onPhotoSaved={async () => {
              setSessionDone((s) => ({ ...s, photoUploaded: true }));
              await onRefresh();
            }}
            onClose={() => setCameraModalOpen(false)}
            onToast={onToast}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 6: NOTAS DE LA CONSULTA (HISTORIAL + NUEVA NOTA)                 */}
      {/* ===================================================================== */}
      {step === 6 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-lg text-white">
                {isEs ? 'Paso 6 · Notas de la Consulta' : 'Step 6 · Consultation Notes'}
              </h3>
              <p className="text-xs text-slate-400">
                {isEs
                  ? 'Registra el diagnóstico, signos vitales, exploración y procedimiento de esta consulta junto al historial previo.'
                  : 'Record diagnosis, vital signs, clinical exam, and procedure alongside prior notes.'}
              </p>
            </div>
            {sessionDone.noteCreated && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isEs ? 'Nota registrada en esta consulta' : 'Note recorded in this visit'}
              </span>
            )}
          </div>

          {canEditClinical ? (
            <form onSubmit={handleSaveNote} className="p-5 rounded-2xl bg-obsidian/90 border border-cyanBrand/30 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                  {editingNoteId
                    ? isEs
                      ? 'Editando Nota de Consulta Existente'
                      : 'Editing Consultation Note'
                    : isEs
                      ? '+ Registrar Nueva Nota de Evolución (Consulta Actual)'
                      : '+ Add Consultation Progress Note'}
                </p>
                {editingNoteId && (
                  <button
                    type="button"
                    onClick={resetNoteForm}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    {isEs ? 'Cancelar edición' : 'Cancel edit'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Odontólogo' : 'Doctor'}
                  </label>
                  <div
                    className="px-3 py-2.5 rounded-xl bg-card/70 border border-white/10 text-slate-200 text-xs sm:text-sm flex items-center justify-between gap-2 select-none"
                    title={isEs ? 'Odontólogo asignado automáticamente (solo lectura)' : 'Logged-in doctor (read-only)'}
                  >
                    <span className="truncate font-semibold">
                      {editingNoteId ? noteOdonLabel : loggedInDoctorLabel}
                    </span>
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Diagnóstico clínico' : 'Clinical diagnosis'}
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={noteDiagnostico}
                    onChange={(e) => setNoteDiagnostico(e.target.value)}
                    placeholder={isEs ? 'Ej. Caries dentinaria en pieza 16' : 'e.g. Dentin caries tooth 16'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Vital Signs Editable per Visit */}
              <div className="p-3 rounded-xl bg-card/70 border border-white/10 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand">
                  {isEs ? 'Signos Vitales (Editables por cita / consulta)' : 'Vital Signs (Editable per visit)'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      {isEs ? 'Motivo de la consulta' : 'Chief complaint'}
                    </label>
                    <input
                      type="text"
                      value={noteMotivo}
                      onChange={(e) => setNoteMotivo(e.target.value)}
                      placeholder={isEs ? 'Ej. Dolor molar, revisión...' : 'e.g. Toothache, checkup...'}
                      className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      {isEs ? 'Saturación de Oxígeno (SpO₂ %)' : 'Oxygen Saturation (SpO₂ %)'}
                    </label>
                    <input
                      type="text"
                      value={noteSaturacionOxigeno}
                      onChange={(e) => setNoteSaturacionOxigeno(e.target.value)}
                      placeholder="Ej. 98"
                      className="w-full px-3 py-2 rounded-xl bg-obsidian border border-cyanBrand/35 text-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      {isEs ? 'Frecuencia Cardíaca (lpm)' : 'Heart Rate (bpm)'}
                    </label>
                    <input
                      type="text"
                      value={noteFrecuenciaCardiaca}
                      onChange={(e) => setNoteFrecuenciaCardiaca(e.target.value)}
                      placeholder="Ej. 72"
                      className="w-full px-3 py-2 rounded-xl bg-obsidian border border-rose-400/35 text-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                      {isEs ? 'Presión Arterial (mmHg)' : 'Blood Pressure (mmHg)'}
                    </label>
                    <input
                      type="text"
                      value={notePresion}
                      onChange={(e) => setNotePresion(e.target.value)}
                      placeholder="Ej. 120/80"
                      className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Hallazgos de exploración intraoral / extraoral' : 'Clinical exam findings'}
                </label>
                <textarea
                  rows={2}
                  value={noteExploracion}
                  onChange={(e) => setNoteExploracion(e.target.value)}
                  placeholder={isEs ? 'Describe hallazgos clínicos...' : 'Describe clinical exam findings...'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Procedimiento realizado' : 'Procedure performed'}
                    <RequiredMark />
                  </label>
                  <select
                    required
                    value={noteProcedimiento}
                    onChange={(e) => setNoteProcedimiento(e.target.value)}
                    aria-label={isEs ? 'Procedimiento realizado' : 'Procedure performed'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm font-semibold"
                  >
                    <option value="">
                      {isEs ? 'Seleccionar procedimiento realizado' : 'Select procedure performed'}
                    </option>
                    {procedimientoOptions.map((proc) => (
                      <option key={proc.id} value={proc.nombre}>
                        {proc.nombre}
                      </option>
                    ))}
                    {noteProcedimiento &&
                      !procedimientoOptions.some(
                        (p) => p.nombre.toLowerCase() === noteProcedimiento.toLowerCase()
                      ) && <option value={noteProcedimiento}>{noteProcedimiento}</option>}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Piezas FDI' : 'FDI Teeth'}
                  </label>
                  <input
                    type="text"
                    value={notePiezas}
                    onChange={(e) => setNotePiezas(e.target.value)}
                    placeholder={isEs ? 'Ej. 16, 36' : 'e.g. 16, 36'}
                    className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'CIE-10 (Buscar por clave o nombre)' : 'ICD-10 (Search by code or name)'}
                  </label>
                  <Cie10Combobox
                    catalogo={cie10}
                    value={noteCie10}
                    onChange={setNoteCie10}
                    lang={lang}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Indicaciones postoperatorias / plan para siguiente cita' : 'Post-op instructions / next visit plan'}
                </label>
                <input
                  type="text"
                  value={noteIndicaciones}
                  onChange={(e) => setNoteIndicaciones(e.target.value)}
                  placeholder={isEs ? 'Ej. Dieta blanda, control en 7 días...' : 'e.g. Soft diet, follow-up in 7 days...'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-extrabold text-xs sm:text-sm cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {editingNoteId
                    ? isEs
                      ? 'Actualizar Nota de Consulta'
                      : 'Update Clinical Note'
                    : isEs
                      ? 'Guardar Nota de Consulta'
                      : 'Save Clinical Note'}
                </button>
              </div>
            </form>
          ) : (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
              {isEs
                ? 'Solo odontólogos, especialistas o administradores pueden registrar notas de evolución.'
                : 'Only dentists, specialists or administrators can create clinical notes.'}
            </div>
          )}

          {/* Previous Notes List (Editable per visit) */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {isEs ? `Historial de Notas (${consultas.length})` : `Notes History (${consultas.length})`}
            </h4>
            {consultas.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 rounded-2xl bg-obsidian/60 border border-white/10">
                {isEs ? 'Aún no hay notas registradas. Agrega la primera nota arriba.' : 'No notes yet.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {consultas.map((entry) => (
                  <article
                    key={entry.id}
                    className={`p-3.5 rounded-2xl border space-y-1.5 ${
                      editingNoteId === entry.id
                        ? 'bg-cyanBrand/10 border-cyanBrand'
                        : 'bg-obsidian/80 border-white/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-cyanBrand">{entry.odontologoNombre}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-400">{formatDateTime(entry.fechaConsulta)}</span>
                        {canEditClinical && (
                          <button
                            type="button"
                            onClick={() => startEditNote(entry)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-cyanBrand/20 text-cyanBrand text-[11px] font-bold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            {isEs ? 'Editar' : 'Edit'}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="font-bold text-sm text-white">{entry.diagnostico}</p>
                    {entry.signosVitales && Object.keys(entry.signosVitales).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                        {entry.signosVitales.saturacion_oxigeno && (
                          <span className="px-2 py-0.5 rounded bg-cyanBrand/15 border border-cyanBrand/35 text-cyanBrand">
                            SpO₂: {String(entry.signosVitales.saturacion_oxigeno)}%
                          </span>
                        )}
                        {(entry.signosVitales.frecuencia_cardiaca || entry.signosVitales.pulso_lpm) && (
                          <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-200">
                            FC: {String(entry.signosVitales.frecuencia_cardiaca || entry.signosVitales.pulso_lpm)} lpm
                          </span>
                        )}
                        {entry.signosVitales.presion_arterial && (
                          <span className="px-2 py-0.5 rounded bg-card border border-white/10 text-slate-200">
                            TA: {String(entry.signosVitales.presion_arterial)}
                          </span>
                        )}
                      </div>
                    )}
                    {entry.exploracionClinica && (
                      <p className="text-xs text-slate-300">{entry.exploracionClinica}</p>
                    )}
                    {entry.procedimientoRealizado && (
                      <p className="text-xs text-cyanBrand">
                        <strong>{isEs ? 'Procedimiento:' : 'Procedure:'}</strong> {entry.procedimientoRealizado}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 3: ODONTOGRAMA EDITABLE POR PACIENTE                             */}
      {/* ===================================================================== */}
      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 3 · Odontograma Clínico Editable' : 'Step 3 · Editable Dental Odontogram'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Marca hallazgos por cara dental o por pieza completa. El odontograma queda guardado en el expediente de este paciente.'
                : 'Mark findings by tooth surface or whole tooth. Changes are saved to this patient’s chart.'}
            </p>
          </div>

          <OdontogramaEditor
            pacienteId={paciente.id}
            odontograma={odontograma}
            odontogramaHistorial={expediente.odontogramaHistorial || []}
            actualizadoPor={loggedInDoctorId}
            consultaId={sessionConsultaId}
            citaId={activeCitaId || null}
            motivoConsulta={
              noteMotivo ||
              activeAppointments.find((a) => a.id === activeCitaId)?.motivo ||
              historialClinico?.motivoConsultaInicial ||
              null
            }
            lang={lang}
            readOnly={!canEditClinical}
            onSaved={handleOdontogramSaved}
            onToast={onToast}
            onSelectTeethForTreatment={(teeth) => {
              setSuggestedTeeth(teeth);
              if (teeth[0]) setPlanPieza(teeth[0]);
              setStep(4);
            }}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 4: TRATAMIENTOS Y PRESUPUESTO                                    */}
      {/* ===================================================================== */}
      {step === 4 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 4 · Planes y Tratamientos' : 'Step 4 · Treatment Plans'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Selecciona los tratamientos ligados a los hallazgos del odontograma para calcular el costo total y generar el plan, o registra procedimientos adicionales.'
                : 'Select treatments linked to odontogram findings to compute total cost and create a plan, or add manual procedures.'}
            </p>
          </div>

          {/* Tratamientos ligados a los hallazgos del Odontograma */}
          <div className="p-4 sm:p-5 rounded-2xl bg-obsidian/90 border border-cyanBrand/35 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  {isEs
                    ? `Tratamientos según Hallazgos del Odontograma (${odontogramFindingGroups.length})`
                    : `Treatments Linked to Odontogram Findings (${odontogramFindingGroups.length})`}
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isEs
                    ? 'Marca la casilla de cada tratamiento que se desea realizar para sumarlo al costo total.'
                    : 'Check each treatment to perform to include it in the total cost.'}
                </p>
              </div>
              {odontogramFindingGroups.some((g) => g.tratamientos.length > 0) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const all: Record<string, boolean> = {};
                      for (const g of odontogramFindingGroups) {
                        for (const t of g.tratamientos) {
                          all[`${g.fdi}:${g.tool}:${t.id}`] = true;
                        }
                      }
                      setSelectedFindingTreats(all);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-bold cursor-pointer"
                  >
                    {isEs ? 'Seleccionar todos' : 'Select all'}
                  </button>
                  {selectedSuggestedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedFindingTreats({})}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-200 text-[11px] font-bold cursor-pointer"
                    >
                      {isEs ? 'Limpiar' : 'Clear'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {odontogramFindingGroups.length === 0 ? (
              <div className="p-4 rounded-xl bg-card border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  {isEs
                    ? 'No hay hallazgos marcados en el odontograma todavía. Marca las piezas en el Paso 3 para ver los tratamientos sugeridos aquí.'
                    : 'No findings recorded in the odontogram yet. Mark teeth in Step 3 to see linked treatments.'}
                </p>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-3 py-1.5 rounded-xl bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/40 text-cyanBrand text-xs font-bold cursor-pointer"
                >
                  {isEs ? 'Ir a Paso 3 · Odontograma' : 'Go to Step 3 · Odontogram'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {odontogramFindingGroups.map((group) => (
                  <div
                    key={group.groupKey}
                    className="p-3.5 rounded-xl bg-card border border-white/10 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-cyanBrand/20 text-cyanBrand font-mono text-xs font-bold">
                          Pieza {group.fdi}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-obsidian border border-white/15 text-white text-xs font-bold">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: group.toolColor }}
                          />
                          {group.toolLabel}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {group.tratamientos.length}{' '}
                        {group.tratamientos.length === 1
                          ? isEs
                            ? 'tratamiento disponible'
                            : 'treatment available'
                          : isEs
                            ? 'tratamientos disponibles'
                            : 'treatments available'}
                      </span>
                    </div>

                    {group.tratamientos.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        {isEs
                          ? `No hay tratamientos ligados a la herramienta "${group.toolLabel}". Puedes vincularlos en Catálogos → Tratamientos.`
                          : `No treatments linked to "${group.toolLabel}". Link them in Catalogs → Treatments.`}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                              <th className="py-1.5 pr-3 w-20">{isEs ? 'Realizar' : 'Perform'}</th>
                              <th className="py-1.5 pr-3">{isEs ? 'Nombre del Tratamiento' : 'Treatment Name'}</th>
                              <th className="py-1.5 pr-3">{isEs ? 'Procedimiento' : 'Procedure'}</th>
                              <th className="py-1.5 text-right">{isEs ? 'Costo' : 'Cost'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {group.tratamientos.map((t) => {
                              const rowKey = `${group.fdi}:${group.tool}:${t.id}`;
                              const checked = Boolean(selectedFindingTreats[rowKey]);
                              return (
                                <tr
                                  key={rowKey}
                                  onClick={() =>
                                    setSelectedFindingTreats((prev) => ({
                                      ...prev,
                                      [rowKey]: !prev[rowKey],
                                    }))
                                  }
                                  className={`cursor-pointer transition-colors ${
                                    checked ? 'bg-cyanBrand/10' : 'hover:bg-white/5'
                                  }`}
                                >
                                  <td className="py-2.5 pr-3">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onClick={(e) => e.stopPropagation()}
                                      onChange={(e) => {
                                        setSelectedFindingTreats((prev) => ({
                                          ...prev,
                                          [rowKey]: e.target.checked,
                                        }));
                                      }}
                                      aria-label={`Seleccionar ${t.nombre} para pieza ${group.fdi}`}
                                      className="accent-cyanBrand w-4 h-4 cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2.5 pr-3">
                                    <p className="font-bold text-white">{t.nombre}</p>
                                    {t.descripcion && (
                                      <p className="text-[11px] text-slate-400 line-clamp-1">{t.descripcion}</p>
                                    )}
                                  </td>
                                  <td className="py-2.5 pr-3">
                                    <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-indigo-200 text-[11px] font-bold">
                                      {t.categoria}
                                    </span>
                                  </td>
                                  <td className="py-2.5 text-right font-mono font-bold text-emerald-300 whitespace-nowrap">
                                    {currency(t.precioBase)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}

                {/* Costo Total Footer */}
                <div className="p-4 rounded-xl bg-gradient-to-r from-indigoBrand/20 via-card to-cyanBrand/15 border border-cyanBrand/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      {isEs ? 'Resumen de tratamientos seleccionados' : 'Selected treatments summary'}
                    </p>
                    <p className="text-xs text-slate-400">
                      {selectedSuggestedItems.length}{' '}
                      {selectedSuggestedItems.length === 1
                        ? isEs
                          ? 'tratamiento marcado para realizar'
                          : 'treatment checked'
                        : isEs
                          ? 'tratamientos marcados para realizar'
                          : 'treatments checked'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
                        {isEs ? 'Costo Total' : 'Total Cost'}
                      </p>
                      <p className="font-display font-extrabold text-2xl text-emerald-300 font-mono">
                        {currency(selectedSuggestedTotal)}
                      </p>
                    </div>

                    {canEditClinical && selectedSuggestedItems.length > 0 && (
                      <button
                        type="button"
                        disabled={savingOdontoPlan}
                        onClick={handleSaveSelectedOdontoPlan}
                        className="px-4 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-extrabold text-xs cursor-pointer shadow-cyan-glow"
                      >
                        {savingOdontoPlan
                          ? isEs
                            ? 'Guardando...'
                            : 'Saving...'
                          : isEs
                            ? 'Guardar Plan y Presupuesto'
                            : 'Save Plan & Budget'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Existing Plans */}
          {planesTratamiento.length > 0 && (
            <div className="space-y-3">
              {planesTratamiento.map((plan) => (
                <div key={plan.id} className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-cyanBrand font-bold mr-2">{plan.folio}</span>
                      <span className="font-bold text-sm text-white">{plan.nombre}</span>
                    </div>
                    <span className="text-xs text-slate-400">{plan.odontologoNombre}</span>
                  </div>
                  <div className="space-y-1.5">
                    {plan.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-card border border-white/5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!canEditClinical}
                            onClick={() => handleTogglePlanItem(item.id, item.estado)}
                            className={`cursor-pointer disabled:cursor-default ${
                              item.estado === 'completado' ? 'text-emerald-400' : 'text-slate-500 hover:text-cyanBrand'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <span className={item.estado === 'completado' ? 'line-through text-slate-400' : 'text-white font-medium'}>
                            {item.tratamientoNombre}
                            {item.piezaDental ? ` (Pieza ${item.piezaDental})` : ''} × {item.cantidad}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-cyanBrand">{currency(item.subtotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Create New Plan */}
          {canEditClinical && (
            <form onSubmit={handleCreatePlan} className="p-4 rounded-2xl bg-obsidian/90 border border-cyanBrand/25 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                {isEs ? '+ Nuevo Plan de Tratamiento y Presupuesto' : '+ New Treatment Plan & Budget'}
              </p>

              {odontogramTeeth.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400">
                    {isEs ? 'Piezas marcadas en odontograma:' : 'Teeth from odontogram:'}
                  </span>
                  {odontogramTeeth.map((fdi) => (
                    <button
                      key={fdi}
                      type="button"
                      onClick={() => setPlanPieza(fdi)}
                      className={`px-2 py-0.5 rounded-md font-mono font-bold border cursor-pointer ${
                        planPieza === fdi
                          ? 'bg-cyanBrand text-obsidian border-cyanBrand'
                          : 'bg-card border-white/15 text-cyanBrand hover:border-cyanBrand'
                      }`}
                    >
                      {fdi}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Nombre del plan' : 'Plan name'}
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={planNombre}
                    onChange={(e) => setPlanNombre(e.target.value)}
                    placeholder={isEs ? 'Ej. Rehabilitación pieza 16' : 'e.g. Rehabilitation tooth 16'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Odontólogo responsable' : 'Responsible doctor'}
                  </label>
                  <select
                    value={planOdonId || defaultOdontologoId}
                    onChange={(e) => setPlanOdonId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  >
                    {odontologos.map((o) => (
                      <option key={o.id} value={o.id}>
                        Dr(a). {o.nombre} {o.apellidos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-6">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Tratamiento del catálogo' : 'Catalog treatment'}
                  </label>
                  <select
                    value={planTratId || catalogo[0]?.id || ''}
                    onChange={(e) => setPlanTratId(e.target.value)}
                    aria-label={isEs ? 'Tratamiento del catálogo' : 'Catalog treatment'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  >
                    {catalogo.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} ({currency(c.precioBase)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Pieza FDI' : 'FDI Tooth'}
                  </label>
                  <input
                    type="text"
                    value={planPieza}
                    onChange={(e) => setPlanPieza(e.target.value)}
                    placeholder="Ej. 16"
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Cantidad' : 'Qty'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={planCantidad}
                    onChange={(e) => setPlanCantidad(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={addDraftTreatmentItem}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer h-[34px]"
                >
                  <Plus className="w-3.5 h-3.5" /> {isEs ? 'Añadir' : 'Add'}
                </button>
              </div>

              {planItemsDraft.length > 0 && (
                <div className="space-y-1.5">
                  {planItemsDraft.map((d, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-card">
                      <span>
                        {d.nombre} {d.piezaDental ? `(Pieza ${d.piezaDental})` : ''} × {d.cantidad}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-cyanBrand">{currency(d.precioUnitario * d.cantidad)}</span>
                        <button
                          type="button"
                          onClick={() => setPlanItemsDraft((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-400 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between px-3 pt-1 text-xs font-bold">
                    <span className="text-slate-400">{isEs ? 'Total estimado' : 'Estimated total'}</span>
                    <span className="font-mono text-emerald-300">
                      {currency(planItemsDraft.reduce((acc, i) => acc + i.precioUnitario * i.cantidad, 0))}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-extrabold text-xs cursor-pointer"
                >
                  {isEs ? 'Guardar Plan y Generar Presupuesto' : 'Save Plan & Budget'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 5: GENERAR RECETAS MÉDICAS (4 SECCIONES)                         */}
      {/* ===================================================================== */}
      {step === 5 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 5 · Generar Recetas Médicas' : 'Step 5 · Issue Prescriptions'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Completa las 4 secciones de la receta (Doctor, Paciente, Medicamentos y Datos Adicionales). Los datos del doctor, establecimiento y paciente se autocompletan automáticamente.'
                : 'Complete the 4 prescription sections (Doctor, Patient, Medications, Additional Info). Doctor, clinic and patient info auto-fill automatically.'}
            </p>
          </div>

          {canEditClinical && (
            <form onSubmit={handleCreateReceta} className="space-y-4">
              {/* SECCIÓN 1: DOCTOR */}
              <div className="p-4 sm:p-5 rounded-2xl bg-obsidian/90 border border-cyanBrand/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4" />
                    {isEs ? '1. Datos del Doctor (Llenado Automático)' : '1. Doctor Information (Auto-filled)'}
                  </p>
                  <span className="text-[11px] text-slate-400">
                    {isEs ? 'Editable desde Configuración → Personal / Establecimiento' : 'Configured in Settings'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Nombre' : 'Name'}</label>
                    <div className="px-3 py-2 rounded-xl bg-card/70 border border-white/10 text-white text-xs sm:text-sm font-semibold flex items-center justify-between gap-2">
                      <span className="truncate">{loggedInDoctorLabel}</span>
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Institución Educativa' : 'Educational Institution'}
                    </label>
                    <input
                      type="text"
                      value={rxDoctorInstitucion}
                      onChange={(e) => setRxDoctorInstitucion(e.target.value)}
                      placeholder={isEs ? 'Ej. UNAM, UDG, IPN...' : 'University / Institution'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Profesión' : 'Profession'}</label>
                    <input
                      type="text"
                      value={rxDoctorProfesion}
                      onChange={(e) => setRxDoctorProfesion(e.target.value)}
                      placeholder={isEs ? 'Ej. Cirujano Dentista' : 'e.g. Dental Surgeon'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Número de Cédula' : 'License Number'}
                    </label>
                    <div className="px-3 py-2 rounded-xl bg-card/70 border border-white/10 text-white text-xs sm:text-sm font-mono flex items-center justify-between gap-2">
                      <span className="truncate">{doctorCedulaAuto || (isEs ? 'Sin registrar en perfil' : 'N/A')}</span>
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Fecha de expedición cédula' : 'License Issue Date'}
                    </label>
                    <input
                      type="date"
                      value={rxDoctorFechaCedula}
                      onChange={(e) => setRxDoctorFechaCedula(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Firma' : 'Signature'}</label>
                    <input
                      type="text"
                      value={rxDoctorFirma}
                      onChange={(e) => setRxDoctorFirma(e.target.value)}
                      placeholder={isEs ? 'Nombre o firma del doctor' : 'Doctor signature'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm italic"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Domicilio Completo del Establecimiento' : 'Full Clinic Address'}
                  </label>
                  <input
                    type="text"
                    value={rxDomicilioEstab}
                    onChange={(e) => setRxDomicilioEstab(e.target.value)}
                    placeholder={
                      isEs
                        ? 'Configúralo en Configuración → Establecimiento para llenado automático...'
                        : 'Configure in Settings → Clinic Address for auto-fill...'
                    }
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* SECCIÓN 2: PACIENTE */}
              <div className="p-4 sm:p-5 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                  <User className="w-4 h-4" />
                  {isEs ? '2. Datos del Paciente (Llenado Automático)' : '2. Patient Information (Auto-filled)'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Nombre Completo' : 'Full Name'}
                    </label>
                    <div className="px-3 py-2 rounded-xl bg-card/70 border border-white/10 text-white text-xs sm:text-sm font-semibold flex items-center justify-between gap-2">
                      <span className="truncate">
                        {paciente.nombre} {paciente.apellidos}
                      </span>
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Edad' : 'Age'}</label>
                    <div className="px-3 py-2 rounded-xl bg-card/70 border border-white/10 text-white text-xs sm:text-sm font-semibold flex items-center justify-between gap-2">
                      <span>
                        {paciente.edad} {isEs ? 'años' : 'yrs'}
                      </span>
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Peso' : 'Weight'}</label>
                    <input
                      type="text"
                      value={rxPacientePeso}
                      onChange={(e) => setRxPacientePeso(e.target.value)}
                      placeholder={isEs ? 'Ej. 70 kg' : 'e.g. 70 kg'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Diagnóstico' : 'Diagnosis'}</label>
                  <input
                    type="text"
                    value={rxDiagnostico}
                    onChange={(e) => setRxDiagnostico(e.target.value)}
                    placeholder={isEs ? 'Diagnóstico clínico del paciente' : 'Clinical diagnosis'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* SECCIÓN 3: MEDICAMENTOS (MÚLTIPLES) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                    <Pill className="w-4 h-4" />
                    {isEs ? '3. Medicamentos (Puedes agregar varios)' : '3. Medications (Add one or more)'}
                  </p>
                  {rxDraftMeds.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-cyanBrand/20 text-cyanBrand text-[11px] font-bold">
                      {rxDraftMeds.length} {rxDraftMeds.length === 1 ? 'medicamento' : 'medicamentos'}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-cyanBrand">
                    {isEs ? 'Seleccionar medicamento del catálogo (requerido)' : 'Select catalog medication (required)'}
                    <RequiredMark />
                  </label>
                  <MedicamentoCombobox
                    medicamentos={medicamentos.filter((m) => m.activo !== false)}
                    selectedId={rxSelectedMedId}
                    onSelect={(found) => {
                      setRxSelectedMedId(found?.id || '');
                      if (found) {
                        setRxMedNombre(
                          found.principioActivo ? `${found.principioActivo} (${found.nombre})` : found.nombre
                        );
                        setRxMedPres(found.presentacion || '');
                        setRxMedDosis(found.dosisSugerida || '');
                        setRxMedFrec(found.frecuenciaSugerida || 'Cada 8 horas');
                        setRxMedDur(found.duracionSugerida || 'Durante 5 días');
                        setRxMedVia(found.viaAdministracion || 'Oral');
                        if (found.indicacionesDefault && !rxInstruccionesAdmin) {
                          setRxInstruccionesAdmin(found.indicacionesDefault);
                        }
                      } else {
                        setRxMedNombre('');
                        setRxMedPres('');
                        setRxMedDosis('');
                      }
                    }}
                    lang={lang}
                    placeholder={
                      isEs
                        ? 'Buscar por nombre, clasificación o principio activo...'
                        : 'Search by name, class or active ingredient...'
                    }
                    inputClassName="w-full pl-8 pr-14 py-2.5 rounded-xl bg-card border border-cyanBrand/40 focus:border-cyanBrand text-white text-xs sm:text-sm font-semibold"
                  />
                  {rxSelectedMedId &&
                    expediente.alergias.some((a) => a.activa && a.medicamentoId === rxSelectedMedId) && (
                      <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-400/60 text-rose-100 text-xs font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                        <span>
                          {isEs
                            ? 'ALERTA CLÍNICA: El paciente tiene registrada una alergia activa a este medicamento.'
                            : 'CLINICAL ALERT: Patient has a recorded active allergy to this medication.'}
                        </span>
                      </div>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Denominación Genérica (del catálogo)' : 'Generic Name (from catalog)'}
                      <RequiredMark />
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={rxMedNombre}
                      placeholder={isEs ? 'Selecciona arriba un medicamento...' : 'Pick a medication above...'}
                      className="w-full px-3 py-2 rounded-xl bg-card/60 border border-white/10 text-slate-300 text-xs sm:text-sm cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Presentación' : 'Presentation'}
                    </label>
                    <input
                      type="text"
                      value={rxMedPres}
                      onChange={(e) => setRxMedPres(e.target.value)}
                      placeholder="Ej. Cápsulas / Tabletas"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Frecuencia' : 'Frequency'}
                      <RequiredMark />
                    </label>
                    <input
                      type="text"
                      value={rxMedFrec}
                      onChange={(e) => setRxMedFrec(e.target.value)}
                      placeholder="Ej. Cada 8 horas"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Duración' : 'Duration'}
                      <RequiredMark />
                    </label>
                    <input
                      type="text"
                      value={rxMedDur}
                      onChange={(e) => setRxMedDur(e.target.value)}
                      placeholder="Ej. Durante 7 días"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addMedToRxDraft}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/45 text-cyanBrand text-xs font-bold cursor-pointer h-[38px]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isEs ? 'Agregar med.' : 'Add med'}</span>
                  </button>
                </div>

                {rxDraftMeds.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {rxDraftMeds.map((m, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-card border border-cyanBrand/25 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-white">
                            {idx + 1}. {m.medicamento}
                          </span>
                          {m.presentacion ? <span className="text-slate-300"> — {m.presentacion}</span> : null}
                          <p className="text-[11px] text-cyanBrand mt-0.5">
                            {isEs ? 'Frecuencia:' : 'Frequency:'} {m.frecuencia} · {isEs ? 'Duración:' : 'Duration:'}{' '}
                            {m.duracion}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRxDraftMeds((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg text-rose-400 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer shrink-0"
                          title={isEs ? 'Quitar medicamento' : 'Remove medication'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SECCIÓN 4: DATOS ADICIONALES */}
              <div className="p-4 sm:p-5 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4" />
                  {isEs ? '4. Datos Adicionales' : '4. Additional Information'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Instrucciones especiales de administración' : 'Special administration instructions'}
                    </label>
                    <textarea
                      rows={2}
                      value={rxInstruccionesAdmin}
                      onChange={(e) => setRxInstruccionesAdmin(e.target.value)}
                      placeholder={isEs ? 'Ej. Tomar con abundante agua, no masticar la cápsula...' : 'e.g. Take with water...'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Advertencias Relevantes' : 'Relevant Warnings'}
                    </label>
                    <textarea
                      rows={2}
                      value={rxAdvertencias}
                      onChange={(e) => setRxAdvertencias(e.target.value)}
                      placeholder={isEs ? 'Ej. Suspender en caso de erupción cutánea, no combinar con alcohol...' : 'Warnings...'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-rose-400/30 text-white text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Indicaciones sobre alimentos' : 'Food / Diet Instructions'}
                    </label>
                    <textarea
                      rows={2}
                      value={rxIndicacionesAlimentos}
                      onChange={(e) => setRxIndicacionesAlimentos(e.target.value)}
                      placeholder={isEs ? 'Ej. Tomar después de los alimentos, dieta blanda y fría 48 hrs...' : 'Diet notes...'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Indicaciones adicionales' : 'Additional Instructions'}
                    </label>
                    <textarea
                      rows={2}
                      value={rxIndicacionesAdicionales}
                      onChange={(e) => setRxIndicacionesAdicionales(e.target.value)}
                      placeholder={isEs ? 'Ej. Mantener reposo relativo, acudir a revisión en 7 días...' : 'Additional notes...'}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                  </div>
                </div>

                {/* Recomendación Postoperatoria (con catálogo rápido) */}
                <div className="space-y-2 pt-1">
                  <label className="block text-[11px] text-slate-400">
                    {isEs ? 'Recomendación Postoperatoria' : 'Post-Op Recommendation'}
                  </label>
                  {recomendacionesPostop.length > 0 && (
                    <div className="p-3 rounded-xl bg-card/70 border border-cyanBrand/25 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand">
                        {isEs
                          ? 'Recomendaciones postoperatorias configuradas (clic para insertar)'
                          : 'Configured post-op recommendations (click to insert)'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {recomendacionesPostop.map((rec) => (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => {
                              const block = `${rec.titulo}: ${rec.contenido}`;
                              setRxRecomendacionPostop((prev) =>
                                prev.trim()
                                  ? prev.includes(rec.contenido)
                                    ? prev
                                    : `${prev.trim()}\n\n${block}`
                                  : block
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyanBrand/15 hover:bg-cyanBrand/25 border border-cyanBrand/35 text-cyanBrand text-[11px] font-bold cursor-pointer"
                            title={rec.contenido}
                          >
                            <Plus className="w-3 h-3" />
                            <span>{rec.titulo}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <textarea
                    rows={2}
                    value={rxRecomendacionPostop}
                    onChange={(e) => setRxRecomendacionPostop(e.target.value)}
                    placeholder={
                      isEs
                        ? 'Selecciona una recomendación configurada arriba o escribe indicaciones postoperatorias...'
                        : 'Select above or type post-op recommendations...'
                    }
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Recomendación General' : 'General Recommendation'}
                  </label>
                  <textarea
                    rows={2}
                    value={rxRecomendacionGeneral}
                    onChange={(e) => setRxRecomendacionGeneral(e.target.value)}
                    placeholder={isEs ? 'Recomendaciones generales de higiene o seguimiento...' : 'General recommendations...'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="text-[11px] text-slate-400">
                    {(() => {
                      const mode = rxPlantillaConfig?.accionAlEmitir ?? 'ABRIR';
                      if (mode === 'ABRIR') return isEs ? 'Al emitir se abrirá automáticamente el PDF listo para imprimir.' : 'PDF will open automatically upon issue.';
                      if (mode === 'DESCARGAR') return isEs ? 'Al emitir se descargará automáticamente el PDF.' : 'PDF will download automatically upon issue.';
                      if (mode === 'ABRIR_Y_DESCARGAR') return isEs ? 'Al emitir se abrirá y descargará el PDF automáticamente.' : 'PDF will open and download automatically.';
                      return isEs ? 'Al emitir solo se guardará la receta (configurable en Plantilla Receta).' : 'Saves only (configurable in Rx Template).';
                    })()}
                  </span>
                  <button
                    type="submit"
                    disabled={issuingRx}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-extrabold text-xs sm:text-sm cursor-pointer shadow-cyan-glow"
                  >
                    <Printer className="w-4 h-4" />
                    <span>
                      {issuingRx
                        ? isEs
                          ? 'Emitiendo y generando PDF...'
                          : 'Issuing & generating PDF...'
                        : isEs
                          ? 'Emitir Receta Médica'
                          : 'Issue Prescription'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Previous Prescriptions */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {isEs ? `Recetas Emitidas (${recetas.length})` : `Issued Prescriptions (${recetas.length})`}
            </h4>
            {recetas.length === 0 ? (
              <p className="text-xs text-slate-400">{isEs ? 'Sin recetas previas.' : 'No prescriptions yet.'}</p>
            ) : (
              recetas.map((rx) => (
                <div key={rx.id} className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyanBrand">{rx.folio}</span>
                      {rx.doctorProfesion && (
                        <span className="text-[11px] text-slate-400">{rx.doctorProfesion}</span>
                      )}
                      {rx.cedulaProfesional && (
                        <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-slate-300">
                          Céd. {rx.cedulaProfesional}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">
                        {rx.odontologoNombre} · {formatDateTime(rx.fechaEmision)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .descargarRecetaPdf(rx.id, rx.folio)
                            .catch((err) => onToast((err as Error).message, true))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/40 text-cyanBrand text-xs font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .imprimirRecetaPdf(rx.id)
                            .catch((err) => onToast((err as Error).message, true))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> {isEs ? 'Imprimir' : 'Print'}
                      </button>
                    </div>
                  </div>
                  {(rx.diagnosticoResumen || rx.pacientePeso || rx.pacienteEdad) && (
                    <div className="flex flex-wrap gap-3 text-xs text-slate-300">
                      {rx.pacienteEdad ? <span><strong>Edad:</strong> {rx.pacienteEdad} años</span> : null}
                      {rx.pacientePeso ? <span><strong>Peso:</strong> {rx.pacientePeso}</span> : null}
                      {rx.diagnosticoResumen ? <span><strong>Diagnóstico:</strong> {rx.diagnosticoResumen}</span> : null}
                    </div>
                  )}
                  <div className="space-y-1">
                    {rx.medicamentos.map((m) => (
                      <div key={m.id} className="p-2 rounded-xl bg-card border border-white/5 text-xs">
                        <span className="font-bold text-white">
                          {m.medicamento} {m.presentacion ? `— ${m.presentacion}` : ''}
                        </span>
                        <p className="text-cyanBrand text-[11px]">
                          {m.frecuencia} · {m.duracion}
                        </p>
                      </div>
                    ))}
                  </div>
                  {(rx.instruccionesAdministracion ||
                    rx.advertenciasRelevantes ||
                    rx.indicacionesAlimentos ||
                    rx.indicacionesAdicionales ||
                    rx.recomendacionPostoperatoria ||
                    rx.recomendacionGeneral ||
                    rx.indicacionesGenerales) && (
                    <div className="p-3 rounded-xl bg-cyanBrand/10 border border-cyanBrand/25 text-xs text-slate-200 space-y-1">
                      {rx.instruccionesAdministracion && (
                        <p>
                          <strong className="text-cyanBrand">Administración:</strong> {rx.instruccionesAdministracion}
                        </p>
                      )}
                      {rx.advertenciasRelevantes && (
                        <p className="text-rose-200">
                          <strong>Advertencias:</strong> {rx.advertenciasRelevantes}
                        </p>
                      )}
                      {rx.indicacionesAlimentos && (
                        <p>
                          <strong className="text-cyanBrand">Alimentos:</strong> {rx.indicacionesAlimentos}
                        </p>
                      )}
                      {rx.indicacionesAdicionales && (
                        <p>
                          <strong className="text-cyanBrand">Indicaciones adicionales:</strong> {rx.indicacionesAdicionales}
                        </p>
                      )}
                      {rx.recomendacionPostoperatoria && (
                        <p className="whitespace-pre-line">
                          <strong className="text-cyanBrand">Recomendación postoperatoria:</strong>{' '}
                          {rx.recomendacionPostoperatoria}
                        </p>
                      )}
                      {(rx.recomendacionGeneral || (!rx.recomendacionPostoperatoria && rx.indicacionesGenerales)) && (
                        <p className="whitespace-pre-line">
                          <strong className="text-cyanBrand">Recomendación general:</strong>{' '}
                          {rx.recomendacionGeneral || rx.indicacionesGenerales}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 7: VER RESUMEN INTEGRAL DEL PACIENTE                             */}
      {/* ===================================================================== */}
      {step === 7 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 7 · Resumen Integral del Paciente' : 'Step 7 · Comprehensive Patient Summary'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Revisa el expediente consolidado (historial clínico, odontograma, consultas, tratamientos, pagos y recetas) antes de finalizar.'
                : 'Review the consolidated clinical record (history, odontogram, consultations, treatments, payments, and prescriptions) before finishing.'}
            </p>
          </div>

          <PatientSummarySection
            expediente={expediente}
            tiposArchivo={tiposArchivo}
            cie10={cie10}
            lang={lang}
            onToast={onToast}
            onStartConsultation={(targetStep) => setStep(targetStep || 1)}
            onGoToPreRegistro={onGoToPreRegistro}
            onGoToPagos={onGoToPagos}
            onOpenConsentimiento={() => setConsentModalOpen(true)}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 8: FINALIZAR CONSULTA                                            */}
      {/* ===================================================================== */}
      {step === 8 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 8 · Finalizar' : 'Step 8 · Finish'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Verifica lo realizado en consulta, agenda la próxima cita de seguimiento si es necesario y finaliza la atención.'
                : 'Review session actions, schedule a follow-up appointment if needed, and finish the consultation.'}
            </p>
          </div>

          {/* Session Checklist */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                [sessionDone.noteCreated, isEs ? 'Nota de consulta' : 'Clinical note'],
                [sessionDone.odontogramSaved, isEs ? 'Odontograma' : 'Odontogram'],
                [sessionDone.treatmentUpdated, isEs ? 'Tratamientos' : 'Treatments'],
                [sessionDone.rxIssued, isEs ? 'Receta médica' : 'Prescription'],
              ] as const
            ).map(([ok, label]) => (
              <div
                key={label}
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  ok
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-obsidian/70 border-white/10 text-slate-400'
                }`}
              >
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${ok ? 'text-emerald-400' : 'text-slate-600'}`} />
                <span className="font-semibold">{label}</span>
              </div>
            ))}
          </div>

          {/* Optional Follow-up Appointment */}
          <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
            <button
              type="button"
              onClick={() => setShowFollowUp((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-bold text-cyanBrand cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                {isEs ? '¿Agendar próxima cita de seguimiento? (opcional)' : 'Schedule follow-up appointment? (optional)'}
              </span>
              <span>{showFollowUp ? '−' : '+'}</span>
            </button>

            {showFollowUp && (
              <form onSubmit={handleScheduleFollowUp} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-1 items-end">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Fecha y hora' : 'Date & time'}
                    <RequiredMark />
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={nextApptInicio}
                    onChange={(e) => setNextApptInicio(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Motivo próxima cita' : 'Reason'}
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={nextApptMotivo}
                    onChange={(e) => setNextApptMotivo(e.target.value)}
                    placeholder={isEs ? 'Ej. Control postoperatorio' : 'e.g. Post-op checkup'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isEs ? 'Consultorio' : 'Room'}
                  </label>
                  <select
                    value={nextApptSala}
                    onChange={(e) => setNextApptSala(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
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
                <div className="flex gap-1.5 items-end">
                  <div className="shrink-0">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Duración' : 'Duration'}
                    </label>
                    <select
                      value={nextApptDuracion}
                      onChange={(e) => setNextApptDuracion(Number(e.target.value))}
                      className="px-2 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                    >
                      <option value={30}>30m</option>
                      <option value={45}>45m</option>
                      <option value={60}>60m</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="flex-1 px-3 py-2 rounded-xl bg-indigoBrand hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer h-[34px]"
                  >
                    {isEs ? 'Agendar' : 'Book'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Finalize Consultation CTA */}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              disabled={finishing}
              onClick={handleFinalizeConsultation}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyanBrand text-obsidian font-extrabold text-sm shadow-cyan-glow hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {finishing
                  ? isEs
                    ? 'Finalizando...'
                    : 'Finishing...'
                  : isEs
                    ? 'Finalizar Consulta'
                    : 'Finish Consultation'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Step Navigation Bar */}
      <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-obsidian border border-white/15 hover:border-white/35 disabled:opacity-40 text-xs sm:text-sm font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isEs ? 'Paso anterior' : 'Previous step'}</span>
        </button>

        {step < 8 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(8, s + 1))}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm shadow-indigo-glow hover:opacity-95 cursor-pointer"
          >
            <span>
              {isEs
                ? `Siguiente: ${STEPS[step]?.labelEs}`
                : `Next: ${STEPS[step]?.labelEn}`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <span className="text-xs text-emerald-300 font-semibold">
            {isEs ? 'Último paso · Finaliza la consulta arriba' : 'Final step · Finish consultation above'}
          </span>
        )}
      </div>

      <ConsentimientoModal
        open={consentModalOpen}
        expediente={expediente}
        plantillas={plantillasConsentimiento}
        personal={personal}
        configClinica={configClinica}
        currentUser={currentUser}
        lang={lang}
        defaultConsultaId={sessionConsultaId}
        defaultDiagnostico={noteDiagnostico || rxDiagnostico}
        defaultTratamiento={
          selectedSuggestedItems.length > 0
            ? selectedSuggestedItems
                .map((it) => `${it.tratamiento.nombre} (Pieza ${it.fdi})`)
                .join(', ')
            : ''
        }
        defaultPiezas={notePiezas || odontogramTeeth.join(', ')}
        onClose={() => setConsentModalOpen(false)}
        onRefresh={onRefresh}
        onToast={onToast}
      />
    </div>
  );
}
