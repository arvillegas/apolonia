import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Coffee,
  HeartPulse,
  Lock,
  Pill,
  Plus,
  Save,
  Siren,
  Smile,
  Stethoscope,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { RequiredMark } from './RequiredMark';
import type { Lang } from '../i18n/translations';
import type {
  CatalogoAntecedentePatologico,
  CatalogoAseguradora,
  CatalogoClasificacionMedicamento,
  CatalogoMedicamento,
  ExpedienteCompleto,
  HabitosBucales,
  HabitosPersonales,
  HistorialClinico,
  Personal,
  SignosVitalesIniciales,
  UserProfile,
} from '../types/clinic';
import { AntecedentesPatologicosSelector } from './AntecedentesPatologicosSelector';
import { AseguradoraCombobox } from './AseguradoraCombobox';
import { MedicamentoCombobox } from './MedicamentoCombobox';
import { deriveMedicalAlertsFromPathological } from '../utils/medicalAlerts';

interface Props {
  expediente: ExpedienteCompleto;
  personal: Personal[];
  aseguradoras: CatalogoAseguradora[];
  antecedentesPatologicos: CatalogoAntecedentePatologico[];
  clasificacionMedicamentos: CatalogoClasificacionMedicamento[];
  medicamentos: CatalogoMedicamento[];
  currentUser: UserProfile;
  lang: Lang;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onStartConsultation: () => void;
}

const DEFAULT_CLASIFICACION_MEDICAMENTOS: CatalogoClasificacionMedicamento[] = [
  { id: 'f-antib', codigo: 'CLM-ANTIB', nombre: 'Antibiótico', descripcion: null, activo: true },
  { id: 'f-analg', codigo: 'CLM-ANALG', nombre: 'Analgésico', descripcion: null, activo: true },
  { id: 'f-canc', codigo: 'CLM-CANC', nombre: 'Cáncer', descripcion: null, activo: true },
  { id: 'f-diab', codigo: 'CLM-DIAB', nombre: 'Diabetes', descripcion: null, activo: true },
  { id: 'f-hip', codigo: 'CLM-HIP', nombre: 'Hipertensión', descripcion: null, activo: true },
  { id: 'f-psiq', codigo: 'CLM-PSIQ', nombre: 'Psiquiátricos', descripcion: null, activo: true },
];

const ANTECEDENTES_FAMILIARES_OPCIONES = ['Abuelos', 'Papás', 'Hijos'] as const;
const ESCALA_FRECUENCIA = ['Nunca', 'Poco Frecuente', 'Frecuente'] as const;
const ESCALA_CALIDAD = ['Bueno', 'Regular', 'Malo'] as const;
const ESCALA_CEPILLADO = ['1 Vez', '2 Veces', '3 Veces', '+3 Veces'] as const;

function parseEntries(raw: string): string[] {
  return raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
}

function buildDefaultHabitosPersonales(h: HistorialClinico | null): HabitosPersonales {
  const saved = h?.habitosPersonales;
  return {
    fuma: saved?.fuma || (h?.fuma ? 'Frecuente' : 'Nunca'),
    consumeAlcohol: saved?.consumeAlcohol || (h?.consumeAlcohol ? 'Poco Frecuente' : 'Nunca'),
    drogas: saved?.drogas || 'Nunca',
    manias: saved?.manias || '',
    sueno: saved?.sueno || 'Bueno',
    alimentacion: saved?.alimentacion || 'Bueno',
  };
}

function mapBrushingCountToLabel(count?: number | null): string {
  if (!count || count <= 1) return '1 Vez';
  if (count === 2) return '2 Veces';
  if (count === 3) return '3 Veces';
  return '+3 Veces';
}

function mapBrushingLabelToCount(label: string): number {
  if (label === '1 Vez') return 1;
  if (label === '2 Veces') return 2;
  if (label === '3 Veces') return 3;
  return 4;
}

function buildDefaultHabitosBucales(h: HistorialClinico | null): HabitosBucales {
  const saved = h?.habitosBucales;
  return {
    cepillado: saved?.cepillado || mapBrushingCountToLabel(h?.frecuenciaCepilladoDiario ?? 2),
    usoHiloDental: saved?.usoHiloDental || (h?.usaHiloDental ? 'Frecuente' : 'Nunca'),
    enjuagueBucal: saved?.enjuagueBucal || 'Nunca',
    otroHabito: saved?.otroHabito || '',
  };
}

function buildDefaultSignosVitales(h: HistorialClinico | null): SignosVitalesIniciales {
  const saved = h?.signosVitalesIniciales;
  return {
    peso: saved?.peso || '',
    talla: saved?.talla || '',
    presion: saved?.presion || '',
    saturacionOxigeno: saved?.saturacionOxigeno || '',
    frecuenciaCardiaca: saved?.frecuenciaCardiaca || '',
    frecuenciaRespiratoria: saved?.frecuenciaRespiratoria || '',
  };
}

export function PreRegistroSection({
  expediente,
  personal,
  aseguradoras,
  antecedentesPatologicos,
  clasificacionMedicamentos,
  medicamentos,
  currentUser,
  lang,
  onRefresh,
  onToast,
  onStartConsultation,
}: Props) {
  const isEs = lang === 'es';
  const { paciente, historialClinico, alergias } = expediente;

  const canEditClinical =
    currentUser.rol === 'odontologo' ||
    currentUser.rol === 'especialista' ||
    currentUser.rol === 'administrador';

  const odontologos = personal.filter((p) => p.rol === 'odontologo' || p.rol === 'especialista');
  const loggedInDentist = odontologos.find((o) => o.id === currentUser.personalId);
  const defaultOdontologoId = loggedInDentist?.id || odontologos[0]?.id || personal[0]?.id || '';

  const medClassOptions =
    clasificacionMedicamentos.length > 0 ? clasificacionMedicamentos : DEFAULT_CLASIFICACION_MEDICAMENTOS;

  // --- Demographics form ---
  const [savingDemo, setSavingDemo] = useState(false);
  const [demo, setDemo] = useState({
    nombre: paciente.nombre || '',
    apellidos: paciente.apellidos || '',
    fechaNacimiento: paciente.fechaNacimiento || '',
    sexo: paciente.sexo || 'no_especificado',
    documentoIdentidad: paciente.documentoIdentidad || '',
    telefonoPrincipal: paciente.telefonoPrincipal || '',
    telefonoSecundario: paciente.telefonoSecundario || '',
    email: paciente.email || '',
    direccion: paciente.direccion || '',
    ciudad: paciente.ciudad || '',
    codigoPostal: paciente.codigoPostal || '',
    ocupacion: paciente.ocupacion || '',
    grupoSanguineo: paciente.grupoSanguineo || '',
    contactoEmergenciaNombre: paciente.contactoEmergenciaNombre || '',
    contactoEmergenciaRelacion: paciente.contactoEmergenciaRelacion || '',
    contactoEmergenciaTelefono: paciente.contactoEmergenciaTelefono || '',
    aseguradora: paciente.aseguradora || '',
    numeroPoliza: paciente.numeroPoliza || '',
    notasAdministrativas: paciente.notasAdministrativas || '',
  });

  // --- Clinical history / intake anamnesis form ---
  const [savingHist, setSavingHist] = useState(false);
  const [hist, setHist] = useState({
    motivoConsultaInicial: historialClinico?.motivoConsultaInicial || '',
    antecedentesMedicos: historialClinico?.antecedentesMedicos || '',
    antecedentesFamiliares: historialClinico?.antecedentesFamiliares || '',
    antecedentesOdontologicos: historialClinico?.antecedentesOdontologicos || '',
    primeraVezOdontologia: Boolean(historialClinico?.primeraVezOdontologia),
    medicamentosActuales: historialClinico?.medicamentosActuales || '',
    atencionUrgencia: historialClinico?.atencionUrgencia || false,
    sintomaUrgencia: historialClinico?.sintomaUrgencia || 'Dolor',
    alertaMedica: historialClinico?.alertaMedica || '',
    observacionesGenerales: historialClinico?.observacionesGenerales || '',
    ultimaVisitaDental: historialClinico?.ultimaVisitaDental || '',
    esDiabetico: historialClinico?.esDiabetico || false,
    detalleAtencionDiabetes: historialClinico?.detalleAtencionDiabetes || '',
    enAtencionCancer: historialClinico?.enAtencionCancer || false,
    detalleAtencionCancer: historialClinico?.detalleAtencionCancer || '',
    esHipertenso: historialClinico?.esHipertenso || false,
    tieneCardiopatia: historialClinico?.tieneCardiopatia || false,
    tieneProblemasCoagulacion: historialClinico?.tieneProblemasCoagulacion || false,
    estaEmbarazada: historialClinico?.estaEmbarazada || false,
    habitosPersonales: buildDefaultHabitosPersonales(historialClinico),
    habitosBucales: buildDefaultHabitosBucales(historialClinico),
    signosVitalesIniciales: buildDefaultSignosVitales(historialClinico),
  });

  // --- Selectors for Medicamentos Actuales (Catálogo) & Antecedentes Familiares ---
  const [selectedMedClasifId, setSelectedMedClasifId] = useState('');
  const [selectedMedActualId, setSelectedMedActualId] = useState('');
  const [medDetalle, setMedDetalle] = useState('');
  const [selectedFamiliar, setSelectedFamiliar] = useState<string>(ANTECEDENTES_FAMILIARES_OPCIONES[0]);
  const [familiarDetalle, setFamiliarDetalle] = useState('');

  const medEntries = useMemo(() => parseEntries(hist.medicamentosActuales || ''), [hist.medicamentosActuales]);
  const famEntries = useMemo(() => parseEntries(hist.antecedentesFamiliares || ''), [hist.antecedentesFamiliares]);

  // Alerta médica destacada (solo lectura — derivada automáticamente de Antecedentes Patológicos)
  const {
    hasCancer: alertaCancer,
    hasDiabetes: alertaDiabetes,
    hasHipertension: alertaHipertension,
    hasOtro: alertaOtro,
    hasAny: hasActiveMedicalAlert,
    alertaMedicaTexto,
  } = useMemo(
    () => deriveMedicalAlertsFromPathological(hist.antecedentesMedicos),
    [hist.antecedentesMedicos]
  );

  const selectedMedActualClasif = useMemo(
    () => medClassOptions.find((c) => c.id === selectedMedClasifId) || null,
    [medClassOptions, selectedMedClasifId]
  );

  const medsActualesFiltered = useMemo(() => {
    if (!selectedMedClasifId) return [];
    return medicamentos.filter((m) => m.activo !== false && m.clasificacionId === selectedMedClasifId);
  }, [medicamentos, selectedMedClasifId]);

  // --- Allergy quick form ---
  const [alergiaTipo, setAlergiaTipo] = useState('medicamento');
  const [alergiaMedClasifId, setAlergiaMedClasifId] = useState('');
  const [alergiaMedicamentoId, setAlergiaMedicamentoId] = useState('');
  const [alergiaSustancia, setAlergiaSustancia] = useState('');
  const [alergiaSeveridad, setAlergiaSeveridad] = useState('moderada');
  const [alergiaReaccion, setAlergiaReaccion] = useState('');

  const selectedAlergiaClasif = useMemo(
    () => medClassOptions.find((c) => c.id === alergiaMedClasifId) || null,
    [medClassOptions, alergiaMedClasifId]
  );

  const alergiaMedsFiltered = useMemo(() => {
    if (!alergiaMedClasifId) return [];
    return medicamentos.filter((m) => m.activo !== false && m.clasificacionId === alergiaMedClasifId);
  }, [medicamentos, alergiaMedClasifId]);

  useEffect(() => {
    setDemo({
      nombre: paciente.nombre || '',
      apellidos: paciente.apellidos || '',
      fechaNacimiento: paciente.fechaNacimiento || '',
      sexo: paciente.sexo || 'no_especificado',
      documentoIdentidad: paciente.documentoIdentidad || '',
      telefonoPrincipal: paciente.telefonoPrincipal || '',
      telefonoSecundario: paciente.telefonoSecundario || '',
      email: paciente.email || '',
      direccion: paciente.direccion || '',
      ciudad: paciente.ciudad || '',
      codigoPostal: paciente.codigoPostal || '',
      ocupacion: paciente.ocupacion || '',
      grupoSanguineo: paciente.grupoSanguineo || '',
      contactoEmergenciaNombre: paciente.contactoEmergenciaNombre || '',
      contactoEmergenciaRelacion: paciente.contactoEmergenciaRelacion || '',
      contactoEmergenciaTelefono: paciente.contactoEmergenciaTelefono || '',
      aseguradora: paciente.aseguradora || '',
      numeroPoliza: paciente.numeroPoliza || '',
      notasAdministrativas: paciente.notasAdministrativas || '',
    });
  }, [paciente]);

  useEffect(() => {
    setHist({
      motivoConsultaInicial: historialClinico?.motivoConsultaInicial || '',
      antecedentesMedicos: historialClinico?.antecedentesMedicos || '',
      antecedentesFamiliares: historialClinico?.antecedentesFamiliares || '',
      antecedentesOdontologicos: historialClinico?.antecedentesOdontologicos || '',
      primeraVezOdontologia: Boolean(historialClinico?.primeraVezOdontologia),
      medicamentosActuales: historialClinico?.medicamentosActuales || '',
      atencionUrgencia: historialClinico?.atencionUrgencia || false,
      sintomaUrgencia: historialClinico?.sintomaUrgencia || 'Dolor',
      alertaMedica: historialClinico?.alertaMedica || '',
      observacionesGenerales: historialClinico?.observacionesGenerales || '',
      ultimaVisitaDental: historialClinico?.ultimaVisitaDental || '',
      esDiabetico: historialClinico?.esDiabetico || false,
      detalleAtencionDiabetes: historialClinico?.detalleAtencionDiabetes || '',
      enAtencionCancer: historialClinico?.enAtencionCancer || false,
      detalleAtencionCancer: historialClinico?.detalleAtencionCancer || '',
      esHipertenso: historialClinico?.esHipertenso || false,
      tieneCardiopatia: historialClinico?.tieneCardiopatia || false,
      tieneProblemasCoagulacion: historialClinico?.tieneProblemasCoagulacion || false,
      estaEmbarazada: historialClinico?.estaEmbarazada || false,
      habitosPersonales: buildDefaultHabitosPersonales(historialClinico),
      habitosBucales: buildDefaultHabitosBucales(historialClinico),
      signosVitalesIniciales: buildDefaultSignosVitales(historialClinico),
    });
  }, [historialClinico, paciente.id]);

  function handleAddMedicamentoActual() {
    if (!canEditClinical) return;
    if (!selectedMedClasifId) {
      onToast(
        isEs
          ? 'Selecciona primero la clasificación del medicamento.'
          : 'Please select a medication classification first.',
        true
      );
      return;
    }
    const foundMed = medsActualesFiltered.find((m) => m.id === selectedMedActualId);
    if (!foundMed) {
      onToast(
        isEs
          ? 'Selecciona un medicamento del catálogo.'
          : 'Please select a medication from the catalog.',
        true
      );
      return;
    }
    const baseLabel = selectedMedActualClasif
      ? `${foundMed.nombre} [${selectedMedActualClasif.nombre}]`
      : foundMed.nombre;
    const formatted = medDetalle.trim() ? `${baseLabel} (${medDetalle.trim()})` : baseLabel;
    if (medEntries.some((item) => item.toLowerCase() === formatted.toLowerCase())) {
      setSelectedMedActualId('');
      setMedDetalle('');
      return;
    }
    setHist((prev) => ({
      ...prev,
      medicamentosActuales: [...medEntries, formatted].join(', '),
    }));
    setSelectedMedActualId('');
    setMedDetalle('');
  }

  function handleRemoveMedicamentoActual(index: number) {
    if (!canEditClinical) return;
    setHist((prev) => ({
      ...prev,
      medicamentosActuales: medEntries.filter((_, idx) => idx !== index).join(', '),
    }));
  }

  function handleAddAntecedenteFamiliar() {
    if (!canEditClinical || !selectedFamiliar) return;
    const formatted = familiarDetalle.trim() ? `${selectedFamiliar} (${familiarDetalle.trim()})` : selectedFamiliar;
    if (famEntries.some((item) => item.toLowerCase() === formatted.toLowerCase())) {
      setFamiliarDetalle('');
      return;
    }
    setHist((prev) => ({
      ...prev,
      antecedentesFamiliares: [...famEntries, formatted].join(', '),
    }));
    setFamiliarDetalle('');
  }

  function handleRemoveAntecedenteFamiliar(index: number) {
    if (!canEditClinical) return;
    setHist((prev) => ({
      ...prev,
      antecedentesFamiliares: famEntries.filter((_, idx) => idx !== index).join(', '),
    }));
  }

  async function handleSaveDemographics(e: FormEvent) {
    e.preventDefault();
    setSavingDemo(true);
    try {
      await api.actualizarPaciente(paciente.id, {
        ...demo,
        grupoSanguineo: demo.grupoSanguineo || null,
      });
      await onRefresh();
      onToast(isEs ? 'Datos de prerregistro del paciente actualizados.' : 'Patient intake data updated.');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSavingDemo(false);
    }
  }

  async function handleSaveHistory(e: FormEvent) {
    e.preventDefault();
    setSavingHist(true);
    try {
      await api.actualizarHistorial(paciente.id, {
        motivoConsultaInicial: hist.motivoConsultaInicial || null,
        antecedentesMedicos: hist.antecedentesMedicos || null,
        antecedentesFamiliares: hist.antecedentesFamiliares || null,
        antecedentesOdontologicos: hist.primeraVezOdontologia ? null : hist.antecedentesOdontologicos || null,
        primeraVezOdontologia: hist.primeraVezOdontologia,
        medicamentosActuales: hist.medicamentosActuales || null,
        esDiabetico: alertaDiabetes,
        detalleAtencionDiabetes: alertaDiabetes ? hist.detalleAtencionDiabetes || null : null,
        enAtencionCancer: alertaCancer,
        detalleAtencionCancer: alertaCancer ? hist.detalleAtencionCancer || null : null,
        esHipertenso: alertaHipertension,
        tieneCardiopatia: hist.tieneCardiopatia,
        tieneProblemasCoagulacion: hist.tieneProblemasCoagulacion,
        estaEmbarazada: hist.estaEmbarazada,
        fuma: hist.habitosPersonales.fuma !== 'Nunca',
        consumeAlcohol: hist.habitosPersonales.consumeAlcohol !== 'Nunca',
        frecuenciaCepilladoDiario: mapBrushingLabelToCount(hist.habitosBucales.cepillado),
        usaHiloDental: hist.habitosBucales.usoHiloDental !== 'Nunca',
        ultimaVisitaDental: hist.ultimaVisitaDental || null,
        atencionUrgencia: hist.atencionUrgencia,
        sintomaUrgencia: hist.atencionUrgencia ? hist.sintomaUrgencia : null,
        alertaMedica: alertaMedicaTexto.trim() || null,
        observacionesGenerales: hist.observacionesGenerales || null,
        habitosPersonales: hist.habitosPersonales,
        habitosBucales: hist.habitosBucales,
        signosVitalesIniciales: hist.signosVitalesIniciales,
        actualizadoPor: defaultOdontologoId || null,
      });
      await onRefresh();
      onToast(isEs ? 'Ficha de anamnesis guardada.' : 'Anamnesis record saved.');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSavingHist(false);
    }
  }

  async function handleAddAllergy() {
    if (alergiaTipo === 'medicamento') {
      if (!alergiaMedClasifId) {
        onToast(
          isEs
            ? 'Selecciona primero la clasificación del medicamento.'
            : 'Please select the medication classification first.',
          true
        );
        return;
      }
      if (!alergiaMedicamentoId) {
        onToast(
          isEs
            ? 'Selecciona un medicamento registrado en el catálogo.'
            : 'Please select a medication from the catalog.',
          true
        );
        return;
      }
    } else if (!alergiaSustancia.trim()) {
      onToast(
        isEs ? 'Escribe el nombre de la alergia.' : 'Please enter the allergy name.',
        true
      );
      return;
    }

    try {
      await api.crearAlergia(paciente.id, {
        tipo: alergiaTipo,
        medicamentoId: alergiaTipo === 'medicamento' ? alergiaMedicamentoId : null,
        sustancia: alergiaTipo === 'medicamento' ? null : alergiaSustancia.trim(),
        reaccion: alergiaReaccion || null,
        severidad: alergiaSeveridad,
        registradoPor: defaultOdontologoId || null,
      });
      setAlergiaSustancia('');
      setAlergiaMedicamentoId('');
      setAlergiaMedClasifId('');
      setAlergiaReaccion('');
      await onRefresh();
      onToast(isEs ? 'Alergia registrada.' : 'Allergy recorded.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleDeleteAllergy(id: string) {
    try {
      await api.desactivarAlergia(id);
      await onRefresh();
      onToast(isEs ? 'Alergia desactivada.' : 'Allergy removed.');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // Completeness indicator for pre-registration
  const filledChecks = [
    Boolean(demo.telefonoPrincipal),
    Boolean(demo.email),
    Boolean(demo.direccion),
    Boolean(demo.contactoEmergenciaNombre && demo.contactoEmergenciaTelefono),
    Boolean(demo.grupoSanguineo),
    Boolean(hist.motivoConsultaInicial || hist.antecedentesMedicos),
  ];
  const completenessPct = Math.round((filledChecks.filter(Boolean).length / filledChecks.length) * 100);

  return (
    <div className="space-y-6">
      {/* Intake Completeness Banner */}
      <div className="p-4 rounded-2xl bg-obsidian/90 border border-cyanBrand/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-cyanBrand" />
            <h3 className="font-display font-bold text-sm text-white">
              {isEs ? 'Datos del Paciente' : 'Patient Data'}
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-cyanBrand/20 text-cyanBrand text-[11px] font-bold">
              {completenessPct}% {isEs ? 'completo' : 'complete'}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {isEs
              ? 'Completa o actualiza datos demográficos, contacto de emergencia, cuestionario médico inicial, hábitos y signos vitales antes de pasar al sillón.'
              : 'Complete or update demographics, emergency contact, initial medical questionnaire, habits, and vital signs before chairside care.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onStartConsultation}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs shadow-indigo-glow hover:opacity-95 cursor-pointer shrink-0"
        >
          <Stethoscope className="w-4 h-4" />
          <span>{isEs ? 'Pasar a Consulta →' : 'Start Consultation →'}</span>
        </button>
      </div>

      {/* 1. Datos Demográficos, Contacto de Emergencia y Seguro */}
      <form onSubmit={handleSaveDemographics} className="p-4 sm:p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
            {isEs ? '1. Datos Personales, Contacto y Seguro' : '1. Demographics, Contact & Insurance'}
          </h4>
          <button
            type="submit"
            disabled={savingDemo}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-bold text-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDemo ? (isEs ? 'Guardando...' : 'Saving...') : isEs ? 'Guardar Datos' : 'Save Profile'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {isEs ? 'Nombre(s)' : 'First Name'}
              <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={demo.nombre}
              onChange={(e) => setDemo({ ...demo, nombre: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {isEs ? 'Apellidos' : 'Last Name'}
              <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={demo.apellidos}
              onChange={(e) => setDemo({ ...demo, apellidos: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {isEs ? 'Fecha de Nacimiento' : 'DOB'}
              <RequiredMark />
            </label>
            <input
              type="date"
              required
              value={demo.fechaNacimiento}
              onChange={(e) => setDemo({ ...demo, fechaNacimiento: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Sexo' : 'Sex'}</label>
            <select
              value={demo.sexo}
              onChange={(e) => setDemo({ ...demo, sexo: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            >
              <option value="femenino">{isEs ? 'Femenino' : 'Female'}</option>
              <option value="masculino">{isEs ? 'Masculino' : 'Male'}</option>
              <option value="otro">{isEs ? 'Otro' : 'Other'}</option>
              <option value="no_especificado">{isEs ? 'No especificado' : 'Unspecified'}</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Grupo Sanguíneo' : 'Blood Type'}</label>
            <select
              value={demo.grupoSanguineo}
              onChange={(e) => setDemo({ ...demo, grupoSanguineo: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            >
              <option value="">{isEs ? 'Sin especificar' : 'Unspecified'}</option>
              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'CURP / ID Oficial' : 'National ID'}</label>
            <input
              type="text"
              value={demo.documentoIdentidad}
              onChange={(e) => setDemo({ ...demo, documentoIdentidad: e.target.value })}
              placeholder="Opcional"
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Ocupación' : 'Occupation'}</label>
            <input
              type="text"
              value={demo.ocupacion}
              onChange={(e) => setDemo({ ...demo, ocupacion: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {isEs ? 'Teléfono principal' : 'Primary Phone'}
              <RequiredMark />
            </label>
            <input
              type="tel"
              required
              value={demo.telefonoPrincipal}
              onChange={(e) => setDemo({ ...demo, telefonoPrincipal: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Teléfono secundario' : 'Secondary Phone'}</label>
            <input
              type="tel"
              value={demo.telefonoSecundario}
              onChange={(e) => setDemo({ ...demo, telefonoSecundario: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Email</label>
            <input
              type="email"
              value={demo.email}
              onChange={(e) => setDemo({ ...demo, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Dirección' : 'Address'}</label>
            <input
              type="text"
              value={demo.direccion}
              onChange={(e) => setDemo({ ...demo, direccion: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Ciudad' : 'City'}</label>
            <input
              type="text"
              value={demo.ciudad}
              onChange={(e) => setDemo({ ...demo, ciudad: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'C.P.' : 'ZIP'}</label>
            <input
              type="text"
              value={demo.codigoPostal}
              onChange={(e) => setDemo({ ...demo, codigoPostal: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-white/10">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {isEs ? 'Contacto de emergencia' : 'Emergency contact'}
            </label>
            <input
              type="text"
              value={demo.contactoEmergenciaNombre}
              onChange={(e) => setDemo({ ...demo, contactoEmergenciaNombre: e.target.value })}
              placeholder={isEs ? 'Nombre completo' : 'Full name'}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Parentesco' : 'Relationship'}</label>
            <input
              type="text"
              value={demo.contactoEmergenciaRelacion}
              onChange={(e) => setDemo({ ...demo, contactoEmergenciaRelacion: e.target.value })}
              placeholder={isEs ? 'Ej. Esposo(a), Madre' : 'e.g. Spouse'}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Teléfono emergencia' : 'Emergency phone'}</label>
            <input
              type="tel"
              value={demo.contactoEmergenciaTelefono}
              onChange={(e) => setDemo({ ...demo, contactoEmergenciaTelefono: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Aseguradora' : 'Insurance'}</label>
            <AseguradoraCombobox
              aseguradoras={aseguradoras}
              value={demo.aseguradora}
              onChange={(val) => setDemo({ ...demo, aseguradora: val })}
              lang={lang}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Número de póliza' : 'Policy number'}</label>
            <input
              type="text"
              value={demo.numeroPoliza}
              onChange={(e) => setDemo({ ...demo, numeroPoliza: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Notas administrativas' : 'Admin notes'}</label>
            <input
              type="text"
              value={demo.notasAdministrativas}
              onChange={(e) => setDemo({ ...demo, notasAdministrativas: e.target.value })}
              placeholder={isEs ? 'Facturación, horarios preferidos...' : 'Billing, preferences...'}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
        </div>
      </form>

      {/* 2. Cuestionario Médico Inicial (Anamnesis) & Alergias */}
      <div className="p-4 sm:p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
            <HeartPulse className="w-4 h-4" />
            {isEs ? '2. Cuestionario Médico Inicial (Anamnesis) y Alergias' : '2. Initial Medical Questionnaire & Allergies'}
          </h4>
        </div>

        <form onSubmit={handleSaveHistory} className="space-y-4">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {isEs ? 'Motivo de consulta inicial' : 'Initial chief complaint'}
            </label>
            <input
              type="text"
              disabled={!canEditClinical}
              value={hist.motivoConsultaInicial}
              onChange={(e) => setHist({ ...hist, motivoConsultaInicial: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
            />
          </div>

          {/* Atención de Urgencia seleccionable + Síntoma */}
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Siren className="w-4 h-4" />
                {isEs ? 'Atención de Urgencia' : 'Urgent Care'}
              </p>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEditClinical}
                  checked={hist.atencionUrgencia}
                  onChange={(e) => setHist({ ...hist, atencionUrgencia: e.target.checked })}
                  className="accent-amber-500 w-4 h-4"
                />
                <span>{isEs ? 'Requiere atención de urgencia' : 'Requires urgent care'}</span>
              </label>
            </div>
            {hist.atencionUrgencia && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-amber-200 mb-1">
                    {isEs ? 'Síntoma' : 'Symptom'}
                  </label>
                  <select
                    disabled={!canEditClinical}
                    value={hist.sintomaUrgencia || 'Dolor'}
                    onChange={(e) => setHist({ ...hist, sintomaUrgencia: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-amber-400/40 text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
                  >
                    <option value="Dolor">{isEs ? 'Dolor' : 'Pain'}</option>
                    <option value="Molestia">{isEs ? 'Molestia' : 'Discomfort'}</option>
                    <option value="Asintomático">{isEs ? 'Asintomático' : 'Asymptomatic'}</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Antecedentes Patológicos (Catálogo configurable — activa Alerta Médica automáticamente) */}
          <AntecedentesPatologicosSelector
            catalogo={antecedentesPatologicos}
            value={hist.antecedentesMedicos}
            onChange={(val) => setHist({ ...hist, antecedentesMedicos: val })}
            lang={lang}
            disabled={!canEditClinical}
          />

          {/* Alerta médica destacada (deshabilitada / solo lectura — se activa desde Antecedentes Patológicos) */}
          <fieldset
            disabled
            aria-label={isEs ? 'Alerta Médica (solo lectura)' : 'Medical Alert (read-only)'}
            className={`p-4 rounded-2xl border space-y-3 transition-all select-none ${
              hasActiveMedicalAlert
                ? 'bg-rose-500/10 border-rose-400/60 shadow-[0_0_20px_rgba(244,63,94,0.12)]'
                : 'bg-obsidian/50 border-white/10 opacity-75'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                {isEs ? 'Alerta Médica' : 'Medical Alert'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/5 border border-white/10 text-slate-400">
                  <Lock className="w-2.5 h-2.5" />
                  {isEs ? 'Automática · Solo lectura' : 'Automatic · Read-only'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    hasActiveMedicalAlert
                      ? 'bg-rose-500/25 border border-rose-400/60 text-rose-100'
                      : 'bg-white/5 border border-white/10 text-slate-400'
                  }`}
                >
                  {hasActiveMedicalAlert
                    ? isEs
                      ? 'Activa'
                      : 'Active'
                    : isEs
                      ? 'Inactiva'
                      : 'Inactive'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ['cancer', alertaCancer, isEs ? 'Cáncer' : 'Cancer'],
                  ['diabetes', alertaDiabetes, 'Diabetes'],
                  ['hipertension', alertaHipertension, isEs ? 'Hipertensión' : 'Hypertension'],
                  ['otro', alertaOtro, isEs ? 'Otro' : 'Other'],
                ] as const
              ).map(([flag, checked, label]) => (
                <label
                  key={flag}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-not-allowed transition-all ${
                    checked
                      ? 'bg-rose-500/20 border-rose-400/60 text-rose-100'
                      : 'bg-card/60 border-white/10 text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled
                    readOnly
                    className="accent-rose-500 pointer-events-none"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {isEs
                  ? 'Se activa automáticamente al agregar Cáncer, Diabetes, Hipertensión u Otro en Antecedentes Patológicos.'
                  : 'Automatically activated when adding Cancer, Diabetes, Hypertension or Other in Pathological History.'}
              </label>
              <textarea
                rows={2}
                disabled
                readOnly
                value={alertaMedicaTexto}
                placeholder={isEs ? 'Sin alertas médicas activas...' : 'No active medical alerts...'}
                className="w-full px-3.5 py-2 rounded-xl bg-card/50 border border-white/10 text-slate-300 text-xs sm:text-sm cursor-not-allowed resize-none disabled:opacity-80"
              />
            </div>

            {((alertaCancer && hist.detalleAtencionCancer) || (alertaDiabetes && hist.detalleAtencionDiabetes)) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {alertaCancer && hist.detalleAtencionCancer && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-rose-200">
                      {isEs ? 'Detalle de atención por Cáncer' : 'Cancer care details'}
                    </label>
                    <textarea
                      rows={2}
                      disabled
                      readOnly
                      value={hist.detalleAtencionCancer}
                      className="w-full px-3 py-2 rounded-xl bg-card/50 border border-rose-400/25 text-slate-300 text-xs cursor-not-allowed resize-none"
                    />
                  </div>
                )}

                {alertaDiabetes && hist.detalleAtencionDiabetes && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-amber-200">
                      {isEs ? 'Detalle de atención por Diabetes' : 'Diabetes care details'}
                    </label>
                    <textarea
                      rows={2}
                      disabled
                      readOnly
                      value={hist.detalleAtencionDiabetes}
                      className="w-full px-3 py-2 rounded-xl bg-card/50 border border-amber-400/25 text-slate-300 text-xs cursor-not-allowed resize-none"
                    />
                  </div>
                )}
              </div>
            )}
          </fieldset>

          {/* Alergias registradas */}
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-400/30 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              {isEs ? 'Alergias registradas' : 'Recorded Allergies'}
            </p>
            {alergias.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {alergias.map((a) => (
                  <div
                    key={a.id}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-100"
                  >
                    <span>
                      <strong>{a.sustancia}</strong> · {a.tipo} ({a.severidad})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteAllergy(a.id)}
                      className="text-rose-300 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <span className="inline-block px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-200">
                NO REFIERE
              </span>
            )}
            <div
              className={`grid grid-cols-1 gap-2 items-end ${
                alergiaTipo === 'medicamento'
                  ? 'sm:grid-cols-2 lg:grid-cols-12'
                  : 'sm:grid-cols-2 lg:grid-cols-12'
              }`}
            >
              {/* 1. Tipo de Alergia */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-semibold text-rose-200/80 mb-1">
                  {isEs ? 'Tipo de alergia' : 'Allergy type'}
                </label>
                <select
                  value={alergiaTipo}
                  onChange={(e) => {
                    setAlergiaTipo(e.target.value);
                    setAlergiaMedClasifId('');
                    setAlergiaMedicamentoId('');
                    setAlergiaSustancia('');
                  }}
                  aria-label={isEs ? 'Tipo de alergia' : 'Allergy type'}
                  className="w-full px-2.5 py-2 rounded-xl bg-card border border-white/15 text-white text-xs font-semibold"
                >
                  <option value="medicamento">{isEs ? 'Medicamento' : 'Drug'}</option>
                  <option value="anestesia">{isEs ? 'Anestesia' : 'Anesthesia'}</option>
                  <option value="latex">{isEs ? 'Látex' : 'Latex'}</option>
                  <option value="material_dental">{isEs ? 'Material dental' : 'Dental material'}</option>
                  <option value="otro">{isEs ? 'Otro' : 'Other'}</option>
                </select>
              </div>

              {/* 2. Si es Medicamento -> Clasificación + Medicamento (estricto del catálogo, habilitado tras seleccionar clasificación) */}
              {alergiaTipo === 'medicamento' ? (
                <>
                  <div className="lg:col-span-3">
                    <label className="block text-[10px] font-semibold text-rose-200/80 mb-1">
                      {isEs ? 'Clasificación de medicamentos' : 'Medication class'}
                    </label>
                    <select
                      value={alergiaMedClasifId}
                      onChange={(e) => {
                        setAlergiaMedClasifId(e.target.value);
                        setAlergiaMedicamentoId('');
                      }}
                      aria-label={isEs ? 'Clasificación de medicamentos' : 'Medication classification'}
                      className="w-full px-2.5 py-2 rounded-xl bg-card border border-cyanBrand/40 text-white text-xs font-semibold"
                    >
                      <option value="">
                        {isEs ? 'Seleccionar clasificación...' : 'Select classification...'}
                      </option>
                      {medClassOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nombre} ({item.codigo})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-3">
                    <label className="block text-[10px] font-semibold text-rose-200/80 mb-1">
                      {isEs ? 'Medicamento del catálogo (buscar / seleccionar)' : 'Catalog medication (search / select)'}
                    </label>
                    <MedicamentoCombobox
                      medicamentos={alergiaMedsFiltered}
                      selectedId={alergiaMedicamentoId}
                      onSelect={(med) => setAlergiaMedicamentoId(med?.id || '')}
                      onEnter={handleAddAllergy}
                      lang={lang}
                      disabled={!alergiaMedClasifId}
                      clasificacionNombre={selectedAlergiaClasif?.nombre}
                    />
                  </div>
                </>
              ) : (
                /* 2b. Otro tipo de alergia -> Campo de texto Nombre */
                <div className="lg:col-span-6">
                  <label className="block text-[10px] font-semibold text-rose-200/80 mb-1">
                    {isEs ? 'Nombre de la alergia / sustancia' : 'Allergy / substance name'}
                  </label>
                  <input
                    type="text"
                    value={alergiaSustancia}
                    onChange={(e) => setAlergiaSustancia(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAllergy();
                      }
                    }}
                    placeholder={isEs ? '+ Nombre de la alergia (ej. Lidocaína, Látex)' : '+ Allergy name'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
              )}

              {/* 3. Grado (Severidad) */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-semibold text-rose-200/80 mb-1">
                  {isEs ? 'Grado' : 'Severity'}
                </label>
                <select
                  value={alergiaSeveridad}
                  onChange={(e) => setAlergiaSeveridad(e.target.value)}
                  aria-label={isEs ? 'Grado de alergia' : 'Allergy severity'}
                  className="w-full px-2.5 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                >
                  <option value="leve">{isEs ? 'Leve' : 'Mild'}</option>
                  <option value="moderada">{isEs ? 'Moderada' : 'Moderate'}</option>
                  <option value="severa">{isEs ? 'Severa' : 'Severe'}</option>
                </select>
              </div>

              {/* 4. Botón Agregar */}
              <div className="lg:col-span-2">
                <button
                  type="button"
                  onClick={handleAddAllergy}
                  className="w-full px-3 py-2 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/40 text-rose-100 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  + {isEs ? 'Alergia' : 'Allergy'}
                </button>
              </div>
            </div>
          </div>

          {/* Signos Vitales */}
          <div className="p-4 rounded-2xl bg-obsidian/70 border border-white/15 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              {isEs ? 'Signos Vitales' : 'Vital Signs'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Peso' : 'Weight'}</label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.signosVitalesIniciales.peso}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      signosVitalesIniciales: { ...hist.signosVitalesIniciales, peso: e.target.value },
                    })
                  }
                  placeholder="Ej. 70 kg"
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Talla' : 'Height'}</label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.signosVitalesIniciales.talla}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      signosVitalesIniciales: { ...hist.signosVitalesIniciales, talla: e.target.value },
                    })
                  }
                  placeholder="Ej. 1.70 m"
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Presión' : 'Blood Pressure'}</label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.signosVitalesIniciales.presion}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      signosVitalesIniciales: { ...hist.signosVitalesIniciales, presion: e.target.value },
                    })
                  }
                  placeholder="120/80 mmHg"
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Saturación de Oxígeno' : 'SpO₂'}
                </label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.signosVitalesIniciales.saturacionOxigeno}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      signosVitalesIniciales: {
                        ...hist.signosVitalesIniciales,
                        saturacionOxigeno: e.target.value,
                      },
                    })
                  }
                  placeholder="98 %"
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Frecuencia Cardíaca' : 'Heart Rate'}
                </label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.signosVitalesIniciales.frecuenciaCardiaca}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      signosVitalesIniciales: {
                        ...hist.signosVitalesIniciales,
                        frecuenciaCardiaca: e.target.value,
                      },
                    })
                  }
                  placeholder="72 lpm"
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Frecuencia Respiratoria' : 'Respiratory Rate'}
                </label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.signosVitalesIniciales.frecuenciaRespiratoria}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      signosVitalesIniciales: {
                        ...hist.signosVitalesIniciales,
                        frecuenciaRespiratoria: e.target.value,
                      },
                    })
                  }
                  placeholder="16 rpm"
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Antecedentes Odontológicos (con opción Primera Vez) */}
          <div className="p-3.5 rounded-2xl bg-obsidian/70 border border-white/15 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5" />
                {isEs ? 'Antecedentes Odontológicos' : 'Dental History'}
              </p>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEditClinical}
                  checked={hist.primeraVezOdontologia}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      primeraVezOdontologia: e.target.checked,
                      antecedentesOdontologicos: e.target.checked ? '' : hist.antecedentesOdontologicos,
                    })
                  }
                  className="accent-cyanBrand w-4 h-4"
                />
                <span>{isEs ? 'Primera vez (no se registra ninguno)' : 'First dental visit (none recorded)'}</span>
              </label>
            </div>
            {hist.primeraVezOdontologia ? (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-semibold text-emerald-200">
                {isEs
                  ? 'Primera vez en atención odontológica — No se registra ningún antecedente odontológico.'
                  : 'First dental visit — No prior dental history recorded.'}
              </div>
            ) : (
              <textarea
                rows={2}
                disabled={!canEditClinical}
                value={hist.antecedentesOdontologicos}
                onChange={(e) => setHist({ ...hist, antecedentesOdontologicos: e.target.value })}
                placeholder={
                  isEs
                    ? 'Ortodoncia, endodoncias, extracciones, cirugías previas...'
                    : 'Orthodontics, root canals, extractions, prior surgeries...'
                }
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
              />
            )}
          </div>

          {/* Medicamentos Actuales — Seleccionable por Clasificación General (Catálogo) */}
          <div className="p-3.5 rounded-2xl bg-obsidian/70 border border-white/15 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
              <Pill className="w-3.5 h-3.5" />
              {isEs ? 'Medicamentos Actuales · Clasificación General' : 'Current Medications · General Class'}
            </p>

            {medEntries.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {medEntries.map((entry, idx) => (
                  <div
                    key={`${entry}-${idx}`}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-cyanBrand/15 border border-cyanBrand/35 text-xs text-white font-semibold"
                  >
                    <span>{entry}</span>
                    {canEditClinical && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMedicamentoActual(idx)}
                        title={isEs ? 'Quitar medicamento' : 'Remove medication'}
                        className="text-slate-300 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <span className="inline-block px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-200">
                NO REFIERE
              </span>
            )}

            {canEditClinical && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 items-end">
                <div className="lg:col-span-3">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isEs ? 'Clasificación' : 'Classification'}
                  </label>
                  <select
                    value={selectedMedClasifId}
                    onChange={(e) => {
                      setSelectedMedClasifId(e.target.value);
                      setSelectedMedActualId('');
                    }}
                    aria-label={isEs ? 'Clasificación general de medicamento' : 'Medication general class'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-cyanBrand/40 text-white text-xs font-semibold"
                  >
                    <option value="">
                      {isEs ? 'Seleccionar clasificación...' : 'Select classification...'}
                    </option>
                    {medClassOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre} ({item.codigo})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-4">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isEs ? 'Medicamento del catálogo' : 'Catalog medication'}
                  </label>
                  <MedicamentoCombobox
                    medicamentos={medsActualesFiltered}
                    selectedId={selectedMedActualId}
                    onSelect={(med) => setSelectedMedActualId(med?.id || '')}
                    onEnter={handleAddMedicamentoActual}
                    lang={lang}
                    disabled={!selectedMedClasifId}
                    clasificacionNombre={selectedMedActualClasif?.nombre}
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {isEs ? 'Dosis / nota (opcional)' : 'Dose / note (optional)'}
                  </label>
                  <input
                    type="text"
                    value={medDetalle}
                    onChange={(e) => setMedDetalle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddMedicamentoActual();
                      }
                    }}
                    placeholder={isEs ? 'Ej. 1 tableta c/12h' : 'e.g. 1 tab q12h'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddMedicamentoActual}
                  className="lg:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/45 text-cyanBrand font-bold text-xs cursor-pointer h-[36px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Agregar' : 'Add'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Antecedentes Familiares Relevantes — Seleccionable (Abuelos, Papás, Hijos) */}
          <div className="p-3.5 rounded-2xl bg-obsidian/70 border border-white/15 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              {isEs ? 'Antecedentes Familiares Relevantes' : 'Relevant Family History'}
            </p>

            {famEntries.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {famEntries.map((entry, idx) => (
                  <div
                    key={`${entry}-${idx}`}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-cyanBrand/15 border border-cyanBrand/35 text-xs text-white font-semibold"
                  >
                    <span>{entry}</span>
                    {canEditClinical && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAntecedenteFamiliar(idx)}
                        title={isEs ? 'Quitar antecedente familiar' : 'Remove family history'}
                        className="text-slate-300 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <span className="inline-block px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-200">
                NO REFIERE
              </span>
            )}

            {canEditClinical && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 items-end">
                <div className="lg:col-span-5">
                  <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                    {isEs ? 'Parentesco familiar' : 'Family member'}
                  </label>
                  <select
                    value={selectedFamiliar}
                    onChange={(e) => setSelectedFamiliar(e.target.value)}
                    aria-label={isEs ? 'Parentesco familiar' : 'Family member'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm font-semibold"
                  >
                    {ANTECEDENTES_FAMILIARES_OPCIONES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-5">
                  <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                    {isEs ? 'Padecimiento (opcional)' : 'Condition (optional)'}
                  </label>
                  <input
                    type="text"
                    value={familiarDetalle}
                    onChange={(e) => setFamiliarDetalle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAntecedenteFamiliar();
                      }
                    }}
                    placeholder={isEs ? 'Ej. Diabetes, Hipertensión...' : 'e.g. Diabetes, Hypertension...'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddAntecedenteFamiliar}
                  className="sm:col-span-2 lg:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/45 text-cyanBrand font-bold text-xs cursor-pointer h-[38px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Agregar' : 'Add'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Hábitos Personales */}
          <div className="p-4 rounded-2xl bg-obsidian/70 border border-white/15 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5" />
              {isEs ? 'Hábitos Personales' : 'Personal Habits'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Fuma' : 'Smoking'}</label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosPersonales.fuma}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosPersonales: { ...hist.habitosPersonales, fuma: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_FRECUENCIA.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Consume alcohol' : 'Alcohol consumption'}
                </label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosPersonales.consumeAlcohol}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosPersonales: { ...hist.habitosPersonales, consumeAlcohol: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_FRECUENCIA.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Drogas' : 'Drugs'}</label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosPersonales.drogas}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosPersonales: { ...hist.habitosPersonales, drogas: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_FRECUENCIA.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Sueño' : 'Sleep'}</label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosPersonales.sueno}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosPersonales: { ...hist.habitosPersonales, sueno: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_CALIDAD.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Alimentación' : 'Nutrition'}</label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosPersonales.alimentacion}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosPersonales: { ...hist.habitosPersonales, alimentacion: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_CALIDAD.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Manías' : 'Mannerisms / Habits'}</label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.habitosPersonales.manias}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosPersonales: { ...hist.habitosPersonales, manias: e.target.value },
                    })
                  }
                  placeholder={isEs ? 'Especificar (ej. bruxismo, onicofagia...)' : 'Specify...'}
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Hábitos Bucales */}
          <div className="p-4 rounded-2xl bg-obsidian/70 border border-white/15 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
              <Smile className="w-3.5 h-3.5" />
              {isEs ? 'Hábitos Bucales' : 'Oral Hygiene Habits'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Cepillado' : 'Brushing'}</label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosBucales.cepillado}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosBucales: { ...hist.habitosBucales, cepillado: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_CEPILLADO.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Uso de hilo dental' : 'Dental floss'}
                </label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosBucales.usoHiloDental}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosBucales: { ...hist.habitosBucales, usoHiloDental: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_FRECUENCIA.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Enjuague bucal' : 'Mouthwash'}
                </label>
                <select
                  disabled={!canEditClinical}
                  value={hist.habitosBucales.enjuagueBucal}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosBucales: { ...hist.habitosBucales, enjuagueBucal: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                >
                  {ESCALA_FRECUENCIA.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  {isEs ? 'Otro hábito' : 'Other oral habit'}
                </label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.habitosBucales.otroHabito}
                  onChange={(e) =>
                    setHist({
                      ...hist,
                      habitosBucales: { ...hist.habitosBucales, otroHabito: e.target.value },
                    })
                  }
                  placeholder={isEs ? 'Especificar (ej. irrigador, guarda...)' : 'Specify...'}
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {canEditClinical && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingHist}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-bold text-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingHist ? (isEs ? 'Guardando...' : 'Saving...') : isEs ? 'Guardar Anamnesis' : 'Save Anamnesis'}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
