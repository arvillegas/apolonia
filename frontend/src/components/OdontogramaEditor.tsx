import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Copy,
  Eraser,
  Filter,
  GitCompare,
  History,
  Info,
  RotateCcw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useApoloniaVoice } from '../context/ApoloniaVoiceContext';
import {
  isAdultFdi,
  isChildFdi,
  parseOdontogramaVoiceTranscript,
  type OdontogramaVoiceAction,
} from '../utils/odontogramaVoiceParser';
import { OdontogramaVoiceBar, type VoiceCommandLogEntry } from './OdontogramaVoiceBar';
import type { Lang } from '../i18n/translations';
import type {
  Odontograma,
  OdontogramaHistorialItem,
  OdontogramaPieza,
  OdontogramaSurfaceCondition,
  OdontogramaSurfaceKey,
  OdontogramaToothState,
} from '../types/clinic';

export type OdontogramaTool =
  | OdontogramaSurfaceCondition
  | Exclude<OdontogramaToothState, 'normal'>
  | 'sano'
  | 'inspeccionar';

export type FindingFilter =
  | 'todos'
  | OdontogramaSurfaceCondition
  | Exclude<OdontogramaToothState, 'normal'>
  | 'con_nota';

type EditorTab = 'actual' | 'historial';

interface Props {
  pacienteId: string;
  odontograma?: Odontograma | null;
  odontogramaHistorial?: OdontogramaHistorialItem[];
  actualizadoPor?: string | null;
  consultaId?: string | null;
  citaId?: string | null;
  motivoConsulta?: string | null;
  lang: Lang;
  readOnly?: boolean;
  onSaved?: (saved: Odontograma) => void;
  onToast?: (msg: string, isError?: boolean) => void;
  onSelectTeethForTreatment?: (teethList: string[]) => void;
}

const UPPER_RIGHT_ADULT = ['18', '17', '16', '15', '14', '13', '12', '11'];
const UPPER_LEFT_ADULT = ['21', '22', '23', '24', '25', '26', '27', '28'];
const LOWER_RIGHT_ADULT = ['48', '47', '46', '45', '44', '43', '42', '41'];
const LOWER_LEFT_ADULT = ['31', '32', '33', '34', '35', '36', '37', '38'];

const UPPER_RIGHT_CHILD = ['55', '54', '53', '52', '51'];
const UPPER_LEFT_CHILD = ['61', '62', '63', '64', '65'];
const LOWER_RIGHT_CHILD = ['85', '84', '83', '82', '81'];
const LOWER_LEFT_CHILD = ['71', '72', '73', '74', '75'];

const SURFACE_COLORS: Record<OdontogramaSurfaceCondition, string> = {
  caries: '#EF4444',
  obturacion: '#3B82F6',
  sellante: '#06B6D4',
  fractura: '#F59E0B',
};

const SURFACE_KEYS: OdontogramaSurfaceKey[] = ['top', 'right', 'bottom', 'left', 'center'];

const TOOL_CONFIG: Array<{
  id: OdontogramaTool;
  kind: 'surface' | 'tooth' | 'utility';
  labelEs: string;
  labelEn: string;
  color: string;
  shortEs: string;
}> = [
  { id: 'caries', kind: 'surface', labelEs: 'Caries', labelEn: 'Caries', color: '#EF4444', shortEs: 'Superficie' },
  { id: 'obturacion', kind: 'surface', labelEs: 'Obturación / Resina', labelEn: 'Filling / Resin', color: '#3B82F6', shortEs: 'Superficie' },
  { id: 'sellante', kind: 'surface', labelEs: 'Sellante', labelEn: 'Sealant', color: '#06B6D4', shortEs: 'Superficie' },
  { id: 'fractura', kind: 'surface', labelEs: 'Fractura', labelEn: 'Fracture', color: '#F59E0B', shortEs: 'Superficie' },
  { id: 'corona', kind: 'tooth', labelEs: 'Corona', labelEn: 'Crown', color: '#EAB308', shortEs: 'Pieza' },
  { id: 'endodoncia', kind: 'tooth', labelEs: 'Endodoncia', labelEn: 'Root Canal', color: '#A855F7', shortEs: 'Pieza' },
  { id: 'extraccion_indicada', kind: 'tooth', labelEs: 'Extracción ind.', labelEn: 'Extraction', color: '#F43F5E', shortEs: 'Pieza' },
  { id: 'ausente', kind: 'tooth', labelEs: 'Ausente', labelEn: 'Missing', color: '#64748B', shortEs: 'Pieza' },
  { id: 'implante', kind: 'tooth', labelEs: 'Implante', labelEn: 'Implant', color: '#10B981', shortEs: 'Pieza' },
  { id: 'protesis', kind: 'tooth', labelEs: 'Prótesis', labelEn: 'Prosthesis', color: '#6366F1', shortEs: 'Pieza' },
  { id: 'inspeccionar', kind: 'utility', labelEs: 'Nota / Inspeccionar', labelEn: 'Inspect / Note', color: '#94A3B8', shortEs: 'Ver' },
  { id: 'sano', kind: 'utility', labelEs: 'Limpiar / Sano', labelEn: 'Clear / Healthy', color: '#CBD5E1', shortEs: 'Borrar' },
];

const FINDING_FILTER_OPTIONS: Array<{
  id: FindingFilter;
  labelEs: string;
  labelEn: string;
  color?: string;
}> = [
  { id: 'todos', labelEs: 'Todos los hallazgos', labelEn: 'All findings' },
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
  { id: 'con_nota', labelEs: 'Con nota clínica', labelEn: 'With clinical note', color: '#FBBF24' },
];

const SURFACE_FILTER_SET = new Set<string>(['caries', 'obturacion', 'sellante', 'fractura']);

function formatDateTime(iso: string, isEs: boolean): string {
  try {
    return new Date(iso).toLocaleString(isEs ? 'es-MX' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function getToothAnatomicalName(fdi: string, isEs: boolean): string {
  const q = Number(fdi[0]);
  const pos = Number(fdi[1]);
  const quadMapEs: Record<number, string> = {
    1: 'superior derecho',
    2: 'superior izquierdo',
    3: 'inferior izquierdo',
    4: 'inferior derecho',
    5: 'superior derecho (temporal)',
    6: 'superior izquierdo (temporal)',
    7: 'inferior izquierdo (temporal)',
    8: 'inferior derecho (temporal)',
  };
  const quadMapEn: Record<number, string> = {
    1: 'upper right',
    2: 'upper left',
    3: 'lower left',
    4: 'lower right',
    5: 'upper right (primary)',
    6: 'upper left (primary)',
    7: 'lower left (primary)',
    8: 'lower right (primary)',
  };
  const adultPosEs: Record<number, string> = {
    1: 'Incisivo central',
    2: 'Incisivo lateral',
    3: 'Canino',
    4: 'Primer premolar',
    5: 'Segundo premolar',
    6: 'Primer molar',
    7: 'Segundo molar',
    8: 'Tercer molar',
  };
  const childPosEs: Record<number, string> = {
    1: 'Incisivo central',
    2: 'Incisivo lateral',
    3: 'Canino',
    4: 'Primer molar',
    5: 'Segundo molar',
  };
  const adultPosEn: Record<number, string> = {
    1: 'Central incisor',
    2: 'Lateral incisor',
    3: 'Canine',
    4: 'First premolar',
    5: 'Second premolar',
    6: 'First molar',
    7: 'Second molar',
    8: 'Third molar',
  };
  const childPosEn: Record<number, string> = {
    1: 'Central incisor',
    2: 'Lateral incisor',
    3: 'Canine',
    4: 'First molar',
    5: 'Second molar',
  };
  const isChild = q >= 5;
  if (isEs) {
    return `${(isChild ? childPosEs : adultPosEs)[pos] || 'Pieza'} ${quadMapEs[q] || ''}`.trim();
  }
  return `${quadMapEn[q] || ''} ${(isChild ? childPosEn : adultPosEn)[pos] || 'Tooth'}`.trim();
}

function getSurfaceLabel(fdi: string, surface: OdontogramaSurfaceKey, isEs: boolean): string {
  const q = Number(fdi[0]);
  const isUpper = q === 1 || q === 2 || q === 5 || q === 6;
  const isRight = q === 1 || q === 4 || q === 5 || q === 8;
  const pos = Number(fdi[1]);
  const isAnterior = pos <= 3;

  if (surface === 'center') return isAnterior ? (isEs ? 'Incisal' : 'Incisal') : isEs ? 'Oclusal' : 'Occlusal';
  if (surface === 'top') return isUpper ? (isEs ? 'Vestibular' : 'Buccal') : isEs ? 'Lingual' : 'Lingual';
  if (surface === 'bottom') return isUpper ? (isEs ? 'Palatino' : 'Palatal') : isEs ? 'Vestibular' : 'Buccal';
  if (surface === 'left') return isRight ? (isEs ? 'Distal' : 'Distal') : isEs ? 'Mesial' : 'Mesial';
  return isRight ? (isEs ? 'Mesial' : 'Mesial') : isEs ? 'Distal' : 'Distal';
}

function hasAnyFinding(piece?: OdontogramaPieza): boolean {
  if (!piece) return false;
  if (piece.estado && piece.estado !== 'normal') return true;
  if (piece.nota && piece.nota.trim().length > 0) return true;
  if (piece.superficies) {
    return Object.values(piece.superficies).some((v) => Boolean(v));
  }
  return false;
}

function sanitizePiezas(raw: Record<string, OdontogramaPieza> | undefined | null): Record<string, OdontogramaPieza> {
  if (!raw) return {};
  const cleaned: Record<string, OdontogramaPieza> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v && typeof v === 'object' && hasAnyFinding(v)) {
      cleaned[k] = {
        estado: v.estado || 'normal',
        superficies: v.superficies ? { ...v.superficies } : {},
        nota: v.nota || '',
      };
    }
  }
  return cleaned;
}

function matchesFindingFilter(piece: OdontogramaPieza | undefined, filter: FindingFilter): boolean {
  if (!piece || !hasAnyFinding(piece)) return false;
  if (filter === 'todos') return true;
  if (filter === 'con_nota') return Boolean(piece.nota?.trim());
  if (SURFACE_FILTER_SET.has(filter)) {
    return Object.values(piece.superficies || {}).includes(filter as OdontogramaSurfaceCondition);
  }
  return piece.estado === filter;
}

function canonicalPieceKey(piece?: OdontogramaPieza): string {
  if (!piece || !hasAnyFinding(piece)) return '';
  const estado = piece.estado || 'normal';
  const sups = SURFACE_KEYS.map((k) => `${k}:${piece.superficies?.[k] || ''}`).join('|');
  const nota = (piece.nota || '').trim();
  return `${estado}#${sups}#${nota}`;
}

function describePieceCompact(fdi: string, piece: OdontogramaPieza | undefined, isEs: boolean): string {
  if (!piece || !hasAnyFinding(piece)) return isEs ? 'Sano' : 'Healthy';
  const parts: string[] = [];
  if (piece.estado && piece.estado !== 'normal') {
    const label = TOOL_CONFIG.find((t) => t.id === piece.estado)?.[isEs ? 'labelEs' : 'labelEn'] || piece.estado;
    parts.push(label);
  }
  const surfs = Object.entries(piece.superficies || {})
    .filter(([, c]) => Boolean(c))
    .map(([s, c]) => {
      const condLabel = TOOL_CONFIG.find((t) => t.id === c)?.[isEs ? 'labelEs' : 'labelEn'] || c;
      return `${getSurfaceLabel(fdi, s as OdontogramaSurfaceKey, isEs)}: ${condLabel}`;
    });
  if (surfs.length > 0) parts.push(surfs.join(', '));
  if (piece.nota?.trim()) parts.push(`"${piece.nota.trim()}"`);
  return parts.join(' · ');
}

interface ToothDiffEntry {
  fdi: string;
  kind: 'added' | 'modified' | 'removed';
  before: string;
  after: string;
}

function computeSnapshotDiff(
  currentRaw: Record<string, OdontogramaPieza> | undefined,
  previousRaw: Record<string, OdontogramaPieza> | undefined,
  isEs: boolean
): ToothDiffEntry[] {
  const current = sanitizePiezas(currentRaw);
  const previous = sanitizePiezas(previousRaw);
  const allFdis = Array.from(new Set([...Object.keys(current), ...Object.keys(previous)])).sort(
    (a, b) => Number(a) - Number(b)
  );
  const diffs: ToothDiffEntry[] = [];
  for (const fdi of allFdis) {
    const currP = current[fdi];
    const prevP = previous[fdi];
    if (canonicalPieceKey(currP) === canonicalPieceKey(prevP)) continue;
    const hadPrev = hasAnyFinding(prevP);
    const hasCurr = hasAnyFinding(currP);
    const kind: ToothDiffEntry['kind'] = !hadPrev && hasCurr ? 'added' : hadPrev && !hasCurr ? 'removed' : 'modified';
    diffs.push({
      fdi,
      kind,
      before: describePieceCompact(fdi, prevP, isEs),
      after: describePieceCompact(fdi, currP, isEs),
    });
  }
  return diffs;
}

export function OdontogramaEditor({
  pacienteId,
  odontograma,
  odontogramaHistorial = [],
  actualizadoPor,
  consultaId,
  citaId,
  motivoConsulta,
  lang,
  readOnly = false,
  onSaved,
  onToast,
  onSelectTeethForTreatment,
}: Props) {
  const isEs = lang === 'es';
  const [activeTab, setActiveTab] = useState<EditorTab>('actual');

  // --- Active (editable) odontogram state ---
  const [tipoDenticion, setTipoDenticion] = useState<'adulto' | 'infantil' | 'mixta'>(
    odontograma?.tipoDenticion || 'adulto'
  );
  const [piezas, setPiezas] = useState<Record<string, OdontogramaPieza>>(() => sanitizePiezas(odontograma?.piezas));
  const [observaciones, setObservaciones] = useState<string>(odontograma?.observaciones || '');
  const [activeTool, setActiveTool] = useState<OdontogramaTool>('caries');
  const [selectedTooth, setSelectedTooth] = useState<string | null>(null);
  const [findingFilter, setFindingFilter] = useState<FindingFilter>('todos');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // --- Voice agent & Undo state ---
  const [undoStack, setUndoStack] = useState<
    Array<{ piezas: Record<string, OdontogramaPieza>; tipoDenticion: 'adulto' | 'infantil' | 'mixta' }>
  >([]);
  const [voiceHighlightedTooth, setVoiceHighlightedTooth] = useState<string | null>(null);
  const [voiceLogs, setVoiceLogs] = useState<VoiceCommandLogEntry[]>([]);
  const voiceHighlightTimerRef = useRef<number | null>(null);
  const piezasRef = useRef(piezas);
  const tipoDenticionRef = useRef(tipoDenticion);
  const activeToolRef = useRef(activeTool);
  const dirtyRef = useRef(dirty);
  const savingInFlightRef = useRef(false);
  const autoSavePayloadRef = useRef({
    pacienteId,
    tipoDenticion,
    piezas,
    observaciones,
    actualizadoPor,
    consultaId,
    citaId,
    motivoConsulta,
    readOnly,
    isEs,
    onSaved,
    onToast,
  });

  useEffect(() => {
    piezasRef.current = piezas;
  }, [piezas]);

  useEffect(() => {
    tipoDenticionRef.current = tipoDenticion;
  }, [tipoDenticion]);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  // Keep latest editable state in ref (updated in effect so cleanup on pacienteId switch
  // still sees the outgoing patient's exact unsaved payload).
  useEffect(() => {
    autoSavePayloadRef.current = {
      pacienteId,
      tipoDenticion,
      piezas,
      observaciones,
      actualizadoPor,
      consultaId,
      citaId,
      motivoConsulta,
      readOnly,
      isEs,
      onSaved,
      onToast,
    };
  }, [
    pacienteId,
    tipoDenticion,
    piezas,
    observaciones,
    actualizadoPor,
    consultaId,
    citaId,
    motivoConsulta,
    readOnly,
    isEs,
    onSaved,
    onToast,
  ]);

  // Auto-save unsaved odontogram edits when leaving Step 3, closing consultation,
  // switching main sections, or switching to another patient.
  useEffect(() => {
    return () => {
      const snap = autoSavePayloadRef.current;
      if (snap.readOnly || !dirtyRef.current || savingInFlightRef.current) return;
      dirtyRef.current = false;
      savingInFlightRef.current = true;
      api
        .guardarOdontograma(snap.pacienteId, {
          tipoDenticion: snap.tipoDenticion,
          piezas: snap.piezas,
          observaciones: snap.observaciones.trim() || null,
          actualizadoPor: snap.actualizadoPor || null,
          consultaId: snap.consultaId || null,
          citaId: snap.citaId || null,
          motivoConsulta: snap.motivoConsulta || null,
        })
        .then((saved) => {
          snap.onSaved?.(saved);
          snap.onToast?.(
            snap.isEs
              ? 'Odontograma guardado automáticamente.'
              : 'Odontogram auto-saved.'
          );
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Error';
          snap.onToast?.(msg, true);
        })
        .finally(() => {
          savingInFlightRef.current = false;
        });
    };
  }, [pacienteId]);

  // Warn if closing/reloading browser tab while edits haven't been flushed yet
  useEffect(() => {
    if (readOnly || !dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [readOnly, dirty]);

  useEffect(() => {
    return () => {
      if (voiceHighlightTimerRef.current !== null) {
        window.clearTimeout(voiceHighlightTimerRef.current);
      }
    };
  }, []);

  function clonePiezasMap(map: Record<string, OdontogramaPieza>): Record<string, OdontogramaPieza> {
    const out: Record<string, OdontogramaPieza> = {};
    for (const [k, v] of Object.entries(map)) {
      out[k] = {
        estado: v.estado,
        superficies: v.superficies ? { ...v.superficies } : {},
        nota: v.nota || '',
      };
    }
    return out;
  }

  const pushUndoSnapshot = useCallback(
    (snapshotPiezas: Record<string, OdontogramaPieza>, snapshotDenticion: 'adulto' | 'infantil' | 'mixta') => {
      setUndoStack((prev) => [
        ...prev.slice(-24),
        { piezas: clonePiezasMap(snapshotPiezas), tipoDenticion: snapshotDenticion },
      ]);
    },
    []
  );

  const flashVoiceTooth = useCallback((fdi: string) => {
    setVoiceHighlightedTooth(fdi);
    if (voiceHighlightTimerRef.current !== null) {
      window.clearTimeout(voiceHighlightTimerRef.current);
    }
    voiceHighlightTimerRef.current = window.setTimeout(() => {
      setVoiceHighlightedTooth(null);
      voiceHighlightTimerRef.current = null;
    }, 1800);
  }, []);

  const pushVoiceLog = useCallback((label: string, color: string) => {
    const time = new Date().toLocaleTimeString(isEs ? 'es-MX' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setVoiceLogs((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label, color, timestamp: time },
      ...prev.slice(0, 3),
    ]);
  }, [isEs]);

  // --- History tab state ---
  const [historyList, setHistoryList] = useState<OdontogramaHistorialItem[]>(odontogramaHistorial);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>(odontogramaHistorial[0]?.id || '');
  const [historyFindingFilter, setHistoryFindingFilter] = useState<FindingFilter>('todos');
  const [historySelectedTooth, setHistorySelectedTooth] = useState<string | null>(null);

  // Sync when switching patients or refreshing from DB
  useEffect(() => {
    setTipoDenticion(odontograma?.tipoDenticion || 'adulto');
    setPiezas(sanitizePiezas(odontograma?.piezas));
    setObservaciones(odontograma?.observaciones || '');
    setSelectedTooth(null);
    setFindingFilter('todos');
    setUndoStack([]);
    setVoiceLogs([]);
    setVoiceHighlightedTooth(null);
    setDirty(false);
  }, [pacienteId, odontograma?.id, odontograma?.actualizadoEn]);

  useEffect(() => {
    setHistoryList(odontogramaHistorial);
    setSelectedHistoryId((prev) =>
      odontogramaHistorial.some((h) => h.id === prev) ? prev : odontogramaHistorial[0]?.id || ''
    );
  }, [odontogramaHistorial, pacienteId]);

  useEffect(() => {
    setActiveTab('actual');
    setHistoryFindingFilter('todos');
    setHistorySelectedTooth(null);
  }, [pacienteId]);

  const findingsList = useMemo(() => {
    return Object.entries(piezas)
      .filter(([, p]) => hasAnyFinding(p))
      .sort(([a], [b]) => Number(a) - Number(b));
  }, [piezas]);

  const filteredFindingsList = useMemo(() => {
    if (findingFilter === 'todos') return findingsList;
    return findingsList.filter(([, p]) => matchesFindingFilter(p, findingFilter));
  }, [findingsList, findingFilter]);

  const filterCounts = useMemo(() => {
    const counts: Record<FindingFilter, number> = {
      todos: findingsList.length,
      caries: 0,
      obturacion: 0,
      sellante: 0,
      fractura: 0,
      corona: 0,
      endodoncia: 0,
      extraccion_indicada: 0,
      ausente: 0,
      implante: 0,
      protesis: 0,
      con_nota: 0,
    };
    for (const [, p] of findingsList) {
      for (const opt of FINDING_FILTER_OPTIONS) {
        if (opt.id !== 'todos' && matchesFindingFilter(p, opt.id)) {
          counts[opt.id]++;
        }
      }
    }
    return counts;
  }, [findingsList]);

  // --- History derived state ---
  const selectedHistoryIndex = useMemo(
    () => historyList.findIndex((h) => h.id === selectedHistoryId),
    [historyList, selectedHistoryId]
  );
  const selectedHistory = selectedHistoryIndex >= 0 ? historyList[selectedHistoryIndex] : historyList[0] || null;
  const previousHistory =
    selectedHistoryIndex >= 0 && selectedHistoryIndex + 1 < historyList.length
      ? historyList[selectedHistoryIndex + 1]
      : null;

  const historyPiezas = useMemo(
    () => sanitizePiezas(selectedHistory?.piezas),
    [selectedHistory]
  );

  const historyFindingsList = useMemo(() => {
    return Object.entries(historyPiezas)
      .filter(([, p]) => hasAnyFinding(p))
      .sort(([a], [b]) => Number(a) - Number(b));
  }, [historyPiezas]);

  const filteredHistoryFindings = useMemo(() => {
    if (historyFindingFilter === 'todos') return historyFindingsList;
    return historyFindingsList.filter(([, p]) => matchesFindingFilter(p, historyFindingFilter));
  }, [historyFindingsList, historyFindingFilter]);

  const historyFilterCounts = useMemo(() => {
    const counts: Record<FindingFilter, number> = {
      todos: historyFindingsList.length,
      caries: 0,
      obturacion: 0,
      sellante: 0,
      fractura: 0,
      corona: 0,
      endodoncia: 0,
      extraccion_indicada: 0,
      ausente: 0,
      implante: 0,
      protesis: 0,
      con_nota: 0,
    };
    for (const [, p] of historyFindingsList) {
      for (const opt of FINDING_FILTER_OPTIONS) {
        if (opt.id !== 'todos' && matchesFindingFilter(p, opt.id)) {
          counts[opt.id]++;
        }
      }
    }
    return counts;
  }, [historyFindingsList]);

  const selectedHistoryDiffs = useMemo(() => {
    if (!selectedHistory || !previousHistory) return [];
    return computeSnapshotDiff(selectedHistory.piezas, previousHistory.piezas, isEs);
  }, [selectedHistory, previousHistory, isEs]);

  const changedTeethSet = useMemo(
    () => new Set(selectedHistoryDiffs.map((d) => d.fdi)),
    [selectedHistoryDiffs]
  );

  function applySurfaceClick(fdi: string, surface: OdontogramaSurfaceKey) {
    setSelectedTooth(fdi);
    if (readOnly || activeTool === 'inspeccionar') return;

    const toolMeta = TOOL_CONFIG.find((t) => t.id === activeTool);
    if (!toolMeta) return;

    pushUndoSnapshot(piezasRef.current, tipoDenticionRef.current);
    setPiezas((prev) => {
      const current: OdontogramaPieza = prev[fdi]
        ? {
            estado: prev[fdi].estado || 'normal',
            superficies: { ...(prev[fdi].superficies || {}) },
            nota: prev[fdi].nota || '',
          }
        : { estado: 'normal', superficies: {}, nota: '' };

      if (activeTool === 'sano') {
        if (current.superficies?.[surface]) {
          delete current.superficies[surface];
        } else {
          current.estado = 'normal';
          current.superficies = {};
        }
      } else if (toolMeta.kind === 'surface') {
        const cond = activeTool as OdontogramaSurfaceCondition;
        if (current.estado === 'ausente') {
          current.estado = 'normal';
        }
        const currVal = current.superficies?.[surface];
        if (currVal === cond) {
          delete current.superficies![surface];
        } else {
          current.superficies![surface] = cond;
        }
      } else if (toolMeta.kind === 'tooth') {
        const nextState = activeTool as OdontogramaToothState;
        current.estado = current.estado === nextState ? 'normal' : nextState;
      }

      const next = { ...prev };
      if (hasAnyFinding(current)) {
        next[fdi] = current;
      } else {
        delete next[fdi];
      }
      return next;
    });
    setDirty(true);
  }

  function updateToothNote(fdi: string, nota: string) {
    if (readOnly) return;
    setPiezas((prev) => {
      const current: OdontogramaPieza = prev[fdi]
        ? {
            estado: prev[fdi].estado || 'normal',
            superficies: { ...(prev[fdi].superficies || {}) },
            nota,
          }
        : { estado: 'normal', superficies: {}, nota };
      const next = { ...prev };
      if (hasAnyFinding(current)) {
        next[fdi] = current;
      } else {
        delete next[fdi];
      }
      return next;
    });
    setDirty(true);
  }

  function clearTooth(fdi: string) {
    if (readOnly) return;
    pushUndoSnapshot(piezasRef.current, tipoDenticionRef.current);
    setPiezas((prev) => {
      const next = { ...prev };
      delete next[fdi];
      return next;
    });
    setDirty(true);
  }

  function resetAll() {
    if (readOnly) return;
    pushUndoSnapshot(piezasRef.current, tipoDenticionRef.current);
    setPiezas({});
    setObservaciones('');
    setDirty(true);
  }

  const handleUndo = useCallback((): boolean => {
    if (readOnly) return false;
    let restored = false;
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPiezas(last.piezas);
      setTipoDenticion(last.tipoDenticion);
      setDirty(true);
      restored = true;
      return prev.slice(0, -1);
    });
    return restored;
  }, [readOnly]);

  async function handleSave() {
    if (readOnly || savingInFlightRef.current) return;
    savingInFlightRef.current = true;
    setSaving(true);
    try {
      const saved = await api.guardarOdontograma(pacienteId, {
        tipoDenticion,
        piezas,
        observaciones: observaciones.trim() || null,
        actualizadoPor: actualizadoPor || null,
        consultaId: consultaId || null,
        citaId: citaId || null,
        motivoConsulta: motivoConsulta || null,
      });
      dirtyRef.current = false;
      setDirty(false);
      try {
        const updatedHist = await api.getOdontogramaHistorial(pacienteId);
        setHistoryList(updatedHist);
        if (updatedHist[0]) setSelectedHistoryId(updatedHist[0].id);
      } catch {
        // ignore if history endpoint unavailable
      }
      onSaved?.(saved);
      onToast?.(
        isEs
          ? 'Odontograma guardado y versionado en el historial de consultas.'
          : 'Odontogram saved and versioned in consultation history.'
      );
    } catch (err) {
      onToast?.((err as Error).message, true);
    } finally {
      savingInFlightRef.current = false;
      setSaving(false);
    }
  }

  const handleSaveRef = useRef(handleSave);
  useEffect(() => {
    handleSaveRef.current = handleSave;
  });

  const voiceAgentRef = useRef<{
    speakConfirmation: (text: string) => void;
    activateAgent: () => void;
    deactivateToStandby: () => void;
  } | null>(null);

  const handleVoiceTranscript = useCallback(
    (transcript: string) => {
      if (readOnly) return;
      const parsed = parseOdontogramaVoiceTranscript(transcript, activeToolRef.current);

      if (parsed.actions.length === 0) {
        if (parsed.ignoredNumbers.length > 0) {
          const bad = parsed.ignoredNumbers[0];
          const msg = isEs
            ? `El número ${bad} no corresponde a una pieza FDI válida.`
            : `Number ${bad} is not a valid FDI tooth.`;
          onToast?.(msg, true);
          voiceAgentRef.current?.speakConfirmation(msg);
        }
        return;
      }

      // Check if any action mutates chart state -> push one Undo snapshot for the batch
      const mutatesChart = parsed.actions.some(
        (a) =>
          a.type === 'PAINT_SURFACE' ||
          a.type === 'SET_TOOTH_STATE' ||
          a.type === 'CLEAR_TOOTH' ||
          a.type === 'ADD_NOTE' ||
          a.type === 'SET_DENTITION'
      );

      let workingPiezas = clonePiezasMap(piezasRef.current);
      let workingDenticion = tipoDenticionRef.current;
      if (mutatesChart) {
        pushUndoSnapshot(workingPiezas, workingDenticion);
      }

      const spokenSummaries: string[] = [];
      let lastTouchedFdi: string | null = null;
      let shouldSave = false;
      let shouldPause = false;

      const ensureDentitionForFdi = (fdi: string) => {
        if (isChildFdi(fdi) && workingDenticion === 'adulto') {
          workingDenticion = 'mixta';
        } else if (isAdultFdi(fdi) && workingDenticion === 'infantil') {
          workingDenticion = 'mixta';
        }
      };

      const applyAction = (action: OdontogramaVoiceAction) => {
        switch (action.type) {
          case 'PAINT_SURFACE': {
            ensureDentitionForFdi(action.fdi);
            const cur = workingPiezas[action.fdi] || { estado: 'normal', superficies: {}, nota: '' };
            if (cur.estado === 'ausente') cur.estado = 'normal';
            const sups = { ...(cur.superficies || {}) };
            for (const s of action.surfaces) {
              sups[s] = action.tool;
            }
            workingPiezas[action.fdi] = { ...cur, superficies: sups };
            setActiveTool(action.tool);
            lastTouchedFdi = action.fdi;

            const toolMeta = TOOL_CONFIG.find((t) => t.id === action.tool);
            const toolLabel = isEs ? toolMeta?.labelEs || action.tool : toolMeta?.labelEn || action.tool;
            const surfText =
              action.surfaces.length === SURFACE_KEYS.length
                ? isEs
                  ? 'todas las caras'
                  : 'all surfaces'
                : (isEs ? action.surfaceLabelsEs : action.surfaceLabelsEn).join(', ');
            pushVoiceLog(`#${action.fdi} · ${toolLabel} (${surfText})`, toolMeta?.color || '#06B6D4');
            spokenSummaries.push(
              isEs
                ? `Pieza ${action.fdi}, ${toolLabel}, ${surfText}`
                : `Tooth ${action.fdi}, ${toolLabel}, ${surfText}`
            );
            break;
          }
          case 'SET_TOOTH_STATE': {
            ensureDentitionForFdi(action.fdi);
            const cur = workingPiezas[action.fdi] || { estado: 'normal', superficies: {}, nota: '' };
            workingPiezas[action.fdi] = { ...cur, estado: action.tool };
            setActiveTool(action.tool);
            lastTouchedFdi = action.fdi;

            const toolMeta = TOOL_CONFIG.find((t) => t.id === action.tool);
            const toolLabel = isEs ? toolMeta?.labelEs || action.tool : toolMeta?.labelEn || action.tool;
            pushVoiceLog(`#${action.fdi} · ${toolLabel}`, toolMeta?.color || '#A855F7');
            spokenSummaries.push(isEs ? `Pieza ${action.fdi}, ${toolLabel}` : `Tooth ${action.fdi}, ${toolLabel}`);
            break;
          }
          case 'CLEAR_TOOTH': {
            delete workingPiezas[action.fdi];
            setActiveTool('sano');
            lastTouchedFdi = action.fdi;
            pushVoiceLog(`#${action.fdi} · ${isEs ? 'Limpia / Sano' : 'Cleared'}`, '#CBD5E1');
            spokenSummaries.push(isEs ? `Pieza ${action.fdi} limpia` : `Tooth ${action.fdi} cleared`);
            break;
          }
          case 'ADD_NOTE': {
            ensureDentitionForFdi(action.fdi);
            const cur = workingPiezas[action.fdi] || { estado: 'normal', superficies: {}, nota: '' };
            workingPiezas[action.fdi] = { ...cur, nota: action.note };
            lastTouchedFdi = action.fdi;
            pushVoiceLog(`#${action.fdi} · ${isEs ? 'Nota' : 'Note'}`, '#FBBF24');
            spokenSummaries.push(isEs ? `Nota agregada en pieza ${action.fdi}` : `Note added on tooth ${action.fdi}`);
            break;
          }
          case 'SET_ACTIVE_TOOL': {
            setActiveTool(action.tool);
            const toolMeta = TOOL_CONFIG.find((t) => t.id === action.tool);
            const toolLabel = isEs ? toolMeta?.labelEs || action.tool : toolMeta?.labelEn || action.tool;
            pushVoiceLog(`${isEs ? 'Herramienta' : 'Tool'}: ${toolLabel}`, toolMeta?.color || '#06B6D4');
            spokenSummaries.push(isEs ? `Herramienta ${toolLabel}` : `Tool ${toolLabel}`);
            break;
          }
          case 'SET_DENTITION': {
            workingDenticion = action.denticion;
            const dLabel =
              action.denticion === 'infantil'
                ? isEs
                  ? 'Infantil'
                  : 'Primary'
                : action.denticion === 'mixta'
                  ? isEs
                    ? 'Mixta'
                    : 'Mixed'
                  : isEs
                    ? 'Permanente'
                    : 'Adult';
            pushVoiceLog(`${isEs ? 'Dentición' : 'Dentition'}: ${dLabel}`, '#06B6D4');
            spokenSummaries.push(isEs ? `Dentición ${dLabel}` : `${dLabel} dentition`);
            break;
          }
          case 'UNDO': {
            const didUndo = handleUndo();
            if (didUndo) {
              pushVoiceLog(isEs ? 'Deshacer aplicado' : 'Undo applied', '#F59E0B');
              spokenSummaries.push(isEs ? 'Último cambio deshecho' : 'Undone');
            } else {
              spokenSummaries.push(isEs ? 'No hay cambios para deshacer' : 'Nothing to undo');
            }
            break;
          }
          case 'SAVE': {
            shouldSave = true;
            pushVoiceLog(isEs ? 'Guardando odontograma' : 'Saving odontogram', '#10B981');
            spokenSummaries.push(isEs ? 'Guardando odontograma' : 'Saving odontogram');
            break;
          }
          case 'PAUSE': {
            shouldPause = true;
            pushVoiceLog(isEs ? 'Agente pausado' : 'Agent paused', '#94A3B8');
            spokenSummaries.push(isEs ? 'Agente pausado' : 'Agent paused');
            break;
          }
        }
      };

      for (const act of parsed.actions) {
        applyAction(act);
      }

      if (mutatesChart) {
        setPiezas(workingPiezas);
        if (workingDenticion !== tipoDenticionRef.current) {
          setTipoDenticion(workingDenticion);
        }
        setDirty(true);
      }

      if (lastTouchedFdi) {
        setSelectedTooth(lastTouchedFdi);
        flashVoiceTooth(lastTouchedFdi);
      }

      if (spokenSummaries.length > 0) {
        voiceAgentRef.current?.speakConfirmation(spokenSummaries.join('. '));
      }

      if (shouldPause) {
        voiceAgentRef.current?.deactivateToStandby();
      }
      if (shouldSave) {
        window.setTimeout(() => {
          handleSaveRef.current();
        }, 50);
      }
    },
    [readOnly, isEs, onToast, pushUndoSnapshot, pushVoiceLog, flashVoiceTooth, handleUndo]
  );

  const handleVoiceActivationChange = useCallback(
    (active: boolean) => {
      pushVoiceLog(
        active
          ? isEs
            ? 'Apolonia activada'
            : 'Apolonia activated'
          : isEs
            ? 'Apolonia desactivada (En espera)'
            : 'Apolonia deactivated (Standby)',
        active ? '#10B981' : '#F59E0B'
      );
    },
    [isEs, pushVoiceLog]
  );

  const voiceAgent = useApoloniaVoice();

  // Register Odontograma voice bridge in global Apolonia agent while editable odontogram is active
  useEffect(() => {
    if (readOnly || activeTab !== 'actual') return;
    return voiceAgent.registerOdontogramaBridge({
      getActiveTool: () => activeToolRef.current,
      onExecutePayload: handleVoiceTranscript,
      onActivationChange: handleVoiceActivationChange,
    });
  }, [
    readOnly,
    activeTab,
    voiceAgent.registerOdontogramaBridge,
    handleVoiceTranscript,
    handleVoiceActivationChange,
  ]);

  useEffect(() => {
    voiceAgentRef.current = {
      speakConfirmation: voiceAgent.speakConfirmation,
      activateAgent: voiceAgent.activateAgent,
      deactivateToStandby: voiceAgent.deactivateToStandby,
    };
  }, [voiceAgent.speakConfirmation, voiceAgent.activateAgent, voiceAgent.deactivateToStandby]);

  function loadHistoryIntoEditor(item: OdontogramaHistorialItem) {
    if (readOnly) return;
    setTipoDenticion(item.tipoDenticion || 'adulto');
    setPiezas(sanitizePiezas(item.piezas));
    setObservaciones(item.observaciones || '');
    setDirty(true);
    setActiveTab('actual');
    onToast?.(
      isEs
        ? 'Versión cargada en el editor. Presiona "Guardar Odontograma" si deseas aplicarla.'
        : 'Version loaded into editor. Click "Save Odontogram" to apply.'
    );
  }

  function renderTooth(
    fdi: string,
    isLower: boolean,
    opts: {
      sourcePiezas: Record<string, OdontogramaPieza>;
      currentSelected: string | null;
      onSelect: (fdi: string) => void;
      onSurfaceClick?: (fdi: string, s: OdontogramaSurfaceKey) => void;
      activeFilter: FindingFilter;
      isReadOnlyChart: boolean;
      highlightChanged?: boolean;
    }
  ) {
    const data = opts.sourcePiezas[fdi];
    const estado = data?.estado || 'normal';
    const sup = data?.superficies || {};
    const isSelected = opts.currentSelected === fdi;
    const isVoiceFlashed = !opts.isReadOnlyChart && voiceHighlightedTooth === fdi;
    const isMissing = estado === 'ausente';
    const hasNote = Boolean(data?.nota?.trim());
    const matchesFilter = opts.activeFilter === 'todos' ? true : matchesFindingFilter(data, opts.activeFilter);
    const dimmed = opts.activeFilter !== 'todos' && !matchesFilter;

    const surfaceFill = (s: OdontogramaSurfaceKey) => {
      if (isMissing) return 'var(--tooth-missing)';
      const cond = sup[s];
      if (!cond) return 'var(--tooth-healthy)';
      return SURFACE_COLORS[cond];
    };

    const strokeColor = isSelected
      ? '#06B6D4'
      : opts.highlightChanged
        ? '#F59E0B'
        : isMissing
          ? 'var(--tooth-missing-stroke)'
          : 'var(--tooth-stroke)';

    return (
      <div
        key={fdi}
        className={`flex flex-col items-center gap-0.5 p-1 rounded-xl transition-all ${
          dimmed ? 'opacity-25' : ''
        } ${
          isVoiceFlashed
            ? 'bg-emerald-500/25 ring-2 ring-emerald-400 animate-pulse'
            : isSelected
              ? 'bg-cyanBrand/15 ring-1 ring-cyanBrand'
              : opts.highlightChanged
                ? 'bg-amber-500/15 ring-1 ring-amber-400/70'
                : opts.activeFilter !== 'todos' && matchesFilter
                  ? 'bg-cyanBrand/10 ring-1 ring-cyanBrand/55'
                  : 'hover:bg-white/5'
        }`}
      >
        {!isLower && (
          <button
            type="button"
            onClick={() => opts.onSelect(fdi)}
            className={`text-[10px] font-mono font-bold leading-none cursor-pointer flex items-center gap-0.5 ${
              isSelected
                ? 'text-cyanBrand'
                : opts.highlightChanged
                  ? 'text-amber-300'
                  : hasAnyFinding(data)
                    ? 'text-white'
                    : 'text-slate-400'
            }`}
            title={getToothAnatomicalName(fdi, isEs)}
          >
            {fdi}
            {hasNote && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />}
          </button>
        )}

        <svg
          viewBox="0 0 44 44"
          className={`w-9 h-9 sm:w-10 sm:h-10 select-none ${opts.isReadOnlyChart ? 'cursor-pointer' : 'cursor-crosshair'}`}
          role="group"
          aria-label={`Pieza ${fdi}`}
        >
          {/* 5 clickable clinical surfaces */}
          <polygon
            points="4,4 40,4 30,14 14,14"
            fill={surfaceFill('top')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => (opts.onSurfaceClick ? opts.onSurfaceClick(fdi, 'top') : opts.onSelect(fdi))}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'top', isEs)}`}</title>
          </polygon>
          <polygon
            points="40,4 40,40 30,30 30,14"
            fill={surfaceFill('right')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => (opts.onSurfaceClick ? opts.onSurfaceClick(fdi, 'right') : opts.onSelect(fdi))}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'right', isEs)}`}</title>
          </polygon>
          <polygon
            points="40,40 4,40 14,30 30,30"
            fill={surfaceFill('bottom')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => (opts.onSurfaceClick ? opts.onSurfaceClick(fdi, 'bottom') : opts.onSelect(fdi))}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'bottom', isEs)}`}</title>
          </polygon>
          <polygon
            points="4,40 4,4 14,14 14,30"
            fill={surfaceFill('left')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => (opts.onSurfaceClick ? opts.onSurfaceClick(fdi, 'left') : opts.onSelect(fdi))}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'left', isEs)}`}</title>
          </polygon>
          <rect
            x="14"
            y="14"
            width="16"
            height="16"
            fill={surfaceFill('center')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => (opts.onSurfaceClick ? opts.onSurfaceClick(fdi, 'center') : opts.onSelect(fdi))}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'center', isEs)}`}</title>
          </rect>

          {/* Whole-tooth clinical overlays */}
          {estado === 'corona' && (
            <rect
              x="2.5"
              y="2.5"
              width="39"
              height="39"
              rx="6"
              fill="none"
              stroke="#EAB308"
              strokeWidth="3"
              pointerEvents="none"
            />
          )}

          {estado === 'protesis' && (
            <rect
              x="2"
              y="2"
              width="40"
              height="40"
              rx="3"
              fill="none"
              stroke="#6366F1"
              strokeWidth="2.5"
              strokeDasharray="4 2"
              pointerEvents="none"
            />
          )}

          {estado === 'endodoncia' && (
            <g pointerEvents="none">
              <polygon points="22,6 15,22 29,22" fill="#A855F7" fillOpacity="0.85" stroke="#E9D5FF" strokeWidth="1" />
              <line x1="22" y1="22" x2="22" y2="39" stroke="#C084FC" strokeWidth="2.6" strokeLinecap="round" />
            </g>
          )}

          {estado === 'extraccion_indicada' && (
            <g pointerEvents="none">
              <line x1="6" y1="6" x2="38" y2="38" stroke="#F43F5E" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="38" y1="6" x2="6" y2="38" stroke="#F43F5E" strokeWidth="3.2" strokeLinecap="round" />
            </g>
          )}

          {estado === 'ausente' && (
            <g pointerEvents="none">
              <line x1="6" y1="22" x2="38" y2="22" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
            </g>
          )}

          {estado === 'implante' && (
            <g pointerEvents="none">
              <rect x="8" y="13" width="28" height="18" rx="4" fill="#064E3B" fillOpacity="0.92" stroke="#10B981" strokeWidth="1.6" />
              <text x="22" y="25.5" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontWeight="700" fontFamily="monospace">
                IMP
              </text>
            </g>
          )}
        </svg>

        {isLower && (
          <button
            type="button"
            onClick={() => opts.onSelect(fdi)}
            className={`text-[10px] font-mono font-bold leading-none cursor-pointer flex items-center gap-0.5 ${
              isSelected
                ? 'text-cyanBrand'
                : opts.highlightChanged
                  ? 'text-amber-300'
                  : hasAnyFinding(data)
                    ? 'text-white'
                    : 'text-slate-400'
            }`}
            title={getToothAnatomicalName(fdi, isEs)}
          >
            {fdi}
            {hasNote && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />}
          </button>
        )}
      </div>
    );
  }

  function renderArchRow(
    rightList: string[],
    leftList: string[],
    isLower: boolean,
    label: string,
    opts: {
      sourcePiezas: Record<string, OdontogramaPieza>;
      currentSelected: string | null;
      onSelect: (fdi: string) => void;
      onSurfaceClick?: (fdi: string, s: OdontogramaSurfaceKey) => void;
      activeFilter: FindingFilter;
      isReadOnlyChart: boolean;
      changedSet?: Set<string>;
    }
  ) {
    return (
      <div className="space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">{label}</p>
        <div className="overflow-x-auto pb-1.5 touch-pan-x -mx-1 px-1">
          <div className="inline-flex w-max min-w-full items-center justify-center gap-1">
            <div className="flex items-center gap-0.5">
              {rightList.map((fdi) =>
                renderTooth(fdi, isLower, { ...opts, highlightChanged: opts.changedSet?.has(fdi) })
              )}
            </div>
            <div className="w-px h-11 bg-cyanBrand/40 mx-1.5 shrink-0" />
            <div className="flex items-center gap-0.5">
              {leftList.map((fdi) =>
                renderTooth(fdi, isLower, { ...opts, highlightChanged: opts.changedSet?.has(fdi) })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const selectedData = selectedTooth ? piezas[selectedTooth] : undefined;
  const activeFilterOption = FINDING_FILTER_OPTIONS.find((f) => f.id === findingFilter);
  const activeHistoryFilterOption = FINDING_FILTER_OPTIONS.find((f) => f.id === historyFindingFilter);

  return (
    <div className="space-y-4">
      {/* Mode Tabs: Odontograma Actual vs Historial por Consulta */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex flex-wrap sm:inline-flex items-center gap-1.5 p-1 rounded-2xl bg-obsidian/90 border border-white/10 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('actual')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'actual'
                ? 'bg-cyanBrand text-obsidian shadow-cyan-glow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{isEs ? 'Odontograma Actual' : 'Current Odontogram'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('historial')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'historial'
                ? 'bg-cyanBrand text-obsidian shadow-cyan-glow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isEs ? 'Historial por Consulta' : 'History by Visit'} ({historyList.length})
            </span>
          </button>
        </div>

        {activeTab === 'actual' && findingFilter !== 'todos' && (
          <button
            type="button"
            onClick={() => setFindingFilter('todos')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyanBrand/15 border border-cyanBrand/45 text-cyanBrand text-xs font-bold cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>
              {isEs ? 'Filtro:' : 'Filter:'} {isEs ? activeFilterOption?.labelEs : activeFilterOption?.labelEn} (
              {filteredFindingsList.length})
            </span>
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: ODONTOGRAMA ACTUAL (EDITABLE)                              */}
      {/* ================================================================= */}
      {activeTab === 'actual' && (
        <>
          {/* Top Bar: Dentition selector + stats + Save */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['adulto', 'infantil', 'mixta'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={readOnly && tipoDenticion !== mode}
                  onClick={() => {
                    if (readOnly) return;
                    setTipoDenticion(mode);
                    setDirty(true);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    tipoDenticion === mode
                      ? 'bg-cyanBrand/20 border-cyanBrand text-cyanBrand'
                      : readOnly
                        ? 'bg-obsidian/40 border-white/5 text-slate-500 cursor-default'
                        : 'bg-obsidian/80 border-white/10 text-slate-300 hover:border-white/25 cursor-pointer'
                  }`}
                >
                  {mode === 'adulto'
                    ? isEs
                      ? 'Permanente (32)'
                      : 'Adult (32)'
                    : mode === 'infantil'
                      ? isEs
                        ? 'Infantil (20)'
                        : 'Primary (20)'
                      : isEs
                        ? 'Mixta (52)'
                        : 'Mixed (52)'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!readOnly && dirty && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                  {isEs ? 'Cambios pendientes · se guardan al salir' : 'Pending changes · auto-saved on exit'}
                </span>
              )}
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={resetAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                    title={isEs ? 'Limpiar todo el odontograma' : 'Reset odontogram'}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Reiniciar' : 'Reset'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian text-xs font-extrabold cursor-pointer shadow-cyan-glow"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {saving
                        ? isEs
                          ? 'Guardando...'
                          : 'Saving...'
                        : isEs
                          ? 'Guardar Odontograma'
                          : 'Save Odontogram'}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Compact Reflected Global Voice Status + Odontogram Undo */}
          {!readOnly && (
            <OdontogramaVoiceBar
              lang={lang}
              supported={voiceAgent.supported}
              isListening={voiceAgent.isListening}
              isStandby={voiceAgent.isStandby}
              interimTranscript={voiceAgent.interimTranscript}
              interimHasApolonia={voiceAgent.interimHasApolonia}
              pendingDraft={voiceAgent.pendingDraft}
              errorMessage={voiceAgent.errorMessage}
              undoCount={undoStack.length}
              recentLogs={voiceLogs}
              onOpenVoicePanel={voiceAgent.openDock}
              onUndo={() => {
                const ok = handleUndo();
                if (ok) {
                  pushVoiceLog(isEs ? 'Deshacer aplicado' : 'Undo applied', '#F59E0B');
                }
              }}
              onCancelPendingDraft={voiceAgent.cancelPendingDraft}
            />
          )}

          {/* Tool Palette (only when editable) */}
          {!readOnly && (
            <div className="p-3.5 rounded-2xl bg-obsidian/90 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand">
                  {isEs
                    ? 'Herramienta activa — Haz clic en una cara o pieza para marcar'
                    : 'Active Tool — Click any tooth surface or piece to mark'}
                </p>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  {isEs ? 'Notación internacional FDI' : 'FDI international notation'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TOOL_CONFIG.map((tool) => {
                  const selected = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActiveTool(tool.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-white/15 border-cyanBrand text-white ring-1 ring-cyanBrand/60'
                          : 'bg-card border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tool.color }}
                      />
                      <span>{isEs ? tool.labelEs : tool.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Odontogram Dental Chart */}
          <div className="p-3 sm:p-4 rounded-2xl bg-obsidian/95 border border-white/10 space-y-4">
            <p className="md:hidden text-[11px] text-center text-cyanBrand/90 font-semibold">
              {isEs
                ? '← Desliza horizontalmente para ver todas las piezas FDI →'
                : '← Swipe horizontally to view all FDI teeth →'}
            </p>
            {(tipoDenticion === 'adulto' || tipoDenticion === 'mixta') &&
              renderArchRow(
                UPPER_RIGHT_ADULT,
                UPPER_LEFT_ADULT,
                false,
                isEs ? 'Arcada Superior Permanente (18–11 | 21–28)' : 'Upper Permanent Arch (18–11 | 21–28)',
                {
                  sourcePiezas: piezas,
                  currentSelected: selectedTooth,
                  onSelect: setSelectedTooth,
                  onSurfaceClick: applySurfaceClick,
                  activeFilter: findingFilter,
                  isReadOnlyChart: readOnly,
                }
              )}

            {(tipoDenticion === 'infantil' || tipoDenticion === 'mixta') &&
              renderArchRow(
                UPPER_RIGHT_CHILD,
                UPPER_LEFT_CHILD,
                false,
                isEs ? 'Arcada Superior Temporal (55–51 | 61–65)' : 'Upper Primary Arch (55–51 | 61–65)',
                {
                  sourcePiezas: piezas,
                  currentSelected: selectedTooth,
                  onSelect: setSelectedTooth,
                  onSurfaceClick: applySurfaceClick,
                  activeFilter: findingFilter,
                  isReadOnlyChart: readOnly,
                }
              )}

            <div className="border-t border-dashed border-cyanBrand/30 my-1" />

            {(tipoDenticion === 'infantil' || tipoDenticion === 'mixta') &&
              renderArchRow(
                LOWER_RIGHT_CHILD,
                LOWER_LEFT_CHILD,
                true,
                isEs ? 'Arcada Inferior Temporal (85–81 | 71–75)' : 'Lower Primary Arch (85–81 | 71–75)',
                {
                  sourcePiezas: piezas,
                  currentSelected: selectedTooth,
                  onSelect: setSelectedTooth,
                  onSurfaceClick: applySurfaceClick,
                  activeFilter: findingFilter,
                  isReadOnlyChart: readOnly,
                }
              )}

            {(tipoDenticion === 'adulto' || tipoDenticion === 'mixta') &&
              renderArchRow(
                LOWER_RIGHT_ADULT,
                LOWER_LEFT_ADULT,
                true,
                isEs ? 'Arcada Inferior Permanente (48–41 | 31–38)' : 'Lower Permanent Arch (48–41 | 31–38)',
                {
                  sourcePiezas: piezas,
                  currentSelected: selectedTooth,
                  onSelect: setSelectedTooth,
                  onSurfaceClick: applySurfaceClick,
                  activeFilter: findingFilter,
                  isReadOnlyChart: readOnly,
                }
              )}

            {/* Interactive Quick Legend (click to filter findings!) */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-300">
              {FINDING_FILTER_OPTIONS.filter((opt) => opt.id !== 'todos' && opt.id !== 'con_nota').map((opt) => {
                const count = filterCounts[opt.id];
                const isActive = findingFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFindingFilter((curr) => (curr === opt.id ? 'todos' : opt.id))}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-cyanBrand/20 border-cyanBrand text-white font-bold'
                        : 'border-transparent hover:border-white/20 hover:bg-white/5'
                    }`}
                    title={isEs ? `Filtrar por ${opt.labelEs}` : `Filter by ${opt.labelEn}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: opt.color }} />
                    <span>
                      {isEs ? opt.labelEs : opt.labelEn} ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Tooth Inspector */}
          {selectedTooth && (
            <div className="p-4 rounded-2xl bg-card border border-cyanBrand/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="px-2 py-0.5 rounded-md bg-cyanBrand/20 text-cyanBrand font-mono text-xs font-bold mr-2">
                    FDI {selectedTooth}
                  </span>
                  <span className="font-bold text-sm text-white">
                    {getToothAnatomicalName(selectedTooth, isEs)}
                  </span>
                </div>
                {!readOnly && hasAnyFinding(selectedData) && (
                  <button
                    type="button"
                    onClick={() => clearTooth(selectedTooth)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    {isEs ? 'Limpiar pieza' : 'Clear tooth'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-obsidian border border-white/10 text-slate-200">
                  {isEs ? 'Estado pieza:' : 'Tooth state:'}{' '}
                  <strong className="text-cyanBrand">{selectedData?.estado || 'sano'}</strong>
                </span>
                {Object.entries(selectedData?.superficies || {})
                  .filter(([, cond]) => Boolean(cond))
                  .map(([surf, cond]) => (
                    <span
                      key={surf}
                      className="px-2.5 py-1 rounded-lg bg-obsidian border border-white/10 text-slate-200"
                    >
                      {getSurfaceLabel(selectedTooth, surf as OdontogramaSurfaceKey, isEs)}:{' '}
                      <strong className="text-white">{cond}</strong>
                    </span>
                  ))}
              </div>

              {!readOnly ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    {isEs ? `Nota clínica de pieza ${selectedTooth}` : `Clinical note for tooth ${selectedTooth}`}
                  </label>
                  <input
                    type="text"
                    value={selectedData?.nota || ''}
                    onChange={(e) => updateToothNote(selectedTooth, e.target.value)}
                    placeholder={isEs ? 'Ej. Caries profunda mesio-oclusal, sensibilidad al frío...' : 'e.g. Deep caries...'}
                    className="w-full px-3 py-2 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm"
                  />
                </div>
              ) : selectedData?.nota ? (
                <p className="text-xs text-slate-300">{selectedData.nota}</p>
              ) : null}
            </div>
          )}

          {/* Findings Summary (with Filter by Finding Type!) & General Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  {findingFilter === 'todos'
                    ? isEs
                      ? `Hallazgos registrados (${findingsList.length})`
                      : `Recorded Findings (${findingsList.length})`
                    : isEs
                      ? `Hallazgos registrados (${filteredFindingsList.length} de ${findingsList.length})`
                      : `Recorded Findings (${filteredFindingsList.length} of ${findingsList.length})`}
                </h4>
                {onSelectTeethForTreatment && filteredFindingsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectTeethForTreatment(filteredFindingsList.map(([fdi]) => fdi))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigoBrand/30 hover:bg-indigoBrand/50 text-indigo-100 text-[11px] font-bold cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    {isEs ? 'Pasar piezas a Tratamientos' : 'Send to Treatments'}
                  </button>
                )}
              </div>

              {/* Filter by Finding Type */}
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px]">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    {isEs ? 'Filtrar hallazgos por tipo' : 'Filter findings by type'}
                  </label>
                  <div className="relative">
                    <Filter className="w-3.5 h-3.5 text-cyanBrand absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={findingFilter}
                      onChange={(e) => setFindingFilter(e.target.value as FindingFilter)}
                      aria-label={isEs ? 'Filtrar hallazgos por tipo' : 'Filter findings by type'}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-xs font-semibold"
                    >
                      {FINDING_FILTER_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {isEs ? opt.labelEs : opt.labelEn} ({filterCounts[opt.id]})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {findingFilter !== 'todos' && (
                  <button
                    type="button"
                    onClick={() => setFindingFilter('todos')}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    {isEs ? 'Ver todos' : 'Show all'}
                  </button>
                )}
              </div>

              {findingsList.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {isEs
                    ? 'Todas las piezas aparecen sanas. Selecciona una herramienta arriba y haz clic sobre las caras dentales para registrar hallazgos.'
                    : 'All teeth appear healthy. Select a tool above and click any tooth surface to record findings.'}
                </p>
              ) : filteredFindingsList.length === 0 ? (
                <p className="text-xs text-slate-400 p-3 rounded-xl bg-card border border-white/5">
                  {isEs
                    ? `No hay piezas registradas con "${activeFilterOption?.labelEs || findingFilter}".`
                    : `No teeth recorded with "${activeFilterOption?.labelEn || findingFilter}".`}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {filteredFindingsList.map(([fdi, piece]) => {
                    const surfList = Object.entries(piece.superficies || {})
                      .filter(([, c]) => Boolean(c))
                      .map(([s, c]) => `${getSurfaceLabel(fdi, s as OdontogramaSurfaceKey, isEs)}: ${c}`);
                    return (
                      <button
                        key={fdi}
                        type="button"
                        onClick={() => setSelectedTooth(fdi)}
                        className={`w-full text-left p-2 rounded-xl border text-xs flex flex-col gap-0.5 cursor-pointer transition-colors ${
                          selectedTooth === fdi
                            ? 'bg-cyanBrand/15 border-cyanBrand/50'
                            : 'bg-card hover:bg-white/10 border-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-cyanBrand">
                            Pieza {fdi}{' '}
                            <span className="font-sans font-normal text-slate-300">
                              — {getToothAnatomicalName(fdi, isEs)}
                            </span>
                          </span>
                          {piece.estado && piece.estado !== 'normal' && (
                            <span className="px-1.5 py-0.5 rounded bg-indigoBrand/30 text-indigo-200 text-[10px] font-bold uppercase">
                              {piece.estado.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        {surfList.length > 0 && <p className="text-[11px] text-slate-300">{surfList.join(' · ')}</p>}
                        {piece.nota && <p className="text-[11px] text-amber-200/90 italic">“{piece.nota}”</p>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {isEs ? 'Observaciones generales del odontograma' : 'General Odontogram Notes'}
                </h4>
                {odontograma?.actualizadoEn && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" />
                    {new Date(odontograma.actualizadoEn).toLocaleDateString('es-MX')}
                  </span>
                )}
              </div>
              {readOnly ? (
                <p className="text-xs text-slate-300 whitespace-pre-wrap">
                  {observaciones || (isEs ? 'Sin observaciones registradas.' : 'No general notes recorded.')}
                </p>
              ) : (
                <textarea
                  rows={5}
                  value={observaciones}
                  onChange={(e) => {
                    setObservaciones(e.target.value);
                    setDirty(true);
                  }}
                  placeholder={
                    isEs
                      ? 'Ej. Higiene oral regular, sarro supragingival en sector anteroinferior, oclusión clase I...'
                      : 'e.g. Oral hygiene observations, occlusion class...'
                  }
                  className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm"
                />
              )}
            </div>
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 2: HISTORIAL DE ODONTOGRAMAS POR CONSULTA                     */}
      {/* ================================================================= */}
      {activeTab === 'historial' && (
        <div className="space-y-4">
          {historyList.length === 0 ? (
            <div className="p-6 rounded-2xl bg-obsidian/80 border border-white/10 text-center space-y-2">
              <History className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-bold text-white">
                {isEs ? 'Aún no hay versiones guardadas por consulta' : 'No consultation snapshots yet'}
              </p>
              <p className="text-xs text-slate-400">
                {isEs
                  ? 'Cada vez que presiones "Guardar Odontograma" en una consulta se guardará automáticamente un registro histórico para consultar su evolución.'
                  : 'Every time you click "Save Odontogram" during a visit, a snapshot is recorded automatically.'}
              </p>
            </div>
          ) : (
            <>
              {/* Filters: Consulta Selector + Finding Type Filter */}
              <div className="p-4 rounded-2xl bg-obsidian/85 border border-white/10 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-6">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-cyanBrand mb-1">
                      {isEs ? 'Filtrar por consulta / fecha guardada' : 'Select consultation / saved version'}
                    </label>
                    <select
                      value={selectedHistory?.id || ''}
                      onChange={(e) => {
                        setSelectedHistoryId(e.target.value);
                        setHistorySelectedTooth(null);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm font-semibold"
                    >
                      {historyList.map((item, idx) => (
                        <option key={item.id} value={item.id}>
                          {idx === 0 ? (isEs ? '★ Más reciente · ' : '★ Latest · ') : ''}
                          {formatDateTime(item.fechaConsulta || item.creadoEn, isEs)} —{' '}
                          {item.motivoConsulta || (isEs ? 'Actualización de odontograma' : 'Odontogram update')}
                          {item.registradoPorNombre ? ` (${item.registradoPorNombre})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                      {isEs ? 'Filtrar hallazgos en esta versión' : 'Filter findings in this version'}
                    </label>
                    <select
                      value={historyFindingFilter}
                      onChange={(e) => setHistoryFindingFilter(e.target.value as FindingFilter)}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm font-semibold"
                    >
                      {FINDING_FILTER_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {isEs ? opt.labelEs : opt.labelEn} ({historyFilterCounts[opt.id]})
                        </option>
                      ))}
                    </select>
                  </div>

                  {!readOnly && selectedHistory && (
                    <div className="md:col-span-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => loadHistoryIntoEditor(selectedHistory)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigoBrand/30 hover:bg-indigoBrand/50 border border-indigoBrand/50 text-indigo-100 text-xs font-bold cursor-pointer"
                        title={isEs ? 'Cargar esta versión en el editor actual' : 'Load into editor'}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{isEs ? 'Cargar' : 'Load'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Clickable Timeline Strip of Past Consultations */}
                <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                  {historyList.map((item, idx) => {
                    const prev = idx + 1 < historyList.length ? historyList[idx + 1] : null;
                    const diffCount = prev ? computeSnapshotDiff(item.piezas, prev.piezas, isEs).length : null;
                    const totalTeeth = Object.values(sanitizePiezas(item.piezas)).length;
                    const isSelected = selectedHistory?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedHistoryId(item.id);
                          setHistorySelectedTooth(null);
                        }}
                        className={`min-w-[220px] max-w-[260px] p-3 rounded-xl border text-left transition-all shrink-0 cursor-pointer space-y-1 ${
                          isSelected
                            ? 'bg-cyanBrand/15 border-cyanBrand shadow-cyan-glow'
                            : 'bg-card border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-cyanBrand">
                            <Calendar className="w-3 h-3" />
                            {formatDateTime(item.fechaConsulta || item.creadoEn, isEs)}
                          </span>
                          {idx === 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-cyanBrand text-obsidian text-[9px] font-extrabold uppercase">
                              {isEs ? 'Actual' : 'Latest'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-white truncate" title={item.motivoConsulta || ''}>
                          {item.motivoConsulta || (isEs ? 'Actualización de odontograma' : 'Update')}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                            {totalTeeth} {isEs ? 'piezas' : 'teeth'}
                          </span>
                          {diffCount === null ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-200 font-semibold">
                              {isEs ? 'Versión inicial' : 'Initial'}
                            </span>
                          ) : diffCount === 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-400">
                              {isEs ? 'Sin cambios' : 'No changes'}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold">
                              {diffCount} {diffCount === 1 ? (isEs ? 'cambio' : 'change') : isEs ? 'cambios' : 'changes'}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedHistory && (
                <>
                  {/* Selected Historical Chart */}
                  <div className="p-4 rounded-2xl bg-obsidian/95 border border-white/10 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                      <div className="space-y-0.5">
                        <p className="text-xs sm:text-sm font-bold text-white">
                          {selectedHistory.motivoConsulta || (isEs ? 'Actualización de odontograma' : 'Odontogram update')}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(selectedHistory.fechaConsulta || selectedHistory.creadoEn, isEs)}
                          {selectedHistory.registradoPorNombre ? ` · Dr(a). ${selectedHistory.registradoPorNombre}` : ''}
                          {selectedHistory.consultaDiagnostico ? ` · Dx: ${selectedHistory.consultaDiagnostico}` : ''}
                        </p>
                      </div>
                      {selectedHistoryDiffs.length > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                          <GitCompare className="w-3.5 h-3.5" />
                          {isEs
                            ? `Resaltado en ámbar: ${selectedHistoryDiffs.length} pieza(s) modificada(s) en esta consulta`
                            : `Amber highlight: ${selectedHistoryDiffs.length} tooth/teeth modified in this visit`}
                        </span>
                      )}
                    </div>

                    {(selectedHistory.tipoDenticion === 'adulto' || selectedHistory.tipoDenticion === 'mixta') &&
                      renderArchRow(
                        UPPER_RIGHT_ADULT,
                        UPPER_LEFT_ADULT,
                        false,
                        isEs ? 'Arcada Superior Permanente (18–11 | 21–28)' : 'Upper Permanent Arch (18–11 | 21–28)',
                        {
                          sourcePiezas: historyPiezas,
                          currentSelected: historySelectedTooth,
                          onSelect: setHistorySelectedTooth,
                          activeFilter: historyFindingFilter,
                          isReadOnlyChart: true,
                          changedSet: changedTeethSet,
                        }
                      )}

                    {(selectedHistory.tipoDenticion === 'infantil' || selectedHistory.tipoDenticion === 'mixta') &&
                      renderArchRow(
                        UPPER_RIGHT_CHILD,
                        UPPER_LEFT_CHILD,
                        false,
                        isEs ? 'Arcada Superior Temporal (55–51 | 61–65)' : 'Upper Primary Arch (55–51 | 61–65)',
                        {
                          sourcePiezas: historyPiezas,
                          currentSelected: historySelectedTooth,
                          onSelect: setHistorySelectedTooth,
                          activeFilter: historyFindingFilter,
                          isReadOnlyChart: true,
                          changedSet: changedTeethSet,
                        }
                      )}

                    <div className="border-t border-dashed border-cyanBrand/30 my-1" />

                    {(selectedHistory.tipoDenticion === 'infantil' || selectedHistory.tipoDenticion === 'mixta') &&
                      renderArchRow(
                        LOWER_RIGHT_CHILD,
                        LOWER_LEFT_CHILD,
                        true,
                        isEs ? 'Arcada Inferior Temporal (85–81 | 71–75)' : 'Lower Primary Arch (85–81 | 71–75)',
                        {
                          sourcePiezas: historyPiezas,
                          currentSelected: historySelectedTooth,
                          onSelect: setHistorySelectedTooth,
                          activeFilter: historyFindingFilter,
                          isReadOnlyChart: true,
                          changedSet: changedTeethSet,
                        }
                      )}

                    {(selectedHistory.tipoDenticion === 'adulto' || selectedHistory.tipoDenticion === 'mixta') &&
                      renderArchRow(
                        LOWER_RIGHT_ADULT,
                        LOWER_LEFT_ADULT,
                        true,
                        isEs ? 'Arcada Inferior Permanente (48–41 | 31–38)' : 'Lower Permanent Arch (48–41 | 31–38)',
                        {
                          sourcePiezas: historyPiezas,
                          currentSelected: historySelectedTooth,
                          onSelect: setHistorySelectedTooth,
                          activeFilter: historyFindingFilter,
                          isReadOnlyChart: true,
                          changedSet: changedTeethSet,
                        }
                      )}
                  </div>

                  {/* Diff Panel + Filtered Findings of Selected Historical Snapshot */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Changes vs Previous Consultation */}
                    <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <GitCompare className="w-3.5 h-3.5" />
                        {isEs ? 'Modificaciones en esta consulta' : 'Changes in this consultation'}
                      </h4>
                      {!previousHistory ? (
                        <p className="text-xs text-slate-400">
                          {isEs
                            ? 'Esta es la primera versión registrada del odontograma del paciente (línea base).'
                            : 'This is the initial baseline odontogram recorded for this patient.'}
                        </p>
                      ) : selectedHistoryDiffs.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          {isEs
                            ? 'No hubo cambios en las piezas dentales respecto a la consulta anterior.'
                            : 'No tooth changes compared to the previous visit.'}
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                          {selectedHistoryDiffs.map((diff) => (
                            <button
                              key={diff.fdi}
                              type="button"
                              onClick={() => setHistorySelectedTooth(diff.fdi)}
                              className="w-full text-left p-2.5 rounded-xl bg-card hover:bg-white/10 border border-amber-400/25 text-xs space-y-1 cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-amber-300">
                                  Pieza {diff.fdi} — {getToothAnatomicalName(diff.fdi, isEs)}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    diff.kind === 'added'
                                      ? 'bg-emerald-500/20 text-emerald-200'
                                      : diff.kind === 'removed'
                                        ? 'bg-cyanBrand/20 text-cyanBrand'
                                        : 'bg-amber-500/20 text-amber-200'
                                  }`}
                                >
                                  {diff.kind === 'added'
                                    ? isEs
                                      ? 'Nuevo hallazgo'
                                      : 'Added'
                                    : diff.kind === 'removed'
                                      ? isEs
                                        ? 'Resuelto / Sano'
                                        : 'Cleared'
                                      : isEs
                                        ? 'Modificado'
                                        : 'Modified'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                <strong>{isEs ? 'Antes:' : 'Before:'}</strong> {diff.before}
                              </p>
                              <p className="text-[11px] text-white">
                                <strong>{isEs ? 'Después:' : 'After:'}</strong> {diff.after}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Findings in this historical consultation */}
                    <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5" />
                        {historyFindingFilter === 'todos'
                          ? isEs
                            ? `Hallazgos en esta consulta (${historyFindingsList.length})`
                            : `Findings in this visit (${historyFindingsList.length})`
                          : isEs
                            ? `Hallazgos (${filteredHistoryFindings.length} de ${historyFindingsList.length}) · ${activeHistoryFilterOption?.labelEs}`
                            : `Findings (${filteredHistoryFindings.length} of ${historyFindingsList.length})`}
                      </h4>
                      {filteredHistoryFindings.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          {isEs ? 'Sin hallazgos que coincidan con el filtro.' : 'No matching findings.'}
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                          {filteredHistoryFindings.map(([fdi, piece]) => {
                            const surfList = Object.entries(piece.superficies || {})
                              .filter(([, c]) => Boolean(c))
                              .map(([s, c]) => `${getSurfaceLabel(fdi, s as OdontogramaSurfaceKey, isEs)}: ${c}`);
                            return (
                              <button
                                key={fdi}
                                type="button"
                                onClick={() => setHistorySelectedTooth(fdi)}
                                className={`w-full text-left p-2 rounded-xl border text-xs flex flex-col gap-0.5 cursor-pointer ${
                                  historySelectedTooth === fdi
                                    ? 'bg-cyanBrand/15 border-cyanBrand/50'
                                    : 'bg-card hover:bg-white/10 border-white/5'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono font-bold text-cyanBrand">
                                    Pieza {fdi}{' '}
                                    <span className="font-sans font-normal text-slate-300">
                                      — {getToothAnatomicalName(fdi, isEs)}
                                    </span>
                                  </span>
                                  {piece.estado && piece.estado !== 'normal' && (
                                    <span className="px-1.5 py-0.5 rounded bg-indigoBrand/30 text-indigo-200 text-[10px] font-bold uppercase">
                                      {piece.estado.replace('_', ' ')}
                                    </span>
                                  )}
                                </div>
                                {surfList.length > 0 && <p className="text-[11px] text-slate-300">{surfList.join(' · ')}</p>}
                                {piece.nota && <p className="text-[11px] text-amber-200/90 italic">“{piece.nota}”</p>}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {selectedHistory.observaciones && (
                        <p className="text-[11px] text-slate-300 pt-2 border-t border-white/10">
                          <strong>{isEs ? 'Observaciones:' : 'Notes:'}</strong> {selectedHistory.observaciones}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
