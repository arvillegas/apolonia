import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  Building2,
  ClipboardList,
  Edit3,
  FileType,
  ListChecks,
  Pill,
  Plus,
  Power,
  ShieldCheck,
  Stethoscope,
  Tags,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type {
  CatalogoAntecedentePatologico,
  CatalogoAseguradora,
  CatalogoClasificacionMedicamento,
  CatalogoConsultorio,
  CatalogoMedicamento,
  CatalogoProcedimiento,
  CatalogoRecomendacionPostop,
  CatalogoTipoArchivo,
  CatalogoTratamiento,
  UserProfile,
} from '../types/clinic';

type CatalogTab =
  | 'tratamientos'
  | 'consultorios'
  | 'medicamentos'
  | 'tipos_archivo'
  | 'recomendaciones_postop'
  | 'aseguradoras'
  | 'antecedentes_patologicos'
  | 'clasificacion_medicamentos'
  | 'procedimientos';

interface Props {
  currentUser: UserProfile;
  lang: Lang;
  onCatalogsChanged: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const currency = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);

export function CatalogosSection({ currentUser, lang, onCatalogsChanged, onToast }: Props) {
  const isEs = lang === 'es';
  const canEdit =
    currentUser.rol === 'odontologo' ||
    currentUser.rol === 'especialista' ||
    currentUser.rol === 'administrador';

  const [tab, setTab] = useState<CatalogTab>('tratamientos');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [tratamientos, setTratamientos] = useState<CatalogoTratamiento[]>([]);
  const [consultorios, setConsultorios] = useState<CatalogoConsultorio[]>([]);
  const [medicamentos, setMedicamentos] = useState<CatalogoMedicamento[]>([]);
  const [tiposArchivo, setTiposArchivo] = useState<CatalogoTipoArchivo[]>([]);
  const [recomendacionesPostop, setRecomendacionesPostop] = useState<CatalogoRecomendacionPostop[]>([]);
  const [aseguradoras, setAseguradoras] = useState<CatalogoAseguradora[]>([]);
  const [antecedentesPatologicos, setAntecedentesPatologicos] = useState<CatalogoAntecedentePatologico[]>([]);
  const [clasificacionMedicamentos, setClasificacionMedicamentos] = useState<CatalogoClasificacionMedicamento[]>([]);
  const [procedimientos, setProcedimientos] = useState<CatalogoProcedimiento[]>([]);

  // Form states — Tratamientos
  const [editTratId, setEditTratId] = useState<string | null>(null);
  const [tratForm, setTratForm] = useState({
    codigo: '',
    nombre: '',
    categoria: 'Restauradora',
    descripcion: '',
    precioBase: '',
    duracionEstimadaMin: '45',
  });

  // Form states — Consultorios
  const [editConsId, setEditConsId] = useState<string | null>(null);
  const [consForm, setConsForm] = useState({
    codigo: '',
    nombre: '',
    ubicacion: '',
    equipamiento: '',
  });

  // Form states — Medicamentos
  const [editMedId, setEditMedId] = useState<string | null>(null);
  const [medForm, setMedForm] = useState({
    codigo: '',
    nombre: '',
    principioActivo: '',
    presentacion: '',
    dosisSugerida: '1 tableta',
    frecuenciaSugerida: 'Cada 8 horas',
    duracionSugerida: 'Durante 5 días',
    viaAdministracion: 'Oral',
    indicacionesDefault: '',
  });

  // Form states — Tipos de Archivo
  const [editTipoId, setEditTipoId] = useState<string | null>(null);
  const [tipoForm, setTipoForm] = useState({
    codigo: '',
    nombre: '',
    descripcion: '',
    extensionesPermitidas: 'image/*,.pdf',
  });

  // Form states — Recomendaciones Postoperatorias
  const [editPostopId, setEditPostopId] = useState<string | null>(null);
  const [postopForm, setPostopForm] = useState({
    codigo: '',
    titulo: '',
    categoria: 'Cirugía',
    contenido: '',
  });

  // Form states — Aseguradoras
  const [editAsegId, setEditAsegId] = useState<string | null>(null);
  const [asegForm, setAsegForm] = useState({
    codigo: '',
    nombre: '',
    telefonoContacto: '',
    notas: '',
  });

  // Form states — Antecedentes Patológicos
  const [editPatId, setEditPatId] = useState<string | null>(null);
  const [patForm, setPatForm] = useState({
    codigo: '',
    nombre: '',
    descripcion: '',
  });

  // Form states — Clasificación General de Medicamentos
  const [editClasifMedId, setEditClasifMedId] = useState<string | null>(null);
  const [clasifMedForm, setClasifMedForm] = useState({
    codigo: '',
    nombre: '',
    descripcion: '',
  });

  // Form states — Procedimientos Realizados
  const [editProcId, setEditProcId] = useState<string | null>(null);
  const [procForm, setProcForm] = useState({
    codigo: '',
    nombre: '',
    descripcion: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tr, co, me, ta, po, asg, pat, clm, prc] = await Promise.all([
        api.getCatalogoTratamientos(true),
        api.getCatalogoConsultorios(true),
        api.getCatalogoMedicamentos(true),
        api.getCatalogoTiposArchivo(true),
        api.getCatalogoRecomendacionesPostop(true),
        api.getCatalogoAseguradoras(true),
        api.getCatalogoAntecedentesPatologicos(true),
        api.getCatalogoClasificacionMedicamentos(true),
        api.getCatalogoProcedimientos(true),
      ]);
      setTratamientos(tr);
      setConsultorios(co);
      setMedicamentos(me);
      setTiposArchivo(ta);
      setRecomendacionesPostop(po);
      setAseguradoras(asg);
      setAntecedentesPatologicos(pat);
      setClasificacionMedicamentos(clm);
      setProcedimientos(prc);
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function syncAndNotify(msg: string) {
    await loadAll();
    await onCatalogsChanged();
    onToast(msg);
  }

  // --- Handlers: Tratamientos ---
  function resetTratForm() {
    setEditTratId(null);
    setTratForm({
      codigo: '',
      nombre: '',
      categoria: 'Restauradora',
      descripcion: '',
      precioBase: '',
      duracionEstimadaMin: '45',
    });
  }

  async function submitTratamiento(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: tratForm.codigo,
        nombre: tratForm.nombre,
        categoria: tratForm.categoria,
        descripcion: tratForm.descripcion || null,
        precioBase: parseFloat(tratForm.precioBase),
        duracionEstimadaMin: parseInt(tratForm.duracionEstimadaMin, 10) || 30,
      };
      if (editTratId) {
        await api.actualizarTratamiento(editTratId, payload);
        resetTratForm();
        await syncAndNotify(isEs ? 'Tratamiento actualizado.' : 'Treatment updated.');
      } else {
        await api.crearTratamiento(payload);
        resetTratForm();
        await syncAndNotify(isEs ? 'Tratamiento agregado al catálogo.' : 'Treatment added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Consultorios ---
  function resetConsForm() {
    setEditConsId(null);
    setConsForm({ codigo: '', nombre: '', ubicacion: '', equipamiento: '' });
  }

  async function submitConsultorio(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: consForm.codigo,
        nombre: consForm.nombre,
        ubicacion: consForm.ubicacion || null,
        equipamiento: consForm.equipamiento || null,
      };
      if (editConsId) {
        await api.actualizarConsultorio(editConsId, payload);
        resetConsForm();
        await syncAndNotify(isEs ? 'Consultorio actualizado.' : 'Room updated.');
      } else {
        await api.crearConsultorio(payload);
        resetConsForm();
        await syncAndNotify(isEs ? 'Consultorio agregado al catálogo.' : 'Room added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Medicamentos ---
  function resetMedForm() {
    setEditMedId(null);
    setMedForm({
      codigo: '',
      nombre: '',
      principioActivo: '',
      presentacion: '',
      dosisSugerida: '1 tableta',
      frecuenciaSugerida: 'Cada 8 horas',
      duracionSugerida: 'Durante 5 días',
      viaAdministracion: 'Oral',
      indicacionesDefault: '',
    });
  }

  async function submitMedicamento(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: medForm.codigo,
        nombre: medForm.nombre,
        principioActivo: medForm.principioActivo || null,
        presentacion: medForm.presentacion || null,
        dosisSugerida: medForm.dosisSugerida || null,
        frecuenciaSugerida: medForm.frecuenciaSugerida || null,
        duracionSugerida: medForm.duracionSugerida || null,
        viaAdministracion: medForm.viaAdministracion || 'Oral',
        indicacionesDefault: medForm.indicacionesDefault || null,
      };
      if (editMedId) {
        await api.actualizarMedicamento(editMedId, payload);
        resetMedForm();
        await syncAndNotify(isEs ? 'Medicamento actualizado.' : 'Medication updated.');
      } else {
        await api.crearMedicamento(payload);
        resetMedForm();
        await syncAndNotify(isEs ? 'Medicamento agregado al catálogo.' : 'Medication added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Tipos de Archivo ---
  function resetTipoForm() {
    setEditTipoId(null);
    setTipoForm({ codigo: '', nombre: '', descripcion: '', extensionesPermitidas: 'image/*,.pdf' });
  }

  async function submitTipoArchivo(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: tipoForm.codigo.toLowerCase().trim(),
        nombre: tipoForm.nombre,
        descripcion: tipoForm.descripcion || null,
        extensionesPermitidas: tipoForm.extensionesPermitidas || 'image/*,.pdf',
      };
      if (editTipoId) {
        await api.actualizarTipoArchivo(editTipoId, payload);
        resetTipoForm();
        await syncAndNotify(isEs ? 'Tipo de archivo actualizado.' : 'File type updated.');
      } else {
        await api.crearTipoArchivo(payload);
        resetTipoForm();
        await syncAndNotify(isEs ? 'Tipo de archivo agregado al catálogo.' : 'File type added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Recomendaciones Postoperatorias ---
  function resetPostopForm() {
    setEditPostopId(null);
    setPostopForm({ codigo: '', titulo: '', categoria: 'Cirugía', contenido: '' });
  }

  async function submitPostop(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: postopForm.codigo.toUpperCase().trim(),
        titulo: postopForm.titulo,
        categoria: postopForm.categoria,
        contenido: postopForm.contenido,
      };
      if (editPostopId) {
        await api.actualizarRecomendacionPostop(editPostopId, payload);
        resetPostopForm();
        await syncAndNotify(isEs ? 'Recomendación postoperatoria actualizada.' : 'Post-op guideline updated.');
      } else {
        await api.crearRecomendacionPostop(payload);
        resetPostopForm();
        await syncAndNotify(isEs ? 'Recomendación postoperatoria agregada.' : 'Post-op guideline added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Aseguradoras ---
  function resetAsegForm() {
    setEditAsegId(null);
    setAsegForm({ codigo: '', nombre: '', telefonoContacto: '', notas: '' });
  }

  async function submitAseguradora(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: asegForm.codigo.toUpperCase().trim(),
        nombre: asegForm.nombre,
        telefonoContacto: asegForm.telefonoContacto || null,
        notas: asegForm.notas || null,
      };
      if (editAsegId) {
        await api.actualizarAseguradora(editAsegId, payload);
        resetAsegForm();
        await syncAndNotify(isEs ? 'Aseguradora actualizada.' : 'Insurer updated.');
      } else {
        await api.crearAseguradora(payload);
        resetAsegForm();
        await syncAndNotify(isEs ? 'Aseguradora agregada al catálogo.' : 'Insurer added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Antecedentes Patológicos ---
  function resetPatForm() {
    setEditPatId(null);
    setPatForm({ codigo: '', nombre: '', descripcion: '' });
  }

  async function submitPatologico(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: patForm.codigo.toUpperCase().trim(),
        nombre: patForm.nombre,
        descripcion: patForm.descripcion || null,
      };
      if (editPatId) {
        await api.actualizarAntecedentePatologico(editPatId, payload);
        resetPatForm();
        await syncAndNotify(isEs ? 'Antecedente patológico actualizado.' : 'Condition updated.');
      } else {
        await api.crearAntecedentePatologico(payload);
        resetPatForm();
        await syncAndNotify(isEs ? 'Antecedente patológico agregado al catálogo.' : 'Condition added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Clasificación de Medicamentos ---
  function resetClasifMedForm() {
    setEditClasifMedId(null);
    setClasifMedForm({ codigo: '', nombre: '', descripcion: '' });
  }

  async function submitClasifMed(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: clasifMedForm.codigo.toUpperCase().trim(),
        nombre: clasifMedForm.nombre,
        descripcion: clasifMedForm.descripcion || null,
      };
      if (editClasifMedId) {
        await api.actualizarClasificacionMedicamento(editClasifMedId, payload);
        resetClasifMedForm();
        await syncAndNotify(isEs ? 'Clasificación de medicamento actualizada.' : 'Medication category updated.');
      } else {
        await api.crearClasificacionMedicamento(payload);
        resetClasifMedForm();
        await syncAndNotify(isEs ? 'Clasificación de medicamento agregada al catálogo.' : 'Medication category added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Procedimientos Realizados ---
  function resetProcForm() {
    setEditProcId(null);
    setProcForm({ codigo: '', nombre: '', descripcion: '' });
  }

  async function submitProcedimiento(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: procForm.codigo.toUpperCase().trim(),
        nombre: procForm.nombre,
        descripcion: procForm.descripcion || null,
      };
      if (editProcId) {
        await api.actualizarProcedimiento(editProcId, payload);
        resetProcForm();
        await syncAndNotify(isEs ? 'Procedimiento actualizado.' : 'Procedure updated.');
      } else {
        await api.crearProcedimiento(payload);
        resetProcForm();
        await syncAndNotify(isEs ? 'Procedimiento agregado al catálogo.' : 'Procedure added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  const q = search.trim().toLowerCase();

  const filteredTrat = tratamientos.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      x.categoria.toLowerCase().includes(q)
  );
  const filteredCons = consultorios.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.ubicacion || '').toLowerCase().includes(q)
  );
  const filteredMed = medicamentos.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.presentacion || '').toLowerCase().includes(q)
  );
  const filteredTipos = tiposArchivo.filter(
    (x) => x.nombre.toLowerCase().includes(q) || x.codigo.toLowerCase().includes(q)
  );
  const filteredPostop = recomendacionesPostop.filter(
    (x) =>
      x.titulo.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      x.categoria.toLowerCase().includes(q) ||
      x.contenido.toLowerCase().includes(q)
  );
  const filteredAseg = aseguradoras.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.telefonoContacto || '').toLowerCase().includes(q) ||
      (x.notas || '').toLowerCase().includes(q)
  );
  const filteredPat = antecedentesPatologicos.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.descripcion || '').toLowerCase().includes(q)
  );
  const filteredClasifMed = clasificacionMedicamentos.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.descripcion || '').toLowerCase().includes(q)
  );
  const filteredProc = procedimientos.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.descripcion || '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      {/* Section Hero */}
      <div className="p-6 rounded-3xl bg-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-xs font-bold uppercase tracking-wider mb-2">
            <span>Muluc Clinic EHR</span> • <span>{isEs ? 'Administración de Catálogos' : 'Catalog Management'}</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
            {isEs ? 'Catálogos Maestros del Consultorio' : 'Dental Clinic Master Catalogs'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            {isEs
              ? 'Configura los tratamientos, consultorios/sillones, medicamentos y tipos de archivo clínico disponibles en los formularios.'
              : 'Manage treatments, clinic rooms, medications, and clinical file types used across all forms.'}
          </p>
        </div>
        {!canEdit && (
          <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-semibold">
            {isEs ? 'Modo solo lectura (Recepción)' : 'Read-only mode'}
          </span>
        )}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'tratamientos', label: isEs ? 'Tratamientos' : 'Treatments', icon: Stethoscope, count: tratamientos.length },
              { key: 'consultorios', label: isEs ? 'Consultorios' : 'Clinic Rooms', icon: Building2, count: consultorios.length },
              { key: 'medicamentos', label: isEs ? 'Medicamentos' : 'Medications', icon: Pill, count: medicamentos.length },
              { key: 'tipos_archivo', label: isEs ? 'Tipos de Archivo' : 'File Types', icon: FileType, count: tiposArchivo.length },
              { key: 'recomendaciones_postop', label: isEs ? 'Postoperatorias' : 'Post-Op Rx', icon: ClipboardList, count: recomendacionesPostop.length },
              { key: 'aseguradoras', label: isEs ? 'Aseguradoras' : 'Insurers', icon: ShieldCheck, count: aseguradoras.length },
              { key: 'antecedentes_patologicos', label: isEs ? 'Ant. Patológicos' : 'Pathological', icon: Activity, count: antecedentesPatologicos.length },
              { key: 'clasificacion_medicamentos', label: isEs ? 'Clasif. Medicamentos' : 'Med. Classes', icon: Tags, count: clasificacionMedicamentos.length },
              { key: 'procedimientos', label: isEs ? 'Procedimientos' : 'Procedures', icon: ListChecks, count: procedimientos.length },
            ] as const
          ).map(({ key, label, icon: Icon, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setSearch('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                tab === key
                  ? 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand shadow-cyan-glow'
                  : 'bg-card border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[11px]">{count}</span>
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isEs ? 'Filtrar catálogo...' : 'Filter catalog...'}
          className="w-full lg:w-72 px-4 py-2.5 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-sm placeholder-slate-500"
        />
      </div>

      {/* Main Content Card */}
      <div className="p-6 rounded-3xl bg-card border border-white/10 space-y-6">
        {loading ? (
          <p className="text-sm text-slate-400 text-center py-8">{isEs ? 'Cargando catálogos...' : 'Loading...'}</p>
        ) : (
          <>
            {/* ============================================================= */}
            {/* TAB 1: CATÁLOGO DE TRATAMIENTOS                               */}
            {/* ============================================================= */}
            {tab === 'tratamientos' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitTratamiento}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editTratId
                          ? isEs
                            ? 'Editar Tratamiento'
                            : 'Edit Treatment'
                          : isEs
                            ? '+ Agregar Nuevo Tratamiento'
                            : '+ Add New Treatment'}
                      </p>
                      {editTratId && (
                        <button
                          type="button"
                          onClick={resetTratForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> {isEs ? 'Cancelar edición' : 'Cancel'}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                      <input
                        type="text"
                        required
                        value={tratForm.codigo}
                        onChange={(e) => setTratForm({ ...tratForm, codigo: e.target.value })}
                        placeholder="Código (ej. ORTO-001) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={tratForm.nombre}
                        onChange={(e) => setTratForm({ ...tratForm, nombre: e.target.value })}
                        placeholder="Nombre del tratamiento *"
                        className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={tratForm.categoria}
                        onChange={(e) => setTratForm({ ...tratForm, categoria: e.target.value })}
                        placeholder="Categoría *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={tratForm.precioBase}
                        onChange={(e) => setTratForm({ ...tratForm, precioBase: e.target.value })}
                        placeholder="Precio MXN *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="number"
                        min="5"
                        required
                        value={tratForm.duracionEstimadaMin}
                        onChange={(e) => setTratForm({ ...tratForm, duracionEstimadaMin: e.target.value })}
                        placeholder="Minutos"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={tratForm.descripcion}
                        onChange={(e) => setTratForm({ ...tratForm, descripcion: e.target.value })}
                        placeholder={isEs ? 'Descripción clínica del procedimiento (opcional)' : 'Description'}
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editTratId ? (isEs ? 'Guardar cambios' : 'Save') : isEs ? 'Agregar' : 'Add'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredTrat.map((item) => {
                    const active = item.activo !== false;
                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                          active ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                            <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-indigo-200 text-[10px] font-bold">
                              {item.categoria}
                            </span>
                            {!active && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                                Inactivo
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-sm text-white">{item.nombre}</p>
                          {item.descripcion && <p className="text-xs text-slate-400">{item.descripcion}</p>}
                          <p className="text-xs font-mono text-emerald-300 font-bold">
                            {currency(item.precioBase)} · {item.duracionEstimadaMin} min
                          </p>
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditTratId(item.id);
                                setTratForm({
                                  codigo: item.codigo,
                                  nombre: item.nombre,
                                  categoria: item.categoria,
                                  descripcion: item.descripcion || '',
                                  precioBase: String(item.precioBase),
                                  duracionEstimadaMin: String(item.duracionEstimadaMin),
                                });
                              }}
                              title="Editar"
                              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                api
                                  .cambiarEstadoTratamiento(item.id, !active)
                                  .then(() => syncAndNotify(active ? 'Tratamiento desactivado.' : 'Tratamiento activado.'))
                                  .catch((e) => onToast((e as Error).message, true))
                              }
                              title={active ? 'Desactivar' : 'Activar'}
                              className={`p-2 rounded-lg cursor-pointer ${
                                active
                                  ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                  : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 2: CATÁLOGO DE CONSULTORIOS                               */}
            {/* ============================================================= */}
            {tab === 'consultorios' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitConsultorio}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editConsId ? 'Editar Consultorio / Sillón' : '+ Agregar Nuevo Consultorio / Sillón'}
                      </p>
                      {editConsId && (
                        <button
                          type="button"
                          onClick={resetConsForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={consForm.codigo}
                        onChange={(e) => setConsForm({ ...consForm, codigo: e.target.value })}
                        placeholder="Código (ej. CONS-05) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={consForm.nombre}
                        onChange={(e) => setConsForm({ ...consForm, nombre: e.target.value })}
                        placeholder="Nombre (ej. Sillón 4 - Pediatría) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={consForm.ubicacion}
                        onChange={(e) => setConsForm({ ...consForm, ubicacion: e.target.value })}
                        placeholder="Ubicación (ej. Planta Alta)"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={consForm.equipamiento}
                        onChange={(e) => setConsForm({ ...consForm, equipamiento: e.target.value })}
                        placeholder="Equipamiento disponible (ej. Rayos X digital, cámara intraoral)"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editConsId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredCons.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          {item.ubicacion && (
                            <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-300 text-[10px]">
                              {item.ubicacion}
                            </span>
                          )}
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.nombre}</p>
                        {item.equipamiento && <p className="text-xs text-slate-400">{item.equipamiento}</p>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditConsId(item.id);
                              setConsForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                ubicacion: item.ubicacion || '',
                                equipamiento: item.equipamiento || '',
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoConsultorio(item.id, !item.activo)
                                .then(() => syncAndNotify(item.activo ? 'Consultorio desactivado.' : 'Consultorio activado.'))
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 3: CATÁLOGO DE MEDICAMENTOS                               */}
            {/* ============================================================= */}
            {tab === 'medicamentos' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitMedicamento}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editMedId ? 'Editar Medicamento' : '+ Agregar Nuevo Medicamento'}
                      </p>
                      {editMedId && (
                        <button
                          type="button"
                          onClick={resetMedForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="text"
                        required
                        value={medForm.codigo}
                        onChange={(e) => setMedForm({ ...medForm, codigo: e.target.value })}
                        placeholder="Código (ej. MED-007) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={medForm.nombre}
                        onChange={(e) => setMedForm({ ...medForm, nombre: e.target.value })}
                        placeholder="Nombre comercial / genérico *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={medForm.principioActivo}
                        onChange={(e) => setMedForm({ ...medForm, principioActivo: e.target.value })}
                        placeholder="Principio activo"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={medForm.presentacion}
                        onChange={(e) => setMedForm({ ...medForm, presentacion: e.target.value })}
                        placeholder="Presentación (ej. Cápsulas 500mg)"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="text"
                        value={medForm.dosisSugerida}
                        onChange={(e) => setMedForm({ ...medForm, dosisSugerida: e.target.value })}
                        placeholder="Dosis sugerida"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={medForm.frecuenciaSugerida}
                        onChange={(e) => setMedForm({ ...medForm, frecuenciaSugerida: e.target.value })}
                        placeholder="Frecuencia sugerida"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={medForm.duracionSugerida}
                        onChange={(e) => setMedForm({ ...medForm, duracionSugerida: e.target.value })}
                        placeholder="Duración sugerida"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={medForm.viaAdministracion}
                        onChange={(e) => setMedForm({ ...medForm, viaAdministracion: e.target.value })}
                        placeholder="Vía (Oral, Sublingual...)"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={medForm.indicacionesDefault}
                        onChange={(e) => setMedForm({ ...medForm, indicacionesDefault: e.target.value })}
                        placeholder="Indicaciones sugeridas (ej. Tomar con alimentos)"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editMedId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredMed.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-200 text-[10px]">
                            {item.viaAdministracion}
                          </span>
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">
                          {item.nombre} {item.presentacion ? `— ${item.presentacion}` : ''}
                        </p>
                        <p className="text-xs text-cyanBrand">
                          {[item.dosisSugerida, item.frecuenciaSugerida, item.duracionSugerida].filter(Boolean).join(' · ')}
                        </p>
                        {item.indicacionesDefault && (
                          <p className="text-xs text-slate-400">{item.indicacionesDefault}</p>
                        )}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditMedId(item.id);
                              setMedForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                principioActivo: item.principioActivo || '',
                                presentacion: item.presentacion || '',
                                dosisSugerida: item.dosisSugerida || '',
                                frecuenciaSugerida: item.frecuenciaSugerida || '',
                                duracionSugerida: item.duracionSugerida || '',
                                viaAdministracion: item.viaAdministracion,
                                indicacionesDefault: item.indicacionesDefault || '',
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoMedicamento(item.id, !item.activo)
                                .then(() => syncAndNotify(item.activo ? 'Medicamento desactivado.' : 'Medicamento activado.'))
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 4: CATÁLOGO DE TIPOS DE ARCHIVO CLÍNICO                   */}
            {/* ============================================================= */}
            {tab === 'tipos_archivo' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitTipoArchivo}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editTipoId ? 'Editar Tipo de Archivo' : '+ Agregar Nuevo Tipo de Archivo Clínico'}
                      </p>
                      {editTipoId && (
                        <button
                          type="button"
                          onClick={resetTipoForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        pattern="[a-z0-9_\-]+"
                        value={tipoForm.codigo}
                        onChange={(e) => setTipoForm({ ...tipoForm, codigo: e.target.value })}
                        placeholder="Código slug (ej. escaneo_3d) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={tipoForm.nombre}
                        onChange={(e) => setTipoForm({ ...tipoForm, nombre: e.target.value })}
                        placeholder="Nombre visible (ej. Escaneo Intraoral 3D) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={tipoForm.extensionesPermitidas}
                        onChange={(e) => setTipoForm({ ...tipoForm, extensionesPermitidas: e.target.value })}
                        placeholder="Extensiones (ej. image/*,.pdf,.stl)"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={tipoForm.descripcion}
                        onChange={(e) => setTipoForm({ ...tipoForm, descripcion: e.target.value })}
                        placeholder="Descripción del tipo de archivo"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editTipoId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredTipos.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-300 font-mono text-[10px]">
                            {item.extensionesPermitidas}
                          </span>
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.nombre}</p>
                        {item.descripcion && <p className="text-xs text-slate-400">{item.descripcion}</p>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditTipoId(item.id);
                              setTipoForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                descripcion: item.descripcion || '',
                                extensionesPermitidas: item.extensionesPermitidas,
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoTipoArchivo(item.id, !item.activo)
                                .then(() => syncAndNotify(item.activo ? 'Tipo de archivo desactivado.' : 'Tipo de archivo activado.'))
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 5: RECOMENDACIONES POSTOPERATORIAS (PARA RECETAS)         */}
            {/* ============================================================= */}
            {tab === 'recomendaciones_postop' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitPostop}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editPostopId
                          ? 'Editar Recomendación Postoperatoria'
                          : '+ Agregar Recomendación Postoperatoria (para Recetas)'}
                      </p>
                      {editPostopId && (
                        <button
                          type="button"
                          onClick={resetPostopForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="text"
                        required
                        value={postopForm.codigo}
                        onChange={(e) => setPostopForm({ ...postopForm, codigo: e.target.value })}
                        placeholder="Código (ej. POST-CIR) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={postopForm.titulo}
                        onChange={(e) => setPostopForm({ ...postopForm, titulo: e.target.value })}
                        placeholder="Título (ej. Extracción / Cirugía Oral) *"
                        className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={postopForm.categoria}
                        onChange={(e) => setPostopForm({ ...postopForm, categoria: e.target.value })}
                        placeholder="Categoría (ej. Cirugía) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={postopForm.contenido}
                      onChange={(e) => setPostopForm({ ...postopForm, contenido: e.target.value })}
                      placeholder="Texto completo de recomendaciones postoperatorias que se insertará en la receta médica *"
                      className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editPostopId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredPostop.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          <span className="px-2 py-0.5 rounded-md bg-indigoBrand/25 text-indigo-200 text-[10px] font-bold">
                            {item.categoria}
                          </span>
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.titulo}</p>
                        <p className="text-xs text-slate-300 leading-relaxed">{item.contenido}</p>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditPostopId(item.id);
                              setPostopForm({
                                codigo: item.codigo,
                                titulo: item.titulo,
                                categoria: item.categoria,
                                contenido: item.contenido,
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoRecomendacionPostop(item.id, !item.activo)
                                .then(() =>
                                  syncAndNotify(
                                    item.activo ? 'Recomendación desactivada.' : 'Recomendación activada.'
                                  )
                                )
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 6: CATÁLOGO DE ASEGURADORAS                               */}
            {/* ============================================================= */}
            {tab === 'aseguradoras' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitAseguradora}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editAsegId ? 'Editar Aseguradora' : '+ Agregar Nueva Aseguradora al Catálogo'}
                      </p>
                      {editAsegId && (
                        <button
                          type="button"
                          onClick={resetAsegForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="text"
                        required
                        value={asegForm.codigo}
                        onChange={(e) => setAsegForm({ ...asegForm, codigo: e.target.value })}
                        placeholder="Código (ej. ASG-GNP) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={asegForm.nombre}
                        onChange={(e) => setAsegForm({ ...asegForm, nombre: e.target.value })}
                        placeholder="Nombre aseguradora (ej. GNP Seguros) *"
                        className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={asegForm.telefonoContacto}
                        onChange={(e) => setAsegForm({ ...asegForm, telefonoContacto: e.target.value })}
                        placeholder="Teléfono contacto (opcional)"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={asegForm.notas}
                        onChange={(e) => setAsegForm({ ...asegForm, notas: e.target.value })}
                        placeholder="Notas / cobertura (ej. Red dental, reembolso, convenio...)"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editAsegId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredAseg.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          {item.telefonoContacto && (
                            <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-300 font-mono text-[10px]">
                              Tel: {item.telefonoContacto}
                            </span>
                          )}
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.nombre}</p>
                        {item.notas && <p className="text-xs text-slate-400">{item.notas}</p>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditAsegId(item.id);
                              setAsegForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                telefonoContacto: item.telefonoContacto || '',
                                notas: item.notas || '',
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoAseguradora(item.id, !item.activo)
                                .then(() =>
                                  syncAndNotify(
                                    item.activo ? 'Aseguradora desactivada.' : 'Aseguradora activada.'
                                  )
                                )
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 7: CATÁLOGO DE ANTECEDENTES PATOLÓGICOS                   */}
            {/* ============================================================= */}
            {tab === 'antecedentes_patologicos' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitPatologico}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editPatId
                          ? 'Editar Antecedente Patológico'
                          : '+ Agregar Antecedente Patológico al Catálogo'}
                      </p>
                      {editPatId && (
                        <button
                          type="button"
                          onClick={resetPatForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={patForm.codigo}
                        onChange={(e) => setPatForm({ ...patForm, codigo: e.target.value })}
                        placeholder="Código (ej. PAT-ASMA) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={patForm.nombre}
                        onChange={(e) => setPatForm({ ...patForm, nombre: e.target.value })}
                        placeholder="Nombre (ej. Asma, Tiroides, Artritis...) *"
                        className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={patForm.descripcion}
                        onChange={(e) => setPatForm({ ...patForm, descripcion: e.target.value })}
                        placeholder="Descripción clínica (opcional)"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editPatId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredPat.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.nombre}</p>
                        {item.descripcion && <p className="text-xs text-slate-400">{item.descripcion}</p>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditPatId(item.id);
                              setPatForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                descripcion: item.descripcion || '',
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoAntecedentePatologico(item.id, !item.activo)
                                .then(() =>
                                  syncAndNotify(
                                    item.activo
                                      ? 'Antecedente patológico desactivado.'
                                      : 'Antecedente patológico activado.'
                                  )
                                )
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 8: CATÁLOGO DE CLASIFICACIÓN GENERAL DE MEDICAMENTOS      */}
            {/* ============================================================= */}
            {tab === 'clasificacion_medicamentos' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitClasifMed}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editClasifMedId
                          ? 'Editar Clasificación de Medicamento'
                          : '+ Agregar Clasificación de Medicamento al Catálogo'}
                      </p>
                      {editClasifMedId && (
                        <button
                          type="button"
                          onClick={resetClasifMedForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={clasifMedForm.codigo}
                        onChange={(e) => setClasifMedForm({ ...clasifMedForm, codigo: e.target.value })}
                        placeholder="Código (ej. CLM-ANTICOAG) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={clasifMedForm.nombre}
                        onChange={(e) => setClasifMedForm({ ...clasifMedForm, nombre: e.target.value })}
                        placeholder="Clasificación (ej. Antibiótico, Anticoagulante...) *"
                        className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={clasifMedForm.descripcion}
                        onChange={(e) => setClasifMedForm({ ...clasifMedForm, descripcion: e.target.value })}
                        placeholder="Descripción clínica (opcional)"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editClasifMedId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredClasifMed.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.nombre}</p>
                        {item.descripcion && <p className="text-xs text-slate-400">{item.descripcion}</p>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditClasifMedId(item.id);
                              setClasifMedForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                descripcion: item.descripcion || '',
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoClasificacionMedicamento(item.id, !item.activo)
                                .then(() =>
                                  syncAndNotify(
                                    item.activo
                                      ? 'Clasificación de medicamento desactivada.'
                                      : 'Clasificación de medicamento activada.'
                                  )
                                )
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 9: CATÁLOGO DE PROCEDIMIENTOS REALIZADOS                  */}
            {/* ============================================================= */}
            {tab === 'procedimientos' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitProcedimiento}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editProcId
                          ? 'Editar Procedimiento Realizado'
                          : '+ Agregar Procedimiento al Catálogo'}
                      </p>
                      {editProcId && (
                        <button
                          type="button"
                          onClick={resetProcForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar edición
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={procForm.codigo}
                        onChange={(e) => setProcForm({ ...procForm, codigo: e.target.value })}
                        placeholder="Código (ej. PROC-ORTO) *"
                        className="px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={procForm.nombre}
                        onChange={(e) => setProcForm({ ...procForm, nombre: e.target.value })}
                        placeholder="Nombre (ej. Preventivo, Cirugía, Ortodoncia...) *"
                        className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={procForm.descripcion}
                        onChange={(e) => setProcForm({ ...procForm, descripcion: e.target.value })}
                        placeholder="Descripción clínica (opcional)"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editProcId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredProc.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyanBrand">{item.codigo}</span>
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.nombre}</p>
                        {item.descripcion && <p className="text-xs text-slate-400">{item.descripcion}</p>}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditProcId(item.id);
                              setProcForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                descripcion: item.descripcion || '',
                              });
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .cambiarEstadoProcedimiento(item.id, !item.activo)
                                .then(() =>
                                  syncAndNotify(
                                    item.activo
                                      ? 'Procedimiento desactivado.'
                                      : 'Procedimiento activado.'
                                  )
                                )
                                .catch((e) => onToast((e as Error).message, true))
                            }
                            className={`p-2 rounded-lg cursor-pointer ${
                              item.activo
                                ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
