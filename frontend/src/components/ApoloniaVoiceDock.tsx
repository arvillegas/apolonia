import { useState, type FormEvent } from 'react';
import {
  AudioLines,
  BookOpen,
  Camera,
  HelpCircle,
  MessageSquare,
  Mic,
  MicOff,
  PauseCircle,
  Radio,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useApoloniaVoice } from '../context/ApoloniaVoiceContext';
import { getVoiceToolLabel } from '../utils/odontogramaVoiceParser';

interface GuideItem {
  cmd: string;
  descEs: string;
  descEn: string;
}

const GENERAL_GUIDE: GuideItem[] = [
  {
    cmd: 'Apolonia activar',
    descEs: 'Despierta el agente desde modo En Espera para recibir órdenes (puedes pausar tras decir "Apolonia")',
    descEn: 'Wakes the voice agent from Standby to listen for commands (pausing after "Apolonia" works too)',
  },
  {
    cmd: 'Apolonia → [pausa hasta 6 s] → [comando]',
    descEs: 'Al decir "Apolonia" y pausar, el agente espera 6 segundos tu orden sin repetir "Apolonia"',
    descEn: 'Saying "Apolonia" and pausing opens a 6-second window for your next command',
  },
  {
    cmd: 'Apolonia desactivar',
    descEs: 'Pasa el agente a modo En Espera (reactivable con "Apolonia activar")',
    descEn: 'Returns the agent to Standby (wake again with "Apolonia activate")',
  },
  {
    cmd: 'Apolonia ayuda / comandos',
    descEs: 'Abre esta Guía de Comandos de Voz desde cualquier pantalla',
    descEn: 'Opens this Voice Command Guide from any screen',
  },
  {
    cmd: 'Cancelar / Olvídalo',
    descEs: 'Aborta un dictado o espera en curso sin ejecutar nada',
    descEn: 'Cancels an in-progress waiting prompt without executing anything',
  },
];

const PATIENT_CONSULTA_GUIDE: GuideItem[] = [
  {
    cmd: 'Apolonia buscar paciente [nombre]',
    descEs: 'Filtra la lista de pacientes (si solo dices "Apolonia buscar paciente", espera 6 s el nombre)',
    descEn: 'Searches patients (if you pause after "buscar paciente", waits 6s for the name)',
  },
  {
    cmd: 'Apolonia seleccionar paciente [nombre / primero]',
    descEs: 'Selecciona al paciente buscado, cierra el desplegable y abre su expediente (acepta "primero", "segundo", etc.)',
    descEn: 'Selects the searched patient, closes the dropdown, and opens their chart (accepts "first", "second", etc.)',
  },
  {
    cmd: 'Apolonia abrir expediente [nombre opcional]',
    descEs: 'Abre la sección Expedientes o directo el expediente del paciente indicado',
    descEn: 'Opens Patients/Records or directly opens the named patient chart',
  },
  {
    cmd: 'Apolonia regresar a expediente / volver al expediente',
    descEs: 'Regresa al expediente del paciente activo desde la Consulta o cualquier otra sección',
    descEn: 'Returns to the active patient record from Consultation or any other section',
  },
  {
    cmd: 'Apolonia cerrar expediente',
    descEs: 'Cierra el expediente del paciente actual y deja la pantalla lista para buscar otro',
    descEn: 'Closes the current patient record and resets the view for the next patient',
  },
  {
    cmd: 'Apolonia regresar a la página de inicio / inicio',
    descEs: 'Cierra la consulta si está abierta y regresa a la página de Inicio / Agenda del día',
    descEn: 'Closes any active consultation and returns to the Home / Daily Schedule page',
  },
  {
    cmd: 'Apolonia abrir consulta [nombre opcional]',
    descEs: 'Abre la Consulta del paciente activo (o del paciente que menciones)',
    descEn: 'Opens Consultation for the active patient (or the named patient)',
  },
  {
    cmd: 'Apolonia cerrar consulta / salir de la consulta',
    descEs: 'Cierra la pantalla completa de Consulta y regresa al expediente del paciente',
    descEn: 'Closes the fullscreen Consultation view and returns to the patient record',
  },
  {
    cmd: 'Apolonia paso 1 / historial de consultas',
    descEs: 'Abre Paso 1 · Historial de Consultas',
    descEn: 'Opens Step 1 · Visit History',
  },
  {
    cmd: 'Apolonia paso 2 / fotos clínicas',
    descEs: 'Abre Paso 2 · Fotos Clínicas y Cámara Intraoral',
    descEn: 'Opens Step 2 · Clinical Photos & Intraoral Camera',
  },
  {
    cmd: 'Apolonia paso 3 / odontograma',
    descEs: 'Abre Paso 3 · Odontograma FDI',
    descEn: 'Opens Step 3 · FDI Odontogram',
  },
  {
    cmd: 'Apolonia paso 4 / tratamientos',
    descEs: 'Abre Paso 4 · Plan de Tratamientos',
    descEn: 'Opens Step 4 · Treatments & Plans',
  },
  {
    cmd: 'Apolonia paso 5 / generar recetas',
    descEs: 'Abre Paso 5 · Generar Recetas',
    descEn: 'Opens Step 5 · Prescriptions',
  },
  {
    cmd: 'Apolonia paso 6 / notas de consulta',
    descEs: 'Abre Paso 6 · Notas de la Consulta',
    descEn: 'Opens Step 6 · Clinical Notes',
  },
  {
    cmd: 'Apolonia paso 7 / resumen paciente',
    descEs: 'Abre Paso 7 · Resumen del Paciente',
    descEn: 'Opens Step 7 · Patient Summary',
  },
  {
    cmd: 'Apolonia paso 8 / finalizar consulta',
    descEs: 'Abre Paso 8 · Finalizar Consulta',
    descEn: 'Opens Step 8 · Finish Consultation',
  },
  {
    cmd: 'Apolonia siguiente paso / paso anterior',
    descEs: 'Avanza o retrocede entre las 8 pestañas de la consulta',
    descEn: 'Moves to the next or previous consultation step',
  },
  {
    cmd: 'Apolonia bajar / scroll para abajo',
    descEs: 'Desplaza la pantalla hacia abajo en Datos del Paciente o Consulta',
    descEn: 'Scrolls down on Patient Data or Consultation views',
  },
  {
    cmd: 'Apolonia subir / scroll para arriba',
    descEs: 'Desplaza la pantalla hacia arriba en Datos del Paciente o Consulta',
    descEn: 'Scrolls up on Patient Data or Consultation views',
  },
  {
    cmd: 'Apolonia ir hasta abajo / al final',
    descEs: 'Desplaza directamente hasta el final de la página actual',
    descEn: 'Scrolls all the way to the bottom of the current page',
  },
  {
    cmd: 'Apolonia regresar al inicio del scroll / hasta arriba',
    descEs: 'Vuelve automáticamente al inicio superior del scroll de la página actual',
    descEn: 'Returns smoothly to the top of the current page scroll',
  },
];

const ODONTOGRAMA_GUIDE: GuideItem[] = [
  {
    cmd: 'Apolonia pieza 34 caries mesial',
    descEs: 'Dictado directo completo (pieza FDI + herramienta + posición anatómica)',
    descEn: 'Single-breath dictation (FDI tooth + tool + anatomical surface)',
  },
  {
    cmd: 'Apolonia → pieza 34 → caries → mesial',
    descEs: 'Dictado pausado guiado: espera 6 s pieza, 6 s herramienta (si no dices se cancela) y 3 s posición (silencio = Oclusal)',
    descEn: 'Paused guided dictation: waits 6s tooth, 6s tool (cancels if silent), 3s surface (silence = Occlusal)',
  },
  {
    cmd: 'Apolonia pieza 26 resina en mesial y oclusal',
    descEs: 'Marca varias superficies a la vez (también acepta MOD, MO, DO o "todas las caras")',
    descEn: 'Marks multiple surfaces at once (also supports MOD, MO, DO, or "all surfaces")',
  },
  {
    cmd: 'Apolonia pieza 36 endodoncia / corona / implante / ausente / extracción indicada',
    descEs: 'Aplica estados de pieza completa de inmediato sin esperar superficie',
    descEn: 'Applies whole-tooth states immediately without waiting for a surface',
  },
  {
    cmd: 'Apolonia herramienta sellante',
    descEs: 'Cambia la herramienta activa (caries, resina, sellante, fractura, corona, etc.)',
    descEn: 'Switches the active tool (caries, resin, sealant, fracture, crown, etc.)',
  },
  {
    cmd: 'Apolonia limpiar pieza 16',
    descEs: 'Borra los hallazgos de esa pieza y la deja sana',
    descEn: 'Clears findings on that tooth and resets it to healthy',
  },
  {
    cmd: 'Apolonia nota en pieza 26 [texto]',
    descEs: 'Guarda una nota clínica específica en esa pieza dental',
    descEn: 'Saves a clinical note attached to that tooth',
  },
  {
    cmd: 'Apolonia dentición infantil / mixta / adulto',
    descEs: 'Cambia la vista de arcadas del odontograma',
    descEn: 'Switches the odontogram arch dentition view',
  },
  {
    cmd: 'Apolonia deshacer / guardar odontograma',
    descEs: 'Revierte el último cambio o guarda el odontograma en el expediente',
    descEn: 'Undoes the last change or saves the odontogram to the patient chart',
  },
];

const CAMERA_GUIDE: GuideItem[] = [
  {
    cmd: 'Apolonia activa cámara',
    descEs: 'Abre el modal de Cámara Intraoral USB con video HD en vivo',
    descEn: 'Opens the USB Intraoral Camera modal with live HD video',
  },
  {
    cmd: 'Apolonia toma foto / capturar',
    descEs: 'Congela la imagen actual en vista previa (también acepta "Apolonia toma foto pieza 16")',
    descEn: 'Captures the current frame to preview (also accepts "Apolonia take photo tooth 16")',
  },
  {
    cmd: 'Apolonia pieza 16',
    descEs: 'Etiqueta la foto actual con el número FDI de la pieza dental',
    descEn: 'Tags the current photo with the FDI tooth code',
  },
  {
    cmd: 'Apolonia repetir foto / descartar',
    descEs: 'Descarta la captura y vuelve al video en vivo',
    descEn: 'Discards the preview and returns to live video',
  },
  {
    cmd: 'Apolonia guarda foto',
    descEs: 'Sube la foto al expediente y deja la cámara abierta lista para la siguiente toma',
    descEn: 'Saves the photo to the chart and keeps the camera open for the next shot',
  },
  {
    cmd: 'Apolonia desactiva cámara',
    descEs: 'Apaga el dispositivo USB y cierra el modal de cámara',
    descEn: 'Turns off the USB stream and closes the camera modal',
  },
];

export function ApoloniaVoiceDock() {
  const {
    lang,
    supported,
    voiceStatus,
    activeScope,
    isSpeaking,
    interimTranscript,
    interimHasApolonia,
    pendingDraft,
    lastReply,
    micLevel,
    activeMicLabel,
    needsGestureResume,
    errorMessage,
    autoStart,
    setAutoStart,
    voiceFeedback,
    setVoiceFeedback,
    availableVoices,
    selectedVoiceName,
    setSelectedVoiceName,
    panelOpen,
    setPanelOpen,
    panelTab,
    setPanelTab,
    openDock,
    commandLog,
    clearCommandLog,
    activateAgent,
    startStandby,
    turnOffMic,
    resumeMicFromGesture,
    cancelPendingDraft,
    testVoice,
    processTypedCommand,
  } = useApoloniaVoice();

  const isEs = lang === 'es';
  const [typedCmd, setTypedCmd] = useState('');
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);

  const handleSendTyped = (e: FormEvent) => {
    e.preventDefault();
    const clean = typedCmd.trim();
    if (!clean) return;
    processTypedCommand(clean);
    setTypedCmd('');
  };

  const scopeLabel =
    activeScope === 'odontograma'
      ? isEs
        ? 'Odontograma'
        : 'Odontogram'
      : activeScope === 'camara'
        ? isEs
          ? 'Cámara Intraoral'
          : 'Intraoral Camera'
        : activeScope === 'consulta'
          ? isEs
            ? 'Consulta'
            : 'Consultation'
          : isEs
            ? 'Sistema General'
            : 'General System';

  const pendingLabel = pendingDraft
    ? pendingDraft.stage === 'awaiting_command'
      ? isEs
        ? 'Apolonia te escucha · Esperando comando... (6s)'
        : 'Apolonia listening · Waiting for command... (6s)'
      : pendingDraft.stage === 'awaiting_patient_search'
        ? isEs
          ? 'Esperando nombre del paciente a buscar... (6s)'
          : 'Waiting for patient name to search... (6s)'
        : pendingDraft.stage === 'awaiting_patient_select'
          ? isEs
            ? 'Esperando nombre del paciente a seleccionar... (6s)'
            : 'Waiting for patient name to select... (6s)'
          : pendingDraft.stage === 'awaiting_patient_consulta'
            ? isEs
              ? 'Esperando paciente para abrir consulta... (6s)'
              : 'Waiting for patient to open consultation... (6s)'
            : pendingDraft.stage === 'awaiting_tooth'
              ? isEs
                ? 'Esperando número de pieza... (6s)'
                : 'Waiting for tooth number... (6s)'
              : pendingDraft.stage === 'awaiting_tool'
                ? isEs
                  ? `Pieza ${pendingDraft.fdi ?? ''} · Esperando herramienta... (6s)`
                  : `Tooth ${pendingDraft.fdi ?? ''} · Waiting for tool... (6s)`
                : pendingDraft.stage === 'awaiting_surface'
                  ? isEs
                    ? `Pieza ${pendingDraft.fdi ?? ''} · ${pendingDraft.tool ? getVoiceToolLabel(pendingDraft.tool, true) : ''} · Esperando posición (3s = Oclusal)`
                    : `Tooth ${pendingDraft.fdi ?? ''} · ${pendingDraft.tool ? getVoiceToolLabel(pendingDraft.tool, false) : ''} · Waiting surface (3s = Occlusal)`
                  : isEs
                    ? `Pieza ${pendingDraft.fdi ?? ''} · Esperando texto de nota... (6s)`
                    : `Tooth ${pendingDraft.fdi ?? ''} · Waiting for note text... (6s)`
    : null;

  const quickShortcuts =
    activeScope === 'odontograma'
      ? [
          'Apolonia pieza 34 caries mesial',
          'Apolonia pieza 36 endodoncia',
          'Apolonia tratamientos',
          'Apolonia siguiente paso',
          'Apolonia deshacer',
        ]
      : activeScope === 'camara'
        ? [
            'Apolonia activa cámara',
            'Apolonia toma foto',
            'Apolonia pieza 16',
            'Apolonia guarda foto',
            'Apolonia odontograma',
          ]
        : activeScope === 'consulta'
          ? [
              'Apolonia fotos clínicas',
              'Apolonia odontograma',
              'Apolonia tratamientos',
              'Apolonia bajar',
              'Apolonia subir',
              'Apolonia hasta abajo',
              'Apolonia regresar al inicio del scroll',
              'Apolonia cerrar consulta',
            ]
          : [
              'Apolonia buscar paciente Camila',
              'Apolonia seleccionar paciente',
              'Apolonia abrir consulta',
              'Apolonia bajar',
              'Apolonia hasta abajo',
              'Apolonia regresar al inicio del scroll',
            ];

  return (
    <>
      {/* Live Floating Mini-Bar when Apolonia mic is open (standby or active) & drawer closed */}
      {voiceStatus !== 'off' && !panelOpen && (
        <div className="no-print fixed bottom-4 right-4 z-[55] max-w-sm w-[calc(100vw-2rem)]">
          <div className="bg-obsidian/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-cyanBrand/55 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (needsGestureResume) {
                    resumeMicFromGesture();
                  } else {
                    openDock('live');
                  }
                }}
                className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
              >
                <span
                  className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    voiceStatus === 'active'
                      ? 'bg-emerald-500 text-obsidian'
                      : 'bg-cyanBrand/20 border border-cyanBrand/50 text-cyanBrand'
                  }`}
                >
                  {voiceStatus === 'active' && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-xl bg-emerald-400 opacity-35" />
                  )}
                  <Mic className="w-4 h-4 relative stroke-[2.4]" />
                </span>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold tracking-wide text-cyanBrand uppercase">
                      Apolonia
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        voiceStatus === 'active'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                      }`}
                    >
                      {voiceStatus === 'active' ? scopeLabel : isEs ? 'En Espera' : 'Standby'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 truncate">
                    {needsGestureResume ? (
                      <span className="text-amber-300 font-bold">
                        {isEs ? 'Toca aquí para reanudar el micrófono' : 'Tap here to resume microphone'}
                      </span>
                    ) : interimTranscript ? (
                      <span className={interimHasApolonia ? 'text-emerald-300 font-semibold italic' : 'text-slate-400 italic'}>
                        “{interimTranscript}”
                      </span>
                    ) : pendingLabel ? (
                      <span className="text-cyanBrand font-semibold">{pendingLabel}</span>
                    ) : voiceStatus === 'standby' ? (
                      isEs ? 'Di "Apolonia activar" o "Apolonia ayuda"' : 'Say "Apolonia activate" or "Apolonia help"'
                    ) : (
                      lastReply || (isEs ? 'Escuchando órdenes con "Apolonia"...' : 'Listening for "Apolonia"...')
                    )}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openDock('guide')}
                  title={isEs ? 'Ver guía de comandos de voz' : 'Open voice command guide'}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-cyanBrand/25 text-cyanBrand cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openDock('live')}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-cyanBrand cursor-pointer"
                >
                  {isEs ? 'Abrir' : 'Open'}
                </button>
                <button
                  type="button"
                  data-voice-turnoff="true"
                  onClick={turnOffMic}
                  title={isEs ? 'Apagar micrófono' : 'Turn off mic'}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/10 cursor-pointer"
                >
                  <MicOff className="w-4 h-4" />
                </button>
              </div>
            </div>

            {pendingLabel && (
              <div className="px-2.5 py-2 rounded-xl bg-cyanBrand/15 border border-cyanBrand/45 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white leading-snug">{pendingLabel}</span>
                <button
                  type="button"
                  onClick={cancelPendingDraft}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-rose-500/25 text-slate-200 text-[10px] font-bold cursor-pointer shrink-0"
                >
                  {isEs ? 'Cancelar' : 'Cancel'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Expandable Apolonia Global Voice Drawer (Console + Command Help Guide) */}
      {panelOpen && (
        <div
          className="no-print fixed inset-0 z-[65] flex justify-end bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Agente de Voz Apolonia' : 'Apolonia Voice Agent'}
        >
          <div className="flex-1" onClick={() => setPanelOpen(false)} />
          <div className="w-full max-w-md bg-obsidian text-white h-full shadow-2xl border-l border-cyanBrand/45 flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-5 py-4 bg-card border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    voiceStatus === 'active'
                      ? 'bg-emerald-500 text-obsidian shadow-lg'
                      : 'bg-cyanBrand/20 border border-cyanBrand/50 text-cyanBrand'
                  }`}
                >
                  {voiceStatus === 'active' && (
                    <span className="animate-ping absolute inset-0 rounded-xl bg-emerald-400 opacity-30" />
                  )}
                  <Sparkles className="w-5 h-5 relative stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-display font-extrabold tracking-tight text-white truncate">
                    {isEs ? 'Agente de Voz ' : 'Voice Agent '}
                    <span className="text-cyanBrand">Apolonia</span>
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    {voiceStatus === 'active'
                      ? `${isEs ? 'Escucha activa' : 'Active listening'} · ${scopeLabel}`
                      : voiceStatus === 'standby'
                        ? isEs
                          ? 'En espera · Di "Apolonia activar"'
                          : 'Standby · Say "Apolonia activate"'
                        : isEs
                          ? 'Micrófono apagado · Alt+V para activar'
                          : 'Microphone off · Alt+V to start'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setVoiceFeedback(!voiceFeedback)}
                  title={
                    voiceFeedback
                      ? isEs
                        ? 'Silenciar respuesta hablada'
                        : 'Mute spoken replies'
                      : isEs
                        ? 'Activar respuesta hablada'
                        : 'Enable spoken replies'
                  }
                  className="p-2 rounded-xl text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  {voiceFeedback ? (
                    <Volume2 className="w-4 h-4 text-cyanBrand" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowVoiceSettings((v) => !v)}
                  title={isEs ? 'Ajustes de voz y micrófono' : 'Voice & mic settings'}
                  className={`p-2 rounded-xl cursor-pointer ${
                    showVoiceSettings ? 'bg-cyanBrand/20 text-cyanBrand' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Sliders className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label={isEs ? 'Cerrar panel de voz' : 'Close voice panel'}
                  className="p-2 rounded-xl text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Mic Controls + Live VU Meter + Tabs */}
            <div className="p-4 border-b border-white/10 space-y-3 bg-card/60">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={!supported}
                  onClick={activateAgent}
                  className={`py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 ${
                    voiceStatus === 'active'
                      ? 'bg-emerald-500 text-obsidian shadow-md'
                      : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Activar' : 'Active'}</span>
                </button>
                <button
                  type="button"
                  disabled={!supported}
                  onClick={startStandby}
                  className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 ${
                    voiceStatus === 'standby'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                      : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>{isEs ? 'En Espera' : 'Standby'}</span>
                </button>
                <button
                  type="button"
                  data-voice-turnoff="true"
                  onClick={turnOffMic}
                  className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    voiceStatus === 'off'
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-400/45'
                      : 'bg-white/10 text-slate-200 hover:bg-rose-500/20 hover:text-rose-200'
                  }`}
                >
                  <MicOff className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Apagar' : 'Off'}</span>
                </button>
              </div>

              {/* Live Microphone Meter Strip */}
              {voiceStatus !== 'off' && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-obsidian/90 border border-white/10 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-end gap-[2px] h-3.5 shrink-0" aria-hidden="true">
                      {[0.12, 0.28, 0.48, 0.68, 0.85].map((threshold, idx) => {
                        const active = micLevel >= threshold;
                        return (
                          <span
                            key={threshold}
                            style={{ height: `${35 + idx * 16}%` }}
                            className={`w-[3px] rounded-full transition-colors duration-75 ${
                              active
                                ? idx >= 4
                                  ? 'bg-amber-400'
                                  : voiceStatus === 'active'
                                    ? 'bg-emerald-400'
                                    : 'bg-cyanBrand'
                                : 'bg-slate-600/70'
                            }`}
                          />
                        );
                      })}
                    </span>
                    <span className="text-slate-300 truncate">
                      {activeMicLabel ||
                        (micLevel >= 0.12
                          ? isEs
                            ? 'Voz detectada'
                            : 'Voice detected'
                          : isEs
                            ? 'Micrófono listo'
                            : 'Microphone ready')}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-cyanBrand shrink-0">{scopeLabel}</span>
                </div>
              )}

              {/* Collapsible Voice Settings (Voice picker + Auto-start) */}
              {showVoiceSettings && (
                <div className="p-3 rounded-xl bg-obsidian border border-white/10 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-400" />
                      {isEs ? 'Auto-iniciar en espera' : 'Auto-start standby'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAutoStart(!autoStart)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        autoStart
                          ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                          : 'bg-white/5 border-white/15 text-slate-400'
                      }`}
                    >
                      {autoStart ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {availableVoices.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="block text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                        <AudioLines className="w-3.5 h-3.5 text-cyanBrand" />
                        <span>{isEs ? 'Voz de Apolonia' : 'Apolonia voice'}</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={selectedVoiceName}
                          onChange={(e) => setSelectedVoiceName(e.target.value)}
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white text-xs"
                        >
                          <option value="">
                            {isEs ? 'Automática (Femenina recomendada)' : 'Automatic (Recommended female)'}
                          </option>
                          {availableVoices.map((v) => (
                            <option key={v.name} value={v.name}>
                              {v.name} ({v.lang})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={testVoice}
                          className="px-2.5 py-1.5 rounded-lg bg-cyanBrand/15 hover:bg-cyanBrand/25 border border-cyanBrand/45 text-cyanBrand text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          {isEs ? 'Probar' : 'Test'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {needsGestureResume && voiceStatus !== 'off' && (
                <button
                  type="button"
                  onClick={resumeMicFromGesture}
                  className="w-full p-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-xs font-bold text-amber-200 flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>
                    {isEs
                      ? 'iOS pausó el micrófono · Toca aquí para continuar'
                      : 'iOS paused the microphone · Tap here to resume'}
                  </span>
                </button>
              )}

              {errorMessage && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/45 text-xs text-rose-200">
                  {errorMessage}
                </div>
              )}

              {!supported && (
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/45 text-xs text-amber-200">
                  {isEs
                    ? 'Dictado por voz nativo disponible en Chrome o Edge. También puedes escribir comandos abajo.'
                    : 'Native voice dictation is available in Chrome or Edge. You can also type commands below.'}
                </div>
              )}

              {/* Drawer Tabs: Live Console | Command Help Guide */}
              <div className="grid grid-cols-2 bg-obsidian/90 p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setPanelTab('live')}
                  className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    panelTab === 'live'
                      ? 'bg-cyanBrand text-obsidian font-extrabold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Consola en Vivo' : 'Live Console'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPanelTab('guide')}
                  className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    panelTab === 'guide'
                      ? 'bg-cyanBrand text-obsidian font-extrabold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Guía de Comandos' : 'Command Guide'}</span>
                </button>
              </div>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {panelTab === 'live' ? (
                <>
                  {/* Waiting Stage Card */}
                  {pendingLabel && (
                    <div className="p-3.5 rounded-2xl bg-cyanBrand/15 border border-cyanBrand/55 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-cyanBrand">
                          <Radio className="w-3.5 h-3.5 animate-pulse" />
                          {isEs ? 'Dictado guiado en curso' : 'Guided dictation active'}
                        </span>
                        <button
                          type="button"
                          onClick={cancelPendingDraft}
                          className="text-[11px] text-slate-300 hover:text-white underline cursor-pointer"
                        >
                          {isEs ? 'Cancelar' : 'Cancel'}
                        </button>
                      </div>
                      <p className="text-xs text-white font-semibold">{pendingLabel}</p>
                    </div>
                  )}

                  {/* Interim Live Speech */}
                  {(interimTranscript || isSpeaking) && (
                    <div className="p-3 rounded-xl bg-card border border-white/10 text-xs">
                      <span className="text-[10px] font-bold uppercase text-cyanBrand block mb-1">
                        {isSpeaking
                          ? isEs
                            ? 'Apolonia hablando...'
                            : 'Apolonia speaking...'
                          : isEs
                            ? 'Escuchando en vivo...'
                            : 'Listening live...'}
                      </span>
                      <p
                        className={`italic ${
                          isSpeaking
                            ? 'text-slate-200'
                            : interimHasApolonia
                              ? 'text-emerald-300 font-semibold'
                              : 'text-slate-400'
                        }`}
                      >
                        {interimTranscript || lastReply}
                      </p>
                    </div>
                  )}

                  {/* Contextual Quick Test Chips */}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      {isEs
                        ? `Atajos rápidos (${scopeLabel} · clic para probar)`
                        : `Quick shortcuts (${scopeLabel} · click to run)`}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {quickShortcuts.map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => processTypedCommand(sample)}
                          className="text-[11px] px-2.5 py-1.5 rounded-lg bg-card hover:bg-cyanBrand/20 border border-white/10 hover:border-cyanBrand/50 text-slate-200 hover:text-cyanBrand transition cursor-pointer"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Conversation Log */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {isEs ? 'Historial reciente' : 'Recent history'}
                      </p>
                      {commandLog.length > 0 && (
                        <button
                          type="button"
                          onClick={clearCommandLog}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{isEs ? 'Limpiar' : 'Clear'}</span>
                        </button>
                      )}
                    </div>
                    {commandLog.length === 0 ? (
                      <p className="text-xs text-slate-400 py-6 text-center">
                        {isEs ? (
                          <>
                            Activa el micrófono y di <strong>“Apolonia activar”</strong>, consulta la{' '}
                            <button
                              type="button"
                              onClick={() => setPanelTab('guide')}
                              className="text-cyanBrand font-bold underline cursor-pointer"
                            >
                              Guía de Comandos
                            </button>{' '}
                            o escribe abajo.
                          </>
                        ) : (
                          <>
                            Turn on the mic and say <strong>“Apolonia activate”</strong>, check the{' '}
                            <button
                              type="button"
                              onClick={() => setPanelTab('guide')}
                              className="text-cyanBrand font-bold underline cursor-pointer"
                            >
                              Command Guide
                            </button>{' '}
                            or type below.
                          </>
                        )}
                      </p>
                    ) : (
                      commandLog.map((entry) => (
                        <div
                          key={entry.id}
                          className={`p-3 rounded-xl text-xs ${
                            entry.speaker === 'user'
                              ? 'bg-card border border-white/10 ml-6'
                              : 'bg-cyanBrand/10 border border-cyanBrand/35 mr-6'
                          }`}
                        >
                          <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                            <span className="font-bold uppercase">
                              {entry.speaker === 'user' ? (isEs ? 'Tú' : 'You') : 'Apolonia'}
                            </span>
                            <span className="font-mono">{entry.time}</span>
                          </div>
                          <p className="text-slate-100 leading-relaxed">{entry.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                /* Command Guide Tab — General + Odontograma + Intraoral Camera */
                <div className="space-y-5">
                  <div className="p-3 rounded-xl bg-cyanBrand/10 border border-cyanBrand/35 text-[11px] text-slate-200 leading-relaxed">
                    {isEs ? (
                      <>
                        Di siempre <strong className="text-cyanBrand">“Apolonia”</strong> antes de cada orden por
                        micrófono para que la conversación con tu paciente nunca dispare comandos accidentales.
                      </>
                    ) : (
                      <>
                        Always say <strong className="text-cyanBrand">“Apolonia”</strong> before spoken commands so
                        clinical conversation with your patient never triggers actions.
                      </>
                    )}
                  </div>

                  {/* Section 1: Global Control */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyanBrand">
                        {isEs ? '1. Control General del Agente' : '1. Global Agent Control'}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                        {isEs ? 'Siempre disponible' : 'Always available'}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {GENERAL_GUIDE.map((item) => (
                        <div key={item.cmd} className="p-2.5 rounded-xl bg-card border border-white/10">
                          <p className="text-xs font-bold text-cyanBrand">“{item.cmd}”</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{isEs ? item.descEs : item.descEn}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 2: Patients, Expediente & 8 Consultation Steps */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyanBrand">
                        {isEs ? '2. Pacientes, Expediente y Consulta' : '2. Patients, Chart & Consultation'}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                        {isEs ? 'Siempre disponible' : 'Always available'}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {PATIENT_CONSULTA_GUIDE.map((item) => (
                        <div key={item.cmd} className="p-2.5 rounded-xl bg-card border border-white/10">
                          <p className="text-xs font-bold text-cyanBrand">“{item.cmd}”</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{isEs ? item.descEs : item.descEn}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 3: Odontograma FDI */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyanBrand">
                        {isEs ? '3. Odontograma FDI (Paso 3)' : '3. FDI Odontogram (Step 3)'}
                      </h3>
                      {activeScope === 'odontograma' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-300">
                          {isEs ? 'Activo aquí' : 'Active here'}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {ODONTOGRAMA_GUIDE.map((item) => (
                        <div key={item.cmd} className="p-2.5 rounded-xl bg-card border border-white/10">
                          <p className="text-xs font-bold text-cyanBrand">“{item.cmd}”</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{isEs ? item.descEs : item.descEn}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 4: USB Intraoral Camera */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyanBrand flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5" />
                        <span>{isEs ? '4. Cámara Intraoral USB (Paso 2)' : '4. USB Intraoral Camera (Step 2)'}</span>
                      </h3>
                      {activeScope === 'camara' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-300">
                          {isEs ? 'Activo aquí' : 'Active here'}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {CAMERA_GUIDE.map((item) => (
                        <div key={item.cmd} className="p-2.5 rounded-xl bg-card border border-white/10">
                          <p className="text-xs font-bold text-cyanBrand">“{item.cmd}”</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{isEs ? item.descEs : item.descEn}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Typed Command Input */}
            <form onSubmit={handleSendTyped} className="p-3 bg-card border-t border-white/10 flex gap-2">
              <input
                type="text"
                value={typedCmd}
                onChange={(e) => setTypedCmd(e.target.value)}
                placeholder={
                  activeScope === 'odontograma'
                    ? isEs
                      ? 'Ej. "pieza 34 caries mesial" o "Apolonia deshacer"...'
                      : 'e.g. "tooth 34 caries mesial"...'
                    : activeScope === 'camara'
                      ? isEs
                        ? 'Ej. "Apolonia activa cámara" o "toma foto"...'
                        : 'e.g. "Apolonia open camera"...'
                      : isEs
                        ? 'Escribe un comando (ej. Apolonia ayuda)...'
                        : 'Type a command (e.g. Apolonia help)...'
                }
                className="flex-1 px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-xs text-white focus:border-cyanBrand outline-none"
              />
              <button
                type="submit"
                aria-label={isEs ? 'Enviar comando' : 'Send command'}
                className="px-3.5 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian font-extrabold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
