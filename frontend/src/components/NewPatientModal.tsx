import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { translations } from '../i18n/translations';

interface Props {
  open: boolean;
  lang: Lang;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}

export function NewPatientModal({ open, lang, onClose, onSubmit }: Props) {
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
  const [alertaMedica, setAlertaMedica] = useState('');
  const [alergiaInicialSustancia, setAlergiaInicialSustancia] = useState('');
  const [alergiaInicialTipo, setAlergiaInicialTipo] = useState('medicamento');
  const [alergiaInicialSeveridad, setAlergiaInicialSeveridad] = useState('moderada');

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
        alertaMedica: alertaMedica || null,
        alergiaInicialSustancia: alergiaInicialSustancia || null,
        alergiaInicialTipo,
        alergiaInicialSeveridad,
      });
      setNombre('');
      setApellidos('');
      setTelefonoPrincipal('');
      setEmail('');
      setAseguradora('');
      setMotivoConsultaInicial('');
      setAlertaMedica('');
      setAlergiaInicialSustancia('');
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
                {isEs ? 'Nombre(s) *' : 'First Name *'}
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
                {isEs ? 'Apellidos *' : 'Last Name *'}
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
                {isEs ? 'Fecha de Nacimiento *' : 'Date of Birth *'}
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
                {isEs ? 'Teléfono *' : 'Phone *'}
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
              <input
                type="text"
                value={aseguradora}
                onChange={(e) => setAseguradora(e.target.value)}
                placeholder="Ej. DentalCare Plus"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-obsidian/70 border border-white/10">
            <div className="sm:col-span-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                {isEs ? 'Alergia inicial (opcional)' : 'Initial allergy (optional)'}
              </p>
            </div>
            <input
              type="text"
              value={alergiaInicialSustancia}
              onChange={(e) => setAlergiaInicialSustancia(e.target.value)}
              placeholder={isEs ? 'Sustancia (ej. Penicilina, Látex)' : 'Substance (e.g. Penicillin)'}
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
            <select
              value={alergiaInicialTipo}
              onChange={(e) => setAlergiaInicialTipo(e.target.value)}
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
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
              className="px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            >
              <option value="leve">{isEs ? 'Leve' : 'Mild'}</option>
              <option value="moderada">{isEs ? 'Moderada' : 'Moderate'}</option>
              <option value="severa">{isEs ? 'Severa' : 'Severe'}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Alerta médica destacada' : 'Key medical alert'}
              </label>
              <input
                type="text"
                value={alertaMedica}
                onChange={(e) => setAlertaMedica(e.target.value)}
                placeholder={isEs ? 'Ej. Anticoagulado / Hipertensión' : 'e.g. Blood thinners / Hypertension'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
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
