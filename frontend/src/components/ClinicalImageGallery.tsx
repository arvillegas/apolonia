import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileImage,
  FileText,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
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

function isArchivoDisponible(f: ArchivoClinico): boolean {
  return Boolean(f.archivoLocalDisponible || f.rutaAlmacenamiento?.startsWith('r2://'));
}

function isImageFile(f: ArchivoClinico): boolean {
  const mime = (f.mimeType || '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.nombreArchivoOriginal || '');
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
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const lightboxRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const isFullscreen = isNativeFullscreen || isPseudoFullscreen;

  const resetZoomAndPan = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    dragStartRef.current = null;
  }, []);

  const adjustZoom = useCallback((delta: number) => {
    setZoom((prev) => {
      const next = Math.min(4, Math.max(1, Math.round((prev + delta) * 100) / 100));
      if (next <= 1) {
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  const closeLightbox = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setIsPseudoFullscreen(false);
    resetZoomAndPan();
    setLightboxIndex(null);
  }, [resetZoomAndPan]);

  const toggleFullscreen = useCallback(async () => {
    const el = lightboxRef.current;
    if (!el) return;

    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        setIsNativeFullscreen(false);
      }
      return;
    }

    if (isPseudoFullscreen) {
      setIsPseudoFullscreen(false);
      return;
    }

    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // Fallback to full-viewport mode when browser restricts native fullscreen
      }
    }
    setIsPseudoFullscreen(true);
  }, [isPseudoFullscreen]);

  // Sync native browser fullscreen state
  useEffect(() => {
    function onFullscreenChange() {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const previewCacheRef = useRef<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const imageFiles = archivos.filter((f) => isArchivoDisponible(f) && isImageFile(f));
    const validIds = new Set(imageFiles.map((f) => f.id));

    // Revoke only URLs for files that are no longer in the list
    for (const [id, url] of Object.entries(previewCacheRef.current)) {
      if (!validIds.has(id)) {
        URL.revokeObjectURL(url);
        delete previewCacheRef.current[id];
      }
    }
    setPreviews({ ...previewCacheRef.current });

    const missing = imageFiles.filter((f) => !previewCacheRef.current[f.id]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (f) => {
        try {
          const url = await api.obtenerBlobUrlArchivo(f.id);
          if (cancelled) {
            URL.revokeObjectURL(url);
            return;
          }
          previewCacheRef.current[f.id] = url;
          setPreviews((prev) => ({ ...prev, [f.id]: url }));
        } catch {
          // ignore preview errors; fallback to icon + download
        }
      })
    );

    return () => {
      cancelled = true;
    };
  }, [archivos]);

  useEffect(() => {
    const cache = previewCacheRef.current;
    return () => {
      for (const url of Object.values(cache)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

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
    resetZoomAndPan();
    setLightboxIndex((curr) => {
      if (curr === null || navigablePhotos.length <= 1) return curr;
      return (curr - 1 + navigablePhotos.length) % navigablePhotos.length;
    });
  }, [navigablePhotos.length, resetZoomAndPan]);

  const goNext = useCallback(() => {
    resetZoomAndPan();
    setLightboxIndex((curr) => {
      if (curr === null || navigablePhotos.length <= 1) return curr;
      return (curr + 1) % navigablePhotos.length;
    });
  }, [navigablePhotos.length, resetZoomAndPan]);

  // Keyboard navigation, fullscreen & zoom shortcuts while enlarged lightbox is open
  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (isPseudoFullscreen) {
          e.preventDefault();
          setIsPseudoFullscreen(false);
          return;
        }
        if (document.fullscreenElement) {
          // Browser exits native fullscreen automatically on Escape; keep lightbox open
          return;
        }
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        adjustZoom(0.5);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        adjustZoom(-0.5);
      } else if (e.key === '0') {
        e.preventDefault();
        resetZoomAndPan();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, isPseudoFullscreen, closeLightbox, goPrev, goNext, toggleFullscreen, adjustZoom, resetZoomAndPan]);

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
    const isImg = isImageFile(f);
    const isAvailable = isArchivoDisponible(f);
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
            onClick={() => {
              resetZoomAndPan();
              setLightboxIndex(navIdx);
            }}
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
              {isAvailable ? (isImg ? (isEs ? 'Cargando...' : 'Loading...') : 'DOC') : 'Demo S3'}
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

          {isAvailable && (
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
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.titulo}
          onClick={() => {
            if (!isFullscreen) closeLightbox();
          }}
          className={`fixed inset-0 z-[70] bg-black/95 backdrop-blur-sm flex items-center justify-center ${
            isFullscreen ? 'p-0' : 'p-2 sm:p-4 lg:p-6'
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full overflow-hidden shadow-2xl flex flex-col ${
              isFullscreen
                ? 'h-screen max-w-none max-h-none rounded-none border-0 bg-black'
                : 'max-w-6xl rounded-3xl bg-card border border-white/15 max-h-[94vh]'
            }`}
          >
            {/* Lightbox Header */}
            <div
              className={`px-3 sm:px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0 ${
                isFullscreen ? 'bg-black/85' : ''
              }`}
            >
              <div className="min-w-0 space-y-0.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-cyanBrand/20 border border-cyanBrand/40 text-cyanBrand font-mono text-[11px] font-bold">
                    {lightboxIndex + 1} / {navigablePhotos.length}
                  </span>
                  <p className="font-bold text-sm sm:text-base text-white truncate">{activePhoto.titulo}</p>
                </div>
                <p className="text-xs text-cyanBrand/90 font-medium truncate">
                  {activePhoto.fechaLabel} · {activePhoto.motivoLabel}
                </p>
                {!isFullscreen && (
                  <p className="text-[11px] text-slate-400 truncate">{activePhoto.sub}</p>
                )}
              </div>

              {/* Zoom + Fullscreen + Download + Close Controls */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {/* Zoom Controls */}
                <div className="inline-flex items-center rounded-xl bg-obsidian/90 border border-white/15 p-0.5">
                  <button
                    type="button"
                    onClick={() => adjustZoom(-0.5)}
                    disabled={zoom <= 1}
                    title={isEs ? 'Alejar (-)' : 'Zoom out (-)'}
                    aria-label={isEs ? 'Alejar imagen' : 'Zoom out'}
                    className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 hover:text-cyanBrand disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={resetZoomAndPan}
                    title={isEs ? 'Restablecer zoom a 100% (0)' : 'Reset zoom to 100% (0)'}
                    className="px-2 py-1 text-[11px] font-mono font-bold text-cyanBrand hover:bg-white/10 rounded-lg min-w-[46px] text-center cursor-pointer"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustZoom(0.5)}
                    disabled={zoom >= 4}
                    title={isEs ? 'Acercar (+)' : 'Zoom in (+)'}
                    aria-label={isEs ? 'Acercar imagen' : 'Zoom in'}
                    className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 hover:text-cyanBrand disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  {zoom > 1 && (
                    <button
                      type="button"
                      onClick={resetZoomAndPan}
                      title={isEs ? 'Restablecer vista (0)' : 'Reset view (0)'}
                      aria-label={isEs ? 'Restablecer zoom' : 'Reset zoom'}
                      className="p-1.5 rounded-lg text-amber-300 hover:bg-white/10 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Fullscreen Toggle */}
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  title={
                    isFullscreen
                      ? isEs
                        ? 'Salir de pantalla completa (F / Esc)'
                        : 'Exit fullscreen (F / Esc)'
                      : isEs
                        ? 'Pantalla completa (F)'
                        : 'Fullscreen (F)'
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    isFullscreen
                      ? 'bg-cyanBrand text-obsidian border-cyanBrand'
                      : 'bg-white/10 hover:bg-cyanBrand/25 border-white/15 text-white hover:text-cyanBrand'
                  }`}
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  <span className="hidden sm:inline">
                    {isFullscreen
                      ? isEs
                        ? 'Salir'
                        : 'Exit'
                      : isEs
                        ? 'Pantalla completa'
                        : 'Fullscreen'}
                  </span>
                </button>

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
                  onClick={closeLightbox}
                  title={isEs ? 'Cerrar (Esc)' : 'Close (Esc)'}
                  className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Lightbox Image Viewport (Wheel Zoom + Drag Pan + Double-Click Fullscreen + Prev/Next) */}
            <div
              onWheel={(e) => {
                e.preventDefault();
                adjustZoom(e.deltaY < 0 ? 0.25 : -0.25);
              }}
              onPointerDown={(e) => {
                if (zoom <= 1) return;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                setIsDragging(true);
                dragStartRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  panX: pan.x,
                  panY: pan.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragStartRef.current || zoom <= 1) return;
                const dx = e.clientX - dragStartRef.current.x;
                const dy = e.clientY - dragStartRef.current.y;
                setPan({
                  x: dragStartRef.current.panX + dx,
                  y: dragStartRef.current.panY + dy,
                });
              }}
              onPointerUp={(e) => {
                if (dragStartRef.current) {
                  try {
                    (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }
                dragStartRef.current = null;
                setIsDragging(false);
              }}
              onPointerCancel={() => {
                dragStartRef.current = null;
                setIsDragging(false);
              }}
              className={`relative flex-1 bg-black flex items-center justify-center min-h-[300px] overflow-hidden select-none ${
                isFullscreen ? 'p-2 sm:px-14' : 'p-4 sm:px-14'
              } ${zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
            >
              {navigablePhotos.length > 1 && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={goPrev}
                  aria-label={isEs ? 'Foto anterior' : 'Previous photo'}
                  title={isEs ? 'Anterior (←)' : 'Previous (←)'}
                  className="absolute left-2 sm:left-3 z-20 p-2.5 sm:p-3 rounded-full bg-obsidian/85 hover:bg-cyanBrand hover:text-obsidian border border-white/20 text-white shadow-lg transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={activePhoto.url}
                alt={activePhoto.titulo}
                draggable={false}
                onDoubleClick={() => void toggleFullscreen()}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  transition: isDragging ? 'none' : 'transform 160ms ease-out',
                }}
                className={`max-w-full w-auto rounded-xl object-contain select-none ${
                  isFullscreen
                    ? navigablePhotos.length > 1
                      ? 'max-h-[calc(100vh-146px)]'
                      : 'max-h-[calc(100vh-76px)]'
                    : 'max-h-[68vh]'
                }`}
              />

              {navigablePhotos.length > 1 && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={goNext}
                  aria-label={isEs ? 'Foto siguiente' : 'Next photo'}
                  title={isEs ? 'Siguiente (→)' : 'Next (→)'}
                  className="absolute right-2 sm:right-3 z-20 p-2.5 sm:p-3 rounded-full bg-obsidian/85 hover:bg-cyanBrand hover:text-obsidian border border-white/20 text-white shadow-lg transition-all cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              {/* Subtle bottom hint */}
              <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/70 border border-white/10 text-[10px] text-slate-300 hidden sm:block">
                {zoom > 1
                  ? isEs
                    ? 'Arrastra para mover · Rueda para zoom · 0 para restablecer'
                    : 'Drag to pan · Scroll to zoom · 0 to reset'
                  : isEs
                    ? 'Rueda o +/- para zoom · Doble clic o F para pantalla completa'
                    : 'Scroll or +/- to zoom · Double-click or F for fullscreen'}
              </div>
            </div>

            {/* Thumbnail Strip Navigation */}
            {navigablePhotos.length > 1 && (
              <div
                className={`px-4 py-2.5 border-t border-white/10 shrink-0 ${
                  isFullscreen ? 'bg-black/90' : 'bg-obsidian/90'
                }`}
              >
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {navigablePhotos.map((photo, idx) => {
                    const isCurrent = idx === lightboxIndex;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => {
                          resetZoomAndPan();
                          setLightboxIndex(idx);
                        }}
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
