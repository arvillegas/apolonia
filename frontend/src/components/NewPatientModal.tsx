import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Lock, Siren, X } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { translations } from '../i18n/translations';
import type {
  CatalogoAntecedentePatologico,
  CatalogoAseguradora,
  CatalogoClasificacionMedicamento,
  CatalogoMedicamento,
} from '../types/clinic';
import { AntecedentesPatologicosSelector } from './AntecedentesPatologicosSelector';
import { AseguradoraCombobox } from './AseguradoraCombobox';
import { MedicamentoCombobox } from './MedicamentoCombobox';
import { RequiredMark } from './RequiredMark';
import { deriveMedicalAlertsFromPathological } from '../utils/medicalAlerts';

interface Props {
  open: boolean;
  aseguradoras: CatalogoAseguradora[];
  antecedentesPatologicos: CatalogoAntecedentePatologico[];
  clasificacionMedicamentos: CatalogoClasificacionMedicamento[];
  medicamentos: CatalogoMedicamento[];
  lang: Lang;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}

export function NewPatientModal({
  open,
  aseguradoras,
  antecedentesPatologicos,
  clasificacionMedicamentos,
  medicamentos,
  lang,
  onClose,
  onSubmit,
}: Props) {
  const isEs = lang === 'es';
  const t = translations[lang];

  const [submitting, setSubmitting] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('1992-05-15');
  const [sexo, setSexo] = useState('no_especificado');
  const [grupoSanguineo, setGrupoSanguineo] = useState('O+');
  const [telefonoPrincipal, setTelefonoPrincipal] = useState('');
  const [email, setEmail] = useState('');
  const [aseguradora, setAseguradora] = useState('');
  const [motivoConsultaInicial, setMotivoConsultaInicial] = useState('');
  const [antecedentesPatologicosText, setAntecedentesPatologicosText] = useState('');

  // Alergia inicial — Predeterminado NO REFIERE ('ninguna')
  const [alergiaInicialTipo, setAlergiaInicialTipo] = useState('ninguna');
  const [alergiaInicialClasifId, setAlergiaInicialClasifId] = useState('');
  const [alergiaInicialMedicamentoId, setAlergiaInicialMedicamentoId] = useState('');
  const [alergiaInicialSustancia, setAlergiaInicialSustancia] = useState('');
  const [alergiaInicialSeveridad, setAlergiaInicialSeveridad] = useState('moderada');
  const [alergiaError, setAlergiaError] = useState('');

  const activeClasificacionesMed = useMemo(
    () => clasificacionMedicamentos.filter((c) => c.activo),
    [clasificacionMedicamentos]
  );

  const selectedAlergiaClasif = useMemo(
    () => activeClasificacionesMed.find((c) => c.id === alergiaInicialClasifId) || null,
    [activeClasificacionesMed, alergiaInicialClasifId]
  );

  const alergiaMedsFiltered = useMemo(() => {
    if (!alergiaInicialClasifId) return [];
    return medicamentos.filter((m) => m.activo !== false && m.clasificacionId === alergiaInicialClasifId);
  }, [medicamentos, alergiaInicialClasifId]);

  // Atención de Urgencia + Síntoma
  const [atencionUrgencia, setAtencionUrgencia] = useState(false);
  const [sintomaUrgencia, setSintomaUrgencia] = useState('Dolor');

  // Alerta médica destacada (solo lectura — derivada automáticamente de Antecedentes Patológicos)
  const {
    hasCancer: alertaCancer,
    hasDiabetes: alertaDiabetes,
    hasHipertension: alertaHipertension,
    hasOtro: alertaOtro,
    hasAny: hasActiveMedicalAlert,
    alertaMedicaTexto,
  } = useMemo(
    () => deriveMedicalAlertsFromPathological(antecedentesPatologicosText),
    [antecedentesPatologicosText]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setAlergiaError('');

    if (alergiaInicialTipo === 'medicamento') {
      if (!alergiaInicialClasifId || !alergiaInicialMedicamentoId) {
        setAlergiaError(
          isEs
            ? 'Selecciona la clasificación y un medicamento del catálogo para la alergia inicial.'
            : 'Select a classification and catalog medication for the initial allergy.'
        );
        return;
      }
    } else if (alergiaInicialTipo !== 'ninguna' && !alergiaInicialSustancia.trim()) {
      setAlergiaError(
        isEs ? 'Especifica el nombre de la alergia inicial.' : 'Enter the initial allergy name.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const hasAllergy = alergiaInicialTipo !== 'ninguna';
      const isMedAllergy = alergiaInicialTipo === 'medicamento';

      await onSubmit({
        nombre,
        apellidos,
        fechaNacimiento,
        sexo,
        grupoSanguineo,
        telefonoPrincipal,
        email: email || null,
        aseguradora: aseguradora || null,
        motivoConsultaInicial: motivoConsultaInicial || null,
        antecedentesMedicos: antecedentesPatologicosText.trim() || null,
        atencionUrgencia,
        sintomaUrgencia: atencionUrgencia ? sintomaUrgencia : null,
        enAtencionCancer: alertaCancer,
        esDiabetico: alertaDiabetes,
        esHipertenso: alertaHipertension,
        alertaMedica: alertaMedicaTexto.trim() || null,
        alergiaInicialSustancia: hasAllergy && !isMedAllergy ? alergiaInicialSustancia.trim() : null,
        alergiaInicialTipo: hasAllergy ? alergiaInicialTipo : null,
        alergiaInicialMedicamentoId: isMedAllergy ? alergiaInicialMedicamentoId : null,
        alergiaInicialSeveridad: hasAllergy ? alergiaInicialSeveridad : null,
      });

      setNombre('');
      setApellidos('');
      setTelefonoPrincipal('');
      setEmail('');
      setAseguradora('');
      setMotivoConsultaInicial('');
      setAntecedentesPatologicosText('');
      setAlergiaInicialTipo('ninguna');
      setAlergiaInicialClasifId('');
      setAlergiaInicialMedicamentoId('');
      setAlergiaInicialSustancia('');
      setAlergiaInicialSeveridad('moderada');
      setAlergiaError('');
      setAtencionUrgencia(false);
      setSintomaUrgencia('Dolor');
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="patientModalTitle"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-card border border-white/15 p-6 sm:p-8 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 id="patientModalTitle" className="font-display font-bold text-xl text-white">
            {t.modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Nombre(s)' : 'First Name'}
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Sofía"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Apellidos' : 'Last Name'}
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
                placeholder="Ej. Ramírez López"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Fecha de Nacimiento' : 'Date of Birth'}
                <RequiredMark />
              </label>
              <input
                type="date"
                required
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Sexo' : 'Sex'}
              </label>
              <select
                value={sexo}
                onChange={(e) => setSexo(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              >
                <option value="femenino">{isEs ? 'Femenino' : 'Female'}</option>
                <option value="masculino">{isEs ? 'Masculino' : 'Male'}</option>
                <option value="otro">{isEs ? 'Otro' : 'Other'}</option>
                <option value="no_especificado">{isEs ? 'No especificado' : 'Unspecified'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Grupo Sanguíneo' : 'Blood Type'}
              </label>
              <select
                value={grupoSanguineo}
                onChange={(e) => setGrupoSanguineo(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Teléfono' : 'Phone'}
                <RequiredMark />
              </label>
              <input
                type="tel"
                required
                value={telefonoPrincipal}
                onChange={(e) => setTelefonoPrincipal(e.target.value)}
                placeholder="+52 55 5123 4567"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="paciente@correo.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Aseguradora' : 'Insurance'}
              </label>
              <AseguradoraCombobox
                aseguradoras={aseguradoras}
                value={aseguradora}
                onChange={setAseguradora}
                lang={lang}
                inputClassName="w-full pl-9 pr-14 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm"
              />
            </div>
          </div>

          {/* Alergia inicial — Predeterminado NO REFIERE */}
          <div className="p-3.5 rounded-2xl bg-obsidian/70 border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                {isEs ? 'Alergia inicial' : 'Initial allergy'}
              </p>
              <span className="text-[10px] text-slate-400">
                {isEs ? 'Predeterminado: NO REFIERE' : 'Default: NO REFIERE'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              {/* 1. Tipo de Alergia */}
              <div className={alergiaInicialTipo === 'ninguna' ? 'sm:col-span-12' : 'sm:col-span-3'}>
                <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                  {isEs ? 'Tipo de alergia' : 'Allergy type'}
                </label>
                <select
                  value={alergiaInicialTipo}
                  onChange={(e) => {
                    setAlergiaInicialTipo(e.target.value);
                    setAlergiaInicialClasifId('');
                    setAlergiaInicialMedicamentoId('');
                    setAlergiaInicialSustancia('');
                    setAlergiaError('');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm font-semibold"
                >
                  <option value="ninguna">{isEs ? 'NO REFIERE (Sin alergias)' : 'NO REFIERE (None)'}</option>
                  <option value="medicamento">{isEs ? 'Medicamento' : 'Medication'}</option>
                  <option value="anestesia">{isEs ? 'Anestesia' : 'Anesthesia'}</option>
                  <option value="latex">{isEs ? 'Látex' : 'Latex'}</option>
                  <option value="material_dental">{isEs ? 'Material dental' : 'Dental material'}</option>
                  <option value="otro">{isEs ? 'Otro' : 'Other'}</option>
                </select>
              </div>

              {/* 2. Si es Medicamento -> Clasificación + Medicamento del catálogo */}
              {alergiaInicialTipo === 'medicamento' && (
                <>
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                      {isEs ? 'Clasificación' : 'Class'}
                      <RequiredMark />
                    </label>
                    <select
                      required
                      value={alergiaInicialClasifId}
                      onChange={(e) => {
                        setAlergiaInicialClasifId(e.target.value);
                        setAlergiaInicialMedicamentoId('');
                        setAlergiaError('');
                      }}
                      className="w-full px-2.5 py-2 rounded-xl bg-card border border-cyanBrand/40 text-white text-xs font-semibold"
                    >
                      <option value="">
                        {isEs ? 'Seleccionar...' : 'Select...'}
                      </option>
                      {activeClasificacionesMed.map((cl) => (
                        <option key={cl.id} value={cl.id}>
                          {cl.nombre} ({cl.codigo})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                      {isEs ? 'Medicamento del catálogo' : 'Catalog medication'}
                      <RequiredMark />
                    </label>
                    <MedicamentoCombobox
                      medicamentos={alergiaMedsFiltered}
                      selectedId={alergiaInicialMedicamentoId}
                      onSelect={(med) => {
                        setAlergiaInicialMedicamentoId(med?.id || '');
                        setAlergiaError('');
                      }}
                      lang={lang}
                      disabled={!alergiaInicialClasifId}
                      clasificacionNombre={selectedAlergiaClasif?.nombre}
                    />
                  </div>
                </>
              )}

              {/* 2b. Si es otro tipo -> Campo de texto Nombre */}
              {alergiaInicialTipo !== 'ninguna' && alergiaInicialTipo !== 'medicamento' && (
                <div className="sm:col-span-6">
                  <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                    {isEs ? 'Nombre de la alergia / sustancia' : 'Allergy / substance name'}
                    <RequiredMark />
                  </label>
                  <input
                    type="text"
                    required
                    value={alergiaInicialSustancia}
                    onChange={(e) => {
                      setAlergiaInicialSustancia(e.target.value);
                      setAlergiaError('');
                    }}
                    placeholder={isEs ? 'Ej. Lidocaína, Látex...' : 'e.g. Lidocaine, Latex...'}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  />
                </div>
              )}

              {/* 3. Grado */}
              {alergiaInicialTipo !== 'ninguna' && (
                <div className={alergiaInicialTipo === 'medicamento' ? 'sm:col-span-2' : 'sm:col-span-3'}>
                  <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                    {isEs ? 'Grado' : 'Severity'}
                  </label>
                  <select
                    value={alergiaInicialSeveridad}
                    onChange={(e) => setAlergiaInicialSeveridad(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                  >
                    <option value="leve">{isEs ? 'Leve' : 'Mild'}</option>
                    <option value="moderada">{isEs ? 'Moderada' : 'Moderate'}</option>
                    <option value="severa">{isEs ? 'Severa' : 'Severe'}</option>
                  </select>
                </div>
              )}
            </div>

            {alergiaError && (
              <p className="text-[11px] font-semibold text-rose-300">{alergiaError}</p>
            )}
          </div>

          {/* Atención de Urgencia seleccionable + Síntoma */}
          <div className="p-3.5 rounded-2xl bg-obsidian/70 border border-amber-400/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Siren className="w-3.5 h-3.5" />
                {isEs ? 'Atención de Urgencia' : 'Urgent Care'}
              </p>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={atencionUrgencia}
                  onChange={(e) => setAtencionUrgencia(e.target.checked)}
                  className="accent-amber-500 w-4 h-4"
                />
                <span>{isEs ? 'Requiere atención de urgencia' : 'Requires urgent care'}</span>
              </label>
            </div>

            {atencionUrgencia && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-amber-200 mb-1">
                    {isEs ? 'Síntoma' : 'Symptom'}
                    <RequiredMark />
                  </label>
                  <select
                    value={sintomaUrgencia}
                    onChange={(e) => setSintomaUrgencia(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-card border border-amber-400/40 text-white text-xs sm:text-sm font-semibold"
                  >
                    <option value="Dolor">{isEs ? 'Dolor' : 'Pain'}</option>
                    <option value="Molestia">{isEs ? 'Molestia' : 'Discomfort'}</option>
                    <option value="Asintomático">{isEs ? 'Asintomático' : 'Asymptomatic'}</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <p className="text-[11px] text-slate-400 leading-snug pb-1">
                    {isEs
                      ? 'Se destacará una alerta prioritaria de urgencia en el expediente del paciente.'
                      : 'A priority urgent-care badge will be highlighted on the patient record.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Antecedentes Patológicos (Catálogo configurable — activa Alerta Médica automáticamente) */}
          <AntecedentesPatologicosSelector
            catalogo={antecedentesPatologicos}
            value={antecedentesPatologicosText}
            onChange={setAntecedentesPatologicosText}
            lang={lang}
          />

          {/* Alerta médica destacada (deshabilitada / solo lectura — se activa desde Antecedentes Patológicos) */}
          <fieldset
            disabled
            aria-label={isEs ? 'Alerta Médica (solo lectura)' : 'Medical Alert (read-only)'}
            className={`p-3.5 rounded-2xl border space-y-3 transition-all select-none ${
              hasActiveMedicalAlert
                ? 'bg-rose-500/10 border-rose-400/60 shadow-[0_0_20px_rgba(244,63,94,0.12)]'
                : 'bg-obsidian/50 border-white/10 opacity-75'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                {isEs ? 'Alerta Médica' : 'Medical Alert'}
              </p>
              <div className="flex items-center gap-2">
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
                placeholder={
                  isEs
                    ? 'Sin alertas médicas activas...'
                    : 'No active medical alerts...'
                }
                className="w-full px-3.5 py-2 rounded-xl bg-card/50 border border-white/10 text-slate-300 text-xs sm:text-sm cursor-not-allowed resize-none disabled:opacity-80"
              />
            </div>
          </fieldset>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isEs ? 'Motivo de consulta inicial' : 'Initial chief complaint'}
            </label>
            <input
              type="text"
              value={motivoConsultaInicial}
              onChange={(e) => setMotivoConsultaInicial(e.target.value)}
              placeholder={isEs ? 'Ej. Limpieza y valoración general' : 'e.g. Cleaning & checkup'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-sm font-semibold cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian text-sm font-bold cursor-pointer"
            >
              {submitting ? (isEs ? 'Guardando...' : 'Saving...') : t.savePatient}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
