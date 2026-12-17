import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Lang } from '../i18n/translations';
import {
  detectWakeWordCommand,
  evaluateStagedVoiceTranscript,
  getStagedFastExecDelayMs,
  hasApoloniaMention,
  type VoiceOdontogramaTool,
  type VoicePendingDraft,
} from '../utils/odontogramaVoiceParser';
import {
  getCameraFastExecDelayMs,
  parseCameraVoiceCommand,
  type CameraVoiceAction,
} from '../utils/cameraVoiceParser';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export type GlobalVoiceStatus = 'off' | 'standby' | 'active';
export type LegacyVoiceAgentStatus = 'idle' | 'standby' | 'listening' | 'speaking' | 'paused' | 'error';
export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unknown';
export type VoiceContextScope = 'general' | 'odontograma' | 'camara';
export type VoiceDockTab = 'live' | 'guide';

export interface VoiceOptionItem {
  name: string;
  lang: string;
}

export interface VoiceChatLogEntry {
  id: string;
  speaker: 'user' | 'apolonia';
  text: string;
  time: string;
}

export interface OdontogramaVoiceBridge {
  getActiveTool: () => VoiceOdontogramaTool;
  onExecutePayload: (payload: string) => void;
  onActivationChange?: (active: boolean, viaVoice: boolean) => void;
}

export interface CameraVoiceBridge {
  isCameraOpen: () => boolean;
  onCameraCommand: (action: CameraVoiceAction, rawTranscript: string) => void;
}

interface ApoloniaVoiceContextValue {
  lang: Lang;
  supported: boolean;
  voiceStatus: GlobalVoiceStatus;
  legacyStatus: LegacyVoiceAgentStatus;
  activeScope: VoiceContextScope;
  isListening: boolean;
  isStandby: boolean;
  isMicOpen: boolean;
  isSpeaking: boolean;
  permissionState: MicPermissionState;
  interimTranscript: string;
  interimHasApolonia: boolean;
  pendingDraft: VoicePendingDraft | null;
  lastFinalTranscript: string;
  lastReply: string;
  micLevel: number;
  activeMicLabel: string | null;
  errorMessage: string | null;
  autoStart: boolean;
  setAutoStart: (value: boolean) => void;
  voiceFeedback: boolean;
  setVoiceFeedback: (value: boolean) => void;
  availableVoices: VoiceOptionItem[];
  selectedVoiceName: string;
  setSelectedVoiceName: (name: string) => void;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  panelTab: VoiceDockTab;
  setPanelTab: (tab: VoiceDockTab) => void;
  openDock: (tab?: VoiceDockTab) => void;
  commandLog: VoiceChatLogEntry[];
  clearCommandLog: () => void;
  activateAgent: () => void;
  startStandby: () => void;
  deactivateToStandby: () => void;
  turnOffMic: () => void;
  toggleListening: () => void;
  cancelPendingDraft: () => void;
  speakConfirmation: (text: string, force?: boolean) => void;
  testVoice: () => void;
  processTypedCommand: (rawText: string) => void;
  registerOdontogramaBridge: (bridge: OdontogramaVoiceBridge) => () => void;
  registerCameraBridge: (bridge: CameraVoiceBridge) => () => void;
}

const STORAGE_AUTO_START = 'apolonia_odonto_voice_autostart';
const STORAGE_VOICE_TTS = 'apolonia_odonto_voice_tts';
const STORAGE_VOICE_NAME = 'apolonia_odonto_voice_name';

const FEMALE_VOICE_HINTS = [
  'dalia',
  'sabina',
  'paloma',
  'paulina',
  'helena',
  'elvira',
  'laura',
  'monica',
  'mónica',
  'sofia',
  'sofía',
  'lucia',
  'lucía',
  'camila',
  'salome',
  'salomé',
  'andrea',
  'catalina',
  'elena',
  'valeria',
  'aria',
  'jenny',
  'samantha',
  'zira',
  'google español',
  'google espanol',
  'female',
  'mujer',
];

const MALE_VOICE_HINTS = [
  'raul',
  'raúl',
  'jorge',
  'pablo',
  'alvaro',
  'álvaro',
  'diego',
  'tomas',
  'tomás',
  'emilio',
  'dario',
  'darío',
  'gerardo',
  'david',
  'mark',
  'guy',
  'male',
  'hombre',
];

function stripAccents(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function isHelpVoiceCommand(rawTranscript: string): boolean {
  const cleaned = stripAccents(rawTranscript.toLowerCase())
    .replace(/[¿?¡!"'.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  return /\b(?:(?:oye|hey|hola|ok)\s+)?a?pol+onia\s+(?:ayuda|comandos|mostrar\s+comandos|que\s+puedes\s+hacer|guia|help|commands)\b/.test(
    cleaned
  );
}

function scoreVoiceForFemaleDefault(voice: SpeechSynthesisVoice, lang: Lang): number {
  const name = voice.name.toLowerCase();
  const vLang = voice.lang.toLowerCase();
  const targetPrefix = lang === 'es' ? 'es' : 'en';
  if (!vLang.startsWith(targetPrefix)) return -1000;

  let score = 10;
  if (lang === 'es' && (vLang === 'es-mx' || vLang === 'es-419')) score += 25;
  if (lang === 'en' && vLang === 'en-us') score += 20;
  if (name.includes('natural') || name.includes('online')) score += 30;
  if (FEMALE_VOICE_HINTS.some((h) => name.includes(h))) score += 50;
  if (MALE_VOICE_HINTS.some((h) => name.includes(h))) score -= 60;
  return score;
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: Lang,
  savedVoiceName: string
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;
  if (savedVoiceName) {
    const exact = voices.find((v) => v.name === savedVoiceName);
    if (exact) return exact;
  }
  const targetPrefix = lang === 'es' ? 'es' : 'en';
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(targetPrefix));
  if (matching.length === 0) return null;
  return [...matching].sort(
    (a, b) => scoreVoiceForFemaleDefault(b, lang) - scoreVoiceForFemaleDefault(a, lang)
  )[0];
}

function readBoolPref(key: string, defaultValue: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return defaultValue;
    return raw === 'true';
  } catch {
    return defaultValue;
  }
}

function writeBoolPref(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // ignore storage errors
  }
}

const ApoloniaVoiceContext = createContext<ApoloniaVoiceContextValue | null>(null);

interface ProviderProps {
  lang: Lang;
  enabled: boolean;
  children: ReactNode;
}

export function ApoloniaVoiceProvider({ lang, enabled, children }: ProviderProps) {
  const recognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition || null
      : null;
  const supported = Boolean(recognitionCtor);

  const [voiceStatus, setVoiceStatus] = useState<GlobalVoiceStatus>('off');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeScope, setActiveScope] = useState<VoiceContextScope>('general');
  const [permissionState, setPermissionState] = useState<MicPermissionState>('unknown');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [interimHasApolonia, setInterimHasApolonia] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<VoicePendingDraft | null>(null);
  const [lastFinalTranscript, setLastFinalTranscript] = useState('');
  const [lastReply, setLastReply] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [activeMicLabel, setActiveMicLabel] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<VoiceDockTab>('live');
  const [commandLog, setCommandLog] = useState<VoiceChatLogEntry[]>([]);

  const [autoStart, setAutoStartState] = useState<boolean>(() => readBoolPref(STORAGE_AUTO_START, true));
  const [voiceFeedback, setVoiceFeedbackState] = useState<boolean>(() => readBoolPref(STORAGE_VOICE_TTS, true));
  const [selectedVoiceName, setSelectedVoiceNameState] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_VOICE_NAME) || '';
    } catch {
      return '';
    }
  });
  const [availableVoices, setAvailableVoices] = useState<VoiceOptionItem[]>([]);

  // Live synced refs for SpeechRecognition callbacks
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const selectedVoiceNameRef = useRef(selectedVoiceName);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const micRunningRef = useRef(false);
  const isArmedRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const fastExecTimerRef = useRef<number | null>(null);
  const draftTimeoutRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<VoicePendingDraft | null>(null);
  const executedIndicesRef = useRef<Set<number>>(new Set());
  const isSpeakingRef = useRef(false);
  const echoCooldownUntilRef = useRef(0);
  const voiceFeedbackRef = useRef(voiceFeedback);
  const langRef = useRef(lang);

  // Active module bridges
  const odontoBridgeRef = useRef<OdontogramaVoiceBridge | null>(null);
  const cameraBridgeRef = useRef<CameraVoiceBridge | null>(null);

  // Web Audio API VU meter refs
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const meterStartingRef = useRef(false);

  useEffect(() => {
    voiceFeedbackRef.current = voiceFeedback;
  }, [voiceFeedback]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    selectedVoiceNameRef.current = selectedVoiceName;
  }, [selectedVoiceName]);

  const appendLog = useCallback((speaker: 'user' | 'apolonia', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const time = new Date().toLocaleTimeString(langRef.current === 'es' ? 'es-MX' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setCommandLog((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, speaker, text: clean, time },
      ...prev.slice(0, 24),
    ]);
  }, []);

  const clearCommandLog = useCallback(() => {
    setCommandLog([]);
  }, []);

  // Load installed browser SpeechSynthesis voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    const refreshVoices = () => {
      const list = synth.getVoices() || [];
      voicesRef.current = list;
      const prefix = lang === 'es' ? 'es' : 'en';
      const sorted = list
        .filter((v) => v.lang.toLowerCase().startsWith(prefix))
        .sort((a, b) => scoreVoiceForFemaleDefault(b, lang) - scoreVoiceForFemaleDefault(a, lang))
        .map((v) => ({ name: v.name, lang: v.lang }));
      setAvailableVoices(sorted);
    };

    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', refreshVoices);
    };
  }, [lang]);

  const setSelectedVoiceName = useCallback((name: string) => {
    setSelectedVoiceNameState(name);
    selectedVoiceNameRef.current = name;
    try {
      window.localStorage.setItem(STORAGE_VOICE_NAME, name);
    } catch {
      // ignore
    }
  }, []);

  const setAutoStart = useCallback((value: boolean) => {
    setAutoStartState(value);
    writeBoolPref(STORAGE_AUTO_START, value);
  }, []);

  const setVoiceFeedback = useCallback((value: boolean) => {
    setVoiceFeedbackState(value);
    writeBoolPref(STORAGE_VOICE_TTS, value);
    if (!value && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const openDock = useCallback((tab?: VoiceDockTab) => {
    if (tab) setPanelTab(tab);
    setPanelOpen(true);
  }, []);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const clearFastExecTimer = useCallback(() => {
    if (fastExecTimerRef.current !== null) {
      window.clearTimeout(fastExecTimerRef.current);
      fastExecTimerRef.current = null;
    }
  }, []);

  const clearPendingDraft = useCallback(() => {
    if (draftTimeoutRef.current !== null) {
      window.clearTimeout(draftTimeoutRef.current);
      draftTimeoutRef.current = null;
    }
    pendingDraftRef.current = null;
    setPendingDraft(null);
  }, []);

  const schedulePendingDraft = useCallback((draft: VoicePendingDraft) => {
    if (draftTimeoutRef.current !== null) {
      window.clearTimeout(draftTimeoutRef.current);
      draftTimeoutRef.current = null;
    }
    pendingDraftRef.current = draft;
    setPendingDraft(draft);

    draftTimeoutRef.current = window.setTimeout(() => {
      draftTimeoutRef.current = null;
      const activeDraft = pendingDraftRef.current;
      pendingDraftRef.current = null;
      setPendingDraft(null);
      if (!activeDraft || !micRunningRef.current || !isArmedRef.current) return;
      if (activeDraft.commitOnTimeout && activeDraft.accumulatedPayload && odontoBridgeRef.current) {
        const display = `Apolonia ${activeDraft.accumulatedPayload}`;
        setLastFinalTranscript(display);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', display);
        odontoBridgeRef.current.onExecutePayload(activeDraft.accumulatedPayload);
      }
    }, draft.timeoutMs);
  }, [appendLog]);

  const stopAudioMeter = useCallback(() => {
    meterStartingRef.current = false;
    if (meterRafRef.current !== null) {
      window.cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioStreamRef.current) {
      try {
        audioStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close().catch(() => {});
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    setMicLevel(0);
    setActiveMicLabel(null);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      audioStreamRef.current ||
      meterStartingRef.current ||
      !micRunningRef.current
    ) {
      return;
    }
    meterStartingRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!micRunningRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        meterStartingRef.current = false;
        return;
      }
      audioStreamRef.current = stream;
      const trackLabel = stream.getAudioTracks()[0]?.label?.trim() || null;
      setActiveMicLabel(trackLabel);

      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) {
        meterStartingRef.current = false;
        return;
      }
      const ctx = new AudioCtxCtor();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const data = new Uint8Array(analyser.fftSize);
      let lastUpdate = 0;

      const tick = (now: number) => {
        if (!micRunningRef.current || !audioCtxRef.current) return;
        if (now - lastUpdate >= 55) {
          lastUpdate = now;
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / data.length);
          const normalized = Math.min(1, Math.max(0, (rms - 0.012) * 5.2));
          setMicLevel(normalized);
        }
        meterRafRef.current = window.requestAnimationFrame(tick);
      };
      meterRafRef.current = window.requestAnimationFrame(tick);
    } catch {
      setMicLevel(0);
    } finally {
      meterStartingRef.current = false;
    }
  }, []);

  const turnOffMic = useCallback(() => {
    micRunningRef.current = false;
    isArmedRef.current = false;
    clearRestartTimer();
    clearFastExecTimer();
    clearPendingDraft();
    executedIndicesRef.current.clear();
    stopAudioMeter();
    setInterimTranscript('');
    setInterimHasApolonia(false);
    setIsSpeaking(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setVoiceStatus('off');
  }, [clearRestartTimer, clearFastExecTimer, clearPendingDraft, stopAudioMeter]);

  const speakConfirmation = useCallback(
    (text: string, force = false) => {
      const clean = text.trim();
      if (!clean) return;
      setLastReply(clean);
      appendLog('apolonia', clean);

      if (!force && !voiceFeedbackRef.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        const voices = voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices();
        const chosenVoice = pickBestVoice(voices, langRef.current, selectedVoiceNameRef.current);
        if (chosenVoice) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang;
        } else {
          utterance.lang = langRef.current === 'es' ? 'es-MX' : 'en-US';
        }
        utterance.rate = 1.05;
        utterance.pitch = 1.05;
        utterance.volume = 0.92;
        isSpeakingRef.current = true;
        setIsSpeaking(true);
        echoCooldownUntilRef.current = Date.now() + 2500;

        const finishSpeak = () => {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          echoCooldownUntilRef.current = Date.now() + 200;
        };
        utterance.onend = finishSpeak;
        utterance.onerror = finishSpeak;
        window.speechSynthesis.speak(utterance);
      } catch {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      }
    },
    [appendLog]
  );

  // Sync active scope indicator whenever module bridges mount/unmount
  const syncScope = useCallback(() => {
    if (odontoBridgeRef.current) {
      setActiveScope('odontograma');
    } else if (cameraBridgeRef.current) {
      setActiveScope('camara');
    } else {
      setActiveScope('general');
    }
  }, []);

  const registerOdontogramaBridge = useCallback(
    (bridge: OdontogramaVoiceBridge) => {
      odontoBridgeRef.current = bridge;
      syncScope();
      return () => {
        if (odontoBridgeRef.current === bridge) {
          odontoBridgeRef.current = null;
          clearPendingDraft();
          syncScope();
        }
      };
    },
    [syncScope, clearPendingDraft]
  );

  const registerCameraBridge = useCallback(
    (bridge: CameraVoiceBridge) => {
      cameraBridgeRef.current = bridge;
      syncScope();
      return () => {
        if (cameraBridgeRef.current === bridge) {
          cameraBridgeRef.current = null;
          syncScope();
        }
      };
    },
    [syncScope]
  );

  const processRecognizedTranscript = useCallback(
    (transcript: string, isFinalSource: boolean, fromTypedInput = false): boolean => {
      const trimmed = transcript.trim();
      if (!trimmed) return false;

      const odontoBridge = odontoBridgeRef.current;
      const cameraBridge = cameraBridgeRef.current;

      // 1. Help command ("Apolonia ayuda" / "Apolonia comandos") — works from anywhere!
      if (isHelpVoiceCommand(trimmed) || (fromTypedInput && /^(?:ayuda|comandos|help|commands)$/i.test(stripAccents(trimmed)))) {
        clearPendingDraft();
        setLastFinalTranscript(trimmed);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', trimmed);
        setPanelTab('guide');
        setPanelOpen(true);
        speakConfirmation(
          langRef.current === 'es'
            ? 'Aquí tienes la guía de comandos de voz de Apolonia.'
            : 'Here is the Apolonia voice command guide.'
        );
        return true;
      }

      // 2. Check explicit camera commands BEFORE wake-word so "Apolonia activa cámara" / "Apolonia desactiva cámara"
      //    never collide with general "Apolonia activar" / "Apolonia desactivar"
      if (cameraBridge) {
        const camAction = parseCameraVoiceCommand(
          trimmed,
          cameraBridge.isCameraOpen(),
          !fromTypedInput
        );
        if (camAction) {
          // Allow "Apolonia activa cámara" to wake Apolonia automatically even from standby!
          if (!isArmedRef.current && camAction.type !== 'ACTIVATE_CAMERA' && !fromTypedInput) {
            return false;
          }
          if (!isArmedRef.current) {
            isArmedRef.current = true;
            setVoiceStatus('active');
          }
          clearPendingDraft();
          setLastFinalTranscript(trimmed);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          appendLog('user', trimmed);
          cameraBridge.onCameraCommand(camAction, trimmed);
          return true;
        }
      }

      // 3. Global Wake / Sleep ("Apolonia activar" / "Apolonia desactivar")
      const wake = detectWakeWordCommand(trimmed);

      if (!isArmedRef.current && !fromTypedInput) {
        if (wake?.kind === 'ACTIVATE') {
          clearPendingDraft();
          isArmedRef.current = true;
          setVoiceStatus('active');
          setLastFinalTranscript(trimmed);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          appendLog('user', trimmed);
          odontoBridge?.onActivationChange?.(true, true);

          if (wake.remainder && odontoBridge) {
            const res = evaluateStagedVoiceTranscript(
              `Apolonia ${wake.remainder}`,
              null,
              odontoBridge.getActiveTool()
            );
            if (res.kind === 'EXECUTE') {
              odontoBridge.onExecutePayload(res.payload);
            } else if (res.kind === 'BUFFER') {
              if (!isFinalSource && res.draft.commitOnTimeout && res.draft.accumulatedPayload) {
                odontoBridge.onExecutePayload(res.draft.accumulatedPayload);
              } else {
                schedulePendingDraft(res.draft);
              }
            }
          } else {
            speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
          }
          return true;
        }
        return false;
      }

      // In Active mode (or typed input)
      const effectiveWake =
        wake ||
        (pendingDraftRef.current?.stage === 'awaiting_tooth' && !pendingDraftRef.current.accumulatedPayload
          ? detectWakeWordCommand(`Apolonia ${trimmed}`)
          : null);

      if (effectiveWake?.kind === 'DEACTIVATE') {
        clearPendingDraft();
        isArmedRef.current = false;
        setVoiceStatus(micRunningRef.current ? 'standby' : 'off');
        setLastFinalTranscript(trimmed);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', trimmed);
        odontoBridge?.onActivationChange?.(false, !fromTypedInput);
        speakConfirmation(langRef.current === 'es' ? 'Apolonia desactivada' : 'Apolonia deactivated');
        return true;
      }

      if (effectiveWake?.kind === 'ACTIVATE') {
        if (fromTypedInput && !isArmedRef.current) {
          isArmedRef.current = true;
          if (micRunningRef.current) setVoiceStatus('active');
        }
        if (effectiveWake.remainder && odontoBridge) {
          clearPendingDraft();
          setLastFinalTranscript(trimmed);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          appendLog('user', trimmed);
          const res = evaluateStagedVoiceTranscript(
            `Apolonia ${effectiveWake.remainder}`,
            null,
            odontoBridge.getActiveTool()
          );
          if (res.kind === 'EXECUTE') {
            odontoBridge.onExecutePayload(res.payload);
            return true;
          }
          if (res.kind === 'BUFFER') {
            if (!isFinalSource && res.draft.commitOnTimeout && res.draft.accumulatedPayload) {
              odontoBridge.onExecutePayload(res.draft.accumulatedPayload);
            } else {
              schedulePendingDraft(res.draft);
            }
            return true;
          }
        } else if (fromTypedInput) {
          appendLog('user', trimmed);
          speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
          return true;
        }
        return false;
      }

      // 4. Odontograma staged dictation (when OdontogramaEditor is active)
      if (odontoBridge) {
        if (fromTypedInput) {
          clearPendingDraft();
          setLastFinalTranscript(trimmed);
          appendLog('user', trimmed);
          odontoBridge.onExecutePayload(trimmed);
          return true;
        }

        const resolution = evaluateStagedVoiceTranscript(
          trimmed,
          pendingDraftRef.current,
          odontoBridge.getActiveTool()
        );

        if (resolution.kind === 'IGNORE' || resolution.kind === 'KEEP_DRAFT') {
          return false;
        }

        if (resolution.kind === 'CANCEL_DRAFT') {
          clearPendingDraft();
          setInterimTranscript('');
          setInterimHasApolonia(false);
          appendLog('user', trimmed);
          return true;
        }

        if (resolution.kind === 'BUFFER') {
          if (!isFinalSource) {
            if (resolution.draft.commitOnTimeout && resolution.draft.accumulatedPayload) {
              clearPendingDraft();
              const display = `Apolonia ${resolution.draft.accumulatedPayload}`;
              setLastFinalTranscript(display);
              setInterimTranscript('');
              setInterimHasApolonia(false);
              appendLog('user', display);
              odontoBridge.onExecutePayload(resolution.draft.accumulatedPayload);
              return true;
            }
            return false;
          }
          schedulePendingDraft(resolution.draft);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          return true;
        }

        // resolution.kind === 'EXECUTE'
        if (!isFinalSource && resolution.parsed.actions.length === 0) {
          return false;
        }

        clearPendingDraft();
        const display = hasApoloniaMention(trimmed) ? trimmed : `Apolonia ${resolution.payload}`;
        setLastFinalTranscript(display);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', display);
        odontoBridge.onExecutePayload(resolution.payload);
        return true;
      }

      // 5. General screen (no odontogram/camera mounted) — inform cleanly on explicit typed command
      if (fromTypedInput) {
        appendLog('user', trimmed);
        speakConfirmation(
          langRef.current === 'es'
            ? 'Abre la Consulta en Fotos Clínicas o en el Odontograma para usar esos comandos, o revisa la Guía de Comandos.'
            : 'Open a Consultation on Clinical Photos or Odontogram to use those commands, or check the Command Guide.'
        );
        return true;
      }

      return false;
    },
    [appendLog, clearPendingDraft, schedulePendingDraft, speakConfirmation]
  );

  const startRecognitionInstance = useCallback(() => {
    if (!recognitionCtor || !micRunningRef.current) return;
    clearRestartTimer();
    clearFastExecTimer();
    executedIndicesRef.current.clear();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const rec = new recognitionCtor();
    rec.lang = langRef.current === 'es' ? 'es-MX' : 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setErrorMessage(null);
      setPermissionState('granted');
      startAudioMeter();
      setVoiceStatus(isArmedRef.current ? 'active' : 'standby');
    };

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      if (isSpeakingRef.current || Date.now() < echoCooldownUntilRef.current) {
        return;
      }
      let interim = '';
      let latestInterimIdx = -1;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript?.trim() || '';
        if (!transcript) continue;

        if (result.isFinal) {
          clearFastExecTimer();
          setInterimTranscript('');
          setInterimHasApolonia(false);
          if (executedIndicesRef.current.has(i)) continue;
          executedIndicesRef.current.add(i);
          processRecognizedTranscript(transcript, true, false);
        } else {
          if (executedIndicesRef.current.has(i)) continue;
          interim = interim ? `${interim} ${transcript}` : transcript;
          latestInterimIdx = i;
        }
      }

      if (interim && latestInterimIdx >= 0) {
        const activeDraft = pendingDraftRef.current;
        const odontoBridge = odontoBridgeRef.current;
        const cameraBridge = cameraBridgeRef.current;

        const mentionsApolonia =
          hasApoloniaMention(interim) ||
          Boolean(detectWakeWordCommand(interim)) ||
          (isArmedRef.current && Boolean(activeDraft));
        setInterimTranscript(interim);
        setInterimHasApolonia(mentionsApolonia);

        // Keep odontograma stage timeout alive while dentist is dictating a relevant next fragment
        if (isArmedRef.current && activeDraft && odontoBridge) {
          const previewRes = evaluateStagedVoiceTranscript(
            interim,
            activeDraft,
            odontoBridge.getActiveTool()
          );
          if (previewRes.kind === 'BUFFER' || previewRes.kind === 'EXECUTE') {
            schedulePendingDraft(activeDraft);
          }
        }

        clearFastExecTimer();
        if (mentionsApolonia) {
          let delayMs: number | null = null;
          if (isHelpVoiceCommand(interim)) {
            delayMs = 500;
          } else if (cameraBridge) {
            const camDelay = getCameraFastExecDelayMs(interim, cameraBridge.isCameraOpen());
            if (camDelay !== null) {
              delayMs = camDelay;
            }
          }
          if (delayMs === null && odontoBridge) {
            delayMs = getStagedFastExecDelayMs(
              interim,
              pendingDraftRef.current,
              odontoBridge.getActiveTool(),
              isArmedRef.current
            );
          }
          if (delayMs === null) {
            const wake = detectWakeWordCommand(interim);
            if (!isArmedRef.current && wake?.kind === 'ACTIVATE' && !wake.remainder) {
              delayMs = 550;
            } else if (isArmedRef.current && wake?.kind === 'DEACTIVATE') {
              delayMs = 550;
            }
          }

          if (delayMs !== null) {
            const capturedText = interim;
            const capturedIdx = latestInterimIdx;
            fastExecTimerRef.current = window.setTimeout(() => {
              if (!micRunningRef.current || isSpeakingRef.current) return;
              if (executedIndicesRef.current.has(capturedIdx)) return;
              const didExecute = processRecognizedTranscript(capturedText, false, false);
              if (didExecute) {
                executedIndicesRef.current.add(capturedIdx);
              }
            }, delayMs);
          }
        }
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const err = event.error;
      if (err === 'no-speech' || err === 'aborted') return;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setPermissionState('denied');
        setErrorMessage(
          langRef.current === 'es'
            ? 'Permiso de micrófono denegado. Habilítalo en la barra del navegador.'
            : 'Microphone permission denied. Enable it in your browser bar.'
        );
        turnOffMic();
        return;
      }
      if (err === 'audio-capture') {
        setErrorMessage(
          langRef.current === 'es'
            ? 'No se detectó ningún micrófono disponible.'
            : 'No microphone was detected.'
        );
        turnOffMic();
        return;
      }
      if (err === 'network') {
        setErrorMessage(
          langRef.current === 'es'
            ? 'Error de red del servicio de voz del navegador.'
            : 'Browser speech service network error.'
        );
      }
    };

    rec.onend = () => {
      recognitionRef.current = null;
      if (micRunningRef.current) {
        restartTimerRef.current = window.setTimeout(() => {
          if (micRunningRef.current) {
            startRecognitionInstance();
          }
        }, 260);
      } else {
        setVoiceStatus('off');
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      restartTimerRef.current = window.setTimeout(() => {
        if (micRunningRef.current) {
          startRecognitionInstance();
        }
      }, 450);
    }
  }, [
    recognitionCtor,
    clearRestartTimer,
    clearFastExecTimer,
    schedulePendingDraft,
    startAudioMeter,
    processRecognizedTranscript,
    turnOffMic,
  ]);

  const activateAgent = useCallback(() => {
    if (!supported || !enabled) return;
    setErrorMessage(null);
    isArmedRef.current = true;
    odontoBridgeRef.current?.onActivationChange?.(true, false);
    if (micRunningRef.current && recognitionRef.current) {
      setVoiceStatus('active');
      speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
      return;
    }
    micRunningRef.current = true;
    setVoiceStatus('active');
    startRecognitionInstance();
    speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
  }, [supported, enabled, startRecognitionInstance, speakConfirmation]);

  const startStandby = useCallback(() => {
    if (!supported || !enabled) return;
    setErrorMessage(null);
    clearPendingDraft();
    clearFastExecTimer();
    isArmedRef.current = false;
    setInterimTranscript('');
    setInterimHasApolonia(false);
    if (micRunningRef.current && recognitionRef.current) {
      setVoiceStatus('standby');
      return;
    }
    micRunningRef.current = true;
    setVoiceStatus('standby');
    startRecognitionInstance();
  }, [supported, enabled, clearPendingDraft, clearFastExecTimer, startRecognitionInstance]);

  const deactivateToStandby = useCallback(() => {
    if (!supported || !enabled) return;
    isArmedRef.current = false;
    clearFastExecTimer();
    clearPendingDraft();
    setInterimTranscript('');
    setInterimHasApolonia(false);
    odontoBridgeRef.current?.onActivationChange?.(false, false);
    if (micRunningRef.current) {
      setVoiceStatus('standby');
      speakConfirmation(langRef.current === 'es' ? 'Apolonia desactivada' : 'Apolonia deactivated');
    } else {
      setVoiceStatus('off');
    }
  }, [supported, enabled, clearFastExecTimer, clearPendingDraft, speakConfirmation]);

  const toggleListening = useCallback(() => {
    if (isArmedRef.current) {
      deactivateToStandby();
    } else {
      activateAgent();
    }
  }, [activateAgent, deactivateToStandby]);

  const processTypedCommand = useCallback(
    (rawText: string) => {
      processRecognizedTranscript(rawText, true, true);
    },
    [processRecognizedTranscript]
  );

  // Monitor permission state & auto-start in Standby across the whole system when permission is already granted
  useEffect(() => {
    if (!supported) return;
    if (!enabled) {
      turnOffMic();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    let cancelled = false;
    let permStatusObj: PermissionStatus | null = null;

    async function checkPermissionAndStartStandby() {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        try {
          const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          if (cancelled) return;
          permStatusObj = perm;
          const mapped: MicPermissionState =
            perm.state === 'granted' ? 'granted' : perm.state === 'denied' ? 'denied' : 'prompt';
          setPermissionState(mapped);

          if (mapped === 'granted' && autoStart && !micRunningRef.current) {
            micRunningRef.current = true;
            isArmedRef.current = false;
            setVoiceStatus('standby');
            startRecognitionInstance();
          }

          perm.onchange = () => {
            const nextState: MicPermissionState =
              perm.state === 'granted' ? 'granted' : perm.state === 'denied' ? 'denied' : 'prompt';
            setPermissionState(nextState);
          };
        } catch {
          setPermissionState('unknown');
        }
      }
    }

    checkPermissionAndStartStandby();

    return () => {
      cancelled = true;
      if (permStatusObj) {
        permStatusObj.onchange = null;
      }
      turnOffMic();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [supported, enabled, autoStart, startRecognitionInstance, turnOffMic]);

  // Restart recognition if UI language changes while mic is running
  useEffect(() => {
    if (micRunningRef.current && enabled) {
      startRecognitionInstance();
    }
  }, [lang, enabled, startRecognitionInstance]);

  // Global keyboard shortcut: Alt + V toggles active / standby
  useEffect(() => {
    if (!enabled || !supported) return;
    function onKeyDown(e: KeyboardEvent) {
      if (!e.altKey || e.key.toLowerCase() !== 'v') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      toggleListening();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, supported, toggleListening]);

  const legacyStatus: LegacyVoiceAgentStatus = errorMessage
    ? 'error'
    : voiceStatus === 'off'
      ? 'paused'
      : voiceStatus === 'standby'
        ? 'standby'
        : isSpeaking
          ? 'speaking'
          : 'listening';

  const testVoice = useCallback(() => {
    speakConfirmation(
      langRef.current === 'es'
        ? 'Hola, soy Apolonia, tu asistente dental.'
        : 'Hello, I am Apolonia, your dental assistant.',
      true
    );
  }, [speakConfirmation]);

  return (
    <ApoloniaVoiceContext.Provider
      value={{
        lang,
        supported,
        voiceStatus,
        legacyStatus,
        activeScope,
        isListening: voiceStatus === 'active',
        isStandby: voiceStatus === 'standby',
        isMicOpen: voiceStatus === 'standby' || voiceStatus === 'active',
        isSpeaking,
        permissionState,
        interimTranscript,
        interimHasApolonia,
        pendingDraft,
        lastFinalTranscript,
        lastReply,
        micLevel,
        activeMicLabel,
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
        deactivateToStandby,
        turnOffMic,
        toggleListening,
        cancelPendingDraft: clearPendingDraft,
        speakConfirmation,
        testVoice,
        processTypedCommand,
        registerOdontogramaBridge,
        registerCameraBridge,
      }}
    >
      {children}
    </ApoloniaVoiceContext.Provider>
  );
}

export function useApoloniaVoice(): ApoloniaVoiceContextValue {
  const ctx = useContext(ApoloniaVoiceContext);
  if (!ctx) {
    throw new Error('useApoloniaVoice debe usarse dentro de ApoloniaVoiceProvider');
  }
  return ctx;
}
