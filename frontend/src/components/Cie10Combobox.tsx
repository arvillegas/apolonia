import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenCheck, ChevronDown, Search, TrendingUp, X } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type { CatalogoCie10 } from '../types/clinic';

interface Props {
  catalogo: CatalogoCie10[];
  value: string;
  onChange: (codigo: string) => void;
  lang: Lang;
  disabled?: boolean;
  inputClassName?: string;
}

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function Cie10Combobox({
  catalogo,
  value,
  onChange,
  lang,
  disabled = false,
  inputClassName = 'w-full pl-9 pr-14 py-2.5 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm',
}: Props) {
  const isEs = lang === 'es';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedEntry = useMemo(() => {
    const clean = value.trim().toUpperCase();
    if (!clean) return null;
    const noDot = clean.replace(/\./g, '');
    return (
      catalogo.find((c) => c.codigo.toUpperCase() === clean) ||
      catalogo.find((c) => c.codigo.toUpperCase().replace(/\./g, '') === noDot) ||
      null
    );
  }, [catalogo, value]);

  const displayValue = open
    ? query
    : selectedEntry
      ? `${selectedEntry.codigo} — ${selectedEntry.nombre}`
      : value;

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const hasFrequentItems = useMemo(
    () => catalogo.some((item) => (item.totalUsos || 0) > 0),
    [catalogo]
  );

  const filtered = useMemo(() => {
    const byUsageDesc = (a: CatalogoCie10, b: CatalogoCie10) =>
      (b.totalUsos || 0) - (a.totalUsos || 0) || a.codigo.localeCompare(b.codigo);

    const raw = query.trim();
    if (!raw) return [...catalogo].sort(byUsageDesc);
    const normQ = normalizeText(raw);
    const codeQ = normQ.replace(/\./g, '');
    const startsWithMatches: CatalogoCie10[] = [];
    const containsMatches: CatalogoCie10[] = [];

    for (const item of catalogo) {
      const codeNorm = normalizeText(item.codigo);
      const codeNoDot = codeNorm.replace(/\./g, '');
      const nameNorm = normalizeText(item.nombre);

      if (codeNorm.startsWith(normQ) || codeNoDot.startsWith(codeQ)) {
        startsWithMatches.push(item);
      } else if (codeNorm.includes(normQ) || codeNoDot.includes(codeQ) || nameNorm.includes(normQ)) {
        containsMatches.push(item);
      }
    }
    startsWithMatches.sort(byUsageDesc);
    containsMatches.sort(byUsageDesc);
    return [...startsWithMatches, ...containsMatches];
  }, [catalogo, query]);

  const visibleItems = useMemo(() => filtered.slice(0, 60), [filtered]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  function selectItem(item: CatalogoCie10) {
    onChange(item.codigo);
    setQuery('');
    setOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (visibleItems.length > 0 ? Math.min(prev + 1, visibleItems.length - 1) : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && visibleItems.length > 0) {
      e.preventDefault();
      const target = visibleItems[activeIndex] ?? visibleItems[0];
      if (target) selectItem(target);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-cyanBrand absolute left-3 pointer-events-none" />
        <input
          type="text"
          autoComplete="off"
          disabled={disabled}
          value={displayValue}
          onFocus={() => {
            setQuery('');
            setOpen(true);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            if (!open) setOpen(true);
            if (!next.trim()) {
              onChange('');
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            isEs
              ? 'Buscar CIE-10 por clave (K021) o nombre (Caries)...'
              : 'Search ICD-10 by code (K021) or name (Caries)...'
          }
          title={selectedEntry ? `${selectedEntry.codigo} — ${selectedEntry.nombre}` : value}
          className={inputClassName}
        />
        <div className="absolute right-2 flex items-center gap-1">
          {(value || query) && !disabled && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setQuery('');
                setOpen(true);
              }}
              aria-label={isEs ? 'Limpiar CIE-10' : 'Clear ICD-10'}
              className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!open) setQuery('');
              setOpen((o) => !o);
            }}
            aria-label={isEs ? 'Ver catálogo CIE-10' : 'Toggle ICD-10 catalog'}
            className="p-1 text-slate-400 hover:text-cyanBrand cursor-pointer disabled:opacity-40"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl bg-card border border-cyanBrand/40 shadow-2xl overflow-hidden min-w-[280px]"
        >
          <div className="px-3 py-1.5 bg-obsidian/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
            <span className="inline-flex items-center gap-1">
              <BookOpenCheck className="w-3 h-3" />
              {isEs ? `Catálogo CIE-10 (${filtered.length})` : `ICD-10 Catalog (${filtered.length})`}
              {hasFrequentItems && (
                <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[9px] font-semibold normal-case">
                  {isEs ? 'Más frecuentes primero' : 'Most used first'}
                </span>
              )}
            </span>
            {filtered.length > visibleItems.length && (
              <span className="text-[10px] text-slate-400 normal-case font-normal">
                {isEs
                  ? `Mostrando ${visibleItems.length} · escribe para filtrar`
                  : `Showing ${visibleItems.length} · type to filter`}
              </span>
            )}
          </div>
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
            {visibleItems.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-3 px-2">
                {isEs
                  ? 'Sin coincidencias en el catálogo CIE-10. Intenta otra clave o descripción.'
                  : 'No matches in the ICD-10 catalog. Try another code or description.'}
              </p>
            ) : (
              visibleItems.map((item, idx) => {
                const isSelected = selectedEntry?.id === item.id;
                const isActive = idx === activeIndex;
                const usos = item.totalUsos || 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectItem(item)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all cursor-pointer flex items-start justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-cyanBrand/20 text-cyanBrand font-bold border border-cyanBrand/50'
                        : isActive
                          ? 'bg-obsidian/90 text-white border border-white/15'
                          : 'hover:bg-obsidian/70 text-slate-200 border border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-indigoBrand/35 text-cyanBrand font-mono text-[11px] font-bold shrink-0 mt-0.5">
                        {item.codigo}
                      </span>
                      <span className="leading-snug break-words">{item.nombre}</span>
                    </div>
                    {usos > 0 && (
                      <span
                        title={
                          isEs
                            ? `Registrado ${usos} ${usos === 1 ? 'vez' : 'veces'} en la clínica`
                            : `Used ${usos} time(s) in clinic`
                        }
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold shrink-0 mt-0.5"
                      >
                        <TrendingUp className="w-2.5 h-2.5" />
                        {usos}
                      </span>
                    )}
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
