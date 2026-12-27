import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Plus, Search, X } from 'lucide-react';
import { translations, type Lang } from '../i18n/translations';
import type { PacienteResumen } from '../types/clinic';

interface Props {
  patients: PacienteResumen[];
  search: string;
  onSearchChange: (q: string) => void;
  selectedId: string | null;
  loadingList: boolean;
  lang: Lang;
  onSelectPatient: (patientId: string) => void;
  onOpenNewPatient: () => void;
  inputId?: string;
  voiceSearchNonce?: number;
  voiceSelectNonce?: number;
}

export function PatientSearchBar({
  patients,
  search,
  onSearchChange,
  selectedId,
  loadingList,
  lang,
  onSelectPatient,
  onOpenNewPatient,
  inputId = 'patientSearchInput',
  voiceSearchNonce = 0,
  voiceSelectNonce = 0,
}: Props) {
  const t = translations[lang];
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Open dropdown automatically when Apolonia voice search runs with a query
  useEffect(() => {
    if (voiceSearchNonce > 0 && search.trim()) {
      setDropdownOpen(true);
    }
  }, [voiceSearchNonce]);

  // Close dropdown and blur input when Apolonia selects a patient or navigates away
  useEffect(() => {
    if (voiceSelectNonce > 0) {
      setDropdownOpen(false);
      inputRef.current?.blur();
    }
  }, [voiceSelectNonce]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
      <div ref={containerRef} className="relative flex-1">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-cyanBrand absolute left-4 pointer-events-none" />
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            autoComplete="off"
            value={search}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setDropdownOpen(true);
            }}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchLabel}
            aria-expanded={dropdownOpen}
            aria-controls={`${inputId}-results`}
            className="w-full pl-11 pr-24 py-3 rounded-2xl bg-card border border-white/15 focus:border-cyanBrand text-white text-sm placeholder-slate-400 shadow-lg transition-colors"
          />
          <div className="absolute right-3 flex items-center gap-1.5">
            {search && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setDropdownOpen(true);
                }}
                aria-label={lang === 'es' ? 'Limpiar búsqueda' : 'Clear search'}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="hidden md:inline-block px-2 py-0.5 rounded-lg bg-obsidian/90 border border-white/10 text-[11px] font-mono text-slate-400">
              {loadingList ? '...' : patients.length}
            </span>
          </div>
        </div>

        {/* Floating Patient Results Popover (overlays content without shifting layout) */}
        {dropdownOpen && (
          <div
            id={`${inputId}-results`}
            role="listbox"
            aria-label="Lista de pacientes"
            className="absolute left-0 right-0 top-full mt-2 z-30 rounded-2xl bg-card/98 backdrop-blur-md border border-cyanBrand/40 shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-2 border-b border-white/10 bg-obsidian/80 flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-bold uppercase tracking-wider text-cyanBrand">
                {lang === 'es'
                  ? `Pacientes encontrados (${patients.length})`
                  : `Matching patients (${patients.length})`}
              </span>
              <button
                type="button"
                onClick={() => setDropdownOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                {lang === 'es' ? 'Cerrar (Esc)' : 'Close (Esc)'}
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1.5">
              {patients.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6">
                  {loadingList ? '...' : t.noPatients}
                </p>
              ) : (
                patients.map((p) => {
                  const isSelected = p.id === selectedId;
                  const hasAllergy = p.alergiasActivas && p.alergiasActivas !== 'Sin alergias registradas';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setDropdownOpen(false);
                        onSelectPatient(p.id);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex flex-wrap items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-cyanBrand/15 border-cyanBrand'
                          : 'bg-obsidian/80 border-white/10 hover:border-cyanBrand/50 hover:bg-obsidian'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-cyanBrand">{p.numeroExpediente}</span>
                          <span className="font-display font-bold text-sm text-white truncate">
                            {p.nombre} {p.apellidos}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {p.telefonoPrincipal}
                          {p.email ? ` • ${p.email}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {(hasAllergy || p.alertaMedica) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 text-[10px] font-bold text-rose-300">
                            <AlertTriangle className="w-3 h-3" /> Alerta
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-semibold text-slate-200">
                          {p.edad} {t.yrs} • {p.grupoSanguineo || 'N/D'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenNewPatient}
        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-sm shadow-indigo-glow hover:opacity-95 transition-all cursor-pointer shrink-0"
      >
        <Plus className="w-5 h-5" />
        <span>{t.newPatientBtn}</span>
      </button>
    </div>
  );
}
