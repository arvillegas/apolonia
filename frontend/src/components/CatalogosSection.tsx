import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  BookOpenCheck,
  Building2,
  ClipboardList,
  Edit3,
  FileSignature,
  FileText,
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
import { PlantillaRecetaEditor } from './PlantillaRecetaEditor';
import { RequiredMark } from './RequiredMark';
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
  | 'procedimientos'
  | 'cie10'
  | 'consentimientos'
  | 'plantilla_receta';

interface Props {
  currentUser: UserProfile;
  lang: Lang;
  onCatalogsChanged: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const currency = (n: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);

const ODONTOGRAMA_HERRAMIENTAS = [
  { id: 'caries', labelEs: 'Caries', labelEn: 'Caries', color: '#EF4444' },
  { id: 'obturacion', labelEs: 'Obturación / Resina', labelEn: 'Filling / Resin', color: '#3B82F6' },
  { id: 'sellante', labelEs: 'Sellante', labelEn: 'Sealant', color: '#06B6D4' },
  { id: 'fractura', labelEs: 'Fractura', labelEn: 'Fracture', color: '#F59E0B' },
  { id: 'corona', labelEs: 'Corona', labelEn: 'Crown', color: '#EAB308' },
  { id: 'endodoncia', labelEs: 'Endodoncia', labelEn: 'Root Canal', color: '#A855F7' },
  { id: 'extraccion_indicada', labelEs: 'Extracción ind.', labelEn: 'Extraction', color: '#F43F5E' },
  { id: 'ausente', labelEs: 'Ausente', labelEn: 'Missing', color: '#64748B' },
  { id: 'implante', labelEs: 'Implante', labelEn: 'Implant', color: '#10B981' },
  { id: 'protesis', labelEs: 'Prótesis', labelEn: 'Prosthesis', color: '#6366F1' },
] as const;

const DEFAULT_PROCEDIMIENTO_NAMES = [
  'Preventivo',
  'Cirugía',
  'Prótesis',
  'Endodoncia',
  'Periodoncia',
  'Operatoria',
];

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
  const [cie10List, setCie10List] = useState<CatalogoCie10[]>([]);
  const [plantillasConsentimiento, setPlantillasConsentimiento] = useState<CatalogoPlantillaConsentimiento[]>([]);

  // Form states — Tratamientos
  const [editTratId, setEditTratId] = useState<string | null>(null);
  const [tratForm, setTratForm] = useState({
    codigo: '',
    nombre: '',
    categoria: '',
    herramientaActiva: '',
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
  const [medClasifFilter, setMedClasifFilter] = useState<string>('ALL');
  const [medForm, setMedForm] = useState({
    codigo: '',
    nombre: '',
    clasificacionId: '',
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

  // Form states — CIE-10
  const [editCieId, setEditCieId] = useState<string | null>(null);
  const [cieForm, setCieForm] = useState({
    codigo: '',
    nombre: '',
  });

  // Form states — Plantillas de Consentimiento Informado
  const [editConsentId, setEditConsentId] = useState<string | null>(null);
  const [consentForm, setConsentForm] = useState({
    codigo: '',
    nombre: '',
    procedimientoRelacionado: '',
    cuerpoPlantilla:
      'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), autorizo al/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} a realizar el tratamiento de: {{TRATAMIENTO}} en pieza(s) {{PIEZAS_FDI}}, bajo el diagnóstico: {{DIAGNOSTICO}}.\n\nHe informado mis antecedentes médicos y alergias ({{PACIENTE_ALERGIAS}}) y comprendo los riesgos, beneficios y alternativas descritos.',
    riesgosDefault: '',
    beneficiosDefault: '',
    alternativasDefault: '',
    cuidadosDefault: '',
    requiereTestigos: true,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tr, co, me, ta, po, asg, pat, clm, prc, cie, con] = await Promise.all([
        api.getCatalogoTratamientos(true),
        api.getCatalogoConsultorios(true),
        api.getCatalogoMedicamentos(true),
        api.getCatalogoTiposArchivo(true),
        api.getCatalogoRecomendacionesPostop(true),
        api.getCatalogoAseguradoras(true),
        api.getCatalogoAntecedentesPatologicos(true),
        api.getCatalogoClasificacionMedicamentos(true),
        api.getCatalogoProcedimientos(true),
        api.getCatalogoCie10(true),
        api.getCatalogoPlantillasConsentimiento(true).catch(() => []),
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
      setCie10List(cie);
      setPlantillasConsentimiento(con);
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
      categoria: '',
      herramientaActiva: '',
      descripcion: '',
      precioBase: '',
      duracionEstimadaMin: '45',
    });
  }

  async function submitTratamiento(e: FormEvent) {
    e.preventDefault();
    if (!tratForm.herramientaActiva.trim()) {
      onToast(
        isEs
          ? 'Selecciona la herramienta activa del odontograma.'
          : 'Please select an active odontogram tool.',
        true
      );
      return;
    }
    try {
      const payload = {
        codigo: tratForm.codigo,
        nombre: tratForm.nombre,
        categoria: tratForm.categoria,
        herramientaActiva: tratForm.herramientaActiva.trim(),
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
      clasificacionId: '',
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
    if (!medForm.clasificacionId) {
      onToast(
        isEs
          ? 'Selecciona la clasificación del medicamento.'
          : 'Please select a medication classification.',
        true
      );
      return;
    }
    try {
      const payload = {
        codigo: medForm.codigo,
        nombre: medForm.nombre,
        clasificacionId: medForm.clasificacionId,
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

  // --- Handlers: CIE-10 ---
  function resetCieForm() {
    setEditCieId(null);
    setCieForm({ codigo: '', nombre: '' });
  }

  async function submitCie10(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: cieForm.codigo.toUpperCase().trim(),
        nombre: cieForm.nombre.trim(),
      };
      if (editCieId) {
        await api.actualizarCie10(editCieId, payload);
        resetCieForm();
        await syncAndNotify(isEs ? 'Código CIE-10 actualizado.' : 'ICD-10 code updated.');
      } else {
        await api.crearCie10(payload);
        resetCieForm();
        await syncAndNotify(isEs ? 'Código CIE-10 agregado al catálogo.' : 'ICD-10 code added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  // --- Handlers: Plantillas de Consentimiento Informado ---
  function resetConsentForm() {
    setEditConsentId(null);
    setConsentForm({
      codigo: '',
      nombre: '',
      procedimientoRelacionado: '',
      cuerpoPlantilla:
        'Yo, {{PACIENTE_NOMBRE}} (Expediente {{PACIENTE_EXPEDIENTE}}, {{PACIENTE_EDAD}}), autorizo al/la {{DOCTOR_NOMBRE}} ({{DOCTOR_PROFESION}}, Céd. Prof. {{DOCTOR_CEDULA}}) en {{CLINICA_NOMBRE}} a realizar el tratamiento de: {{TRATAMIENTO}} en pieza(s) {{PIEZAS_FDI}}, bajo el diagnóstico: {{DIAGNOSTICO}}.\n\nHe informado mis antecedentes médicos y alergias ({{PACIENTE_ALERGIAS}}) y comprendo los riesgos, beneficios y alternativas descritos.',
      riesgosDefault: '',
      beneficiosDefault: '',
      alternativasDefault: '',
      cuidadosDefault: '',
      requiereTestigos: true,
    });
  }

  async function submitPlantillaConsentimiento(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        codigo: consentForm.codigo.toUpperCase().trim(),
        nombre: consentForm.nombre.trim(),
        procedimientoRelacionado: consentForm.procedimientoRelacionado || null,
        cuerpoPlantilla: consentForm.cuerpoPlantilla.trim(),
        riesgosDefault: consentForm.riesgosDefault.trim(),
        beneficiosDefault: consentForm.beneficiosDefault.trim() || null,
        alternativasDefault: consentForm.alternativasDefault.trim() || null,
        cuidadosDefault: consentForm.cuidadosDefault.trim() || null,
        requiereTestigos: consentForm.requiereTestigos,
      };
      if (editConsentId) {
        await api.actualizarPlantillaConsentimiento(editConsentId, payload);
        resetConsentForm();
        await syncAndNotify(isEs ? 'Plantilla de consentimiento actualizada.' : 'Consent template updated.');
      } else {
        await api.crearPlantillaConsentimiento(payload);
        resetConsentForm();
        await syncAndNotify(isEs ? 'Plantilla de consentimiento agregada.' : 'Consent template added.');
      }
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }

  const q = search.trim().toLowerCase();
  const qNorm = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const filteredTrat = tratamientos.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      x.categoria.toLowerCase().includes(q) ||
      (x.herramientaActiva || '').toLowerCase().includes(q)
  );
  const activeProcedimientoNames =
    procedimientos.filter((p) => p.activo).length > 0
      ? procedimientos.filter((p) => p.activo).map((p) => p.nombre)
      : DEFAULT_PROCEDIMIENTO_NAMES;
  const filteredCons = consultorios.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.ubicacion || '').toLowerCase().includes(q)
  );
  const activeClasificacionesMed = clasificacionMedicamentos.filter((c) => c.activo);
  const filteredMed = medicamentos.filter((x) => {
    const matchesClasif =
      medClasifFilter === 'ALL'
        ? true
        : medClasifFilter === 'UNASSIGNED'
          ? !x.clasificacionId
          : x.clasificacionId === medClasifFilter;
    const matchesText =
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.presentacion || '').toLowerCase().includes(q) ||
      (x.principioActivo || '').toLowerCase().includes(q) ||
      (x.clasificacionNombre || '').toLowerCase().includes(q) ||
      (x.clasificacionCodigo || '').toLowerCase().includes(q);
    return matchesClasif && matchesText;
  });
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
  const filteredCie10 = cie10List.filter((x) => {
    if (!qNorm) return true;
    const codeNorm = x.codigo.toLowerCase().replace(/\./g, '');
    const qNoDot = qNorm.replace(/\./g, '');
    const nameNorm = x.nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return x.codigo.toLowerCase().includes(qNorm) || codeNorm.includes(qNoDot) || nameNorm.includes(qNorm);
  });
  const filteredConsent = plantillasConsentimiento.filter(
    (x) =>
      x.nombre.toLowerCase().includes(q) ||
      x.codigo.toLowerCase().includes(q) ||
      (x.procedimientoRelacionado || '').toLowerCase().includes(q) ||
      x.riesgosDefault.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      {/* Section Hero */}
      <div className="p-6 rounded-3xl bg-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyanBrand/15 text-cyanBrand text-xs font-bold uppercase tracking-wider mb-2">
            <span>Apolonia</span> • <span>{isEs ? 'Administración de Catálogos' : 'Catalog Management'}</span>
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
              { key: 'cie10', label: 'CIE-10', icon: BookOpenCheck, count: cie10List.length },
              { key: 'consentimientos', label: isEs ? 'Consentimientos' : 'Consents', icon: FileSignature, count: plantillasConsentimiento.length },
              { key: 'plantilla_receta', label: isEs ? 'Plantilla Receta' : 'Rx Template', icon: FileText, count: 1 },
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
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? '1. Procedimiento' : '1. Procedure'}
                          <RequiredMark />
                        </label>
                        <select
                          required
                          value={tratForm.categoria}
                          onChange={(e) => setTratForm({ ...tratForm, categoria: e.target.value })}
                          aria-label={isEs ? 'Procedimiento' : 'Procedure'}
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-cyanBrand/40 text-white text-xs sm:text-sm font-semibold"
                        >
                          <option value="">
                            {isEs ? 'Seleccionar Procedimiento' : 'Select Procedure'}
                          </option>
                          {activeProcedimientoNames.map((procName) => (
                            <option key={procName} value={procName}>
                              {procName}
                            </option>
                          ))}
                          {tratForm.categoria &&
                            !activeProcedimientoNames.some(
                              (p) => p.toLowerCase() === tratForm.categoria.toLowerCase()
                            ) && <option value={tratForm.categoria}>{tratForm.categoria}</option>}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? '2. Nombre del tratamiento' : '2. Treatment name'}
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          disabled={!tratForm.categoria}
                          value={tratForm.nombre}
                          onChange={(e) => setTratForm({ ...tratForm, nombre: e.target.value })}
                          placeholder={
                            tratForm.categoria
                              ? isEs
                                ? 'Ej. Resina compuesta posterior'
                                : 'e.g. Posterior composite resin'
                              : isEs
                                ? 'Selecciona un Procedimiento primero...'
                                : 'Select a Procedure first...'
                          }
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Código' : 'Code'}
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={tratForm.codigo}
                          onChange={(e) => setTratForm({ ...tratForm, codigo: e.target.value })}
                          placeholder="Ej. OPER-004"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Precio MXN' : 'Price MXN'}
                          <RequiredMark />
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={tratForm.precioBase}
                          onChange={(e) => setTratForm({ ...tratForm, precioBase: e.target.value })}
                          placeholder="0.00"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Herramienta activa (Odontograma)' : 'Active Tool (Odontogram)'}
                          <RequiredMark />
                        </label>
                        <select
                          required
                          value={tratForm.herramientaActiva}
                          onChange={(e) => setTratForm({ ...tratForm, herramientaActiva: e.target.value })}
                          aria-label={isEs ? 'Herramienta activa del odontograma' : 'Odontogram active tool'}
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-cyanBrand/40 text-white text-xs sm:text-sm font-semibold"
                        >
                          <option value="">
                            {isEs ? 'Seleccionar herramienta activa' : 'Select active tool'}
                          </option>
                          {ODONTOGRAMA_HERRAMIENTAS.map((tool) => (
                            <option key={tool.id} value={tool.id}>
                              {isEs ? tool.labelEs : tool.labelEn}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Minutos' : 'Minutes'}
                          <RequiredMark />
                        </label>
                        <input
                          type="number"
                          min="5"
                          required
                          value={tratForm.duracionEstimadaMin}
                          onChange={(e) => setTratForm({ ...tratForm, duracionEstimadaMin: e.target.value })}
                          placeholder="45"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Descripción clínica (opcional)' : 'Description (optional)'}
                        </label>
                        <input
                          type="text"
                          value={tratForm.descripcion}
                          onChange={(e) => setTratForm({ ...tratForm, descripcion: e.target.value })}
                          placeholder={isEs ? 'Descripción clínica del tratamiento' : 'Description'}
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>

                      <button
                        type="submit"
                        className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editTratId ? (isEs ? 'Guardar' : 'Save') : isEs ? 'Agregar' : 'Add'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredTrat.map((item) => {
                    const active = item.activo !== false;
                    const toolMeta = ODONTOGRAMA_HERRAMIENTAS.find((t) => t.id === item.herramientaActiva);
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
                              {isEs ? 'Proc:' : 'Proc:'} {item.categoria}
                            </span>
                            {toolMeta && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-slate-200 text-[10px] font-bold">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: toolMeta.color }}
                                />
                                {isEs ? toolMeta.labelEs : toolMeta.labelEn}
                              </span>
                            )}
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
                                  herramientaActiva: item.herramientaActiva || '',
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
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={consForm.codigo}
                          onChange={(e) => setConsForm({ ...consForm, codigo: e.target.value })}
                          placeholder="Ej. CONS-05"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Nombre
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={consForm.nombre}
                          onChange={(e) => setConsForm({ ...consForm, nombre: e.target.value })}
                          placeholder="Ej. Sillón 4 - Pediatría"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Ubicación</label>
                        <input
                          type="text"
                          value={consForm.ubicacion}
                          onChange={(e) => setConsForm({ ...consForm, ubicacion: e.target.value })}
                          placeholder="Ej. Planta Alta"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Clasificación de medicamento' : 'Medication classification'}
                          <RequiredMark />
                        </label>
                        <select
                          required
                          value={medForm.clasificacionId}
                          onChange={(e) => setMedForm({ ...medForm, clasificacionId: e.target.value })}
                          aria-label={isEs ? 'Clasificación de medicamento' : 'Medication classification'}
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-cyanBrand/40 text-white text-xs sm:text-sm font-semibold"
                        >
                          <option value="">
                            {isEs ? 'Seleccionar clasificación...' : 'Select classification...'}
                          </option>
                          {activeClasificacionesMed.map((cl) => (
                            <option key={cl.id} value={cl.id}>
                              {cl.nombre} ({cl.codigo})
                            </option>
                          ))}
                          {medForm.clasificacionId &&
                            !activeClasificacionesMed.some((cl) => cl.id === medForm.clasificacionId) &&
                            (() => {
                              const inactiveMatch = clasificacionMedicamentos.find(
                                (cl) => cl.id === medForm.clasificacionId
                              );
                              return inactiveMatch ? (
                                <option value={inactiveMatch.id}>
                                  {inactiveMatch.nombre} ({inactiveMatch.codigo}) — Inactiva
                                </option>
                              ) : null;
                            })()}
                        </select>
                        {activeClasificacionesMed.length === 0 && (
                          <button
                            type="button"
                            onClick={() => setTab('clasificacion_medicamentos')}
                            className="mt-1 text-[10px] font-semibold text-amber-300 hover:underline cursor-pointer"
                          >
                            {isEs
                              ? 'Sin clasificaciones activas · Ir a Clasif. Medicamentos'
                              : 'No active classes · Go to Med. Classes'}
                          </button>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={medForm.codigo}
                          onChange={(e) => setMedForm({ ...medForm, codigo: e.target.value })}
                          placeholder="Ej. MED-007"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Nombre comercial / genérico
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={medForm.nombre}
                          onChange={(e) => setMedForm({ ...medForm, nombre: e.target.value })}
                          placeholder="Ej. Amoxicilina 500mg"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Principio activo</label>
                        <input
                          type="text"
                          value={medForm.principioActivo}
                          onChange={(e) => setMedForm({ ...medForm, principioActivo: e.target.value })}
                          placeholder="Principio activo"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Presentación</label>
                        <input
                          type="text"
                          value={medForm.presentacion}
                          onChange={(e) => setMedForm({ ...medForm, presentacion: e.target.value })}
                          placeholder="Ej. Cápsulas 500mg"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Dosis sugerida</label>
                        <input
                          type="text"
                          value={medForm.dosisSugerida}
                          onChange={(e) => setMedForm({ ...medForm, dosisSugerida: e.target.value })}
                          placeholder="Ej. 1 tableta"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Frecuencia sugerida</label>
                        <input
                          type="text"
                          value={medForm.frecuenciaSugerida}
                          onChange={(e) => setMedForm({ ...medForm, frecuenciaSugerida: e.target.value })}
                          placeholder="Ej. Cada 8 horas"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Duración sugerida</label>
                        <input
                          type="text"
                          value={medForm.duracionSugerida}
                          onChange={(e) => setMedForm({ ...medForm, duracionSugerida: e.target.value })}
                          placeholder="Ej. Durante 5 días"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Vía de administración</label>
                        <input
                          type="text"
                          value={medForm.viaAdministracion}
                          onChange={(e) => setMedForm({ ...medForm, viaAdministracion: e.target.value })}
                          placeholder="Ej. Oral, Sublingual..."
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                      <div className="flex-1">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Indicaciones por defecto (opcional)
                        </label>
                        <input
                          type="text"
                          value={medForm.indicacionesDefault}
                          onChange={(e) => setMedForm({ ...medForm, indicacionesDefault: e.target.value })}
                          placeholder="Ej. Tomar con alimentos"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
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

                {/* Filtro rápido por Clasificación de Medicamentos */}
                {clasificacionMedicamentos.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                      {isEs ? 'Clasificación:' : 'Class:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMedClasifFilter('ALL')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        medClasifFilter === 'ALL'
                          ? 'bg-cyanBrand/20 border-cyanBrand text-cyanBrand'
                          : 'bg-obsidian/70 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {isEs ? 'Todas' : 'All'} ({medicamentos.length})
                    </button>
                    {clasificacionMedicamentos.map((cl) => {
                      const count = medicamentos.filter((m) => m.clasificacionId === cl.id).length;
                      return (
                        <button
                          key={cl.id}
                          type="button"
                          onClick={() => setMedClasifFilter(cl.id)}
                          className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            medClasifFilter === cl.id
                              ? 'bg-indigoBrand/25 border-indigoBrand text-white'
                              : 'bg-obsidian/70 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {cl.nombre} ({count})
                        </button>
                      );
                    })}
                  </div>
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
                          {item.clasificacionNombre ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigoBrand/20 border border-indigoBrand/40 text-indigo-200 text-[10px] font-bold">
                              <Tags className="w-2.5 h-2.5" />
                              {item.clasificacionNombre}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[10px] font-semibold">
                              {isEs ? 'Sin clasificación' : 'Unclassified'}
                            </span>
                          )}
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
                                clasificacionId: item.clasificacionId || '',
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
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código slug
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          pattern="[a-z0-9_\-]+"
                          value={tipoForm.codigo}
                          onChange={(e) => setTipoForm({ ...tipoForm, codigo: e.target.value })}
                          placeholder="Ej. escaneo_3d"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Nombre visible
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={tipoForm.nombre}
                          onChange={(e) => setTipoForm({ ...tipoForm, nombre: e.target.value })}
                          placeholder="Ej. Escaneo Intraoral 3D"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Extensiones permitidas</label>
                        <input
                          type="text"
                          value={tipoForm.extensionesPermitidas}
                          onChange={(e) => setTipoForm({ ...tipoForm, extensionesPermitidas: e.target.value })}
                          placeholder="Ej. image/*,.pdf,.stl"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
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
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={postopForm.codigo}
                          onChange={(e) => setPostopForm({ ...postopForm, codigo: e.target.value })}
                          placeholder="Ej. POST-CIR"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Título
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={postopForm.titulo}
                          onChange={(e) => setPostopForm({ ...postopForm, titulo: e.target.value })}
                          placeholder="Ej. Extracción / Cirugía Oral"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Categoría
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={postopForm.categoria}
                          onChange={(e) => setPostopForm({ ...postopForm, categoria: e.target.value })}
                          placeholder="Ej. Cirugía"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Contenido de recomendaciones postoperatorias
                        <RequiredMark />
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={postopForm.contenido}
                        onChange={(e) => setPostopForm({ ...postopForm, contenido: e.target.value })}
                        placeholder="Texto completo de recomendaciones postoperatorias que se insertará en la receta médica"
                        className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>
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
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={asegForm.codigo}
                          onChange={(e) => setAsegForm({ ...asegForm, codigo: e.target.value })}
                          placeholder="Ej. ASG-GNP"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Nombre aseguradora
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={asegForm.nombre}
                          onChange={(e) => setAsegForm({ ...asegForm, nombre: e.target.value })}
                          placeholder="Ej. GNP Seguros"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Teléfono contacto</label>
                        <input
                          type="text"
                          value={asegForm.telefonoContacto}
                          onChange={(e) => setAsegForm({ ...asegForm, telefonoContacto: e.target.value })}
                          placeholder="Opcional"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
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
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={patForm.codigo}
                          onChange={(e) => setPatForm({ ...patForm, codigo: e.target.value })}
                          placeholder="Ej. PAT-ASMA"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Nombre
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={patForm.nombre}
                          onChange={(e) => setPatForm({ ...patForm, nombre: e.target.value })}
                          placeholder="Ej. Asma, Tiroides, Artritis..."
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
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
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={clasifMedForm.codigo}
                          onChange={(e) => setClasifMedForm({ ...clasifMedForm, codigo: e.target.value })}
                          placeholder="Ej. CLM-ANTICOAG"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Clasificación
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={clasifMedForm.nombre}
                          onChange={(e) => setClasifMedForm({ ...clasifMedForm, nombre: e.target.value })}
                          placeholder="Ej. Antibiótico, Anticoagulante..."
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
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
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Código
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={procForm.codigo}
                          onChange={(e) => setProcForm({ ...procForm, codigo: e.target.value })}
                          placeholder="Ej. PROC-ORTO"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Nombre
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          value={procForm.nombre}
                          onChange={(e) => setProcForm({ ...procForm, nombre: e.target.value })}
                          placeholder="Ej. Preventivo, Cirugía, Ortodoncia..."
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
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

            {/* ============================================================= */}
            {/* TAB 10: CATÁLOGO CIE-10 (RESUMEN PARA ODONTÓLOGOS)            */}
            {/* ============================================================= */}
            {tab === 'cie10' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitCie10}
                    className="p-4 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editCieId
                          ? isEs
                            ? 'Editar Código CIE-10'
                            : 'Edit ICD-10 Code'
                          : isEs
                            ? '+ Agregar Código CIE-10 al Catálogo'
                            : '+ Add ICD-10 Code to Catalog'}
                      </p>
                      {editCieId && (
                        <button
                          type="button"
                          onClick={resetCieForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> {isEs ? 'Cancelar edición' : 'Cancel'}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Clave CIE-10' : 'ICD-10 Code'}
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={20}
                          value={cieForm.codigo}
                          onChange={(e) => setCieForm({ ...cieForm, codigo: e.target.value })}
                          placeholder="Ej. K021"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm font-mono uppercase"
                        />
                      </div>
                      <div className="sm:col-span-7">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Descripción / Nombre del diagnóstico' : 'Diagnosis description'}
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={500}
                          value={cieForm.nombre}
                          onChange={(e) => setCieForm({ ...cieForm, nombre: e.target.value })}
                          placeholder="Ej. CARIES DE LA DENTINA"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editCieId ? (isEs ? 'Guardar' : 'Save') : isEs ? 'Agregar' : 'Add'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {isEs
                      ? `Mostrando ${filteredCie10.length} de ${cie10List.length} códigos CIE-10 (usa el buscador superior para filtrar por clave o nombre).`
                      : `Showing ${filteredCie10.length} of ${cie10List.length} ICD-10 codes (use the top search bar to filter by code or name).`}
                  </span>
                </div>

                {filteredCie10.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-8">
                    {isEs ? 'No se encontraron códigos CIE-10 con ese filtro.' : 'No ICD-10 codes match your search.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[620px] overflow-y-auto pr-1">
                    {filteredCie10.map((item) => (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 ${
                          item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-xs font-bold">
                              {item.codigo}
                            </span>
                            {!item.activo && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                                Inactivo
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm font-semibold text-white leading-snug break-words">
                            {item.nombre}
                          </p>
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditCieId(item.id);
                                setCieForm({
                                  codigo: item.codigo,
                                  nombre: item.nombre,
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
                                  .cambiarEstadoCie10(item.id, !item.activo)
                                  .then(() =>
                                    syncAndNotify(
                                      item.activo ? 'Código CIE-10 desactivado.' : 'Código CIE-10 activado.'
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
                )}
              </div>
            )}

            {/* ============================================================= */}
            {/* TAB 11: PLANTILLAS DE CONSENTIMIENTO INFORMADO                */}
            {/* ============================================================= */}
            {tab === 'consentimientos' && (
              <div className="space-y-6">
                {canEdit && (
                  <form
                    onSubmit={submitPlantillaConsentimiento}
                    className="p-4 sm:p-5 rounded-2xl bg-obsidian/90 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                        {editConsentId
                          ? isEs
                            ? 'Editar Plantilla de Consentimiento Informado'
                            : 'Edit Informed Consent Template'
                          : isEs
                            ? '+ Nueva Plantilla de Consentimiento Informado'
                            : '+ New Informed Consent Template'}
                      </p>
                      {editConsentId && (
                        <button
                          type="button"
                          onClick={resetConsentForm}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> {isEs ? 'Cancelar edición' : 'Cancel'}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Código' : 'Code'}
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={30}
                          value={consentForm.codigo}
                          onChange={(e) => setConsentForm({ ...consentForm, codigo: e.target.value })}
                          placeholder="Ej. CONS-ORTO"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm font-mono uppercase"
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Nombre / Tipo de consentimiento' : 'Consent name / type'}
                          <RequiredMark />
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={150}
                          value={consentForm.nombre}
                          onChange={(e) => setConsentForm({ ...consentForm, nombre: e.target.value })}
                          placeholder="Ej. Consentimiento Informado para Ortodoncia"
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Procedimiento relacionado' : 'Related procedure'}
                        </label>
                        <select
                          value={consentForm.procedimientoRelacionado}
                          onChange={(e) =>
                            setConsentForm({ ...consentForm, procedimientoRelacionado: e.target.value })
                          }
                          className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        >
                          <option value="">{isEs ? 'General / Todos' : 'General / All'}</option>
                          {activeProcedimientoNames.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <label className="block text-[11px] text-slate-400">
                          {isEs ? 'Cuerpo de la plantilla (variables se autocompletan)' : 'Template body (auto-filled variables)'}
                          <RequiredMark />
                        </label>
                        <span className="text-[10px] text-slate-400">
                          {isEs ? 'Haz clic para insertar variable:' : 'Click to insert variable:'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {[
                          '{{PACIENTE_NOMBRE}}',
                          '{{PACIENTE_EXPEDIENTE}}',
                          '{{PACIENTE_EDAD}}',
                          '{{PACIENTE_ALERGIAS}}',
                          '{{DOCTOR_NOMBRE}}',
                          '{{DOCTOR_PROFESION}}',
                          '{{DOCTOR_CEDULA}}',
                          '{{CLINICA_NOMBRE}}',
                          '{{CLINICA_DOMICILIO}}',
                          '{{DIAGNOSTICO}}',
                          '{{TRATAMIENTO}}',
                          '{{PIEZAS_FDI}}',
                          '{{FECHA_ACTUAL}}',
                        ].map((token) => (
                          <button
                            key={token}
                            type="button"
                            onClick={() =>
                              setConsentForm((prev) => ({
                                ...prev,
                                cuerpoPlantilla: `${prev.cuerpoPlantilla}${prev.cuerpoPlantilla.endsWith(' ') ? '' : ' '}${token}`,
                              }))
                            }
                            className="px-2 py-0.5 rounded-md bg-indigoBrand/25 hover:bg-indigoBrand/45 border border-indigoBrand/40 text-cyanBrand font-mono text-[10px] cursor-pointer"
                          >
                            {token}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={4}
                        required
                        value={consentForm.cuerpoPlantilla}
                        onChange={(e) => setConsentForm({ ...consentForm, cuerpoPlantilla: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-rose-300 font-semibold mb-1">
                          {isEs ? 'Riesgos y posibles complicaciones por defecto' : 'Default risks & complications'}
                          <RequiredMark />
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={consentForm.riesgosDefault}
                          onChange={(e) => setConsentForm({ ...consentForm, riesgosDefault: e.target.value })}
                          placeholder="• Dolor o inflamación temporal..."
                          className="w-full px-3 py-2 rounded-xl bg-card border border-rose-400/35 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Beneficios esperados (opcional)' : 'Expected benefits (optional)'}
                        </label>
                        <textarea
                          rows={3}
                          value={consentForm.beneficiosDefault}
                          onChange={(e) => setConsentForm({ ...consentForm, beneficiosDefault: e.target.value })}
                          placeholder="• Recuperación funcional y estética..."
                          className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Alternativas de tratamiento (opcional)' : 'Treatment alternatives (optional)'}
                        </label>
                        <textarea
                          rows={2}
                          value={consentForm.alternativasDefault}
                          onChange={(e) => setConsentForm({ ...consentForm, alternativasDefault: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          {isEs ? 'Cuidados e indicaciones (opcional)' : 'Care instructions (optional)'}
                        </label>
                        <textarea
                          rows={2}
                          value={consentForm.cuidadosDefault}
                          onChange={(e) => setConsentForm({ ...consentForm, cuidadosDefault: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={consentForm.requiereTestigos}
                          onChange={(e) => setConsentForm({ ...consentForm, requiereTestigos: e.target.checked })}
                          className="accent-cyanBrand w-4 h-4"
                        />
                        <span>
                          {isEs
                            ? 'Incluir líneas de firma para 2 Testigos en el PDF'
                            : 'Include 2 Witness signature lines in PDF'}
                        </span>
                      </label>
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {editConsentId ? (isEs ? 'Guardar cambios' : 'Save changes') : isEs ? 'Agregar plantilla' : 'Add template'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredConsent.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                        item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-cyanBrand font-mono text-xs font-bold">
                            {item.codigo}
                          </span>
                          {item.procedimientoRelacionado && (
                            <span className="px-2 py-0.5 rounded-md bg-cyanBrand/15 text-cyanBrand text-[10px] font-bold">
                              {item.procedimientoRelacionado}
                            </span>
                          )}
                          {item.requiereTestigos && (
                            <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-300 text-[10px]">
                              {isEs ? 'Con testigos' : 'With witnesses'}
                            </span>
                          )}
                          {!item.activo && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-white">{item.nombre}</p>
                        <p className="text-[11px] text-rose-200/80 line-clamp-2 whitespace-pre-line">
                          {item.riesgosDefault}
                        </p>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditConsentId(item.id);
                              setConsentForm({
                                codigo: item.codigo,
                                nombre: item.nombre,
                                procedimientoRelacionado: item.procedimientoRelacionado || '',
                                cuerpoPlantilla: item.cuerpoPlantilla,
                                riesgosDefault: item.riesgosDefault,
                                beneficiosDefault: item.beneficiosDefault || '',
                                alternativasDefault: item.alternativasDefault || '',
                                cuidadosDefault: item.cuidadosDefault || '',
                                requiereTestigos: item.requiereTestigos,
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
                                .cambiarEstadoPlantillaConsentimiento(item.id, !item.activo)
                                .then(() =>
                                  syncAndNotify(
                                    item.activo
                                      ? 'Plantilla de consentimiento desactivada.'
                                      : 'Plantilla de consentimiento activada.'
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

            {/* PLANTILLA DE RECETA PDF */}
            {tab === 'plantilla_receta' && (
              <PlantillaRecetaEditor canEdit={canEdit} lang={lang} onToast={onToast} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
