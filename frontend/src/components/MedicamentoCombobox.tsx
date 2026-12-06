import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Pill, Search, X } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type { CatalogoMedicamento } from '../types/clinic';

interface Props {
  medicamentos: CatalogoMedicamento[];
  selectedId: string;
  onSelect: (med: CatalogoMedicamento | null) => void;
  onEnter?: () => void;
  lang: Lang;
  disabled?: boolean;
  clasificacionNombre?: string;
  placeholder?: string;
  inputClassName?: string;
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function MedicamentoCombobox({
  medicamentos,
  selectedId,
  onSelect,
  onEnter,
  lang,
  disabled = false,
  clasificacionNombre,
  placeholder: customPlaceholder,
  inputClassName = 'w-full pl-8 pr-14 py-2 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-xs disabled:opacity-50 disabled:cursor-not-allowed',
}: Props) {
  const isEs = lang === 'es';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedMed = useMemo(
    () => medicamentos.find((m) => m.id === selectedId) || null,
    [medicamentos, selectedId]
  );

  // Keep visible text synced with the selected catalog medication
  useEffect(() => {
    setQuery(selectedMed ? selectedMed.nombre : '');
  }, [selectedMed]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        // Strictly enforce catalog-only values: revert any unmatched typed text
        setQuery(selectedMed ? selectedMed.nombre : '');
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery(selectedMed ? selectedMed.nombre : '');
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [selectedMed]);

  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q || (selectedMed && normalize(selectedMed.nombre) === q)) return medicamentos;
    return medicamentos.filter(
      (m) =>
        normalize(m.nombre).includes(q) ||
        normalize(m.codigo).includes(q) ||
        normalize(m.principioActivo || '').includes(q) ||
        normalize(m.presentacion || '').includes(q) ||
        normalize(m.clasificacionNombre || '').includes(q)
    );
  }, [medicamentos, query, selectedMed]);

  const placeholder = disabled
    ? isEs
      ? 'Selecciona primero la clasificación...'
      : 'Select classification first...'
    : customPlaceholder ||
      (isEs ? 'Buscar y seleccionar medicamento del catálogo...' : 'Search & select catalog medication...');

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        {selectedMed && !disabled ? (
          <Check className="w-3.5 h-3.5 text-emerald-400 absolute left-2.5 pointer-events-none" />
        ) : (
          <Search
            className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${
              disabled ? 'text-slate-500' : 'text-cyanBrand'
            }`}
          />
        )}
        <input
          type="text"
          autoComplete="off"
          disabled={disabled}
          value={query}
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onChange={(e) => {
            const nextText = e.target.value;
            setQuery(nextText);
            if (selectedMed && normalize(nextText) !== normalize(selectedMed.nombre)) {
              onSelect(null);
            }
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!selectedMed && filtered.length === 1) {
                onSelect(filtered[0]);
                setQuery(filtered[0].nombre);
                setOpen(false);
                return;
              }
              if (selectedMed) {
                setOpen(false);
                onEnter?.();
              }
            }
          }}
          placeholder={placeholder}
          aria-label={isEs ? 'Seleccionar medicamento del catálogo' : 'Select medication from catalog'}
          className={inputClassName}
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {(query || selectedId) && !disabled && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                onSelect(null);
                setOpen(true);
              }}
              aria-label={isEs ? 'Limpiar medicamento' : 'Clear medication'}
              className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen((o) => !o)}
            aria-label={isEs ? 'Ver catálogo de medicamentos' : 'Toggle medications catalog'}
            className="p-1 text-slate-400 hover:text-cyanBrand cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl bg-card border border-cyanBrand/40 shadow-2xl overflow-hidden"
        >
          <div className="px-3 py-1.5 bg-obsidian/80 border-b border-white/10 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
            <span className="inline-flex items-center gap-1 truncate">
              <Pill className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {clasificacionNombre
                  ? `${clasificacionNombre} (${filtered.length})`
                  : isEs
                    ? `Catálogo de Medicamentos (${filtered.length})`
                    : `Medications Catalog (${filtered.length})`}
              </span>
            </span>
          </div>
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-1">
            {filtered.length === 0 ? (
              <p className="text-xs text-amber-200/90 text-center py-3 px-2">
                {medicamentos.length === 0
                  ? isEs
                    ? 'No hay medicamentos registrados en el catálogo para esta clasificación. Agrégalo primero en Catálogos → Medicamentos.'
                    : 'No medications registered in the catalog for this class. Add it first in Catalogs → Medications.'
                  : isEs
                    ? 'Sin coincidencias en el catálogo. Solo se permiten medicamentos registrados en Catálogos → Medicamentos.'
                    : 'No catalog matches. Only medications from Catalogs → Medications are allowed.'}
              </p>
            ) : (
              filtered.map((m) => {
                const selected = selectedId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelect(m);
                      setQuery(m.nombre);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-cyanBrand/20 text-cyanBrand font-bold border border-cyanBrand/50'
                        : 'hover:bg-obsidian/80 text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {!clasificacionNombre && m.clasificacionNombre ? `[${m.clasificacionNombre}] ` : ''}
                        {m.nombre}
                      </p>
                      {(m.principioActivo || m.presentacion) && (
                        <p className="text-[10px] text-slate-400 truncate">
                          {[m.principioActivo, m.presentacion].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-cyanBrand shrink-0">{m.codigo}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
