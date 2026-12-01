import { useEffect, useState } from 'react';
import { Download, Eye, FileImage, FileText, X } from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type { ArchivoClinico, CatalogoTipoArchivo } from '../types/clinic';

interface Props {
  archivos: ArchivoClinico[];
  tiposArchivo: CatalogoTipoArchivo[];
  lang: Lang;
  onToast: (msg: string, isError?: boolean) => void;
  compact?: boolean;
}

export function ClinicalImageGallery({ archivos, tiposArchivo, lang, onToast, compact = false }: Props) {
  const isEs = lang === 'es';
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<{ url: string; titulo: string; sub: string } | null>(null);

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

  if (archivos.length === 0) {
    return (
      <p className="text-xs sm:text-sm text-slate-400 p-4 rounded-2xl bg-obsidian/60 border border-white/10">
        {isEs
          ? 'Aún no hay fotos clínicas, radiografías ni archivos adjuntos para este paciente.'
          : 'No clinical photos, radiographs or attachments recorded yet.'}
      </p>
    );
  }

  return (
    <>
      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-3`}>
        {archivos.map((f) => {
          const tipoLabel = tiposArchivo.find((t) => t.codigo === f.tipo)?.nombre || f.tipo;
          const previewUrl = previews[f.id];
          const isImg = f.mimeType.startsWith('image/');
          const subtitle = `${tipoLabel}${f.piezasDentales ? ` · Pieza ${f.piezasDentales}` : ''} · ${Math.max(1, Math.round(f.tamanoBytes / 1024))} KB`;

          return (
            <div
              key={f.id}
              className="rounded-2xl bg-obsidian/85 border border-white/10 overflow-hidden flex flex-col justify-between"
            >
              {previewUrl ? (
                <button
                  type="button"
                  onClick={() => setLightbox({ url: previewUrl, titulo: f.titulo, sub: subtitle })}
                  className="relative group w-full h-32 bg-black/50 overflow-hidden cursor-pointer"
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
                <div className="h-20 bg-card/70 border-b border-white/5 flex items-center justify-center gap-2 text-slate-400">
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
        })}
      </div>

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full rounded-3xl bg-card border border-white/15 overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm text-white">{lightbox.titulo}</p>
                <p className="text-xs text-slate-400">{lightbox.sub}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-black/60 flex items-center justify-center max-h-[78vh] overflow-auto">
              <img src={lightbox.url} alt={lightbox.titulo} className="max-h-[72vh] w-auto rounded-xl object-contain" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
