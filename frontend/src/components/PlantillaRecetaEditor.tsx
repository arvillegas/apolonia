import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, FileText, Palette, Printer, RotateCcw, Save, Sliders } from 'lucide-react';
import { api } from '../services/api';
import { RequiredMark } from './RequiredMark';
import type { Lang } from '../i18n/translations';
import type {
  AccionEmitirReceta,
  ConfiguracionClinica,
  OrientacionReceta,
  PlantillaRecetaConfig,
  PosicionLogoReceta,
  TamanoPapelReceta,
} from '../types/clinic';

interface Props {
  canEdit: boolean;
  lang: Lang;
  onToast: (msg: string, isError?: boolean) => void;
  onSaved?: (cfg: PlantillaRecetaConfig) => void;
}

export const DEFAULT_PLANTILLA_RECETA: PlantillaRecetaConfig = {
  colorPrimario: '#0284c7',
  colorSecundario: '#0f172a',
  colorFondoEncabezado: '#f1f5f9',
  tituloDocumento: 'RECETA MÉDICA ODONTOLÓGICA',
  subtituloEncabezado: '',
  mostrarLogo: true,
  posicionLogo: 'IZQUIERDA',
  mostrarDomicilio: true,
  mostrarTelefono: true,
  mostrarFolio: true,
  mostrarFecha: true,
  tamanoPapel: 'LETTER',
  orientacion: 'PORTRAIT',
  margenMm: 14,
  mostrarInstitucionCedula: true,
  mostrarAlergias: true,
  mostrarDiagnostico: true,
  mostrarPesoEdad: true,
  mostrarVigencia: true,
  textoLegal:
    'Este documento es personal e intransferible. No se automedique y respete las dosis, horarios y duración indicados por su odontólogo.',
  textoPiePagina: 'Muluc Clinic EHR · Conserve esta receta para su seguimiento clínico',
  etiquetaFirma: 'Firma del Médico Prescriptor',
  accionAlEmitir: 'ABRIR',
};

const COLOR_PRESETS = [
  {
    nameEs: 'Azul Clínico',
    nameEn: 'Clinical Blue',
    colorPrimario: '#0284c7',
    colorSecundario: '#0f172a',
    colorFondoEncabezado: '#f1f5f9',
  },
  {
    nameEs: 'Esmeralda Dental',
    nameEn: 'Dental Emerald',
    colorPrimario: '#0f766e',
    colorSecundario: '#134e4a',
    colorFondoEncabezado: '#f0fdfa',
  },
  {
    nameEs: 'Índigo Ejecutivo',
    nameEn: 'Executive Indigo',
    colorPrimario: '#4338ca',
    colorSecundario: '#1e1b4b',
    colorFondoEncabezado: '#eef2ff',
  },
  {
    nameEs: 'Grafito Sobrio',
    nameEn: 'Classic Slate',
    colorPrimario: '#334155',
    colorSecundario: '#0f172a',
    colorFondoEncabezado: '#f8fafc',
  },
  {
    nameEs: 'Vino Médico',
    nameEn: 'Medical Burgundy',
    colorPrimario: '#9f1239',
    colorSecundario: '#1f2937',
    colorFondoEncabezado: '#fff1f2',
  },
];

const PAPER_OPTIONS: Array<{ value: TamanoPapelReceta; labelEs: string; labelEn: string; dims: string }> = [
  { value: 'LETTER', labelEs: 'Carta (Letter)', labelEn: 'Letter', dims: '216 × 279 mm' },
  { value: 'HALF_LETTER', labelEs: 'Media Carta (Recetario)', labelEn: 'Half Letter', dims: '140 × 216 mm' },
  { value: 'A4', labelEs: 'A4 Estándar', labelEn: 'A4 Standard', dims: '210 × 297 mm' },
  { value: 'A5', labelEs: 'A5 Compacto', labelEn: 'A5 Compact', dims: '148 × 210 mm' },
];

export function PlantillaRecetaEditor({ canEdit, lang, onToast, onSaved }: Props) {
  const isEs = lang === 'es';
  const [form, setForm] = useState<PlantillaRecetaConfig>(DEFAULT_PLANTILLA_RECETA);
  const [clinica, setClinica] = useState<ConfiguracionClinica | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tpl, cli] = await Promise.all([
        api.getPlantillaRecetaConfig(),
        api.getConfiguracionClinica(),
      ]);
      setForm({
        ...DEFAULT_PLANTILLA_RECETA,
        ...tpl,
        subtituloEncabezado: tpl.subtituloEncabezado ?? '',
        textoLegal: tpl.textoLegal ?? '',
        textoPiePagina: tpl.textoPiePagina ?? '',
      });
      setClinica(cli);
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function normalizePayload(): PlantillaRecetaConfig {
    return {
      ...form,
      colorPrimario: /^#[0-9A-Fa-f]{6}$/.test(form.colorPrimario) ? form.colorPrimario : '#0284c7',
      colorSecundario: /^#[0-9A-Fa-f]{6}$/.test(form.colorSecundario) ? form.colorSecundario : '#0f172a',
      colorFondoEncabezado: /^#[0-9A-Fa-f]{6}$/.test(form.colorFondoEncabezado) ? form.colorFondoEncabezado : '#f1f5f9',
      tituloDocumento: form.tituloDocumento.trim() || 'RECETA MÉDICA ODONTOLÓGICA',
      subtituloEncabezado: form.subtituloEncabezado?.trim() || null,
      margenMm: Math.max(6, Math.min(30, Number(form.margenMm) || 14)),
      textoLegal: form.textoLegal?.trim() || null,
      textoPiePagina: form.textoPiePagina?.trim() || null,
      etiquetaFirma: form.etiquetaFirma.trim() || 'Firma del Médico Prescriptor',
    };
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const payload = normalizePayload();
      const saved = await api.savePlantillaRecetaConfig(payload);
      setForm({
        ...saved,
        subtituloEncabezado: saved.subtituloEncabezado ?? '',
        textoLegal: saved.textoLegal ?? '',
        textoPiePagina: saved.textoPiePagina ?? '',
      });
      onToast(
        isEs
          ? 'Plantilla de receta PDF guardada. Se aplicará a todas las recetas generadas.'
          : 'Prescription PDF template saved.'
      );
      onSaved?.(saved);
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSaving(false);
    }
  }

  async function handlePreviewRealPdf() {
    setPreviewing(true);
    const previewWin = window.open('about:blank', '_blank');
    try {
      await api.previewPlantillaRecetaPdf(normalizePayload(), previewWin);
    } catch (err) {
      if (previewWin && !previewWin.closed) previewWin.close();
      onToast((err as Error).message, true);
    } finally {
      setPreviewing(false);
    }
  }

  function handleResetDefaults() {
    setForm({ ...DEFAULT_PLANTILLA_RECETA });
    onToast(
      isEs
        ? 'Valores predeterminados cargados. Haz clic en "Guardar Plantilla" para aplicarlos.'
        : 'Default values restored. Click Save to apply.'
    );
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">
        {isEs ? 'Cargando configuración de plantilla de receta...' : 'Loading prescription template...'}
      </div>
    );
  }

  const isCompactPaper = form.tamanoPapel === 'HALF_LETTER' || form.tamanoPapel === 'A5';
  const isLandscape = form.orientacion === 'LANDSCAPE';
  const clinicName = clinica?.nombreEstablecimiento || 'Muluc Clinic EHR · Consultorio Dental';
  const clinicAddr = clinica?.domicilioCompleto || 'Av. Reforma #123, Col. Juárez, CDMX';
  const clinicTel = clinica?.telefonoEstablecimiento || '55 1234 5678';
  const clinicLogo = clinica?.logoBase64 || null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* LEFT: EDITOR CONTROLS */}
      <form onSubmit={handleSave} className="xl:col-span-7 space-y-4">
        {/* Action bar / Header */}
        <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyanBrand" />
              {isEs ? 'Configurador de Plantilla de Receta PDF' : 'Prescription PDF Template Configurator'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isEs
                ? 'Personaliza colores, encabezados, tamaño de hoja, textos legales y acción automática al emitir.'
                : 'Customize colors, headers, paper size, legal notices, and auto-PDF behavior.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePreviewRealPdf}
              disabled={previewing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-cyanBrand cursor-pointer disabled:opacity-60"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewing ? '...' : isEs ? 'Previsualizar PDF real' : 'Preview Real PDF'}</span>
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEs ? 'Restablecer' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 1. Acción automática al emitir receta */}
        <div className="p-4 rounded-2xl bg-cyanBrand/5 border border-cyanBrand/30 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" />
            {isEs ? 'Comportamiento al dar clic en "Emitir Receta Médica"' : 'Behavior when clicking "Issue Prescription"'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                {
                  val: 'ABRIR',
                  titleEs: 'Guardar y abrir PDF (Ver / Imprimir)',
                  titleEn: 'Save & open PDF (View / Print)',
                  descEs: 'Abre el PDF automáticamente en una pestaña nueva.',
                },
                {
                  val: 'DESCARGAR',
                  titleEs: 'Guardar y descargar PDF',
                  titleEn: 'Save & download PDF',
                  descEs: 'Descarga el archivo Receta_REC-XXXX.pdf al instante.',
                },
                {
                  val: 'ABRIR_Y_DESCARGAR',
                  titleEs: 'Guardar, abrir y descargar PDF',
                  titleEn: 'Save, open & download PDF',
                  descEs: 'Abre para imprimir y guarda una copia local en PDF.',
                },
                {
                  val: 'NINGUNA',
                  titleEs: 'Solo guardar (sin abrir PDF)',
                  titleEn: 'Save only (manual PDF)',
                  descEs: 'Guarda la receta; el PDF se abre manualmente desde la lista.',
                },
              ] as Array<{ val: AccionEmitirReceta; titleEs: string; titleEn: string; descEs: string }>
            ).map((opt) => (
              <label
                key={opt.val}
                className={`p-2.5 rounded-xl border text-xs transition-all ${
                  form.accionAlEmitir === opt.val
                    ? 'bg-cyanBrand/15 border-cyanBrand text-white'
                    : 'bg-obsidian/70 border-white/10 text-slate-300 hover:border-white/25'
                } ${canEdit ? 'cursor-pointer' : 'opacity-75'}`}
              >
                <div className="flex items-start gap-2">
                  <input
                    type="radio"
                    name="accionAlEmitir"
                    disabled={!canEdit}
                    checked={form.accionAlEmitir === opt.val}
                    onChange={() => setForm((f) => ({ ...f, accionAlEmitir: opt.val }))}
                    className="mt-0.5 accent-cyanBrand"
                  />
                  <div>
                    <p className="font-bold">{isEs ? opt.titleEs : opt.titleEn}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{opt.descEs}</p>
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* 2. Tamaño de papel, orientación y márgenes */}
        <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-cyanBrand" />
            {isEs ? 'Tamaño de Papel, Orientación y Márgenes' : 'Paper Size, Orientation & Margins'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? 'Tamaño de papel' : 'Paper size'}
                <RequiredMark />
              </label>
              <select
                disabled={!canEdit}
                value={form.tamanoPapel}
                onChange={(e) => setForm((f) => ({ ...f, tamanoPapel: e.target.value as TamanoPapelReceta }))}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              >
                {PAPER_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {isEs ? p.labelEs : p.labelEn} ({p.dims})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? 'Orientación' : 'Orientation'}
                <RequiredMark />
              </label>
              <select
                disabled={!canEdit}
                value={form.orientacion}
                onChange={(e) => setForm((f) => ({ ...f, orientacion: e.target.value as OrientacionReceta }))}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              >
                <option value="PORTRAIT">{isEs ? 'Vertical (Portrait)' : 'Portrait'}</option>
                <option value="LANDSCAPE">{isEs ? 'Horizontal (Landscape)' : 'Landscape'}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? `Márgenes (${form.margenMm} mm)` : `Margins (${form.margenMm} mm)`}
              </label>
              <input
                type="range"
                min={6}
                max={30}
                disabled={!canEdit}
                value={form.margenMm}
                onChange={(e) => setForm((f) => ({ ...f, margenMm: Number(e.target.value) }))}
                className="w-full accent-cyanBrand mt-2"
              />
            </div>
          </div>
        </div>

        {/* 3. Colores */}
        <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-cyanBrand" />
              {isEs ? 'Paleta de Colores' : 'Color Palette'}
            </p>
            {canEdit && (
              <div className="flex flex-wrap gap-1.5">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.nameEs}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        colorPrimario: preset.colorPrimario,
                        colorSecundario: preset.colorSecundario,
                        colorFondoEncabezado: preset.colorFondoEncabezado,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-card border border-white/10 hover:border-white/25 text-[10px] font-semibold text-slate-200 cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/20"
                      style={{ backgroundColor: preset.colorPrimario }}
                    />
                    {isEs ? preset.nameEs : preset.nameEn}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { key: 'colorPrimario' as const, labelEs: 'Color primario (acento)', labelEn: 'Primary color' },
              { key: 'colorSecundario' as const, labelEs: 'Color secundario (texto)', labelEn: 'Secondary color' },
              { key: 'colorFondoEncabezado' as const, labelEs: 'Fondo de encabezados', labelEn: 'Section header fill' },
            ].map((c) => (
              <div key={c.key}>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  {isEs ? c.labelEs : c.labelEn}
                  <RequiredMark />
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!canEdit}
                    value={/^#[0-9A-Fa-f]{6}$/.test(form[c.key]) ? form[c.key] : '#0284c7'}
                    onChange={(e) => setForm((f) => ({ ...f, [c.key]: e.target.value }))}
                    className="w-10 h-9 rounded-lg border border-white/15 bg-card cursor-pointer p-0.5"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    maxLength={7}
                    value={form[c.key]}
                    onChange={(e) => setForm((f) => ({ ...f, [c.key]: e.target.value }))}
                    placeholder="#0284c7"
                    className="flex-1 px-2.5 py-2 rounded-xl bg-card border border-white/15 text-white text-xs font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Encabezado y logotipo */}
        <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {isEs ? 'Encabezado y Logotipo' : 'Header & Logo'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? 'Título de la receta' : 'Document title'}
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                maxLength={140}
                disabled={!canEdit}
                value={form.tituloDocumento}
                onChange={(e) => setForm((f) => ({ ...f, tituloDocumento: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? 'Subtítulo / Eslogan (opcional)' : 'Subtitle / Tagline (optional)'}
              </label>
              <input
                type="text"
                maxLength={200}
                disabled={!canEdit}
                value={form.subtituloEncabezado || ''}
                onChange={(e) => setForm((f) => ({ ...f, subtituloEncabezado: e.target.value }))}
                placeholder={isEs ? 'Ej. Odontología Estética e Implantología' : 'e.g. Aesthetic & Implant Dentistry'}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? 'Posición del logotipo' : 'Logo alignment'}
              </label>
              <select
                disabled={!canEdit}
                value={form.posicionLogo}
                onChange={(e) => setForm((f) => ({ ...f, posicionLogo: e.target.value as PosicionLogoReceta }))}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              >
                <option value="IZQUIERDA">{isEs ? 'Izquierda (Clásico)' : 'Left (Classic)'}</option>
                <option value="CENTRO">{isEs ? 'Centrado (Membrete)' : 'Centered'}</option>
                <option value="DERECHA">{isEs ? 'Derecha' : 'Right'}</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-3">
              {(
                [
                  ['mostrarLogo', isEs ? 'Mostrar logo' : 'Show logo'],
                  ['mostrarDomicilio', isEs ? 'Domicilio' : 'Address'],
                  ['mostrarTelefono', isEs ? 'Teléfono' : 'Phone'],
                  ['mostrarFolio', isEs ? 'Folio' : 'Folio'],
                  ['mostrarFecha', isEs ? 'Fecha' : 'Date'],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={Boolean(form[field])}
                    onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.checked }))}
                    className="accent-cyanBrand rounded"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* 5. Campos visibles, textos legales y pie de página */}
        <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {isEs ? 'Secciones Visibles, Textos Legales y Pie de Página' : 'Visible Fields, Legal Notice & Footer'}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {(
              [
                ['mostrarInstitucionCedula', isEs ? 'Institución y Cédula' : 'School & License'],
                ['mostrarPesoEdad', isEs ? 'Edad y Peso' : 'Age & Weight'],
                ['mostrarDiagnostico', isEs ? 'Diagnóstico' : 'Diagnosis'],
                ['mostrarAlergias', isEs ? 'Alerta de Alergias' : 'Allergy Alert'],
                ['mostrarVigencia', isEs ? 'Vigencia en días' : 'Validity days'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={Boolean(form[field])}
                  onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.checked }))}
                  className="accent-cyanBrand rounded"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              {isEs ? 'Leyenda / Texto legal en el cuerpo de la receta' : 'Legal notice text'}
            </label>
            <textarea
              rows={2}
              maxLength={2000}
              disabled={!canEdit}
              value={form.textoLegal || ''}
              onChange={(e) => setForm((f) => ({ ...f, textoLegal: e.target.value }))}
              placeholder={
                isEs
                  ? 'Ej. Este documento es personal e intransferible. No se automedique...'
                  : 'Legal disclaimer printed above the signature block...'
              }
              className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? 'Texto de pie de página' : 'Footer text'}
              </label>
              <input
                type="text"
                maxLength={240}
                disabled={!canEdit}
                value={form.textoPiePagina || ''}
                onChange={(e) => setForm((f) => ({ ...f, textoPiePagina: e.target.value }))}
                placeholder="Muluc Clinic EHR · Conserve esta receta..."
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {isEs ? 'Etiqueta debajo de la firma' : 'Signature label'}
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                maxLength={120}
                disabled={!canEdit}
                value={form.etiquetaFirma}
                onChange={(e) => setForm((f) => ({ ...f, etiquetaFirma: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-xs"
              />
            </div>
          </div>
        </div>

        {canEdit && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-extrabold text-xs sm:text-sm cursor-pointer shadow-cyan-glow"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? '...' : isEs ? 'Guardar Plantilla de Receta' : 'Save Prescription Template'}</span>
            </button>
          </div>
        )}
      </form>

      {/* RIGHT: LIVE SCALED VISUAL PREVIEW */}
      <div className="xl:col-span-5 space-y-2.5 xl:sticky xl:top-4">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-bold uppercase tracking-wider text-slate-300">
            {isEs ? 'Vista Previa en Vivo' : 'Live Preview'}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-mono text-cyanBrand">
            {form.tamanoPapel} · {form.orientacion === 'PORTRAIT' ? (isEs ? 'Vertical' : 'Portrait') : (isEs ? 'Horizontal' : 'Landscape')} · {form.margenMm}mm
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-slate-900/80 border border-white/10 flex justify-center overflow-x-auto">
          <div
            className="bg-white rounded-lg shadow-2xl transition-all duration-200 flex flex-col justify-between"
            style={{
              width: isLandscape ? '100%' : isCompactPaper ? '330px' : '100%',
              maxWidth: isLandscape ? '480px' : isCompactPaper ? '340px' : '430px',
              minHeight: isLandscape ? '340px' : isCompactPaper ? '460px' : '540px',
              padding: `${Math.max(10, Math.round(form.margenMm * 1.1))}px`,
              color: form.colorSecundario,
              fontFamily: 'Helvetica, Arial, sans-serif',
              fontSize: isCompactPaper ? '9.5px' : '10.5px',
              lineHeight: 1.35,
            }}
          >
            <div>
              {/* Header */}
              {form.posicionLogo === 'CENTRO' ? (
                <div
                  className="text-center pb-2 mb-2.5"
                  style={{ borderBottom: `2px solid ${form.colorPrimario}` }}
                >
                  {form.mostrarLogo && clinicLogo && (
                    <img src={clinicLogo} alt="Logo" className="h-9 mx-auto mb-1 object-contain" />
                  )}
                  <div className="font-bold text-[12px]" style={{ color: form.colorSecundario }}>
                    {clinicName}
                  </div>
                  {form.subtituloEncabezado && (
                    <div className="font-bold text-[9.5px]" style={{ color: form.colorPrimario }}>
                      {form.subtituloEncabezado}
                    </div>
                  )}
                  {form.mostrarDomicilio && (
                    <div className="text-[8.5px] text-slate-500">{clinicAddr}</div>
                  )}
                  {form.mostrarTelefono && (
                    <div className="text-[8.5px] text-slate-500">Tel. {clinicTel}</div>
                  )}
                  <div className="mt-1.5 flex items-center justify-center flex-wrap gap-1.5">
                    <span
                      className="px-2 py-0.5 rounded font-bold text-[8.5px]"
                      style={{
                        backgroundColor: form.colorFondoEncabezado,
                        color: form.colorPrimario,
                        border: `1px solid ${form.colorPrimario}`,
                      }}
                    >
                      {form.tituloDocumento || 'RECETA MÉDICA'}
                    </span>
                    {form.mostrarFolio && (
                      <span className="text-[8.5px] font-mono text-slate-600">Folio: REC-2026-0001</span>
                    )}
                    {form.mostrarFecha && (
                      <span className="text-[8px] text-slate-500">02/12/2026</span>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className="flex items-center justify-between gap-2 pb-2 mb-2.5"
                  style={{ borderBottom: `2px solid ${form.colorPrimario}` }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {form.mostrarLogo && form.posicionLogo === 'IZQUIERDA' && clinicLogo && (
                      <img src={clinicLogo} alt="Logo" className="h-9 w-9 object-contain shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-[11.5px] truncate" style={{ color: form.colorSecundario }}>
                        {clinicName}
                      </div>
                      {form.subtituloEncabezado && (
                        <div className="font-bold text-[9px]" style={{ color: form.colorPrimario }}>
                          {form.subtituloEncabezado}
                        </div>
                      )}
                      {form.mostrarDomicilio && (
                        <div className="text-[8px] text-slate-500 truncate">{clinicAddr}</div>
                      )}
                      {form.mostrarTelefono && (
                        <div className="text-[8px] text-slate-500">Tel. {clinicTel}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div
                        className="inline-block px-1.5 py-0.5 rounded font-bold text-[8px]"
                        style={{
                          backgroundColor: form.colorFondoEncabezado,
                          color: form.colorPrimario,
                          border: `1px solid ${form.colorPrimario}`,
                        }}
                      >
                        {form.tituloDocumento || 'RECETA MÉDICA'}
                      </div>
                      {form.mostrarFolio && (
                        <div className="text-[8.5px] font-mono mt-0.5">Folio: REC-2026-0001</div>
                      )}
                      {form.mostrarFecha && (
                        <div className="text-[7.5px] text-slate-500">02/12/2026 10:30</div>
                      )}
                    </div>
                    {form.mostrarLogo && form.posicionLogo === 'DERECHA' && clinicLogo && (
                      <img src={clinicLogo} alt="Logo" className="h-9 w-9 object-contain shrink-0" />
                    )}
                  </div>
                </div>
              )}

              {/* Section 1: Doctor */}
              <div className="border border-slate-200 rounded mb-2 overflow-hidden">
                <div
                  className="px-2 py-1 font-bold uppercase text-[8.5px] border-b border-slate-200"
                  style={{ backgroundColor: form.colorFondoEncabezado, color: form.colorPrimario }}
                >
                  1. Datos del Médico Prescriptor
                </div>
                <div className="p-1.5 space-y-0.5 text-[9px]">
                  <div className="flex justify-between gap-2">
                    <span>
                      <strong className="text-slate-500">Médico:</strong> Dra. Elena Mendoza
                    </span>
                    <span>
                      <strong className="text-slate-500">Profesión:</strong> Cirujano Dentista
                    </span>
                  </div>
                  {form.mostrarInstitucionCedula && (
                    <div className="flex justify-between gap-2">
                      <span>
                        <strong className="text-slate-500">Institución:</strong> UNAM
                      </span>
                      <span>
                        <strong className="text-slate-500">Cédula:</strong> <span className="font-mono">8765432</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 2: Patient */}
              <div className="border border-slate-200 rounded mb-2 overflow-hidden">
                <div
                  className="px-2 py-1 font-bold uppercase text-[8.5px] border-b border-slate-200"
                  style={{ backgroundColor: form.colorFondoEncabezado, color: form.colorPrimario }}
                >
                  2. Datos del Paciente
                </div>
                <div className="p-1.5 space-y-0.5 text-[9px]">
                  <div className="flex justify-between gap-1">
                    <span>
                      <strong className="text-slate-500">Paciente:</strong> Sofía Ramírez
                    </span>
                    {form.mostrarPesoEdad && <span>34 años · 62 kg</span>}
                  </div>
                  {form.mostrarDiagnostico && (
                    <div>
                      <strong className="text-slate-500">Diagnóstico:</strong> K04.0 Pulpitis
                    </div>
                  )}
                  {form.mostrarAlergias && (
                    <div className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 font-semibold text-[8.5px]">
                      Alergias: Penicilina (severa)
                    </div>
                  )}
                </div>
              </div>

              {/* Section 3: Rx */}
              <div className="border border-slate-200 rounded mb-2 overflow-hidden">
                <div
                  className="px-2 py-1 font-bold uppercase text-[8.5px] border-b border-slate-200"
                  style={{ backgroundColor: form.colorFondoEncabezado, color: form.colorPrimario }}
                >
                  3. Prescripción de Medicamentos (Rx)
                </div>
                <div className="p-1.5 space-y-1 text-[8.5px]">
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <span>
                      <strong>1. Clindamicina 300 mg</strong> · Cápsulas
                    </span>
                    <span className="text-slate-600">c/8h · 7 días</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      <strong>2. Ibuprofeno 400 mg</strong> · Tabletas
                    </span>
                    <span className="text-slate-600">c/8h · 4 días</span>
                  </div>
                </div>
              </div>

              {/* Legal notice */}
              {form.textoLegal && (
                <div
                  className="px-2 py-1.5 mb-2 bg-slate-50 text-slate-600 italic text-[8px] rounded-r"
                  style={{ borderLeft: `3px solid ${form.colorPrimario}` }}
                >
                  {form.textoLegal}
                </div>
              )}

              {/* Signature */}
              <div className="flex items-end justify-between gap-3 pt-3">
                <div className="text-[8px] text-slate-500">
                  {form.mostrarVigencia && <div>Vigencia: <strong>7 días</strong></div>}
                  {form.mostrarFecha && <div>Emisión: 02/12/2026</div>}
                </div>
                <div className="text-center w-44">
                  <div className="italic font-serif text-[11px] mb-0.5">Dra. Elena Mendoza</div>
                  <div className="border-t pt-0.5 font-bold text-[8.5px]" style={{ borderColor: form.colorSecundario }}>
                    Dra. Elena Mendoza
                  </div>
                  <div className="text-[7.5px] font-bold" style={{ color: form.colorPrimario }}>
                    {form.etiquetaFirma || 'Firma del Médico Prescriptor'}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-3 pt-1.5 border-t border-slate-200 flex items-center justify-between text-[7.5px] text-slate-400">
              <span className="truncate">{form.textoPiePagina || 'Muluc Clinic EHR'}</span>
              <span className="shrink-0 ml-2">Página 1 de 1</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
