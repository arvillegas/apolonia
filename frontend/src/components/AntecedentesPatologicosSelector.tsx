import { useMemo, useState } from 'react';
import { Activity, Plus, Trash2 } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type { CatalogoAntecedentePatologico } from '../types/clinic';

interface Props {
  catalogo: CatalogoAntecedentePatologico[];
  value: string;
  onChange: (nextValue: string) => void;
  lang: Lang;
  disabled?: boolean;
  compact?: boolean;
}

const DEFAULT_FALLBACK: CatalogoAntecedentePatologico[] = [
  { id: 'f-diab', codigo: 'PAT-DIAB', nombre: 'Diabetes', descripcion: null, activo: true },
  { id: 'f-hip', codigo: 'PAT-HIP', nombre: 'Hipertensión', descripcion: null, activo: true },
  { id: 'f-canc', codigo: 'PAT-CANC', nombre: 'Cáncer', descripcion: null, activo: true },
  { id: 'f-cir', codigo: 'PAT-CIR', nombre: 'Cirugía', descripcion: null, activo: true },
  { id: 'f-emb', codigo: 'PAT-EMB', nombre: 'Embarazo', descripcion: null, activo: true },
];

function parseEntries(raw: string): string[] {
  return raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
}

export function AntecedentesPatologicosSelector({
  catalogo,
  value,
  onChange,
  lang,
  disabled = false,
}: Props) {
  const isEs = lang === 'es';
  const options = useMemo(() => {
    const base = catalogo.length > 0 ? catalogo : DEFAULT_FALLBACK;
    const hasOtro = base.some((item) => item.nombre.trim().toLowerCase() === 'otro');
    if (hasOtro) return base;
    return [
      ...base,
      { id: 'f-otro', codigo: 'PAT-OTRO', nombre: 'Otro', descripcion: null, activo: true },
    ];
  }, [catalogo]);

  const [selectedOption, setSelectedOption] = useState<string>('');
  const [detalle, setDetalle] = useState<string>('');

  const entries = useMemo(() => parseEntries(value || ''), [value]);

  const effectiveSelected = selectedOption || options[0]?.nombre || '';

  function handleAdd() {
    if (disabled || !effectiveSelected) return;
    const formatted = detalle.trim() ? `${effectiveSelected} (${detalle.trim()})` : effectiveSelected;
    const exists = entries.some((e) => e.toLowerCase() === formatted.toLowerCase());
    if (exists) {
      setDetalle('');
      return;
    }
    onChange([...entries, formatted].join(', '));
    setDetalle('');
  }

  function handleRemove(index: number) {
    if (disabled) return;
    const next = entries.filter((_, idx) => idx !== index);
    onChange(next.join(', '));
  }

  return (
    <div className="p-3.5 rounded-2xl bg-obsidian/70 border border-white/15 space-y-2.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
        <Activity className="w-3.5 h-3.5" />
        {isEs ? 'Antecedentes Patológicos' : 'Pathological History'}
      </p>

      {/* Registered entries (same visual pattern as Allergies) */}
      {entries.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {entries.map((entry, idx) => (
            <div
              key={`${entry}-${idx}`}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-cyanBrand/15 border border-cyanBrand/35 text-xs text-white font-semibold"
            >
              <span>{entry}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  title={isEs ? 'Quitar antecedente' : 'Remove condition'}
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

      {/* Selectable catalog dropdown + optional note + Add button */}
      {!disabled && (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <div className="sm:col-span-5">
            <label className="block text-[10px] font-semibold text-slate-400 mb-1">
              {isEs ? 'Antecedente patológico' : 'Pathological condition'}
            </label>
            <select
              value={effectiveSelected}
              onChange={(e) => setSelectedOption(e.target.value)}
              aria-label={isEs ? 'Seleccionar antecedente patológico' : 'Select condition'}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm font-semibold"
            >
              {options.map((item) => (
                <option key={item.id} value={item.nombre}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5">
            <label className="block text-[10px] font-semibold text-slate-400 mb-1">
              {isEs ? 'Detalle (opcional)' : 'Detail (optional)'}
            </label>
            <input
              type="text"
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder={isEs ? 'Ej. 2021, controlada...' : 'e.g. 2021, controlled...'}
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs sm:text-sm"
            />
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/45 text-cyanBrand font-bold text-xs cursor-pointer h-[38px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEs ? 'Agregar' : 'Add'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
