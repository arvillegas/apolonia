import {
  Mic,
  MicOff,
  Sliders,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { getVoiceToolLabel, type VoicePendingDraft } from '../utils/odontogramaVoiceParser';

export interface VoiceCommandLogEntry {
  id: string;
  label: string;
  color: string;
  timestamp: string;
}

interface Props {
  lang: Lang;
  supported: boolean;
  isListening: boolean;
  isStandby: boolean;
  interimTranscript: string;
  interimHasApolonia: boolean;
  pendingDraft: VoicePendingDraft | null;
  errorMessage: string | null;
  undoCount: number;
  recentLogs: VoiceCommandLogEntry[];
  onOpenVoicePanel: (tab?: 'live' | 'guide') => void;
  onUndo: () => void;
  onCancelPendingDraft: () => void;
}

export function OdontogramaVoiceBar({
  lang,
  supported,
  isListening,
  isStandby,
  interimTranscript,
  interimHasApolonia,
  pendingDraft,
  errorMessage,
  undoCount,
  recentLogs,
  onOpenVoicePanel,
  onUndo,
  onCancelPendingDraft,
}: Props) {
  const isEs = lang === 'es';

  return (
    <div
      className={`p-3 rounded-2xl border transition-all space-y-2 ${
        isListening
          ? 'bg-emerald-500/10 border-emerald-400/45'
          : isStandby
            ? 'bg-cyanBrand/5 border-cyanBrand/35'
            : 'bg-obsidian/85 border-white/10'
      }`}
    >
      {/* Compact Reflected Global Voice Status + Odontogram Undo */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpenVoicePanel('live')}
            title={
              isEs
                ? 'Abrir panel y configuración general de Apolonia'
                : 'Open global Apolonia voice panel & settings'
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 cursor-pointer transition-all ${
              isListening
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : isStandby
                  ? 'bg-cyanBrand/15 border-cyanBrand/45 text-cyanBrand'
                  : 'bg-card border-white/15 text-slate-300 hover:border-cyanBrand/50 hover:text-cyanBrand'
            }`}
          >
            {isListening ? (
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-80" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-300" />
              </span>
            ) : null}
            {isListening || isStandby ? (
              <Mic className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <MicOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {!supported
                ? isEs
                  ? 'Voz no soportada'
                  : 'Voice unsupported'
                : isListening
                  ? isEs
                    ? 'Apolonia Activa'
                    : 'Apolonia Active'
                  : isStandby
                    ? isEs
                      ? 'Apolonia en Espera'
                      : 'Apolonia Standby'
                    : isEs
                      ? 'Apolonia Apagada'
                      : 'Apolonia Off'}
            </span>
          </button>

          <p className="text-[11px] text-slate-300 truncate min-w-0 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyanBrand shrink-0 hidden sm:inline" />
            {errorMessage ? (
              <span className="text-rose-300 font-semibold truncate">{errorMessage}</span>
            ) : interimTranscript ? (
              interimHasApolonia ? (
                <span className="text-emerald-300 font-semibold italic truncate">
                  “{interimTranscript}”
                </span>
              ) : (
                <span className="text-slate-400 italic truncate">
                  {isEs ? 'Oyendo:' : 'Hearing:'} “{interimTranscript}”
                </span>
              )
            ) : isListening ? (
              <span className="truncate">
                {isEs
                  ? 'Dictado FDI listo (ej. “Apolonia pieza 34 caries mesial”)'
                  : 'FDI dictation ready (e.g. “Apolonia tooth 34 caries mesial”)'}
              </span>
            ) : isStandby ? (
              <span className="truncate">
                {isEs
                  ? 'Di “Apolonia activar” o ábrelo en el panel superior.'
                  : 'Say “Apolonia activate” or open from the top bar.'}
              </span>
            ) : (
              <span className="truncate text-slate-400">
                {isEs
                  ? 'Activa y configura Apolonia desde el botón “Apolonia Voz” arriba.'
                  : 'Enable and configure Apolonia from “Apolonia Voice” above.'}
              </span>
            )}
          </p>
        </div>

        {/* Odontogram-specific actions + shortcut to Global Voice Panel */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={undoCount === 0}
            onClick={onUndo}
            title={isEs ? 'Deshacer último cambio (o dicta "Apolonia deshacer")' : 'Undo last change'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border bg-white/5 hover:bg-white/15 border-white/15 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>{isEs ? 'Deshacer' : 'Undo'}</span>
            {undoCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-white/10 text-[10px] font-mono">{undoCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenVoicePanel('guide')}
            title={isEs ? 'Abrir configuración y guía general de Apolonia' : 'Open global Apolonia settings & guide'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border bg-white/5 hover:bg-cyanBrand/15 border-white/15 hover:border-cyanBrand/45 text-cyanBrand cursor-pointer transition-all"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isEs ? 'Panel Voz' : 'Voice Panel'}</span>
          </button>
        </div>
      </div>

      {/* Active staged dictation banner (Apolonia -> Pieza -> Herramienta -> Posición) */}
      {isListening && pendingDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-cyanBrand/15 border border-cyanBrand/50 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyanBrand opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyanBrand" />
            </span>
            <span className="font-bold text-white truncate">
              {pendingDraft.stage === 'awaiting_command' &&
                (isEs
                  ? 'Apolonia te escucha · Esperando comando... (6s)'
                  : 'Apolonia listening · Waiting for command... (6s)')}
              {pendingDraft.stage === 'awaiting_tooth' &&
                (isEs
                  ? 'Apolonia te escucha · Esperando número de pieza... (6s)'
                  : 'Apolonia listening · Waiting for tooth number... (6s)')}
              {pendingDraft.stage === 'awaiting_tool' &&
                (isEs
                  ? `Pieza ${pendingDraft.fdi ?? ''} · Esperando herramienta... (6s · sin herramienta se cancela)`
                  : `Tooth ${pendingDraft.fdi ?? ''} · Waiting for tool... (6s · cancels if silent)`)}
              {pendingDraft.stage === 'awaiting_surface' &&
                (isEs
                  ? `Pieza ${pendingDraft.fdi ?? ''} · ${pendingDraft.tool ? getVoiceToolLabel(pendingDraft.tool, true) : ''} · Esperando posición... (3s = Oclusal/Incisal)`
                  : `Tooth ${pendingDraft.fdi ?? ''} · ${pendingDraft.tool ? getVoiceToolLabel(pendingDraft.tool, false) : ''} · Waiting for surface... (3s = Occlusal/Incisal)`)}
              {pendingDraft.stage === 'awaiting_note' &&
                (isEs
                  ? `Pieza ${pendingDraft.fdi ?? ''} · Esperando texto de la nota... (6s)`
                  : `Tooth ${pendingDraft.fdi ?? ''} · Waiting for note text... (6s)`)}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelPendingDraft}
            title={isEs ? 'Cancelar dictado en curso (o di "cancelar")' : 'Cancel pending dictation (or say "cancel")'}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-rose-500/25 border border-white/15 hover:border-rose-400/50 text-[11px] font-bold text-slate-200 hover:text-rose-200 cursor-pointer shrink-0 transition-all"
          >
            <X className="w-3 h-3" />
            <span>{isEs ? 'Cancelar' : 'Cancel'}</span>
          </button>
        </div>
      )}

      {/* Recent executed voice commands on this odontogram */}
      {recentLogs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            {isEs ? 'Aplicados:' : 'Applied:'}
          </span>
          {recentLogs.map((entry) => (
            <span
              key={entry.id}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-card border border-white/10 text-[11px] text-slate-200"
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
              <span className="font-semibold">{entry.label}</span>
              <span className="text-[9px] text-slate-500 font-mono">{entry.timestamp}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
