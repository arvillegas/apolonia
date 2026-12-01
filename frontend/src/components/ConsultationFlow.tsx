import { useEffect, useMemo, useState, type FormEvent } from 'react';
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
  CreditCard,
  Edit3,
  FileSpreadsheet,
  FileText,
  HeartPulse,
  History,
  Pill,
  Plus,
  Printer,
  Save,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type {
  CatalogoAntecedentePatologico,
  CatalogoConsultorio,
  CatalogoMedicamento,
  CatalogoRecomendacionPostop,
  CatalogoTipoArchivo,
  CatalogoTratamiento,
  ConsultaEvolucion,
  ExpedienteCompleto,
  Odontograma,
  Personal,
  UserProfile,
} from '../types/clinic';
import { AntecedentesPatologicosSelector } from './AntecedentesPatologicosSelector';
import { ClinicalImageGallery } from './ClinicalImageGallery';
import { OdontogramaEditor } from './OdontogramaEditor';
import { PatientSummarySection, printReceta } from './PatientSummarySection';

interface Props {
  expediente: ExpedienteCompleto;
  personal: Personal[];
  catalogo: CatalogoTratamiento[];
  consultorios: CatalogoConsultorio[];
  medicamentos: CatalogoMedicamento[];
  tiposArchivo: CatalogoTipoArchivo[];
  recomendacionesPostop: CatalogoRecomendacionPostop[];
  antecedentesPatologicos: CatalogoAntecedentePatologico[];
  currentUser: UserProfile;
  lang: Lang;
  initialStep?: number;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onFinishToSummary: () => void;
  onGoToPreRegistro: () => void;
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
  { num: 2, key: 'photos_history', labelEs: 'Fotos e Hist. Clínico', labelEn: 'Photos & History', icon: Camera },
  { num: 3, key: 'notes', labelEs: 'Notas de Consulta', labelEn: 'Clinical Notes', icon: FileText },
  { num: 4, key: 'odontogram', labelEs: 'Odontograma', labelEn: 'Odontogram', icon: Activity },
  { num: 5, key: 'treatments', labelEs: 'Tratamientos', labelEn: 'Treatments', icon: ClipboardList },
  { num: 6, key: 'rx', labelEs: 'Generar Recetas', labelEn: 'Prescriptions', icon: Pill },
  { num: 7, key: 'summary', labelEs: 'Resumen Paciente', labelEn: 'Patient Summary', icon: FileSpreadsheet },
  { num: 8, key: 'checkout', labelEs: 'Finalizar y Pagar', labelEn: 'Finish & Pay', icon: CreditCard },
] as const;

export function ConsultationFlow({
  expediente,
  personal,
  catalogo,
  consultorios,
  medicamentos,
  tiposArchivo,
  recomendacionesPostop,
  antecedentesPatologicos,
  currentUser,
  lang,
  initialStep = 1,
  onRefresh,
  onToast,
  onFinishToSummary,
  onGoToPreRegistro,
}: Props) {
  const isEs = lang === 'es';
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

  const canEditClinical =
    currentUser.rol === 'odontologo' ||
    currentUser.rol === 'especialista' ||
    currentUser.rol === 'administrador';

  const odontologos = personal.filter((p) => p.rol === 'odontologo' || p.rol === 'especialista');
  const loggedInDentist = odontologos.find((o) => o.id === currentUser.personalId);
  const defaultOdontologoId = loggedInDentist?.id || odontologos[0]?.id || personal[0]?.id || '';

  const isNewPatient = consultas.length === 0;
  const activeAppointments = useMemo(
    () => citas.filter((c) => c.estado !== 'cancelada' && c.estado !== 'completada' && c.estado !== 'no_asistio'),
    [citas]
  );

  // --- Wizard session state ---
  const [step, setStep] = useState<number>(initialStep);
  const [activeCitaId, setActiveCitaId] = useState<string>(() => activeAppointments[0]?.id || '');
  const [sessionConsultaId, setSessionConsultaId] = useState<string | null>(null);
  const [sessionDone, setSessionDone] = useState({
    historialUpdated: false,
    photoUploaded: false,
    noteCreated: false,
    odontogramSaved: false,
    treatmentUpdated: false,
    rxIssued: false,
    paymentRecorded: false,
  });
  const [suggestedTeeth, setSuggestedTeeth] = useState<string[]>([]);

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    setSessionConsultaId(null);
    setSessionDone({
      historialUpdated: false,
      photoUploaded: false,
      noteCreated: false,
      odontogramSaved: false,
      treatmentUpdated: false,
      rxIssued: false,
      paymentRecorded: false,
    });
    setActiveCitaId(activeAppointments[0]?.id || '');
  }, [paciente.id]);

  // --- Step 2: Split screen (Clinical history + Allergies + Photos upload) ---
  const hasAnamnesisData = Boolean(
    historialClinico?.antecedentesMedicos ||
      historialClinico?.medicamentosActuales ||
      historialClinico?.motivoConsultaInicial
  );
  const [editingHistStep2, setEditingHistStep2] = useState<boolean>(!hasAnamnesisData);
  const [histForm, setHistForm] = useState({
    motivoConsultaInicial: historialClinico?.motivoConsultaInicial || '',
    antecedentesMedicos: historialClinico?.antecedentesMedicos || '',
    antecedentesOdontologicos: historialClinico?.antecedentesOdontologicos || '',
    medicamentosActuales: historialClinico?.medicamentosActuales || '',
    atencionUrgencia: historialClinico?.atencionUrgencia || false,
    sintomaUrgencia: historialClinico?.sintomaUrgencia || 'Dolor',
    alertaMedica: historialClinico?.alertaMedica || '',
    esDiabetico: historialClinico?.esDiabetico || false,
    detalleAtencionDiabetes: historialClinico?.detalleAtencionDiabetes || '',
    enAtencionCancer: historialClinico?.enAtencionCancer || false,
    detalleAtencionCancer: historialClinico?.detalleAtencionCancer || '',
    esHipertenso: historialClinico?.esHipertenso || false,
    tieneCardiopatia: historialClinico?.tieneCardiopatia || false,
    tieneProblemasCoagulacion: historialClinico?.tieneProblemasCoagulacion || false,
    estaEmbarazada: historialClinico?.estaEmbarazada || false,
    fuma: historialClinico?.fuma || false,
    usaHiloDental: historialClinico?.usaHiloDental || false,
  });

  useEffect(() => {
    const empty = !(
      historialClinico?.antecedentesMedicos ||
      historialClinico?.medicamentosActuales ||
      historialClinico?.motivoConsultaInicial
    );
    setEditingHistStep2(empty);
    setHistForm({
      motivoConsultaInicial: historialClinico?.motivoConsultaInicial || '',
      antecedentesMedicos: historialClinico?.antecedentesMedicos || '',
      antecedentesOdontologicos: historialClinico?.antecedentesOdontologicos || '',
      medicamentosActuales: historialClinico?.medicamentosActuales || '',
      atencionUrgencia: historialClinico?.atencionUrgencia || false,
      sintomaUrgencia: historialClinico?.sintomaUrgencia || 'Dolor',
      alertaMedica: historialClinico?.alertaMedica || '',
      esDiabetico: historialClinico?.esDiabetico || false,
      detalleAtencionDiabetes: historialClinico?.detalleAtencionDiabetes || '',
      enAtencionCancer: historialClinico?.enAtencionCancer || false,
      detalleAtencionCancer: historialClinico?.detalleAtencionCancer || '',
      esHipertenso: historialClinico?.esHipertenso || false,
      tieneCardiopatia: historialClinico?.tieneCardiopatia || false,
      tieneProblemasCoagulacion: historialClinico?.tieneProblemasCoagulacion || false,
      estaEmbarazada: historialClinico?.estaEmbarazada || false,
      fuma: historialClinico?.fuma || false,
      usaHiloDental: historialClinico?.usaHiloDental || false,
    });
  }, [historialClinico, paciente.id]);

  const [alergiaSustancia, setAlergiaSustancia] = useState('');
  const [alergiaTipo, setAlergiaTipo] = useState('medicamento');
  const [alergiaSeveridad, setAlergiaSeveridad] = useState('moderada');

  const [fileObj, setFileObj] = useState<File | null>(null);
  const [fileTipo, setFileTipo] = useState(tiposArchivo[0]?.codigo || 'fotografia_intraoral');
  const [fileTitulo, setFileTitulo] = useState('');
  const [filePiezas, setFilePiezas] = useState('');
  const [fileDesc, setFileDesc] = useState('');

  // --- Step 3: Clinical Consultation Note (create & edit per visit) ---
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteOdonId, setNoteOdonId] = useState(defaultOdontologoId);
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

  // --- Step 5: Treatment Plans ---
  const [planNombre, setPlanNombre] = useState('');
  const [planOdonId, setPlanOdonId] = useState(defaultOdontologoId);
  const [planTratId, setPlanTratId] = useState(catalogo[0]?.id || '');
  const [planPieza, setPlanPieza] = useState('');
  const [planCantidad, setPlanCantidad] = useState(1);
  const [planItemsDraft, setPlanItemsDraft] = useState<
    Array<{ tratamientoId: string; nombre: string; piezaDental: string; cantidad: number; precioUnitario: number }>
  >([]);

  // --- Step 6: Prescriptions (multi-medication) ---
  const [rxOdonId, setRxOdonId] = useState(defaultOdontologoId);
  const [rxDiagnostico, setRxDiagnostico] = useState('');
  const [rxIndicaciones, setRxIndicaciones] = useState('');
  const [rxSelectedMedId, setRxSelectedMedId] = useState('');
  const [rxMedNombre, setRxMedNombre] = useState('');
  const [rxMedPres, setRxMedPres] = useState('');
  const [rxMedDosis, setRxMedDosis] = useState('1 tableta');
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

  // --- Step 7: Checkout / Payment + Follow-up Appointment ---
  const [pagoPresupuestoId, setPagoPresupuestoId] = useState(presupuestos[0]?.presupuestoId || '');
  const [pagoMonto, setPagoMonto] = useState('');
  const [pagoMetodo, setPagoMetodo] = useState('tarjeta_debito');
  const [pagoConcepto, setPagoConcepto] = useState(isEs ? 'Pago de consulta dental' : 'Dental visit payment');
  const [pagoReferencia, setPagoReferencia] = useState('');

  const [showFollowUp, setShowFollowUp] = useState(false);
  const [nextApptInicio, setNextApptInicio] = useState('');
  const [nextApptDuracion, setNextApptDuracion] = useState(45);
  const [nextApptMotivo, setNextApptMotivo] = useState('');
  const [nextApptSala, setNextApptSala] = useState(consultorios[0]?.nombre || 'Sillón 1');
  const [finishing, setFinishing] = useState(false);

  // Sync default budget when presupuestos refreshes
  useEffect(() => {
    if (!pagoPresupuestoId && presupuestos.length > 0) {
      setPagoPresupuestoId(presupuestos[0].presupuestoId);
    }
  }, [presupuestos, pagoPresupuestoId]);

  const odontogramTeeth = useMemo(() => {
    const keys = odontograma?.piezas ? Object.keys(odontograma.piezas) : [];
    const merged = Array.from(new Set([...suggestedTeeth, ...keys]));
    return merged.sort((a, b) => Number(a) - Number(b));
  }, [odontograma, suggestedTeeth]);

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

  async function handleSaveHistStep2(e: FormEvent) {
    e.preventDefault();
    try {
      await api.actualizarHistorial(paciente.id, {
        ...historialClinico,
        ...histForm,
        sintomaUrgencia: histForm.atencionUrgencia ? histForm.sintomaUrgencia : null,
        actualizadoPor: defaultOdontologoId || null,
      });
      setEditingHistStep2(false);
      setSessionDone((s) => ({ ...s, historialUpdated: true }));
      await onRefresh();
      onToast(isEs ? 'Historial clínico guardado correctamente.' : 'Clinical history saved.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleAddAllergy(e: FormEvent) {
    e.preventDefault();
    if (!alergiaSustancia.trim()) return;
    try {
      await api.crearAlergia(paciente.id, {
        tipo: alergiaTipo,
        sustancia: alergiaSustancia,
        reaccion: null,
        severidad: alergiaSeveridad,
        registradoPor: defaultOdontologoId || null,
      });
      setAlergiaSustancia('');
      await onRefresh();
      onToast(isEs ? 'Alergia registrada.' : 'Allergy added.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleDeleteAllergy(id: string) {
    try {
      await api.desactivarAlergia(id);
      await onRefresh();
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
      if (sessionConsultaId) fd.append('consultaId', sessionConsultaId);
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
    setNoteOdonId(entry.odontologoId || defaultOdontologoId);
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
        odontologoId: noteOdonId || defaultOdontologoId,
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
    if (!rxMedNombre.trim()) return;
    setRxDraftMeds((prev) => [
      ...prev,
      {
        medicamento: rxMedNombre.trim(),
        presentacion: rxMedPres.trim() || null,
        dosis: rxMedDosis.trim() || '1 tableta',
        frecuencia: rxMedFrec.trim() || 'Cada 8 horas',
        duracion: rxMedDur.trim() || 'Durante 5 días',
        viaAdministracion: rxMedVia.trim() || 'Oral',
      },
    ]);
    setRxSelectedMedId('');
    setRxMedNombre('');
    setRxMedPres('');
  }

  async function handleCreateReceta(e: FormEvent) {
    e.preventDefault();
    const medsPayload = [...rxDraftMeds];
    if (rxMedNombre.trim()) {
      medsPayload.push({
        medicamento: rxMedNombre.trim(),
        presentacion: rxMedPres.trim() || null,
        dosis: rxMedDosis.trim() || '1 tableta',
        frecuencia: rxMedFrec.trim() || 'Cada 8 horas',
        duracion: rxMedDur.trim() || 'Durante 5 días',
        viaAdministracion: rxMedVia.trim() || 'Oral',
      });
    }
    if (medsPayload.length === 0) {
      onToast(isEs ? 'Agrega al menos un medicamento a la receta.' : 'Add at least one medication.', true);
      return;
    }
    try {
      await api.crearReceta(paciente.id, {
        consultaId: sessionConsultaId,
        odontologoId: rxOdonId || defaultOdontologoId,
        diagnosticoResumen: rxDiagnostico || null,
        indicacionesGenerales: rxIndicaciones || null,
        vigenciaDias: 7,
        medicamentos: medsPayload,
      });
      setRxDraftMeds([]);
      setRxDiagnostico('');
      setRxIndicaciones('');
      setRxSelectedMedId('');
      setRxMedNombre('');
      setRxMedPres('');
      setSessionDone((s) => ({ ...s, rxIssued: true }));
      await onRefresh();
      onToast(isEs ? 'Receta médica emitida correctamente.' : 'Prescription issued.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    try {
      await api.registrarPago({
        pacienteId: paciente.id,
        presupuestoId: pagoPresupuestoId || null,
        citaId: activeCitaId || null,
        monto: parseFloat(pagoMonto),
        metodoPago: pagoMetodo,
        referenciaTransaccion: pagoReferencia || null,
        concepto: pagoConcepto || 'Pago de consulta dental',
        registradoPor: currentUser.personalId || null,
      });
      setPagoMonto('');
      setPagoReferencia('');
      setSessionDone((s) => ({ ...s, paymentRecorded: true }));
      await onRefresh();
      onToast(isEs ? 'Pago registrado y saldo actualizado.' : 'Payment recorded.');
    } catch (err) {
      onToast((err as Error).message, true);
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
    if (num === 2) return sessionDone.historialUpdated || sessionDone.photoUploaded;
    if (num === 3) return sessionDone.noteCreated;
    if (num === 4) return sessionDone.odontogramSaved;
    if (num === 5) return sessionDone.treatmentUpdated;
    if (num === 6) return sessionDone.rxIssued;
    if (num === 7) return step > 7;
    if (num === 8) return sessionDone.paymentRecorded;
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

          <span className="text-xs font-mono text-slate-300">
            {isEs ? `Paso ${step} de 8` : `Step ${step} of 8`}
          </span>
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
                  {isEs ? 'Continuar a Fotos e Historial Clínico →' : 'Continue to Photos & History →'}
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
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-indigoBrand/30 text-indigo-200">
                          CIE-10: {entry.codigoCie10}
                        </span>
                      )}
                      {entry.piezasDentales && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-white/10 text-slate-200">
                          {isEs ? 'Piezas' : 'Teeth'}: {entry.piezasDentales}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-slate-400">{formatDateTime(entry.fechaConsulta)}</span>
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
      {/* PASO 2: FOTOS E HISTORIAL CLÍNICO (PANTALLA DIVIDIDA)                 */}
      {/* ===================================================================== */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 2 · Fotos Clínicas e Historial Clínico' : 'Step 2 · Clinical Photos & Medical History'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Pantalla dividida: revisa o completa la anamnesis médica a la izquierda mientras visualizas o subes radiografías y fotos a la derecha.'
                : 'Split screen: review or update medical history on the left while inspecting or uploading clinical photos on the right.'}
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            {/* LEFT PANEL: Historial Clínico & Alergias */}
            <div className="p-4 rounded-2xl bg-obsidian/85 border border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                  <HeartPulse className="w-4 h-4" />
                  {isEs ? 'Historial Clínico (Anamnesis)' : 'Medical History (Anamnesis)'}
                </h4>
                {canEditClinical && (
                  <button
                    type="button"
                    onClick={() => setEditingHistStep2((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                  >
                    {editingHistStep2 ? (isEs ? 'Ver ficha' : 'View') : isEs ? 'Editar / Completar' : 'Edit'}
                  </button>
                )}
              </div>

              {editingHistStep2 && canEditClinical ? (
                <form onSubmit={handleSaveHistStep2} className="space-y-3">
                  <input
                    type="text"
                    value={histForm.motivoConsultaInicial}
                    onChange={(e) => setHistForm({ ...histForm, motivoConsultaInicial: e.target.value })}
                    placeholder={isEs ? 'Motivo de consulta inicial' : 'Initial complaint'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                  <AntecedentesPatologicosSelector
                    catalogo={antecedentesPatologicos}
                    value={histForm.antecedentesMedicos}
                    onChange={(val) => setHistForm({ ...histForm, antecedentesMedicos: val })}
                    lang={lang}
                    compact
                  />
                  <textarea
                    rows={2}
                    value={histForm.medicamentosActuales}
                    onChange={(e) => setHistForm({ ...histForm, medicamentosActuales: e.target.value })}
                    placeholder={isEs ? 'Medicamentos actuales' : 'Current medications'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                  <input
                    type="text"
                    value={histForm.alertaMedica}
                    onChange={(e) => setHistForm({ ...histForm, alertaMedica: e.target.value })}
                    placeholder={isEs ? 'Alerta médica importante' : 'Key medical alert'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-rose-400/35 text-white text-xs"
                  />
                  <div className="flex flex-wrap gap-2.5 text-xs text-slate-200">
                    {(
                      [
                        ['esHipertenso', isEs ? 'Hipertensión' : 'Hypertension'],
                        ['tieneCardiopatia', isEs ? 'Cardiopatía' : 'Heart'],
                        ['tieneProblemasCoagulacion', isEs ? 'Coagulación' : 'Coagulation'],
                        ['estaEmbarazada', isEs ? 'Embarazo' : 'Pregnancy'],
                        ['fuma', isEs ? 'Fuma' : 'Smoker'],
                        ['usaHiloDental', isEs ? 'Hilo dental' : 'Floss'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={histForm[field]}
                          onChange={(e) => setHistForm({ ...histForm, [field]: e.target.checked })}
                          className="accent-cyanBrand"
                        />
                        {label}
                      </label>
                    ))}
                  </div>

                  {/* Alert Section: Atención por Cáncer o Diabetes */}
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {isEs ? 'Alertas · Atención por Cáncer o Diabetes' : 'Alerts · Cancer or Diabetes Care'}
                    </p>
                    <div className="space-y-2">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-rose-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={histForm.enAtencionCancer}
                          onChange={(e) => setHistForm({ ...histForm, enAtencionCancer: e.target.checked })}
                          className="accent-rose-500"
                        />
                        {isEs ? 'En atención por Cáncer / Oncología' : 'Cancer / Oncology Care'}
                      </label>
                      {histForm.enAtencionCancer && (
                        <input
                          type="text"
                          value={histForm.detalleAtencionCancer}
                          onChange={(e) => setHistForm({ ...histForm, detalleAtencionCancer: e.target.value })}
                          placeholder={isEs ? 'Detalle oncológico (quimio/radio, bifosfonatos...)' : 'Oncology details...'}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-rose-400/35 text-white text-xs"
                        />
                      )}
                    </div>
                    <div className="space-y-2">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={histForm.esDiabetico}
                          onChange={(e) => setHistForm({ ...histForm, esDiabetico: e.target.checked })}
                          className="accent-amber-500"
                        />
                        {isEs ? 'En atención por Diabetes' : 'Diabetes Care'}
                      </label>
                      {histForm.esDiabetico && (
                        <input
                          type="text"
                          value={histForm.detalleAtencionDiabetes}
                          onChange={(e) => setHistForm({ ...histForm, detalleAtencionDiabetes: e.target.value })}
                          placeholder={isEs ? 'Tipo, glucosa/HbA1c, medicación...' : 'Type, glucose/HbA1c, meds...'}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-amber-400/35 text-white text-xs"
                        />
                      )}
                    </div>
                  </div>

                  {/* Atención de Urgencia + Síntoma */}
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 space-y-2">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={histForm.atencionUrgencia}
                        onChange={(e) => setHistForm({ ...histForm, atencionUrgencia: e.target.checked })}
                        className="accent-amber-500"
                      />
                      {isEs ? 'Atención de Urgencia' : 'Urgent Care'}
                    </label>
                    {histForm.atencionUrgencia && (
                      <select
                        value={histForm.sintomaUrgencia || 'Dolor'}
                        onChange={(e) => setHistForm({ ...histForm, sintomaUrgencia: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-amber-400/40 text-white text-xs font-semibold"
                      >
                        <option value="Dolor">{isEs ? 'Síntoma: Dolor' : 'Symptom: Pain'}</option>
                        <option value="Molestia">{isEs ? 'Síntoma: Molestia' : 'Symptom: Discomfort'}</option>
                        <option value="Asintomático">{isEs ? 'Síntoma: Asintomático' : 'Symptom: Asymptomatic'}</option>
                      </select>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyanBrand text-obsidian font-bold text-xs cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {isEs ? 'Guardar Historial' : 'Save History'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {historialClinico?.atencionUrgencia && (
                    <div className="p-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold">
                      {isEs ? 'Atención de Urgencia · Síntoma:' : 'Urgent Care · Symptom:'}{' '}
                      <span className="text-white">{historialClinico.sintomaUrgencia || 'Dolor'}</span>
                    </div>
                  )}
                  {(historialClinico?.enAtencionCancer || historialClinico?.esDiabetico) && (
                    <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 space-y-1">
                      <p className="font-bold text-amber-300 text-[11px] uppercase tracking-wider flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {isEs ? 'Atención por Cáncer o Diabetes' : 'Cancer / Diabetes Care'}
                      </p>
                      {historialClinico.enAtencionCancer && (
                        <p className="text-rose-200">
                          <strong>Cáncer:</strong> {historialClinico.detalleAtencionCancer || 'En atención oncológica.'}
                        </p>
                      )}
                      {historialClinico.esDiabetico && (
                        <p className="text-amber-200">
                          <strong>Diabetes:</strong> {historialClinico.detalleAtencionDiabetes || 'Paciente diabético.'}
                        </p>
                      )}
                    </div>
                  )}
                  <div className="p-3 rounded-xl bg-card border border-white/5">
                    <p className="text-slate-400 text-[11px]">{isEs ? 'Motivo inicial' : 'Initial complaint'}</p>
                    <p className="text-white mt-0.5">
                      {historialClinico?.motivoConsultaInicial || (isEs ? 'Sin registrar' : 'None')}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-card border border-white/5">
                    <p className="text-slate-400 text-[11px]">{isEs ? 'Antecedentes patológicos' : 'Pathological history'}</p>
                    <p className="text-white mt-0.5">
                      {historialClinico?.antecedentesMedicos || (isEs ? 'Sin antecedentes registrados.' : 'None.')}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-card border border-white/5">
                    <p className="text-slate-400 text-[11px]">{isEs ? 'Medicamentos actuales' : 'Current medications'}</p>
                    <p className="text-white mt-0.5">
                      {historialClinico?.medicamentosActuales || (isEs ? 'Ninguno.' : 'None.')}
                    </p>
                  </div>
                </div>
              )}

              {/* Quick Allergies */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <p className="text-xs font-bold text-rose-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {isEs ? 'Alergias activas' : 'Active allergies'}
                </p>
                {alergias.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {alergias.map((a) => (
                      <span
                        key={a.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[11px] text-rose-100"
                      >
                        <strong>{a.sustancia}</strong> ({a.severidad})
                        <button
                          type="button"
                          onClick={() => handleDeleteAllergy(a.id)}
                          className="text-rose-300 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="inline-block px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-200">
                    NO REFIERE
                  </span>
                )}
                <form onSubmit={handleAddAllergy} className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
                  <input
                    type="text"
                    required
                    value={alergiaSustancia}
                    onChange={(e) => setAlergiaSustancia(e.target.value)}
                    placeholder={isEs ? '+ Alergia' : '+ Allergy'}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white text-xs"
                  />
                  <select
                    value={alergiaSeveridad}
                    onChange={(e) => setAlergiaSeveridad(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-card border border-white/15 text-white text-xs"
                  >
                    <option value="leve">{isEs ? 'Leve' : 'Mild'}</option>
                    <option value="moderada">{isEs ? 'Moderada' : 'Moderate'}</option>
                    <option value="severa">{isEs ? 'Severa' : 'Severe'}</option>
                  </select>
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-100 font-bold text-xs cursor-pointer"
                  >
                    + {isEs ? 'Añadir' : 'Add'}
                  </button>
                </form>
              </div>
            </div>

            {/* RIGHT PANEL: Fotos Clínicas & Radiografías */}
            <div className="p-4 rounded-2xl bg-obsidian/85 border border-white/10 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                <Camera className="w-4 h-4" />
                {isEs ? `Fotos Clínicas y Radiografías (${archivos.length})` : `Photos & X-Rays (${archivos.length})`}
              </h4>

              <ClinicalImageGallery
                archivos={archivos}
                tiposArchivo={tiposArchivo}
                lang={lang}
                onToast={onToast}
                compact
              />

              <form onSubmit={handleUploadPhoto} className="p-3.5 rounded-xl bg-card border border-white/10 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {isEs ? 'Agregar Foto, Radiografía o Estudio' : 'Upload Photo, X-Ray or PDF'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={fileTipo}
                    onChange={(e) => setFileTipo(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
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
                  <input
                    type="text"
                    required
                    value={fileTitulo}
                    onChange={(e) => setFileTitulo(e.target.value)}
                    placeholder={isEs ? 'Título (ej. Foto oclusal inicial) *' : 'Title *'}
                    className="px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={filePiezas}
                    onChange={(e) => setFilePiezas(e.target.value)}
                    placeholder={isEs ? 'Piezas FDI (opcional)' : 'Teeth FDI'}
                    className="px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  />
                  <input
                    type="text"
                    value={fileDesc}
                    onChange={(e) => setFileDesc(e.target.value)}
                    placeholder={isEs ? 'Observación breve' : 'Short note'}
                    className="px-2.5 py-2 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setFileObj(e.target.files?.[0] || null)}
                    className="flex-1 w-full text-xs text-slate-300 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-cyanBrand/20 file:text-cyanBrand file:font-bold"
                  />
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-bold text-xs cursor-pointer shrink-0"
                  >
                    {isEs ? 'Subir archivo' : 'Upload'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 3: NOTAS DE LA CONSULTA (HISTORIAL + NUEVA NOTA)                 */}
      {/* ===================================================================== */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-lg text-white">
                {isEs ? 'Paso 3 · Notas de la Consulta' : 'Step 3 · Consultation Notes'}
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
                <select
                  value={noteOdonId || defaultOdontologoId}
                  onChange={(e) => setNoteOdonId(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                >
                  {odontologos.map((o) => (
                    <option key={o.id} value={o.id}>
                      Dr(a). {o.nombre} {o.apellidos}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={noteDiagnostico}
                  onChange={(e) => setNoteDiagnostico(e.target.value)}
                  placeholder={isEs ? 'Diagnóstico clínico *' : 'Clinical diagnosis *'}
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>

              {/* Vital Signs Editable per Visit */}
              <div className="p-3 rounded-xl bg-card/70 border border-white/10 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand">
                  {isEs ? 'Signos Vitales (Editables por cita / consulta)' : 'Vital Signs (Editable per visit)'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    value={noteMotivo}
                    onChange={(e) => setNoteMotivo(e.target.value)}
                    placeholder={isEs ? 'Motivo de la consulta' : 'Chief complaint'}
                    className="px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs sm:text-sm"
                  />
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

              <textarea
                rows={2}
                value={noteExploracion}
                onChange={(e) => setNoteExploracion(e.target.value)}
                placeholder={isEs ? 'Hallazgos de exploración intraoral / extraoral' : 'Clinical exam findings'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
              />

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={noteProcedimiento}
                  onChange={(e) => setNoteProcedimiento(e.target.value)}
                  placeholder={isEs ? 'Procedimiento realizado *' : 'Procedure performed *'}
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                />
                <input
                  type="text"
                  value={notePiezas}
                  onChange={(e) => setNotePiezas(e.target.value)}
                  placeholder={isEs ? 'Piezas FDI (ej. 16, 36)' : 'FDI Teeth'}
                  className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                />
                <input
                  type="text"
                  value={noteCie10}
                  onChange={(e) => setNoteCie10(e.target.value)}
                  placeholder="CIE-10 (ej. K02.1)"
                  className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                />
              </div>

              <input
                type="text"
                value={noteIndicaciones}
                onChange={(e) => setNoteIndicaciones(e.target.value)}
                placeholder={isEs ? 'Indicaciones postoperatorias / plan para siguiente cita' : 'Post-op instructions'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
              />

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
      {/* PASO 4: ODONTOGRAMA EDITABLE POR PACIENTE                             */}
      {/* ===================================================================== */}
      {step === 4 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 4 · Odontograma Clínico Editable' : 'Step 4 · Editable Dental Odontogram'}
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
            actualizadoPor={defaultOdontologoId}
            lang={lang}
            readOnly={!canEditClinical}
            onSaved={handleOdontogramSaved}
            onToast={onToast}
            onSelectTeethForTreatment={(teeth) => {
              setSuggestedTeeth(teeth);
              if (teeth[0]) setPlanPieza(teeth[0]);
              setStep(5);
            }}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 5: TRATAMIENTOS Y PRESUPUESTO                                    */}
      {/* ===================================================================== */}
      {step === 5 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 5 · Planes y Tratamientos' : 'Step 5 · Treatment Plans'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Marca los procedimientos realizados hoy o crea un nuevo plan de tratamiento con presupuesto automático.'
                : 'Check off procedures completed today or create a new treatment plan with automatic budget.'}
            </p>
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
                <input
                  type="text"
                  required
                  value={planNombre}
                  onChange={(e) => setPlanNombre(e.target.value)}
                  placeholder={isEs ? 'Nombre del plan (ej. Rehabilitación pieza 16) *' : 'Plan name *'}
                  className="px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                />
                <select
                  value={planOdonId || defaultOdontologoId}
                  onChange={(e) => setPlanOdonId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                >
                  {odontologos.map((o) => (
                    <option key={o.id} value={o.id}>
                      Dr(a). {o.nombre} {o.apellidos}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={planTratId || catalogo[0]?.id || ''}
                  onChange={(e) => setPlanTratId(e.target.value)}
                  className="sm:col-span-6 px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                >
                  {catalogo.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({currency(c.precioBase)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={planPieza}
                  onChange={(e) => setPlanPieza(e.target.value)}
                  placeholder="Pieza FDI"
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={planCantidad}
                  onChange={(e) => setPlanCantidad(Number(e.target.value) || 1)}
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <button
                  type="button"
                  onClick={addDraftTreatmentItem}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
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
      {/* PASO 6: GENERAR RECETAS MÉDICAS                                       */}
      {/* ===================================================================== */}
      {step === 6 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 6 · Generar Recetas Médicas' : 'Step 6 · Issue Prescriptions'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Selecciona medicamentos del catálogo (con posología precargada), agrega uno o varios a la receta e imprímela si lo necesitas.'
                : 'Pick medications from the catalog, add one or multiple items to the prescription, and print.'}
            </p>
          </div>

          {canEditClinical && (
            <form onSubmit={handleCreateReceta} className="p-4 rounded-2xl bg-obsidian/90 border border-cyanBrand/25 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                {isEs ? '+ Nueva Receta Médica' : '+ New Prescription'}
              </p>

              {medicamentos.length > 0 && (
                <select
                  value={rxSelectedMedId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setRxSelectedMedId(id);
                    const found = medicamentos.find((m) => m.id === id);
                    if (found) {
                      setRxMedNombre(found.nombre);
                      setRxMedPres(found.presentacion || '');
                      setRxMedDosis(found.dosisSugerida || '1 tableta');
                      setRxMedFrec(found.frecuenciaSugerida || 'Cada 8 horas');
                      setRxMedDur(found.duracionSugerida || 'Durante 5 días');
                      setRxMedVia(found.viaAdministracion || 'Oral');
                      if (found.indicacionesDefault && !rxIndicaciones) {
                        setRxIndicaciones(found.indicacionesDefault);
                      }
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-card border border-cyanBrand/40 text-cyanBrand text-xs font-semibold"
                >
                  <option value="">
                    {isEs
                      ? '— Seleccionar del Catálogo de Medicamentos (autocompleta posología) —'
                      : '— Select from Medication Catalog —'}
                  </option>
                  {medicamentos.map((m) => (
                    <option key={m.id} value={m.id} className="text-white">
                      {m.nombre} {m.presentacion ? `(${m.presentacion})` : ''} · {m.dosisSugerida || ''}{' '}
                      {m.frecuenciaSugerida || ''}
                    </option>
                  ))}
                </select>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={rxOdonId || defaultOdontologoId}
                  onChange={(e) => setRxOdonId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                >
                  {odontologos.map((o) => (
                    <option key={o.id} value={o.id}>
                      Dr(a). {o.nombre} {o.apellidos}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={rxMedNombre}
                  onChange={(e) => setRxMedNombre(e.target.value)}
                  placeholder={isEs ? 'Medicamento (ej. Amoxicilina 500mg)' : 'Medication'}
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <input
                  type="text"
                  value={rxMedPres}
                  onChange={(e) => setRxMedPres(e.target.value)}
                  placeholder={isEs ? 'Presentación (ej. Cápsulas)' : 'Form / Strength'}
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={rxMedDosis}
                  onChange={(e) => setRxMedDosis(e.target.value)}
                  placeholder="Dosis"
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <input
                  type="text"
                  value={rxMedFrec}
                  onChange={(e) => setRxMedFrec(e.target.value)}
                  placeholder="Frecuencia"
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <input
                  type="text"
                  value={rxMedDur}
                  onChange={(e) => setRxMedDur(e.target.value)}
                  placeholder="Duración"
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <button
                  type="button"
                  onClick={addMedToRxDraft}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {isEs ? 'Agregar med.' : 'Add med'}
                </button>
              </div>

              {rxDraftMeds.length > 0 && (
                <div className="space-y-1.5">
                  {rxDraftMeds.map((m, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-card border border-cyanBrand/25 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-white">{m.medicamento}</span>
                        {m.presentacion ? <span className="text-slate-400"> — {m.presentacion}</span> : null}
                        <p className="text-[11px] text-cyanBrand">
                          {m.dosis} · {m.frecuencia} · {m.duracion} ({m.viaAdministracion})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRxDraftMeds((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-400 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={rxDiagnostico}
                  onChange={(e) => setRxDiagnostico(e.target.value)}
                  placeholder={isEs ? 'Diagnóstico resumido' : 'Diagnosis summary'}
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />

                {/* Configured Post-Op Recommendations Selector */}
                {recomendacionesPostop.length > 0 && (
                  <div className="p-3 rounded-xl bg-card/70 border border-cyanBrand/25 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand">
                      {isEs
                        ? 'Recomendaciones postoperatorias configuradas (clic para insertar en la receta)'
                        : 'Configured post-op recommendations (click to insert)'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {recomendacionesPostop.map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => {
                            const block = `${rec.titulo}: ${rec.contenido}`;
                            setRxIndicaciones((prev) =>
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
                  rows={3}
                  value={rxIndicaciones}
                  onChange={(e) => setRxIndicaciones(e.target.value)}
                  placeholder={
                    isEs
                      ? 'Recomendaciones postoperatorias e indicaciones generales (selecciona arriba o escribe aquí)...'
                      : 'Post-op recommendations & general instructions...'
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-extrabold text-xs cursor-pointer"
                >
                  {isEs ? 'Emitir Receta Médica' : 'Issue Prescription'}
                </button>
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
                <div key={rx.id} className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-cyanBrand">{rx.folio}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">
                        {rx.odontologoNombre} · {formatDateTime(rx.fechaEmision)}
                      </span>
                      <button
                        type="button"
                        onClick={() => printReceta(rx, `${paciente.nombre} ${paciente.apellidos}`, paciente.numeroExpediente)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-cyanBrand/25 text-cyanBrand text-xs font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> {isEs ? 'Imprimir' : 'Print'}
                      </button>
                    </div>
                  </div>
                  {rx.diagnosticoResumen && <p className="text-xs text-slate-300">{rx.diagnosticoResumen}</p>}
                  <div className="space-y-1">
                    {rx.medicamentos.map((m) => (
                      <div key={m.id} className="p-2 rounded-xl bg-card border border-white/5 text-xs">
                        <span className="font-bold text-white">
                          {m.medicamento} {m.presentacion ? `— ${m.presentacion}` : ''}
                        </span>
                        <p className="text-cyanBrand text-[11px]">
                          {m.dosis} · {m.frecuencia} · {m.duracion}
                        </p>
                      </div>
                    ))}
                  </div>
                  {rx.indicacionesGenerales && (
                    <div className="p-2.5 rounded-xl bg-cyanBrand/10 border border-cyanBrand/25 text-xs text-slate-200 whitespace-pre-line">
                      <strong className="text-cyanBrand block mb-0.5 text-[11px] uppercase tracking-wider">
                        {isEs ? 'Recomendaciones postoperatorias:' : 'Post-op recommendations:'}
                      </strong>
                      {rx.indicacionesGenerales}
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
                ? 'Revisa el expediente consolidado (historial clínico, odontograma, consultas, tratamientos, pagos y recetas) antes de pasar a caja.'
                : 'Review the consolidated clinical record (history, odontogram, consultations, treatments, payments, and prescriptions) before checkout.'}
            </p>
          </div>

          <PatientSummarySection
            expediente={expediente}
            tiposArchivo={tiposArchivo}
            lang={lang}
            onToast={onToast}
            onStartConsultation={(targetStep) => setStep(targetStep || 1)}
            onGoToPreRegistro={onGoToPreRegistro}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASO 8: FINALIZAR CONSULTA Y PASAR A PAGAR                            */}
      {/* ===================================================================== */}
      {step === 8 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              {isEs ? 'Paso 8 · Finalizar Consulta y Pasar a Pagar' : 'Step 8 · Finish Consultation & Checkout'}
            </h3>
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Verifica lo realizado en consulta, registra el cobro o abono y agenda la próxima cita de control si es necesario.'
                : 'Review session actions, record payment, and schedule a follow-up visit if needed.'}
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

          {/* Active Budgets & Quick Pay */}
          {presupuestos.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {presupuestos.map((pr) => (
                <div key={pr.presupuestoId} className="p-4 rounded-2xl bg-obsidian/90 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-cyanBrand">{pr.presupuestoFolio}</span>
                    {pr.saldoPendiente > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPagoPresupuestoId(pr.presupuestoId);
                          setPagoMonto(String(pr.saldoPendiente));
                          setPagoConcepto(`Pago ${pr.planNombre}`);
                        }}
                        className="px-2 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-[11px] font-bold cursor-pointer"
                      >
                        {isEs ? 'Cobrar saldo exacto' : 'Pay exact balance'}
                      </button>
                    )}
                  </div>
                  <p className="font-bold text-sm text-white">{pr.planNombre}</p>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Total</span>
                      <span className="font-bold text-white">{currency(pr.totalPresupuestado)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">{isEs ? 'Pagado' : 'Paid'}</span>
                      <span className="font-bold text-emerald-300">{currency(pr.totalPagado)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">{isEs ? 'Saldo' : 'Balance'}</span>
                      <span className="font-bold text-amber-300">{currency(pr.saldoPendiente)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Payment Form */}
          <form onSubmit={handleAddPayment} className="p-5 rounded-2xl bg-obsidian/90 border border-emerald-400/35 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4" />
              {isEs ? 'Caja · Registrar Pago o Abono de Consulta' : 'Checkout · Record Payment'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={pagoPresupuestoId}
                onChange={(e) => setPagoPresupuestoId(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs"
              >
                <option value="">{isEs ? 'Consulta general (sin presupuesto)' : 'General visit'}</option>
                {presupuestos.map((pr) => (
                  <option key={pr.presupuestoId} value={pr.presupuestoId}>
                    {pr.presupuestoFolio} (Saldo {currency(pr.saldoPendiente)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={pagoMonto}
                onChange={(e) => setPagoMonto(e.target.value)}
                placeholder={isEs ? 'Monto MXN *' : 'Amount *'}
                className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
              <select
                value={pagoMetodo}
                onChange={(e) => setPagoMetodo(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs"
              >
                <option value="efectivo">{isEs ? 'Efectivo' : 'Cash'}</option>
                <option value="tarjeta_debito">{isEs ? 'Tarjeta débito' : 'Debit card'}</option>
                <option value="tarjeta_credito">{isEs ? 'Tarjeta crédito' : 'Credit card'}</option>
                <option value="transferencia">{isEs ? 'Transferencia SPEI' : 'Bank transfer'}</option>
                <option value="seguro">{isEs ? 'Seguro dental' : 'Insurance'}</option>
              </select>
              <input
                type="text"
                value={pagoReferencia}
                onChange={(e) => setPagoReferencia(e.target.value)}
                placeholder={isEs ? 'Referencia / Terminal' : 'Reference'}
                className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                value={pagoConcepto}
                onChange={(e) => setPagoConcepto(e.target.value)}
                placeholder={isEs ? 'Concepto del pago *' : 'Payment description *'}
                className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-obsidian font-extrabold text-xs cursor-pointer"
              >
                {isEs ? 'Registrar Pago' : 'Record Payment'}
              </button>
            </div>
          </form>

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
              <form onSubmit={handleScheduleFollowUp} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-1">
                <input
                  type="datetime-local"
                  required
                  value={nextApptInicio}
                  onChange={(e) => setNextApptInicio(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <input
                  type="text"
                  required
                  value={nextApptMotivo}
                  onChange={(e) => setNextApptMotivo(e.target.value)}
                  placeholder={isEs ? 'Motivo próxima cita *' : 'Reason *'}
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                />
                <select
                  value={nextApptSala}
                  onChange={(e) => setNextApptSala(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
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
                <div className="flex gap-1.5">
                  <select
                    value={nextApptDuracion}
                    onChange={(e) => setNextApptDuracion(Number(e.target.value))}
                    className="px-2 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  >
                    <option value={30}>30m</option>
                    <option value={45}>45m</option>
                    <option value={60}>60m</option>
                  </select>
                  <button
                    type="submit"
                    className="flex-1 px-3 py-2 rounded-xl bg-indigoBrand hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer"
                  >
                    {isEs ? 'Agendar' : 'Book'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Recorded Payments Preview */}
          {pagos.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {isEs ? 'Últimos pagos registrados' : 'Recent payments'}
              </p>
              {pagos.slice(0, 4).map((pg) => (
                <div
                  key={pg.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-obsidian/70 border border-white/10 text-xs"
                >
                  <span>
                    <strong className="font-mono text-cyanBrand mr-2">{pg.folioRecibo}</strong>
                    {pg.concepto} <span className="text-slate-400">({pg.metodoPago})</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-300">{currency(pg.monto)}</span>
                </div>
              ))}
            </div>
          )}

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
            {isEs ? 'Último paso · Registra pago y finaliza arriba' : 'Final step · Record payment and finish above'}
          </span>
        )}
      </div>
    </div>
  );
}
