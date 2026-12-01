import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eraser, Info, RotateCcw, Save, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type {
  Odontograma,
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

interface Props {
  pacienteId: string;
  odontograma?: Odontograma | null;
  actualizadoPor?: string | null;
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

export function OdontogramaEditor({
  pacienteId,
  odontograma,
  actualizadoPor,
  lang,
  readOnly = false,
  onSaved,
  onToast,
  onSelectTeethForTreatment,
}: Props) {
  const isEs = lang === 'es';
  const [tipoDenticion, setTipoDenticion] = useState<'adulto' | 'infantil' | 'mixta'>(
    odontograma?.tipoDenticion || 'adulto'
  );
  const [piezas, setPiezas] = useState<Record<string, OdontogramaPieza>>(() => sanitizePiezas(odontograma?.piezas));
  const [observaciones, setObservaciones] = useState<string>(odontograma?.observaciones || '');
  const [activeTool, setActiveTool] = useState<OdontogramaTool>('caries');
  const [selectedTooth, setSelectedTooth] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync when switching patients or refreshing from DB
  useEffect(() => {
    setTipoDenticion(odontograma?.tipoDenticion || 'adulto');
    setPiezas(sanitizePiezas(odontograma?.piezas));
    setObservaciones(odontograma?.observaciones || '');
    setSelectedTooth(null);
    setDirty(false);
  }, [pacienteId, odontograma?.id, odontograma?.actualizadoEn]);

  const findingsList = useMemo(() => {
    return Object.entries(piezas)
      .filter(([, p]) => hasAnyFinding(p))
      .sort(([a], [b]) => Number(a) - Number(b));
  }, [piezas]);

  const stats = useMemo(() => {
    let caries = 0;
    let obturaciones = 0;
    let endodoncias = 0;
    let coronas = 0;
    let ausentes = 0;
    let extracciones = 0;
    for (const [, p] of findingsList) {
      if (p.estado === 'endodoncia') endodoncias++;
      if (p.estado === 'corona') coronas++;
      if (p.estado === 'ausente') ausentes++;
      if (p.estado === 'extraccion_indicada') extracciones++;
      const vals = Object.values(p.superficies || {});
      if (vals.includes('caries')) caries++;
      if (vals.includes('obturacion')) obturaciones++;
    }
    return { caries, obturaciones, endodoncias, coronas, ausentes, extracciones };
  }, [findingsList]);

  function applySurfaceClick(fdi: string, surface: OdontogramaSurfaceKey) {
    setSelectedTooth(fdi);
    if (readOnly || activeTool === 'inspeccionar') return;

    const toolMeta = TOOL_CONFIG.find((t) => t.id === activeTool);
    if (!toolMeta) return;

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
    setPiezas((prev) => {
      const next = { ...prev };
      delete next[fdi];
      return next;
    });
    setDirty(true);
  }

  function resetAll() {
    if (readOnly) return;
    setPiezas({});
    setObservaciones('');
    setDirty(true);
  }

  async function handleSave() {
    if (readOnly) return;
    setSaving(true);
    try {
      const saved = await api.guardarOdontograma(pacienteId, {
        tipoDenticion,
        piezas,
        observaciones: observaciones.trim() || null,
        actualizadoPor: actualizadoPor || null,
      });
      setDirty(false);
      onSaved?.(saved);
      onToast?.(isEs ? 'Odontograma guardado en el expediente del paciente.' : 'Odontogram saved to patient record.');
    } catch (err) {
      onToast?.((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  }

  function renderTooth(fdi: string, isLower: boolean) {
    const data = piezas[fdi];
    const estado = data?.estado || 'normal';
    const sup = data?.superficies || {};
    const isSelected = selectedTooth === fdi;
    const isMissing = estado === 'ausente';
    const hasNote = Boolean(data?.nota?.trim());

    const surfaceFill = (s: OdontogramaSurfaceKey) => {
      if (isMissing) return 'var(--tooth-missing)';
      const cond = sup[s];
      if (!cond) return 'var(--tooth-healthy)';
      return SURFACE_COLORS[cond];
    };

    const strokeColor = isSelected
      ? '#06B6D4'
      : isMissing
        ? 'var(--tooth-missing-stroke)'
        : 'var(--tooth-stroke)';

    return (
      <div
        key={fdi}
        className={`flex flex-col items-center gap-0.5 p-1 rounded-xl transition-all ${
          isSelected
            ? 'bg-cyanBrand/15 ring-1 ring-cyanBrand'
            : 'hover:bg-white/5'
        }`}
      >
        {!isLower && (
          <button
            type="button"
            onClick={() => setSelectedTooth(fdi)}
            className={`text-[10px] font-mono font-bold leading-none cursor-pointer flex items-center gap-0.5 ${
              isSelected ? 'text-cyanBrand' : hasAnyFinding(data) ? 'text-white' : 'text-slate-400'
            }`}
            title={getToothAnatomicalName(fdi, isEs)}
          >
            {fdi}
            {hasNote && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />}
          </button>
        )}

        <svg
          viewBox="0 0 44 44"
          className={`w-9 h-9 sm:w-10 sm:h-10 select-none ${readOnly ? 'cursor-pointer' : 'cursor-crosshair'}`}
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
            onClick={() => applySurfaceClick(fdi, 'top')}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'top', isEs)}`}</title>
          </polygon>
          <polygon
            points="40,4 40,40 30,30 30,14"
            fill={surfaceFill('right')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => applySurfaceClick(fdi, 'right')}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'right', isEs)}`}</title>
          </polygon>
          <polygon
            points="40,40 4,40 14,30 30,30"
            fill={surfaceFill('bottom')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => applySurfaceClick(fdi, 'bottom')}
          >
            <title>{`${fdi} - ${getSurfaceLabel(fdi, 'bottom', isEs)}`}</title>
          </polygon>
          <polygon
            points="4,40 4,4 14,14 14,30"
            fill={surfaceFill('left')}
            stroke={strokeColor}
            strokeWidth="1.2"
            className="transition-opacity hover:opacity-80"
            onClick={() => applySurfaceClick(fdi, 'left')}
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
            onClick={() => applySurfaceClick(fdi, 'center')}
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
            onClick={() => setSelectedTooth(fdi)}
            className={`text-[10px] font-mono font-bold leading-none cursor-pointer flex items-center gap-0.5 ${
              isSelected ? 'text-cyanBrand' : hasAnyFinding(data) ? 'text-white' : 'text-slate-400'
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

  function renderArchRow(rightList: string[], leftList: string[], isLower: boolean, label: string) {
    return (
      <div className="space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">{label}</p>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full items-center justify-center gap-1">
            <div className="flex items-center gap-0.5">{rightList.map((fdi) => renderTooth(fdi, isLower))}</div>
            <div className="w-px h-11 bg-cyanBrand/40 mx-1.5 shrink-0" />
            <div className="flex items-center gap-0.5">{leftList.map((fdi) => renderTooth(fdi, isLower))}</div>
          </div>
        </div>
      </div>
    );
  }

  const selectedData = selectedTooth ? piezas[selectedTooth] : undefined;

  return (
    <div className="space-y-4">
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
              {isEs ? 'Cambios sin guardar' : 'Unsaved changes'}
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
                <span>{saving ? (isEs ? 'Guardando...' : 'Saving...') : isEs ? 'Guardar Odontograma' : 'Save Odontogram'}</span>
              </button>
            </>
          )}
        </div>
      </div>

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
      <div className="p-4 rounded-2xl bg-obsidian/95 border border-white/10 space-y-4">
        {(tipoDenticion === 'adulto' || tipoDenticion === 'mixta') &&
          renderArchRow(
            UPPER_RIGHT_ADULT,
            UPPER_LEFT_ADULT,
            false,
            isEs ? 'Arcada Superior Permanente (18–11 | 21–28)' : 'Upper Permanent Arch (18–11 | 21–28)'
          )}

        {(tipoDenticion === 'infantil' || tipoDenticion === 'mixta') &&
          renderArchRow(
            UPPER_RIGHT_CHILD,
            UPPER_LEFT_CHILD,
            false,
            isEs ? 'Arcada Superior Temporal (55–51 | 61–65)' : 'Upper Primary Arch (55–51 | 61–65)'
          )}

        <div className="border-t border-dashed border-cyanBrand/30 my-1" />

        {(tipoDenticion === 'infantil' || tipoDenticion === 'mixta') &&
          renderArchRow(
            LOWER_RIGHT_CHILD,
            LOWER_LEFT_CHILD,
            true,
            isEs ? 'Arcada Inferior Temporal (85–81 | 71–75)' : 'Lower Primary Arch (85–81 | 71–75)'
          )}

        {(tipoDenticion === 'adulto' || tipoDenticion === 'mixta') &&
          renderArchRow(
            LOWER_RIGHT_ADULT,
            LOWER_LEFT_ADULT,
            true,
            isEs ? 'Arcada Inferior Permanente (48–41 | 31–38)' : 'Lower Permanent Arch (48–41 | 31–38)'
          )}

        {/* Quick Legend */}
        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" /> Caries ({stats.caries})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#3B82F6]" /> {isEs ? 'Obturación' : 'Filling'} ({stats.obturaciones})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#A855F7]" /> Endodoncia ({stats.endodoncias})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#EAB308]" /> Corona ({stats.coronas})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F43F5E]" /> {isEs ? 'Extracción' : 'Extraction'} ({stats.extracciones})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#64748B]" /> {isEs ? 'Ausente' : 'Missing'} ({stats.ausentes})
          </span>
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

      {/* Findings Summary & General Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" />
              {isEs ? `Hallazgos registrados (${findingsList.length})` : `Recorded Findings (${findingsList.length})`}
            </h4>
            {onSelectTeethForTreatment && findingsList.length > 0 && (
              <button
                type="button"
                onClick={() => onSelectTeethForTreatment(findingsList.map(([fdi]) => fdi))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigoBrand/30 hover:bg-indigoBrand/50 text-indigo-100 text-[11px] font-bold cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                {isEs ? 'Pasar piezas a Tratamientos' : 'Send to Treatments'}
              </button>
            )}
          </div>
          {findingsList.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isEs
                ? 'Todas las piezas aparecen sanas. Selecciona una herramienta arriba y haz clic sobre las caras dentales para registrar hallazgos.'
                : 'All teeth appear healthy. Select a tool above and click any tooth surface to record findings.'}
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {findingsList.map(([fdi, piece]) => {
                const surfList = Object.entries(piece.superficies || {})
                  .filter(([, c]) => Boolean(c))
                  .map(([s, c]) => `${getSurfaceLabel(fdi, s as OdontogramaSurfaceKey, isEs)}: ${c}`);
                return (
                  <button
                    key={fdi}
                    type="button"
                    onClick={() => setSelectedTooth(fdi)}
                    className="w-full text-left p-2 rounded-xl bg-card hover:bg-white/10 border border-white/5 text-xs flex flex-col gap-0.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-cyanBrand">
                        Pieza {fdi} <span className="font-sans font-normal text-slate-300">— {getToothAnatomicalName(fdi, isEs)}</span>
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
              rows={4}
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
    </div>
  );
}
