import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Siren, X } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { translations } from '../i18n/translations';
import type { CatalogoAntecedentePatologico, CatalogoAseguradora } from '../types/clinic';
import { AntecedentesPatologicosSelector } from './AntecedentesPatologicosSelector';
import { AseguradoraCombobox } from './AseguradoraCombobox';
import { RequiredMark } from './RequiredMark';

interface Props {
  open: boolean;
  aseguradoras: CatalogoAseguradora[];
  antecedentesPatologicos: CatalogoAntecedentePatologico[];
  lang: Lang;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}

export function NewPatientModal({
  open,
  aseguradoras,
  antecedentesPatologicos,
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

  // Alergia inicial — Predeterminado NO REFIERE
  const [alergiaInicialSustancia, setAlergiaInicialSustancia] = useState('NO REFIERE');
  const [alergiaInicialTipo, setAlergiaInicialTipo] = useState('medicamento');
  const [alergiaInicialSeveridad, setAlergiaInicialSeveridad] = useState('moderada');

  // Atención de Urgencia + Síntoma
  const [atencionUrgencia, setAtencionUrgencia] = useState(false);
  const [sintomaUrgencia, setSintomaUrgencia] = useState('Dolor');

  // Alerta médica destacada seleccionable (Cáncer, Diabetes, Hipertensión, Otro)
  const [alertaCancer, setAlertaCancer] = useState(false);
  const [alertaDiabetes, setAlertaDiabetes] = useState(false);
  const [alertaHipertension, setAlertaHipertension] = useState(false);
  const [alertaOtro, setAlertaOtro] = useState(false);
  const [alertaMedicaOtroTexto, setAlertaMedicaOtroTexto] = useState('');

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
    setSubmitting(true);
    try {
      const cleanedAllergy = alergiaInicialSustancia.trim();
      const sendAllergy =
        cleanedAllergy && cleanedAllergy.toUpperCase() !== 'NO REFIERE' ? cleanedAllergy : null;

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
        alertaMedica: alertaOtro && alertaMedicaOtroTexto.trim() ? alertaMedicaOtroTexto.trim() : null,
        alergiaInicialSustancia: sendAllergy,
        alergiaInicialTipo,
        alergiaInicialSeveridad,
      });

      setNombre('');
      setApellidos('');
      setTelefonoPrincipal('');
      setEmail('');
      setAseguradora('');
      setMotivoConsultaInicial('');
      setAntecedentesPatologicosText('');
      setAlergiaInicialSustancia('NO REFIERE');
      setAtencionUrgencia(false);
      setSintomaUrgencia('Dolor');
      setAlertaCancer(false);
      setAlertaDiabetes(false);
      setAlertaHipertension(false);
      setAlertaOtro(false);
      setAlertaMedicaOtroTexto('');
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-obsidian/70 border border-white/10">
            <div className="sm:col-span-3 flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                {isEs ? 'Alergia inicial' : 'Initial allergy'}
              </p>
              <span className="text-[10px] text-slate-400">
                {isEs ? 'Predeterminado: NO REFIERE' : 'Default: NO REFIERE'}
              </span>
            </div>
            <input
              type="text"
              value={alergiaInicialSustancia}
              onChange={(e) => setAlergiaInicialSustancia(e.target.value)}
              onFocus={(e) => {
                if (e.target.value.trim().toUpperCase() === 'NO REFIERE') {
                  e.target.select();
                }
              }}
              placeholder="NO REFIERE (o escribe ej. Penicilina, Látex)"
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
            <select
              value={alergiaInicialTipo}
              onChange={(e) => setAlergiaInicialTipo(e.target.value)}
              disabled={!alergiaInicialSustancia.trim() || alergiaInicialSustancia.trim().toUpperCase() === 'NO REFIERE'}
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-50"
            >
              <option value="medicamento">{isEs ? 'Medicamento' : 'Medication'}</option>
              <option value="latex">{isEs ? 'Látex' : 'Latex'}</option>
              <option value="anestesia">{isEs ? 'Anestesia' : 'Anesthesia'}</option>
              <option value="material_dental">{isEs ? 'Material dental' : 'Dental material'}</option>
              <option value="otro">{isEs ? 'Otro' : 'Other'}</option>
            </select>
            <select
              value={alergiaInicialSeveridad}
              onChange={(e) => setAlergiaInicialSeveridad(e.target.value)}
              disabled={!alergiaInicialSustancia.trim() || alergiaInicialSustancia.trim().toUpperCase() === 'NO REFIERE'}
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-50"
            >
              <option value="leve">{isEs ? 'Leve' : 'Mild'}</option>
              <option value="moderada">{isEs ? 'Moderada' : 'Moderate'}</option>
              <option value="severa">{isEs ? 'Severa' : 'Severe'}</option>
            </select>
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

          {/* Alerta médica destacada seleccionable (Cáncer, Diabetes, Hipertensión, Otro) */}
          <div className="p-3.5 rounded-2xl bg-obsidian/70 border border-rose-400/30 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              {isEs ? 'Alerta médica destacada (selecciona una o varias)' : 'Key medical alerts (select one or more)'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  [alertaCancer, setAlertaCancer, isEs ? 'Cáncer' : 'Cancer'],
                  [alertaDiabetes, setAlertaDiabetes, 'Diabetes'],
                  [alertaHipertension, setAlertaHipertension, isEs ? 'Hipertensión' : 'Hypertension'],
                  [alertaOtro, setAlertaOtro, isEs ? 'Otro' : 'Other'],
                ] as const
              ).map(([checked, setter, label]) => (
                <label
                  key={label}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    checked
                      ? 'bg-rose-500/20 border-rose-400/60 text-rose-100'
                      : 'bg-card border-white/15 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setter(e.target.checked)}
                    className="accent-rose-500"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {alertaOtro && (
              <div>
                <label className="block text-[11px] font-semibold text-rose-200 mb-1">
                  {isEs ? 'Especificar otra alerta médica' : 'Specify other medical alert'}
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={alertaMedicaOtroTexto}
                  onChange={(e) => setAlertaMedicaOtroTexto(e.target.value)}
                  placeholder={isEs ? 'Ej. Anticoagulado, marcapasos, asma...' : 'e.g. Blood thinners, pacemaker...'}
                  className="w-full px-3.5 py-2 rounded-xl bg-card border border-rose-400/40 text-white text-xs sm:text-sm"
                />
              </div>
            )}
          </div>

          {/* Antecedentes Patológicos (Catálogo configurable) */}
          <AntecedentesPatologicosSelector
            catalogo={antecedentesPatologicos}
            value={antecedentesPatologicosText}
            onChange={setAntecedentesPatologicosText}
            lang={lang}
          />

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
