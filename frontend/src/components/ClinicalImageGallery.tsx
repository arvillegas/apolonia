import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Download, Eye, FileImage, FileText, X } from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type { ArchivoClinico, CatalogoTipoArchivo, ConsultaEvolucion } from '../types/clinic';

interface Props {
  archivos: ArchivoClinico[];
  tiposArchivo: CatalogoTipoArchivo[];
  consultas?: ConsultaEvolucion[];
  motivoDefault?: string | null;
  groupByConsulta?: boolean;
  lang: Lang;
  onToast: (msg: string, isError?: boolean) => void;
  compact?: boolean;
}

interface PhotoGroup {
  key: string;
  fechaLabel: string;
  motivoLabel: string;
  sortTime: number;
  items: ArchivoClinico[];
}

interface NavigablePhoto {
  id: string;
  url: string;
  titulo: string;
  sub: string;
  fechaLabel: string;
  motivoLabel: string;
  nombreArchivoOriginal: string;
}

function toDateKey(raw?: string | null): string {
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateLabel(raw: string, isEs: boolean): string {
  const key = toDateKey(raw);
  if (!key) return isEs ? 'Sin fecha' : 'No date';
  const parts = key.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
    return localDate.toLocaleDateString(isEs ? 'es-MX' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  }
  return raw;
}

export function ClinicalImageGallery({
  archivos,
  tiposArchivo,
  consultas = [],
  motivoDefault,
  groupByConsulta = false,
  lang,
  onToast,
  compact = false,
}: Props) {
  const isEs = lang === 'es';
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];

    async function loadImagePreviews() {
      const imageFiles = archivos.filter((f) => f.archivoLocalDisponible && f.mimeType.startsWith('image/'));
      const entries: Array<[string, string]> = [];
      for (const f of imageFiles) {
        try {
          const url = await api.obtenerBlobUrlArchivo(f.id);
          if (cancelled) {
            URL.revokeObjectURL(url);
            return;
          }
          createdUrls.push(url);
          entries.push([f.id, url]);
        } catch {
          // ignore preview errors; fallback to icon + download
        }
      }
      if (!cancelled) {
        setPreviews(Object.fromEntries(entries));
      }
    }

    loadImagePreviews();

    return () => {
      cancelled = true;
      for (const url of createdUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [archivos]);

  // Build consultation lookup maps (by ID and by YYYY-MM-DD date)
  const { consultaById, consultaByDate } = useMemo(() => {
    const byId = new Map<string, ConsultaEvolucion>();
    const byDate = new Map<string, ConsultaEvolucion>();
    for (const c of consultas) {
      byId.set(c.id, c);
      const dk = toDateKey(c.fechaConsulta);
      if (dk && !byDate.has(dk)) {
        byDate.set(dk, c);
      }
    }
    return { consultaById: byId, consultaByDate: byDate };
  }, [consultas]);

  const resolveMeta = useCallback(
    (f: ArchivoClinico) => {
      const linked =
        (f.consultaId ? consultaById.get(f.consultaId) : undefined) ||
        consultaByDate.get(toDateKey(f.fechaToma || f.creadoEn));

      if (linked) {
        return {
          key: `consulta:${linked.id}`,
          fechaLabel: formatDateLabel(linked.fechaConsulta, isEs),
          motivoLabel:
            linked.motivoConsulta?.trim() ||
            linked.diagnostico?.trim() ||
            (isEs ? 'Consulta general' : 'General visit'),
          sortTime: new Date(linked.fechaConsulta).getTime() || 0,
        };
      }

      const dateKey = toDateKey(f.fechaToma || f.creadoEn);
      const todayKey = toDateKey(new Date().toISOString());
      const fallbackMotivo =
        (dateKey === todayKey && motivoDefault?.trim()) ||
        (isEs ? 'Registro fotográfico sin consulta vinculada' : 'Photo record without linked visit');

      return {
        key: `fecha:${dateKey || 'sin-fecha'}`,
        fechaLabel: formatDateLabel(dateKey, isEs),
        motivoLabel: fallbackMotivo,
        sortTime: dateKey ? new Date(`${dateKey}T12:00:00`).getTime() || 0 : 0,
      };
    },
    [consultaById, consultaByDate, isEs, motivoDefault]
  );

  // Group files by consultation date & reason when enabled
  const groups = useMemo<PhotoGroup[]>(() => {
    if (!groupByConsulta) return [];
    const map = new Map<string, PhotoGroup>();
    for (const f of archivos) {
      const meta = resolveMeta(f);
      const existing = map.get(meta.key);
      if (existing) {
        existing.items.push(f);
      } else {
        map.set(meta.key, {
          key: meta.key,
          fechaLabel: meta.fechaLabel,
          motivoLabel: meta.motivoLabel,
          sortTime: meta.sortTime,
          items: [f],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.sortTime - a.sortTime);
  }, [archivos, groupByConsulta, resolveMeta]);

  // Flat ordered list of all previewable photos for lightbox navigation
  const navigablePhotos = useMemo<NavigablePhoto[]>(() => {
    const ordered = groupByConsulta ? groups.flatMap((g) => g.items) : archivos;
    const list: NavigablePhoto[] = [];
    for (const f of ordered) {
      const url = previews[f.id];
      if (!url) continue;
      const tipoLabel = tiposArchivo.find((t) => t.codigo === f.tipo)?.nombre || f.tipo;
      const sub = `${tipoLabel}${f.piezasDentales ? ` · Pieza ${f.piezasDentales}` : ''} · ${Math.max(1, Math.round(f.tamanoBytes / 1024))} KB`;
      const meta = resolveMeta(f);
      list.push({
        id: f.id,
        url,
        titulo: f.titulo,
        sub,
        fechaLabel: meta.fechaLabel,
        motivoLabel: meta.motivoLabel,
        nombreArchivoOriginal: f.nombreArchivoOriginal,
      });
    }
    return list;
  }, [archivos, groupByConsulta, groups, previews, resolveMeta, tiposArchivo]);

  const photoIndexById = useMemo(() => {
    const map = new Map<string, number>();
    navigablePhotos.forEach((p, idx) => map.set(p.id, idx));
    return map;
  }, [navigablePhotos]);

  const activePhoto =
    lightboxIndex !== null && lightboxIndex >= 0 && lightboxIndex < navigablePhotos.length
      ? navigablePhotos[lightboxIndex]
      : null;

  const goPrev = useCallback(() => {
    setLightboxIndex((curr) => {
      if (curr === null || navigablePhotos.length <= 1) return curr;
      return (curr - 1 + navigablePhotos.length) % navigablePhotos.length;
    });
  }, [navigablePhotos.length]);

  const goNext = useCallback(() => {
    setLightboxIndex((curr) => {
      if (curr === null || navigablePhotos.length <= 1) return curr;
      return (curr + 1) % navigablePhotos.length;
    });
  }, [navigablePhotos.length]);

  // Keyboard navigation while enlarged lightbox is open
  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, goPrev, goNext]);

  // Keep index valid if archivos change
  useEffect(() => {
    if (lightboxIndex !== null && lightboxIndex >= navigablePhotos.length) {
      setLightboxIndex(navigablePhotos.length > 0 ? navigablePhotos.length - 1 : null);
    }
  }, [lightboxIndex, navigablePhotos.length]);

  if (archivos.length === 0) {
    return (
      <p className="text-xs sm:text-sm text-slate-400 p-4 rounded-2xl bg-obsidian/60 border border-white/10">
        {isEs
          ? 'Aún no hay fotos clínicas, radiografías ni archivos adjuntos para este paciente.'
          : 'No clinical photos, radiographs or attachments recorded yet.'}
      </p>
    );
  }

  function renderCard(f: ArchivoClinico) {
    const tipoLabel = tiposArchivo.find((t) => t.codigo === f.tipo)?.nombre || f.tipo;
    const previewUrl = previews[f.id];
    const isImg = f.mimeType.startsWith('image/');
    const subtitle = `${tipoLabel}${f.piezasDentales ? ` · Pieza ${f.piezasDentales}` : ''} · ${Math.max(1, Math.round(f.tamanoBytes / 1024))} KB`;
    const navIdx = photoIndexById.get(f.id);

    return (
      <div
        key={f.id}
        className="rounded-2xl bg-obsidian/85 border border-white/10 overflow-hidden flex flex-col justify-between"
      >
        {previewUrl && navIdx !== undefined ? (
          <button
            type="button"
            onClick={() => setLightboxIndex(navIdx)}
            className="relative group w-full h-40 bg-black/50 overflow-hidden cursor-pointer"
          >
            <img
              src={previewUrl}
              alt={f.titulo}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <span className="absolute inset-0 bg-obsidian/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyanBrand text-obsidian text-xs font-bold">
                <Eye className="w-3.5 h-3.5" /> {isEs ? 'Ampliar' : 'Preview'}
              </span>
            </span>
          </button>
        ) : (
          <div className="h-24 bg-card/70 border-b border-white/5 flex items-center justify-center gap-2 text-slate-400">
            {isImg ? (
              <FileImage className="w-6 h-6 text-cyanBrand/70" />
            ) : (
              <FileText className="w-6 h-6 text-indigo-300/80" />
            )}
            <span className="text-[11px] font-mono">
              {f.archivoLocalDisponible ? (isImg ? 'IMG' : 'DOC') : 'Demo S3'}
            </span>
          </div>
        )}

        <div className="p-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate" title={f.titulo}>
              {f.titulo}
            </p>
            <p className="text-[11px] text-slate-400 truncate" title={subtitle}>
              {subtitle}
            </p>
            {f.descripcion && (
              <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">{f.descripcion}</p>
            )}
          </div>

          {f.archivoLocalDisponible && (
            <button
              type="button"
              onClick={() =>
                api
                  .descargarArchivo(f.id, f.nombreArchivoOriginal)
                  .catch((err) => onToast((err as Error).message, true))
              }
              className="p-1.5 rounded-lg bg-cyanBrand/15 hover:bg-cyanBrand/30 text-cyanBrand shrink-0 cursor-pointer"
              title={isEs ? 'Descargar archivo' : 'Download file'}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const gridClass = compact
    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3';

  return (
    <>
      {groupByConsulta ? (
        <div className="space-y-5">
          {groups.map((group) => (
            <div
              key={group.key}
              className="p-4 rounded-2xl bg-card/70 border border-white/10 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyanBrand/15 border border-cyanBrand/35 text-cyanBrand font-mono text-xs font-bold shrink-0">
                    <Calendar className="w-3.5 h-3.5" />
                    {group.fechaLabel}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-white truncate">
                    {isEs ? 'Motivo:' : 'Reason:'}{' '}
                    <span className="font-semibold text-slate-200">{group.motivoLabel}</span>
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-mono text-slate-300 shrink-0">
                  {group.items.length}{' '}
                  {group.items.length === 1
                    ? isEs
                      ? 'archivo'
                      : 'file'
                    : isEs
                      ? 'archivos'
                      : 'files'}
                </span>
              </div>

              <div className={gridClass}>{group.items.map(renderCard)}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className={gridClass}>{archivos.map(renderCard)}</div>
      )}

      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.titulo}
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full rounded-3xl bg-card border border-white/15 overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
          >
            {/* Lightbox Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-cyanBrand/20 border border-cyanBrand/40 text-cyanBrand font-mono text-[11px] font-bold">
                    {lightboxIndex + 1} / {navigablePhotos.length}
                  </span>
                  <p className="font-bold text-sm sm:text-base text-white truncate">{activePhoto.titulo}</p>
                </div>
                <p className="text-xs text-cyanBrand/90 font-medium truncate">
                  {activePhoto.fechaLabel} · {activePhoto.motivoLabel}
                </p>
                <p className="text-[11px] text-slate-400 truncate">{activePhoto.sub}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    api
                      .descargarArchivo(activePhoto.id, activePhoto.nombreArchivoOriginal)
                      .catch((err) => onToast((err as Error).message, true))
                  }
                  title={isEs ? 'Descargar imagen' : 'Download image'}
                  className="p-2 rounded-xl bg-cyanBrand/15 hover:bg-cyanBrand/30 text-cyanBrand cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  title={isEs ? 'Cerrar (Esc)' : 'Close (Esc)'}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Lightbox Image + Prev / Next Controls */}
            <div className="relative flex-1 bg-black/75 flex items-center justify-center min-h-[300px] overflow-hidden p-4 sm:px-14">
              {navigablePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label={isEs ? 'Foto anterior' : 'Previous photo'}
                  title={isEs ? 'Anterior (←)' : 'Previous (←)'}
                  className="absolute left-2 sm:left-3 z-10 p-2.5 sm:p-3 rounded-full bg-obsidian/85 hover:bg-cyanBrand hover:text-obsidian border border-white/20 text-white shadow-lg transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={activePhoto.url}
                alt={activePhoto.titulo}
                className="max-h-[64vh] max-w-full w-auto rounded-xl object-contain select-none"
              />

              {navigablePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={goNext}
                  aria-label={isEs ? 'Foto siguiente' : 'Next photo'}
                  title={isEs ? 'Siguiente (→)' : 'Next (→)'}
                  className="absolute right-2 sm:right-3 z-10 p-2.5 sm:p-3 rounded-full bg-obsidian/85 hover:bg-cyanBrand hover:text-obsidian border border-white/20 text-white shadow-lg transition-all cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Thumbnail Strip Navigation */}
            {navigablePhotos.length > 1 && (
              <div className="px-4 py-3 border-t border-white/10 bg-obsidian/90 shrink-0">
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {navigablePhotos.map((photo, idx) => {
                    const isCurrent = idx === lightboxIndex;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        title={`${photo.titulo} (${photo.fechaLabel})`}
                        className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                          isCurrent
                            ? 'border-cyanBrand ring-2 ring-cyanBrand/50 scale-105'
                            : 'border-white/15 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={photo.url}
                          alt={photo.titulo}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
