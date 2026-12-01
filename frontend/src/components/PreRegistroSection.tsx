import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  HeartPulse,
  MessageCircle,
  RefreshCw,
  Save,
  ShieldAlert,
  Siren,
  Stethoscope,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type {
  CatalogoAntecedentePatologico,
  CatalogoAseguradora,
  CatalogoConsultorio,
  ExpedienteCompleto,
  Personal,
  UserProfile,
} from '../types/clinic';
import { AntecedentesPatologicosSelector } from './AntecedentesPatologicosSelector';
import { AseguradoraCombobox } from './AseguradoraCombobox';

interface Props {
  expediente: ExpedienteCompleto;
  personal: Personal[];
  consultorios: CatalogoConsultorio[];
  aseguradoras: CatalogoAseguradora[];
  antecedentesPatologicos: CatalogoAntecedentePatologico[];
  currentUser: UserProfile;
  lang: Lang;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onStartConsultation: () => void;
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

export function PreRegistroSection({
  expediente,
  personal,
  consultorios,
  aseguradoras,
  antecedentesPatologicos,
  currentUser,
  lang,
  onRefresh,
  onToast,
  onStartConsultation,
}: Props) {
  const isEs = lang === 'es';
  const { paciente, historialClinico, alergias, citas } = expediente;

  const canEditClinical =
    currentUser.rol === 'odontologo' ||
    currentUser.rol === 'especialista' ||
    currentUser.rol === 'administrador';

  const odontologos = personal.filter((p) => p.rol === 'odontologo' || p.rol === 'especialista');
  const loggedInDentist = odontologos.find((o) => o.id === currentUser.personalId);
  const defaultOdontologoId = loggedInDentist?.id || odontologos[0]?.id || personal[0]?.id || '';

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
  const [alertaOtro, setAlertaOtro] = useState<boolean>(Boolean(historialClinico?.alertaMedica));
  const [hist, setHist] = useState({
    motivoConsultaInicial: historialClinico?.motivoConsultaInicial || '',
    antecedentesMedicos: historialClinico?.antecedentesMedicos || '',
    antecedentesFamiliares: historialClinico?.antecedentesFamiliares || '',
    antecedentesOdontologicos: historialClinico?.antecedentesOdontologicos || '',
    medicamentosActuales: historialClinico?.medicamentosActuales || '',
    atencionUrgencia: historialClinico?.atencionUrgencia || false,
    sintomaUrgencia: historialClinico?.sintomaUrgencia || 'Dolor',
    alertaMedica: historialClinico?.alertaMedica || '',
    observacionesGenerales: historialClinico?.observacionesGenerales || '',
    frecuenciaCepilladoDiario: historialClinico?.frecuenciaCepilladoDiario ?? 2,
    ultimaVisitaDental: historialClinico?.ultimaVisitaDental || '',
    esDiabetico: historialClinico?.esDiabetico || false,
    detalleAtencionDiabetes: historialClinico?.detalleAtencionDiabetes || '',
    enAtencionCancer: historialClinico?.enAtencionCancer || false,
    detalleAtencionCancer: historialClinico?.detalleAtencionCancer || '',
    esHipertenso: historialClinico?.esHipertenso || false,
    tieneCardiopatia: historialClinico?.tieneCardiopatia || false,
    tieneProblemasCoagulacion: historialClinico?.tieneProblemasCoagulacion || false,
    estaEmbarazada: historialClinico?.estaEmbarazada || false,
    fuma: historialClinico?.fuma || false,
    consumeAlcohol: historialClinico?.consumeAlcohol || false,
    usaHiloDental: historialClinico?.usaHiloDental || false,
  });

  // --- Allergy quick form ---
  const [alergiaSustancia, setAlergiaSustancia] = useState('');
  const [alergiaTipo, setAlergiaTipo] = useState('medicamento');
  const [alergiaSeveridad, setAlergiaSeveridad] = useState('moderada');
  const [alergiaReaccion, setAlergiaReaccion] = useState('');

  // --- Appointment scheduling ---
  const [apptOdonId, setApptOdonId] = useState(defaultOdontologoId);
  const [apptInicio, setApptInicio] = useState('');
  const [apptDuracionMin, setApptDuracionMin] = useState(45);
  const [apptMotivo, setApptMotivo] = useState('');
  const [apptSala, setApptSala] = useState(consultorios[0]?.nombre || 'Sillón 1');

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
    setAlertaOtro(Boolean(historialClinico?.alertaMedica));
    setHist({
      motivoConsultaInicial: historialClinico?.motivoConsultaInicial || '',
      antecedentesMedicos: historialClinico?.antecedentesMedicos || '',
      antecedentesFamiliares: historialClinico?.antecedentesFamiliares || '',
      antecedentesOdontologicos: historialClinico?.antecedentesOdontologicos || '',
      medicamentosActuales: historialClinico?.medicamentosActuales || '',
      atencionUrgencia: historialClinico?.atencionUrgencia || false,
      sintomaUrgencia: historialClinico?.sintomaUrgencia || 'Dolor',
      alertaMedica: historialClinico?.alertaMedica || '',
      observacionesGenerales: historialClinico?.observacionesGenerales || '',
      frecuenciaCepilladoDiario: historialClinico?.frecuenciaCepilladoDiario ?? 2,
      ultimaVisitaDental: historialClinico?.ultimaVisitaDental || '',
      esDiabetico: historialClinico?.esDiabetico || false,
      detalleAtencionDiabetes: historialClinico?.detalleAtencionDiabetes || '',
      enAtencionCancer: historialClinico?.enAtencionCancer || false,
      detalleAtencionCancer: historialClinico?.detalleAtencionCancer || '',
      esHipertenso: historialClinico?.esHipertenso || false,
      tieneCardiopatia: historialClinico?.tieneCardiopatia || false,
      tieneProblemasCoagulacion: historialClinico?.tieneProblemasCoagulacion || false,
      estaEmbarazada: historialClinico?.estaEmbarazada || false,
      fuma: historialClinico?.fuma || false,
      consumeAlcohol: historialClinico?.consumeAlcohol || false,
      usaHiloDental: historialClinico?.usaHiloDental || false,
    });
  }, [historialClinico, paciente.id]);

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
        ...hist,
        sintomaUrgencia: hist.atencionUrgencia ? hist.sintomaUrgencia : null,
        alertaMedica: alertaOtro && hist.alertaMedica.trim() ? hist.alertaMedica.trim() : null,
        ultimaVisitaDental: hist.ultimaVisitaDental || null,
        frecuenciaCepilladoDiario: Number(hist.frecuenciaCepilladoDiario) || null,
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

  async function handleAddAllergy(e: FormEvent) {
    e.preventDefault();
    if (!alergiaSustancia.trim()) return;
    try {
      await api.crearAlergia(paciente.id, {
        tipo: alergiaTipo,
        sustancia: alergiaSustancia,
        reaccion: alergiaReaccion || null,
        severidad: alergiaSeveridad,
        registradoPor: defaultOdontologoId || null,
      });
      setAlergiaSustancia('');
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

  async function handleAddAppointment(e: FormEvent) {
    e.preventDefault();
    try {
      const start = new Date(apptInicio);
      const end = new Date(start.getTime() + apptDuracionMin * 60000);
      const created = await api.crearCita({
        pacienteId: paciente.id,
        odontologoId: apptOdonId || defaultOdontologoId,
        fechaHoraInicio: start.toISOString(),
        fechaHoraFin: end.toISOString(),
        motivo: apptMotivo,
        consultorioSala: apptSala || consultorios[0]?.nombre || 'Sillón 1',
        esPrimeraVez: citas.length === 0,
      });
      setApptMotivo('');
      await onRefresh();
      if (created.googleSyncStatus === 'sincronizada') {
        onToast(isEs ? 'Cita agendada y sincronizada con Google Calendar.' : 'Appointment scheduled & synced.');
      } else if (created.googleSyncStatus === 'error') {
        onToast(`Cita agendada, error Google Calendar: ${created.googleSyncError || ''}`, true);
      } else {
        onToast(isEs ? 'Cita agendada correctamente.' : 'Appointment scheduled.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  async function handleUpdateAppointmentState(citaId: string, estado: string) {
    try {
      await api.actualizarEstadoCita(citaId, estado);
      await onRefresh();
      onToast(isEs ? `Cita marcada como "${estado}".` : `Appointment marked "${estado}".`);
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
              ? 'Completa o actualiza datos demográficos, contacto de emergencia, cuestionario médico inicial y citas antes de pasar al sillón.'
              : 'Complete or update demographics, emergency contact, initial medical questionnaire, and appointments before chairside care.'}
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
      <form onSubmit={handleSaveDemographics} className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
            {isEs ? '1. Datos Personales, Contacto y Seguro' : '1. Demographics, Contact & Insurance'}
          </h4>
          <button
            type="submit"
            disabled={savingDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-bold text-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDemo ? (isEs ? 'Guardando...' : 'Saving...') : isEs ? 'Guardar Datos' : 'Save Profile'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Nombre(s) *' : 'First Name *'}</label>
            <input
              type="text"
              required
              value={demo.nombre}
              onChange={(e) => setDemo({ ...demo, nombre: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Apellidos *' : 'Last Name *'}</label>
            <input
              type="text"
              required
              value={demo.apellidos}
              onChange={(e) => setDemo({ ...demo, apellidos: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Fecha de Nacimiento *' : 'DOB *'}</label>
            <input
              type="date"
              required
              value={demo.fechaNacimiento}
              onChange={(e) => setDemo({ ...demo, fechaNacimiento: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">{isEs ? 'Teléfono principal *' : 'Primary Phone *'}</label>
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

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
      <div className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-4">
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

          {/* Alerta médica destacada seleccionable (Cáncer, Diabetes, Hipertensión, Otro) */}
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-400/35 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              {isEs ? 'Alerta Médica Destacada (Cáncer, Diabetes, Hipertensión u Otro)' : 'Key Medical Alerts'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  hist.enAtencionCancer
                    ? 'bg-rose-500/20 border-rose-400/60 text-rose-100'
                    : 'bg-card border-white/15 text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!canEditClinical}
                  checked={hist.enAtencionCancer}
                  onChange={(e) => setHist({ ...hist, enAtencionCancer: e.target.checked })}
                  className="accent-rose-500"
                />
                <span>{isEs ? 'Cáncer' : 'Cancer'}</span>
              </label>

              <label
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  hist.esDiabetico
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                    : 'bg-card border-white/15 text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!canEditClinical}
                  checked={hist.esDiabetico}
                  onChange={(e) => setHist({ ...hist, esDiabetico: e.target.checked })}
                  className="accent-amber-500"
                />
                <span>Diabetes</span>
              </label>

              <label
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  hist.esHipertenso
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                    : 'bg-card border-white/15 text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!canEditClinical}
                  checked={hist.esHipertenso}
                  onChange={(e) => setHist({ ...hist, esHipertenso: e.target.checked })}
                  className="accent-amber-500"
                />
                <span>{isEs ? 'Hipertensión' : 'Hypertension'}</span>
              </label>

              <label
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  alertaOtro
                    ? 'bg-rose-500/20 border-rose-400/60 text-rose-100'
                    : 'bg-card border-white/15 text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!canEditClinical}
                  checked={alertaOtro}
                  onChange={(e) => {
                    setAlertaOtro(e.target.checked);
                    if (!e.target.checked) {
                      setHist({ ...hist, alertaMedica: '' });
                    }
                  }}
                  className="accent-rose-500"
                />
                <span>{isEs ? 'Otro' : 'Other'}</span>
              </label>
            </div>

            {alertaOtro && (
              <div>
                <label className="block text-[11px] font-semibold text-rose-200 mb-1">
                  {isEs ? 'Especificar otra alerta médica' : 'Specify other medical alert'}
                </label>
                <input
                  type="text"
                  disabled={!canEditClinical}
                  value={hist.alertaMedica}
                  onChange={(e) => setHist({ ...hist, alertaMedica: e.target.value })}
                  placeholder={isEs ? 'Ej. Anticoagulado, marcapasos, asma...' : 'e.g. Blood thinners...'}
                  className="w-full px-3 py-2 rounded-xl bg-card border border-rose-400/40 text-white text-xs sm:text-sm disabled:opacity-60"
                />
              </div>
            )}

            {(hist.enAtencionCancer || hist.esDiabetico) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {hist.enAtencionCancer && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-rose-200">
                      {isEs ? 'Detalle de atención por Cáncer' : 'Cancer care details'}
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEditClinical}
                      value={hist.detalleAtencionCancer}
                      onChange={(e) => setHist({ ...hist, detalleAtencionCancer: e.target.value })}
                      placeholder={
                        isEs
                          ? 'Tipo de cáncer, quimioterapia/radioterapia, bifosfonatos, autorización oncológica...'
                          : 'Cancer type, chemo/radiotherapy, bisphosphonates...'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-card border border-rose-400/35 text-white text-xs"
                    />
                  </div>
                )}

                {hist.esDiabetico && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-amber-200">
                      {isEs ? 'Detalle de atención por Diabetes' : 'Diabetes care details'}
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEditClinical}
                      value={hist.detalleAtencionDiabetes}
                      onChange={(e) => setHist({ ...hist, detalleAtencionDiabetes: e.target.value })}
                      placeholder={
                        isEs
                          ? 'Tipo 1/2, última glucosa o HbA1c, insulina / hipoglucemiantes...'
                          : 'Type 1/2, latest glucose/HbA1c, medications...'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-card border border-amber-400/35 text-white text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Antecedentes Patológicos (Catálogo configurable) */}
          <AntecedentesPatologicosSelector
            catalogo={antecedentesPatologicos}
            value={hist.antecedentesMedicos}
            onChange={(val) => setHist({ ...hist, antecedentesMedicos: val })}
            lang={lang}
            disabled={!canEditClinical}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <textarea
              rows={2}
              disabled={!canEditClinical}
              value={hist.medicamentosActuales}
              onChange={(e) => setHist({ ...hist, medicamentosActuales: e.target.value })}
              placeholder={isEs ? 'Medicamentos actuales' : 'Current medications'}
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
            />
            <textarea
              rows={2}
              disabled={!canEditClinical}
              value={hist.antecedentesOdontologicos}
              onChange={(e) => setHist({ ...hist, antecedentesOdontologicos: e.target.value })}
              placeholder={isEs ? 'Antecedentes odontológicos (ortodoncia, cirugías previas...)' : 'Dental history'}
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
            />
            <textarea
              rows={2}
              disabled={!canEditClinical}
              value={hist.antecedentesFamiliares}
              onChange={(e) => setHist({ ...hist, antecedentesFamiliares: e.target.value })}
              placeholder={isEs ? 'Antecedentes familiares relevantes' : 'Family history'}
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-60"
            />
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-slate-200 pt-1">
            {(
              [
                ['tieneCardiopatia', isEs ? 'Cardiopatía' : 'Heart condition'],
                ['tieneProblemasCoagulacion', isEs ? 'Coagulación' : 'Coagulation'],
                ['estaEmbarazada', isEs ? 'Embarazo' : 'Pregnancy'],
                ['fuma', isEs ? 'Fuma' : 'Smoker'],
                ['consumeAlcohol', isEs ? 'Consume alcohol' : 'Alcohol'],
                ['usaHiloDental', isEs ? 'Usa hilo dental' : 'Flosses'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEditClinical}
                  checked={hist[field]}
                  onChange={(e) => setHist({ ...hist, [field]: e.target.checked })}
                  className="accent-cyanBrand"
                />
                {label}
              </label>
            ))}
          </div>

          {canEditClinical && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingHist}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-bold text-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingHist ? (isEs ? 'Guardando...' : 'Saving...') : isEs ? 'Guardar Anamnesis' : 'Save Anamnesis'}</span>
              </button>
            </div>
          )}
        </form>

        {/* Allergies Management */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <p className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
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
          <form onSubmit={handleAddAllergy} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              required
              value={alergiaSustancia}
              onChange={(e) => setAlergiaSustancia(e.target.value)}
              placeholder={isEs ? '+ Nueva alergia (ej. Lidocaína)' : '+ New allergy'}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
            />
            <select
              value={alergiaTipo}
              onChange={(e) => setAlergiaTipo(e.target.value)}
              className="px-2.5 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
            >
              <option value="medicamento">{isEs ? 'Medicamento' : 'Drug'}</option>
              <option value="anestesia">{isEs ? 'Anestesia' : 'Anesthesia'}</option>
              <option value="latex">{isEs ? 'Látex' : 'Latex'}</option>
              <option value="material_dental">{isEs ? 'Material dental' : 'Dental material'}</option>
            </select>
            <select
              value={alergiaSeveridad}
              onChange={(e) => setAlergiaSeveridad(e.target.value)}
              className="px-2.5 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
            >
              <option value="leve">{isEs ? 'Leve' : 'Mild'}</option>
              <option value="moderada">{isEs ? 'Moderada' : 'Moderate'}</option>
              <option value="severa">{isEs ? 'Severa' : 'Severe'}</option>
            </select>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/40 text-rose-100 font-bold text-xs cursor-pointer"
            >
              + {isEs ? 'Alergia' : 'Allergy'}
            </button>
          </form>
        </div>
      </div>

      {/* 3. Recepción y Citas del Paciente */}
      <div className="p-5 rounded-2xl bg-obsidian/80 border border-white/10 space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
          <Calendar className="w-4 h-4" />
          {isEs ? '3. Agenda y Citas del Paciente' : '3. Patient Appointments'}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {citas.length === 0 ? (
            <p className="sm:col-span-2 text-xs text-slate-400">
              {isEs ? 'No hay citas registradas para este paciente.' : 'No appointments scheduled.'}
            </p>
          ) : (
            citas.map((a) => (
              <div key={a.id} className="p-3.5 rounded-2xl bg-card border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-cyanBrand font-bold">
                    {formatDateTime(a.fechaHoraInicio)} ({a.duracionMinutos} min)
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-cyanBrand/15 text-cyanBrand text-[10px] font-bold uppercase">
                    {a.estado}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-white font-semibold">{a.motivo}</p>
                <p className="text-[11px] text-slate-400">
                  {a.odontologoNombre} {a.consultorioSala ? `• ${a.consultorioSala}` : ''}
                </p>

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
                  {a.googleSyncStatus === 'error' && (
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .sincronizarCitaGoogle(a.id)
                          .then((res) => {
                            onRefresh();
                            onToast(
                              res.status === 'sincronizada'
                                ? 'Cita sincronizada con Google Calendar.'
                                : `Error Google Calendar: ${res.error || ''}`,
                              res.status !== 'sincronizada'
                            );
                          })
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-200 text-[10px] font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> Reintentar Google
                    </button>
                  )}
                  {a.estado !== 'cancelada' && a.estado !== 'completada' && (
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .enviarWhatsappCita(a.id)
                          .then((res) => {
                            onRefresh();
                            onToast(
                              res.ok ? `WhatsApp enviado a ${res.telefonoDestino}.` : `Error WhatsApp: ${res.error || ''}`,
                              !res.ok
                            );
                          })
                          .catch((err) => onToast((err as Error).message, true))
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[10px] font-semibold cursor-pointer"
                    >
                      <MessageCircle className="w-3 h-3" /> WhatsApp
                    </button>
                  )}
                </div>

                {a.estado !== 'completada' && a.estado !== 'cancelada' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateAppointmentState(a.id, 'en_sala')}
                      className="px-2 py-1 rounded-lg bg-indigoBrand/30 hover:bg-indigoBrand/50 text-indigo-100 text-[10px] font-bold cursor-pointer"
                    >
                      {isEs ? 'En sala' : 'Checked in'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateAppointmentState(a.id, 'completada')}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-[10px] font-bold cursor-pointer"
                    >
                      {isEs ? 'Completar' : 'Complete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateAppointmentState(a.id, 'cancelada')}
                      className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[10px] font-bold cursor-pointer"
                    >
                      {isEs ? 'Cancelar' : 'Cancel'}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAddAppointment} className="p-4 rounded-2xl bg-card/70 border border-white/10 space-y-3">
          <p className="text-xs font-bold text-slate-200">
            {isEs ? '+ Agendar Nueva Cita' : '+ Schedule New Appointment'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={apptOdonId || defaultOdontologoId}
              onChange={(e) => setApptOdonId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
            >
              {odontologos.map((o) => (
                <option key={o.id} value={o.id}>
                  Dr(a). {o.nombre} {o.apellidos}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              required
              value={apptInicio}
              onChange={(e) => setApptInicio(e.target.value)}
              className="px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
            />
            <select
              value={apptDuracionMin}
              onChange={(e) => setApptDuracionMin(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
            >
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
              <option value={90}>90 min</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              required
              value={apptMotivo}
              onChange={(e) => setApptMotivo(e.target.value)}
              placeholder={isEs ? 'Motivo de la cita *' : 'Reason *'}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
            />
            <select
              value={apptSala || consultorios[0]?.nombre || ''}
              onChange={(e) => setApptSala(e.target.value)}
              className="px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-white text-xs"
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
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigoBrand hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer"
            >
              + {isEs ? 'Agendar' : 'Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
