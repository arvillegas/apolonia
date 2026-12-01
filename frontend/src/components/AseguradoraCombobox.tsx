import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, ShieldCheck, X } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type { CatalogoAseguradora } from '../types/clinic';

interface Props {
  aseguradoras: CatalogoAseguradora[];
  value: string;
  onChange: (nextVal: string) => void;
  lang: Lang;
  disabled?: boolean;
  inputClassName?: string;
}

export function AseguradoraCombobox({
  aseguradoras,
  value,
  onChange,
  lang,
  disabled = false,
  inputClassName = 'w-full pl-9 pr-14 py-2 rounded-xl bg-card border border-white/15 focus:border-cyanBrand text-white text-xs sm:text-sm',
}: Props) {
  const isEs = lang === 'es';
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return aseguradoras;
    return aseguradoras.filter(
      (a) =>
        a.nombre.toLowerCase().includes(q) ||
        a.codigo.toLowerCase().includes(q) ||
        (a.notas || '').toLowerCase().includes(q)
    );
  }, [aseguradoras, value]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-cyanBrand absolute left-3 pointer-events-none" />
        <input
          type="text"
          autoComplete="off"
          disabled={disabled}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={isEs ? 'Teclea para buscar aseguradora...' : 'Type to search insurer...'}
          className={inputClassName}
        />
        <div className="absolute right-2 flex items-center gap-1">
          {value && !disabled && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(true);
              }}
              aria-label={isEs ? 'Limpiar aseguradora' : 'Clear insurer'}
              className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen((o) => !o)}
            aria-label={isEs ? 'Ver catálogo de aseguradoras' : 'Toggle insurers list'}
            className="p-1 text-slate-400 hover:text-cyanBrand cursor-pointer disabled:opacity-40"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl bg-card border border-cyanBrand/40 shadow-2xl overflow-hidden"
        >
          <div className="px-3 py-1.5 bg-obsidian/80 border-b border-white/10 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-cyanBrand">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              {isEs ? `Catálogo de Aseguradoras (${filtered.length})` : `Insurers Catalog (${filtered.length})`}
            </span>
          </div>
          <div className="max-h-52 overflow-y-auto p-1.5 space-y-1">
            {filtered.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-3 px-2">
                {isEs
                  ? 'Sin coincidencias en catálogo (puedes dejar el texto escrito o agregarla en Catálogos → Aseguradoras).'
                  : 'No catalog matches (you can keep typed text or add it in Catalogs → Insurers).'}
              </p>
            ) : (
              filtered.map((a) => {
                const selected = value.trim().toLowerCase() === a.nombre.toLowerCase();
                return (
                  <button
                    key={a.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onChange(a.nombre);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-cyanBrand/20 text-cyanBrand font-bold border border-cyanBrand/50'
                        : 'hover:bg-obsidian/80 text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{a.nombre}</p>
                      {a.telefonoContacto && (
                        <p className="text-[10px] text-slate-400 truncate">Tel: {a.telefonoContacto}</p>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-cyanBrand shrink-0">{a.codigo}</span>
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
