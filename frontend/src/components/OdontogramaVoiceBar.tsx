import { useState, type FormEvent } from 'react';
import {
  AudioLines,
  HelpCircle,
  Keyboard,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type {
  MicPermissionState,
  VoiceAgentStatus,
  VoiceOptionItem,
} from '../hooks/useOdontogramaVoiceAgent';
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
  status: VoiceAgentStatus;
  isListening: boolean;
  isStandby: boolean;
  isMicOpen: boolean;
  permissionState: MicPermissionState;
  interimTranscript: string;
  interimHasApolonia: boolean;
  pendingDraft: VoicePendingDraft | null;
  lastFinalTranscript: string;
  micLevel: number;
  activeMicLabel: string | null;
  errorMessage: string | null;
  autoStart: boolean;
  voiceFeedback: boolean;
  availableVoices: VoiceOptionItem[];
  selectedVoiceName: string;
  undoCount: number;
  recentLogs: VoiceCommandLogEntry[];
  onToggleListening: () => void;
  onTurnOffMic: () => void;
  onToggleAutoStart: (v: boolean) => void;
  onToggleVoiceFeedback: (v: boolean) => void;
  onSelectVoice: (name: string) => void;
  onTestVoice: () => void;
  onUndo: () => void;
  onCancelPendingDraft: () => void;
  onManualCommand: (text: string) => void;
}

export function OdontogramaVoiceBar({
  lang,
  supported,
  status,
  isListening,
  isStandby,
  isMicOpen,
  permissionState,
  interimTranscript,
  interimHasApolonia,
  pendingDraft,
  lastFinalTranscript,
  micLevel,
  activeMicLabel,
  errorMessage,
  autoStart,
  voiceFeedback,
  availableVoices,
  selectedVoiceName,
  undoCount,
  recentLogs,
  onToggleListening,
  onTurnOffMic,
  onToggleAutoStart,
  onToggleVoiceFeedback,
  onSelectVoice,
  onTestVoice,
  onUndo,
  onCancelPendingDraft,
  onManualCommand,
}: Props) {
  const isEs = lang === 'es';
  const [showGuide, setShowGuide] = useState(false);
  const [showVoicePicker, setShowVoicePicker] = useState(false);
  const [showTextInput, setShowTextInput] = useState(!supported);
  const [textCmd, setTextCmd] = useState('');

  function handleTextSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = textCmd.trim();
    if (!cleaned) return;
    onManualCommand(cleaned);
    setTextCmd('');
  }

  return (
    <div
      className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${
        isListening
          ? 'bg-emerald-500/10 border-emerald-400/50 shadow-[0_0_24px_rgba(16,185,129,0.14)]'
          : isStandby
            ? 'bg-cyanBrand/5 border-cyanBrand/40'
            : status === 'error'
              ? 'bg-rose-500/10 border-rose-400/40'
              : 'bg-obsidian/90 border-cyanBrand/30'
      }`}
    >
      {/* Top Row: Main Mic Button + Status + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            disabled={!supported}
            onClick={onToggleListening}
            title={
              isEs
                ? 'Activar o desactivar agente de voz (Alt+V · o di "Apolonia activar" / "Apolonia desactivar")'
                : 'Toggle voice agent (Alt+V · or say "Apolonia activate" / "Apolonia deactivate")'
            }
            className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
              !supported
                ? 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                : isListening
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-obsidian cursor-pointer shadow-lg'
                  : 'bg-cyanBrand hover:bg-sky-300 text-obsidian cursor-pointer shadow-cyan-glow'
            }`}
          >
            {isListening && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-80" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-200" />
              </span>
            )}
            {isStandby && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-pulse relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-300" />
              </span>
            )}
            {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>
              {!supported
                ? isEs
                  ? 'Voz no soportada'
                  : 'Voice unsupported'
                : status === 'speaking'
                  ? isEs
                    ? 'Confirmando...'
                    : 'Confirming...'
                  : isListening
                    ? isEs
                      ? 'Agente Activo'
                      : 'Agent Active'
                    : isEs
                      ? 'Activar Agente de Voz'
                      : 'Start Voice Agent'}
            </span>
            {supported && <span className="hidden sm:inline opacity-70 font-mono text-[10px]">Alt+V</span>}
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-white">
              <Sparkles className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
              <span className="truncate">
                {isEs ? 'Agente de Voz Apolonia (FDI)' : 'Apolonia Voice Agent (FDI)'}
              </span>
              {isStandby && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold shrink-0">
                  {isEs ? 'En espera' : 'Standby'}
                </span>
              )}
              {isMicOpen && (
                <span
                  title={
                    activeMicLabel
                      ? `${isEs ? 'Micrófono activo:' : 'Active microphone:'} ${activeMicLabel}`
                      : isEs
                        ? 'Nivel de entrada de micrófono en tiempo real'
                        : 'Live microphone input level'
                  }
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-card/90 border border-white/10 shrink-0"
                >
                  <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
                    {[0.12, 0.28, 0.48, 0.68, 0.85].map((threshold, idx) => {
                      const active = micLevel >= threshold;
                      const heightPct = 35 + idx * 16;
                      return (
                        <span
                          key={threshold}
                          style={{ height: `${heightPct}%` }}
                          className={`w-[3px] rounded-full transition-colors duration-75 ${
                            active
                              ? idx >= 4
                                ? 'bg-amber-400'
                                : isListening
                                  ? 'bg-emerald-400'
                                  : 'bg-cyanBrand'
                              : 'bg-slate-600/70'
                          }`}
                        />
                      );
                    })}
                  </span>
                  <span className="text-[10px] font-medium text-slate-300 max-w-[140px] truncate">
                    {activeMicLabel
                      ? activeMicLabel
                      : micLevel >= 0.12
                        ? isEs
                          ? 'Voz detectada'
                          : 'Voice detected'
                        : isEs
                          ? 'Mic conectado'
                          : 'Mic ready'}
                  </span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 truncate">
              {errorMessage ? (
                <span className="text-rose-300 font-semibold">{errorMessage}</span>
              ) : !supported ? (
                isEs
                  ? 'Usa Chrome o Edge para dictado por voz, o escribe comandos aquí.'
                  : 'Use Chrome/Edge for voice dictation, or type commands below.'
              ) : interimTranscript ? (
                interimHasApolonia ? (
                  <span className="text-emerald-300 font-semibold italic">
                    “{interimTranscript}”
                  </span>
                ) : (
                  <span className="text-slate-400 italic">
                    {isEs ? 'Oyendo:' : 'Hearing:'} “{interimTranscript}”{' '}
                    <span className="not-italic text-[10px] text-slate-500">
                      ({isEs ? 'sin “Apolonia”' : 'no “Apolonia”'})
                    </span>
                  </span>
                )
              ) : isListening ? (
                isEs
                  ? 'Di “Apolonia” antes de cada orden (ej. “Apolonia pieza 34 caries mesial”) · “Apolonia desactivar” para esperar.'
                  : 'Say “Apolonia” before each command (e.g. “Apolonia tooth 34 caries mesial”) · “Apolonia deactivate” for standby.'
              ) : isStandby ? (
                isEs
                  ? 'Di “Apolonia activar” para empezar a dictar (o haz clic en el botón).'
                  : 'Say “Apolonia activate” to start dictating (or click the button).'
              ) : permissionState === 'prompt' ? (
                isEs
                  ? 'Haz clic una vez para autorizar el micrófono; luego responde a “Apolonia activar”.'
                  : 'Click once to grant mic permission; then say “Apolonia activate”.'
              ) : lastFinalTranscript ? (
                <span>
                  {isEs ? 'Último dictado:' : 'Last heard:'}{' '}
                  <span className="text-cyanBrand">“{lastFinalTranscript}”</span>
                </span>
              ) : (
                isEs
                  ? 'Micrófono apagado · Haz clic o presiona Alt+V para iniciar.'
                  : 'Microphone off · Click or press Alt+V to start.'
              )}
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {supported && isMicOpen && (
            <button
              type="button"
              onClick={onTurnOffMic}
              title={isEs ? 'Apagar micrófono completamente' : 'Turn off microphone completely'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border bg-rose-500/10 hover:bg-rose-500/20 border-rose-400/35 text-rose-200 cursor-pointer transition-all"
            >
              <MicOff className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{isEs ? 'Apagar mic' : 'Mic off'}</span>
            </button>
          )}
          {supported && (
            <>
              <button
                type="button"
                onClick={() => onToggleVoiceFeedback(!voiceFeedback)}
                title={
                  isEs
                    ? 'Activar o silenciar confirmación hablada'
                    : 'Mute or unmute spoken confirmation'
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                  voiceFeedback
                    ? 'bg-cyanBrand/15 border-cyanBrand/45 text-cyanBrand'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {voiceFeedback ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">{voiceFeedback ? (isEs ? 'Voz ON' : 'Voice ON') : (isEs ? 'Silencio' : 'Muted')}</span>
              </button>

              {availableVoices.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowVoicePicker((v) => !v)}
                  title={isEs ? 'Elegir voz del asistente' : 'Choose assistant voice'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                    showVoicePicker
                      ? 'bg-cyanBrand/15 border-cyanBrand/45 text-cyanBrand'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <AudioLines className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{isEs ? 'Cambiar voz' : 'Voice'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleAutoStart(!autoStart)}
                title={
                  isEs
                    ? 'Activar escucha automáticamente al abrir el odontograma'
                    : 'Auto-start listening when opening odontogram'
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                  autoStart
                    ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{isEs ? 'Auto' : 'Auto'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={undoCount === 0}
            onClick={onUndo}
            title={isEs ? 'Deshacer último cambio (o dicta "deshacer")' : 'Undo last change'}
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
            onClick={() => setShowTextInput((v) => !v)}
            title={isEs ? 'Escribir comando rápido (sin micrófono)' : 'Type quick command'}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
              showTextInput
                ? 'bg-cyanBrand/15 border-cyanBrand/45 text-cyanBrand'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            title={isEs ? 'Ver guía de comandos de voz' : 'Show voice command guide'}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
              showGuide
                ? 'bg-cyanBrand/15 border-cyanBrand/45 text-cyanBrand'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isEs ? 'Guía' : 'Guide'}</span>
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

      {/* Voice selector panel */}
      {showVoicePicker && availableVoices.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
          <label className="text-[11px] font-semibold text-slate-300 shrink-0">
            {isEs ? 'Voz de Apolonia:' : 'Apolonia voice:'}
          </label>
          <select
            value={selectedVoiceName}
            onChange={(e) => onSelectVoice(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-card border border-white/15 text-white text-xs"
          >
            <option value="">
              {isEs ? 'Automática (Voz femenina recomendada)' : 'Automatic (Recommended female voice)'}
            </option>
            {availableVoices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onTestVoice}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyanBrand/15 hover:bg-cyanBrand/25 border border-cyanBrand/45 text-cyanBrand text-xs font-bold cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{isEs ? 'Probar voz' : 'Test voice'}</span>
          </button>
        </div>
      )}

      {/* Recent executed voice commands */}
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

      {/* Optional text command bar (fallback or quick testing) */}
      {showTextInput && (
        <form onSubmit={handleTextSubmit} className="flex items-center gap-2 pt-1 border-t border-white/10">
          <input
            type="text"
            value={textCmd}
            onChange={(e) => setTextCmd(e.target.value)}
            placeholder={
              isEs
                ? 'Escribe comando (“Apolonia” opcional aquí): ej. "Apolonia pieza 34 caries mesial" o "pieza 36 endodoncia"'
                : 'Type command (“Apolonia” optional here): e.g. "Apolonia tooth 34 caries mesial" or "tooth 36 root canal"'
            }
            className="flex-1 px-3 py-1.5 rounded-xl bg-card border border-white/15 text-white text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian text-xs font-extrabold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isEs ? 'Aplicar' : 'Run'}</span>
          </button>
        </form>
      )}

      {/* Collapsible quick command cheat sheet */}
      {showGuide && (
        <div className="p-3 rounded-xl bg-card/90 border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] text-slate-300">
          <div>
            <p className="font-bold text-cyanBrand mb-1">
              {isEs ? 'Superficies (por defecto: Oclusal/Incisal)' : 'Surfaces (default: Occlusal/Incisal)'}
            </p>
            <ul className="space-y-0.5 text-slate-300">
              <li>• “Apolonia pieza 34 caries mesial”</li>
              <li>• “Apolonia pieza 26 resina en mesial y oclusal”</li>
              <li>• “Apolonia pieza 14 fractura MOD”</li>
              <li>• “Apolonia pieza 46 caries todas las caras”</li>
            </ul>
          </div>
          <div>
            <p className="font-bold text-cyanBrand mb-1">
              {isEs ? 'Pieza completa y flujo continuo' : 'Whole tooth & continuous mode'}
            </p>
            <ul className="space-y-0.5 text-slate-300">
              <li>• “Apolonia pieza 36 endodoncia” / “Apolonia pieza 11 corona”</li>
              <li>• “Apolonia pieza 48 extracción indicada” / “Apolonia pieza 38 ausente”</li>
              <li>• “Apolonia pieza 24 implante” / “Apolonia pieza 25 prótesis”</li>
              <li>• “Apolonia herramienta caries” → “Apolonia pieza 16 oclusal”</li>
            </ul>
          </div>
          <div>
            <p className="font-bold text-cyanBrand mb-1">
              {isEs ? 'Control, notas y dentición' : 'Control, notes & dentition'}
            </p>
            <ul className="space-y-0.5 text-slate-300">
              <li>• “Apolonia activar” / “Apolonia desactivar”</li>
              <li>• “Apolonia” → “pieza 34” → “caries” → “mesial” (con pausas) · “cancelar”</li>
              <li>• “Apolonia limpiar pieza 16” / “Apolonia nota en pieza 26 ...”</li>
              <li>• “Apolonia deshacer” / “Apolonia guardar odontograma”</li>
              <li>• “Apolonia dentición infantil” / “Apolonia dentición mixta”</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
