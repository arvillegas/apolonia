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
  VOICE_STAGE_TIMEOUT_COMMAND_MS,
  detectWakeWordCommand,
  evaluateStagedVoiceTranscript,
  extractApoloniaCommandPayload,
  getStagedFastExecDelayMs,
  hasApoloniaMention,
  isCancelDraftCommand,
  normalizeWakeWordForDisplay,
  type VoiceOdontogramaTool,
  type VoicePendingDraft,
} from '../utils/odontogramaVoiceParser';
import {
  getCameraFastExecDelayMs,
  parseCameraVoiceCommand,
  type CameraVoiceAction,
} from '../utils/cameraVoiceParser';
import {
  CONSULTA_STEP_NAMES,
  extractVoiceSelectionIndex,
  getSystemFastExecDelayMs,
  matchPatientsByVoice,
  parseSystemVoiceCommand,
  type SystemVoiceAction,
  type VoicePatientCandidate,
} from '../utils/systemVoiceParser';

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
export type VoiceContextScope = 'general' | 'consulta' | 'odontograma' | 'camara';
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

export interface NavigationVoiceBridge {
  getAllPatients: () => VoicePatientCandidate[];
  getVisiblePatients: () => VoicePatientCandidate[];
  getSearchQuery: () => string;
  getSelectedPatientId: () => string | null;
  onGoHome: () => void;
  onSearchPatient: (query: string) => void;
  onOpenExpedienteSection: () => void;
  onCloseExpediente: () => void;
  onSelectPatient: (patientId: string, openConsultaAfter?: boolean, targetStep?: number) => void;
}

export interface ConsultationVoiceBridge {
  isConsultaOpen: () => boolean;
  getCurrentStep: () => number;
  openExpedienteView: () => void;
  openConsultaView: (step?: number) => void;
  goToStep: (step: number) => void;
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
  needsGestureResume: boolean;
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
  resumeMicFromGesture: () => void;
  toggleListening: () => void;
  cancelPendingDraft: () => void;
  speakConfirmation: (text: string, force?: boolean) => void;
  testVoice: () => void;
  processTypedCommand: (rawText: string) => void;
  registerOdontogramaBridge: (bridge: OdontogramaVoiceBridge) => () => void;
  registerCameraBridge: (bridge: CameraVoiceBridge) => () => void;
  registerNavigationBridge: (bridge: NavigationVoiceBridge) => () => void;
  registerConsultationBridge: (bridge: ConsultationVoiceBridge) => () => void;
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
  const payload = extractApoloniaCommandPayload(rawTranscript);
  if (!payload) return false;
  const cleaned = stripAccents(payload.toLowerCase())
    .replace(/[¿?¡!"'.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  return /^(?:ayuda|comandos|mostrar\s+comandos|que\s+puedes\s+hacer|guia|help|commands)$/.test(cleaned);
}

/**
 * Inspects all SpeechRecognition alternatives (up to maxAlternatives) and prefers any hypothesis
 * where Chrome/Edge recognized "Apolonia" (or an accepted phonetic wake variant) over a noisy top-1 miss.
 */
function pickBestRecognitionAlternative(result: SpeechRecognitionResultLike): string {
  const first = result[0]?.transcript?.trim() || '';
  if (!result || result.length <= 1) return first;

  let bestWakeOnly: string | null = null;
  for (let j = 0; j < result.length; j++) {
    const candidate = result[j]?.transcript?.trim() || '';
    if (!candidate) continue;
    if (detectWakeWordCommand(candidate)) {
      return candidate;
    }
    if (hasApoloniaMention(candidate)) {
      if (extractApoloniaCommandPayload(candidate)) {
        return candidate;
      }
      if (!bestWakeOnly) {
        bestWakeOnly = candidate;
      }
    }
  }
  return bestWakeOnly || first;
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

function isIOSWebKit(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1)
  );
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
  const [needsGestureResume, setNeedsGestureResume] = useState(false);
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
  const recognitionActiveRef = useRef(false);
  const recognitionStartedOnceRef = useRef(false);
  const consecutiveRestartFailsRef = useRef(0);
  const lastGestureResumeAtRef = useRef(0);
  const micRunningRef = useRef(false);
  const isArmedRef = useRef(false);
  const standbyWakeUntilRef = useRef<number>(0);
  const restartTimerRef = useRef<number | null>(null);
  const speakWatchdogRef = useRef<number | null>(null);
  const startRecognitionRef = useRef<() => void>(() => {});
  const isIOSRef = useRef<boolean>(isIOSWebKit());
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
  const navBridgeRef = useRef<NavigationVoiceBridge | null>(null);
  const consultBridgeRef = useRef<ConsultationVoiceBridge | null>(null);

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

  const schedulePendingDraft = useCallback(
    (draft: VoicePendingDraft) => {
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
    },
    [appendLog]
  );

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
    // On iOS / iPadOS WebKit, opening a parallel getUserMedia stream conflicts with
    // webkitSpeechRecognition on the exclusive AVAudioSession and causes iPhone to drop the mic.
    if (isIOSRef.current) {
      return;
    }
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
    recognitionActiveRef.current = false;
    consecutiveRestartFailsRef.current = 0;
    isArmedRef.current = false;
    standbyWakeUntilRef.current = 0;
    clearRestartTimer();
    clearFastExecTimer();
    clearPendingDraft();
    if (speakWatchdogRef.current !== null) {
      window.clearTimeout(speakWatchdogRef.current);
      speakWatchdogRef.current = null;
    }
    executedIndicesRef.current.clear();
    stopAudioMeter();
    setInterimTranscript('');
    setInterimHasApolonia(false);
    setIsSpeaking(false);
    isSpeakingRef.current = false;
    setNeedsGestureResume(false);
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
        if (speakWatchdogRef.current !== null) {
          window.clearTimeout(speakWatchdogRef.current);
          speakWatchdogRef.current = null;
        }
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
        const estimatedMs = Math.min(5500, Math.max(2000, clean.length * 75));
        echoCooldownUntilRef.current = Date.now() + estimatedMs;

        let finished = false;
        const finishSpeak = () => {
          if (finished) return;
          finished = true;
          if (speakWatchdogRef.current !== null) {
            window.clearTimeout(speakWatchdogRef.current);
            speakWatchdogRef.current = null;
          }
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          echoCooldownUntilRef.current = Date.now() + 220;
          // On iOS WebKit, speechSynthesis often stops SpeechRecognition via AVAudioSession switch.
          // Attempt a clean restart once speech finishes.
          if (isIOSRef.current && micRunningRef.current && !recognitionActiveRef.current) {
            clearRestartTimer();
            restartTimerRef.current = window.setTimeout(() => {
              if (micRunningRef.current && !recognitionActiveRef.current && !isSpeakingRef.current) {
                startRecognitionRef.current();
              }
            }, 260);
          }
        };
        utterance.onend = finishSpeak;
        utterance.onerror = finishSpeak;
        // Watchdog in case iOS WebKit omits utterance.onend so recognition never stays muted forever
        speakWatchdogRef.current = window.setTimeout(finishSpeak, estimatedMs + 600);
        window.speechSynthesis.speak(utterance);
      } catch {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      }
    },
    [appendLog, clearRestartTimer]
  );

  // Sync active scope indicator whenever module bridges mount/unmount
  const syncScope = useCallback(() => {
    if (odontoBridgeRef.current) {
      setActiveScope('odontograma');
    } else if (cameraBridgeRef.current) {
      setActiveScope('camara');
    } else if (consultBridgeRef.current?.isConsultaOpen()) {
      setActiveScope('consulta');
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
          if (
            pendingDraftRef.current &&
            (pendingDraftRef.current.stage === 'awaiting_tooth' ||
              pendingDraftRef.current.stage === 'awaiting_tool' ||
              pendingDraftRef.current.stage === 'awaiting_surface' ||
              pendingDraftRef.current.stage === 'awaiting_note')
          ) {
            clearPendingDraft();
          }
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

  const registerNavigationBridge = useCallback((bridge: NavigationVoiceBridge) => {
    navBridgeRef.current = bridge;
    return () => {
      if (navBridgeRef.current === bridge) {
        navBridgeRef.current = null;
      }
    };
  }, []);

  const registerConsultationBridge = useCallback(
    (bridge: ConsultationVoiceBridge) => {
      consultBridgeRef.current = bridge;
      syncScope();
      return () => {
        if (consultBridgeRef.current === bridge) {
          consultBridgeRef.current = null;
          syncScope();
        }
      };
    },
    [syncScope]
  );

  // Execute patient search / select / expediente / consultation / consultation-step voice commands
  const executeSystemVoiceAction = useCallback(
    (action: SystemVoiceAction): boolean => {
      const isEs = langRef.current === 'es';
      const nav = navBridgeRef.current;
      const consult = consultBridgeRef.current;

      if (!nav) return false;

      const allPatients = nav.getAllPatients();
      const visiblePatients = nav.getVisiblePatients();
      const activeSearch = nav.getSearchQuery().trim();

      // Ensure voice selection sees the filtered result immediately, even if server search is still returning
      const effectiveVisible = (() => {
        if (!activeSearch) return visiblePatients;
        const localMatches = matchPatientsByVoice(activeSearch, allPatients);
        if (visiblePatients.length > 0 && visiblePatients.length < allPatients.length) {
          return visiblePatients;
        }
        return localMatches.length > 0 ? localMatches : visiblePatients;
      })();

      switch (action.type) {
        case 'SCROLL_DOWN': {
          const stepPx = Math.max(320, Math.round(window.innerHeight * 0.72));
          window.scrollBy({ top: stepPx, behavior: 'smooth' });
          speakConfirmation(isEs ? 'Bajando.' : 'Scrolling down.');
          return true;
        }

        case 'SCROLL_UP': {
          const stepPx = Math.max(320, Math.round(window.innerHeight * 0.72));
          window.scrollBy({ top: -stepPx, behavior: 'smooth' });
          speakConfirmation(isEs ? 'Subiendo.' : 'Scrolling up.');
          return true;
        }

        case 'SCROLL_BOTTOM': {
          const maxBottom = Math.max(
            document.documentElement.scrollHeight,
            document.body.scrollHeight
          );
          window.scrollTo({ top: maxBottom, behavior: 'smooth' });
          speakConfirmation(isEs ? 'Hasta abajo.' : 'Scrolled to bottom.');
          return true;
        }

        case 'SCROLL_TOP': {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          speakConfirmation(isEs ? 'Inicio del scroll.' : 'Back to top.');
          return true;
        }

        case 'GO_HOME': {
          if (consult?.isConsultaOpen()) {
            consult.openExpedienteView();
          }
          nav.onGoHome();
          speakConfirmation(
            isEs ? 'Regresando a la página de inicio.' : 'Returning to the Home page.'
          );
          return true;
        }

        case 'SEARCH_PATIENT': {
          if (!action.query) {
            if (consult?.isConsultaOpen()) {
              consult.openExpedienteView();
            }
            nav.onOpenExpedienteSection();
            schedulePendingDraft({
              stage: 'awaiting_patient_search',
              accumulatedPayload: '',
              timeoutMs: VOICE_STAGE_TIMEOUT_COMMAND_MS,
              commitOnTimeout: false,
            });
            speakConfirmation(
              isEs ? '¿Qué paciente deseas buscar?' : 'Which patient would you like to search?'
            );
            return true;
          }
          if (consult?.isConsultaOpen()) {
            consult.openExpedienteView();
          }
          nav.onSearchPatient(action.query);
          const matches = matchPatientsByVoice(action.query, allPatients);
          if (matches.length === 0) {
            speakConfirmation(
              isEs
                ? `No encontré pacientes con ${action.query}.`
                : `No patients found matching ${action.query}.`
            );
          } else if (matches.length === 1) {
            const p = matches[0];
            speakConfirmation(
              isEs
                ? `Encontré a ${p.nombre} ${p.apellidos}. Di Apolonia seleccionar paciente para abrir su expediente.`
                : `Found ${p.nombre} ${p.apellidos}. Say Apolonia select patient to open the chart.`
            );
          } else {
            const names = matches
              .slice(0, 3)
              .map((p) => `${p.nombre} ${p.apellidos}`)
              .join(', ');
            speakConfirmation(
              isEs
                ? `Encontré ${matches.length} pacientes: ${names}. Di Apolonia seleccionar paciente y el nombre.`
                : `Found ${matches.length} patients: ${names}. Say Apolonia select patient and the name.`
            );
          }
          return true;
        }

        case 'SELECT_PATIENT': {
          const targetPool = effectiveVisible.length > 0 ? effectiveVisible : allPatients;

          if (action.selectFirst || action.selectIndex !== undefined) {
            const idx = action.selectIndex ?? 0;
            const picked = targetPool[idx] || allPatients[idx];
            if (!picked) {
              speakConfirmation(
                isEs ? 'No encontré un paciente en esa posición.' : 'No patient found at that position.'
              );
              return true;
            }
            if (consult?.isConsultaOpen()) {
              consult.openExpedienteView();
            }
            nav.onSelectPatient(picked.id, false);
            speakConfirmation(
              isEs
                ? `Expediente de ${picked.nombre} ${picked.apellidos} abierto.`
                : `Opened chart for ${picked.nombre} ${picked.apellidos}.`
            );
            return true;
          }

          if (!action.query) {
            if (effectiveVisible.length === 1) {
              const only = effectiveVisible[0];
              if (consult?.isConsultaOpen()) {
                consult.openExpedienteView();
              }
              nav.onSelectPatient(only.id, false);
              speakConfirmation(
                isEs
                  ? `Expediente de ${only.nombre} ${only.apellidos} abierto.`
                  : `Opened chart for ${only.nombre} ${only.apellidos}.`
              );
              return true;
            }
            nav.onOpenExpedienteSection();
            schedulePendingDraft({
              stage: 'awaiting_patient_select',
              accumulatedPayload: '',
              timeoutMs: VOICE_STAGE_TIMEOUT_COMMAND_MS,
              commitOnTimeout: false,
            });
            if (activeSearch && effectiveVisible.length > 1) {
              const names = effectiveVisible
                .slice(0, 3)
                .map((p) => `${p.nombre} ${p.apellidos}`)
                .join(', ');
              speakConfirmation(
                isEs
                  ? `Hay ${effectiveVisible.length} coincidencias: ${names}. Di el nombre o di primero.`
                  : `There are ${effectiveVisible.length} matches: ${names}. Say the name or say first.`
              );
            } else {
              speakConfirmation(
                isEs ? '¿Qué paciente deseas seleccionar?' : 'Which patient would you like to select?'
              );
            }
            return true;
          }

          let matches = matchPatientsByVoice(action.query, targetPool);
          if (matches.length === 0 && targetPool !== allPatients) {
            matches = matchPatientsByVoice(action.query, allPatients);
          }

          if (matches.length === 0) {
            speakConfirmation(
              isEs
                ? `No encontré al paciente ${action.query}.`
                : `Could not find patient ${action.query}.`
            );
            return true;
          }

          const chosen = matches[0];
          if (consult?.isConsultaOpen()) {
            consult.openExpedienteView();
          }
          nav.onSelectPatient(chosen.id, false);
          speakConfirmation(
            isEs
              ? `Expediente de ${chosen.nombre} ${chosen.apellidos} abierto.`
              : `Opened chart for ${chosen.nombre} ${chosen.apellidos}.`
          );
          return true;
        }

        case 'OPEN_EXPEDIENTE': {
          if (action.query) {
            const matches = matchPatientsByVoice(action.query, allPatients);
            if (matches.length === 0) {
              nav.onSearchPatient(action.query);
              speakConfirmation(
                isEs
                  ? `No encontré expediente para ${action.query}.`
                  : `No chart found for ${action.query}.`
              );
              return true;
            }
            const chosen = matches[0];
            if (consult?.isConsultaOpen()) {
              consult.openExpedienteView();
            }
            nav.onSelectPatient(chosen.id, false);
            speakConfirmation(
              isEs
                ? `Expediente de ${chosen.nombre} ${chosen.apellidos} abierto.`
                : `Opened chart for ${chosen.nombre} ${chosen.apellidos}.`
            );
            return true;
          }

          if (consult?.isConsultaOpen()) {
            consult.openExpedienteView();
          }
          nav.onOpenExpedienteSection();
          const selectedId = nav.getSelectedPatientId();
          if (!selectedId && effectiveVisible.length === 1) {
            const only = effectiveVisible[0];
            nav.onSelectPatient(only.id, false);
            speakConfirmation(
              isEs
                ? `Expediente de ${only.nombre} ${only.apellidos} abierto.`
                : `Opened chart for ${only.nombre} ${only.apellidos}.`
            );
          } else {
            speakConfirmation(isEs ? 'Expediente abierto.' : 'Patient record opened.');
          }
          return true;
        }

        case 'RETURN_TO_EXPEDIENTE': {
          if (consult?.isConsultaOpen()) {
            consult.openExpedienteView();
            speakConfirmation(
              isEs ? 'Regresando al expediente del paciente.' : 'Returning to the patient record.'
            );
            return true;
          }
          nav.onOpenExpedienteSection();
          const selectedId = nav.getSelectedPatientId();
          const currentPatient = selectedId
            ? allPatients.find((p) => p.id === selectedId) || visiblePatients.find((p) => p.id === selectedId)
            : null;
          if (currentPatient) {
            speakConfirmation(
              isEs
                ? `Regresando al expediente de ${currentPatient.nombre} ${currentPatient.apellidos}.`
                : `Returning to ${currentPatient.nombre} ${currentPatient.apellidos}'s record.`
            );
          } else if (effectiveVisible.length === 1) {
            const only = effectiveVisible[0];
            nav.onSelectPatient(only.id, false);
            speakConfirmation(
              isEs
                ? `Expediente de ${only.nombre} ${only.apellidos} abierto.`
                : `Opened chart for ${only.nombre} ${only.apellidos}.`
            );
          } else {
            speakConfirmation(isEs ? 'Regresando a expedientes.' : 'Returning to patient records.');
          }
          return true;
        }

        case 'CLOSE_EXPEDIENTE': {
          if (consult?.isConsultaOpen()) {
            consult.openExpedienteView();
          }
          nav.onCloseExpediente();
          speakConfirmation(isEs ? 'Expediente cerrado.' : 'Patient record closed.');
          return true;
        }

        case 'OPEN_CONSULTA': {
          if (action.query) {
            const matches = matchPatientsByVoice(action.query, allPatients);
            if (matches.length === 0) {
              speakConfirmation(
                isEs
                  ? `No encontré al paciente ${action.query} para abrir consulta.`
                  : `Could not find patient ${action.query} to open consultation.`
              );
              return true;
            }
            const chosen = matches[0];
            nav.onSelectPatient(chosen.id, true, action.step);
            speakConfirmation(
              isEs
                ? `Abriendo consulta de ${chosen.nombre} ${chosen.apellidos}.`
                : `Opening consultation for ${chosen.nombre} ${chosen.apellidos}.`
            );
            return true;
          }

          const selectedId = nav.getSelectedPatientId();
          if (selectedId && consult) {
            nav.onOpenExpedienteSection();
            consult.openConsultaView(action.step);
            speakConfirmation(isEs ? 'Consulta abierta.' : 'Consultation opened.');
            return true;
          }
          if (selectedId) {
            nav.onSelectPatient(selectedId, true, action.step);
            speakConfirmation(isEs ? 'Consulta abierta.' : 'Consultation opened.');
            return true;
          }
          if (effectiveVisible.length === 1) {
            const only = effectiveVisible[0];
            nav.onSelectPatient(only.id, true, action.step);
            speakConfirmation(
              isEs
                ? `Abriendo consulta de ${only.nombre} ${only.apellidos}.`
                : `Opening consultation for ${only.nombre} ${only.apellidos}.`
            );
            return true;
          }

          nav.onOpenExpedienteSection();
          schedulePendingDraft({
            stage: 'awaiting_patient_consulta',
            accumulatedPayload: '',
            timeoutMs: VOICE_STAGE_TIMEOUT_COMMAND_MS,
            commitOnTimeout: false,
          });
          speakConfirmation(
            isEs
              ? '¿A qué paciente deseas abrirle consulta?'
              : 'Which patient would you like to open consultation for?'
          );
          return true;
        }

        case 'CLOSE_CONSULTA': {
          if (consult?.isConsultaOpen()) {
            consult.openExpedienteView();
            speakConfirmation(
              isEs
                ? 'Consulta cerrada. Regresando al expediente del paciente.'
                : 'Consultation closed. Returning to patient record.'
            );
          } else {
            speakConfirmation(
              isEs ? 'No hay una consulta abierta.' : 'There is no active consultation open.'
            );
          }
          return true;
        }

        case 'GO_TO_CONSULTA_STEP': {
          const stepInfo = CONSULTA_STEP_NAMES[action.step];
          const label = stepInfo ? (isEs ? stepInfo.es : stepInfo.en) : `Paso ${action.step}`;
          const selectedId = nav.getSelectedPatientId();

          if (consult) {
            nav.onOpenExpedienteSection();
            if (!consult.isConsultaOpen()) {
              consult.openConsultaView(action.step);
            } else {
              consult.goToStep(action.step);
            }
            speakConfirmation(label);
            return true;
          }

          if (selectedId) {
            nav.onSelectPatient(selectedId, true, action.step);
            speakConfirmation(label);
            return true;
          }

          nav.onOpenExpedienteSection();
          speakConfirmation(
            isEs
              ? 'Primero selecciona un paciente para abrir ese paso de la consulta.'
              : 'Select a patient first to open that consultation step.'
          );
          return true;
        }

        case 'NEXT_CONSULTA_STEP': {
          if (!consult || !consult.isConsultaOpen()) {
            speakConfirmation(
              isEs ? 'Primero abre una consulta.' : 'Open a consultation first.'
            );
            return true;
          }
          const nextStep = Math.min(8, consult.getCurrentStep() + 1);
          consult.goToStep(nextStep);
          const info = CONSULTA_STEP_NAMES[nextStep];
          speakConfirmation(info ? (isEs ? info.es : info.en) : `Paso ${nextStep}`);
          return true;
        }

        case 'PREV_CONSULTA_STEP': {
          if (!consult || !consult.isConsultaOpen()) {
            speakConfirmation(
              isEs ? 'Primero abre una consulta.' : 'Open a consultation first.'
            );
            return true;
          }
          const prevStep = Math.max(1, consult.getCurrentStep() - 1);
          consult.goToStep(prevStep);
          const info = CONSULTA_STEP_NAMES[prevStep];
          speakConfirmation(info ? (isEs ? info.es : info.en) : `Paso ${prevStep}`);
          return true;
        }
      }
    },
    [schedulePendingDraft, speakConfirmation]
  );

  const processRecognizedTranscript = useCallback(
    (transcript: string, isFinalSource: boolean, fromTypedInput = false): boolean => {
      const trimmed = transcript.trim();
      if (!trimmed) return false;

      const odontoBridge = odontoBridgeRef.current;
      const cameraBridge = cameraBridgeRef.current;
      const activeDraft = pendingDraftRef.current;

      // 0. Handle Standby mode (supports both "Apolonia activar" in one breath AND "Apolonia" -> pause -> "activar")
      if (!isArmedRef.current && !fromTypedInput) {
        const directWake = detectWakeWordCommand(trimmed);
        const pausedWake =
          !directWake && standbyWakeUntilRef.current > Date.now()
            ? detectWakeWordCommand(`Apolonia ${trimmed}`)
            : null;
        const wake = directWake || pausedWake;

        if (wake?.kind === 'ACTIVATE') {
          standbyWakeUntilRef.current = 0;
          clearPendingDraft();
          isArmedRef.current = true;
          setVoiceStatus('active');
          const displayText = pausedWake ? `Apolonia ${trimmed}` : normalizeWakeWordForDisplay(trimmed);
          setLastFinalTranscript(displayText);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          appendLog('user', displayText);
          odontoBridge?.onActivationChange?.(true, true);

          if (wake.remainder) {
            // Route trailing command after "Apolonia activar ..." cleanly
            const handled = processRecognizedTranscript(`Apolonia ${wake.remainder}`, isFinalSource, false);
            if (!handled) {
              speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
            }
          } else {
            speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
          }
          return true;
        }

        // Allow "Apolonia activa cámara" to wake Apolonia from standby
        if (cameraBridge) {
          const camCandidate =
            standbyWakeUntilRef.current > Date.now() && !hasApoloniaMention(trimmed)
              ? `Apolonia ${trimmed}`
              : trimmed;
          const camAction = parseCameraVoiceCommand(camCandidate, cameraBridge.isCameraOpen(), true);
          if (camAction?.type === 'ACTIVATE_CAMERA') {
            standbyWakeUntilRef.current = 0;
            clearPendingDraft();
            isArmedRef.current = true;
            setVoiceStatus('active');
            setLastFinalTranscript(camCandidate);
            setInterimTranscript('');
            setInterimHasApolonia(false);
            appendLog('user', camCandidate);
            cameraBridge.onCameraCommand(camAction, camCandidate);
            return true;
          }
        }

        // If user ONLY said "Apolonia" in Standby, remember for 4 seconds so pausing before "activar" still works!
        if (isFinalSource && hasApoloniaMention(trimmed) && !extractApoloniaCommandPayload(trimmed)) {
          standbyWakeUntilRef.current = Date.now() + 4000;
        }
        return false;
      }

      // 1. Explicit cancel of any active waiting stage ("cancelar", "Apolonia cancelar", "olvídalo")
      if (activeDraft && isCancelDraftCommand(trimmed)) {
        clearPendingDraft();
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', trimmed);
        return true;
      }

      // 2. Follow-up answer for patient search / select / consulta waiting stages (with or without repeating "Apolonia")
      if (
        activeDraft &&
        (activeDraft.stage === 'awaiting_patient_search' ||
          activeDraft.stage === 'awaiting_patient_select' ||
          activeDraft.stage === 'awaiting_patient_consulta')
      ) {
        const explicitSysOverride = hasApoloniaMention(trimmed)
          ? parseSystemVoiceCommand(trimmed, {
              requireWakePrefix: true,
              isConsultaOpen: Boolean(consultBridgeRef.current?.isConsultaOpen()),
            })
          : null;

        if (!explicitSysOverride) {
          const answerText = hasApoloniaMention(trimmed)
            ? (extractApoloniaCommandPayload(trimmed) || '').trim()
            : trimmed;
          if (!answerText) return false;
          // Wait for final so full surname isn't cut short on interim
          if (!isFinalSource) return false;
          clearPendingDraft();
          setLastFinalTranscript(trimmed);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          appendLog('user', trimmed);

          if (activeDraft.stage === 'awaiting_patient_search') {
            return executeSystemVoiceAction({ type: 'SEARCH_PATIENT', query: answerText });
          }
          if (activeDraft.stage === 'awaiting_patient_select') {
            const ordIdx = extractVoiceSelectionIndex(answerText);
            if (ordIdx !== null) {
              return executeSystemVoiceAction({
                type: 'SELECT_PATIENT',
                query: '',
                selectFirst: ordIdx === 0 ? true : undefined,
                selectIndex: ordIdx,
              });
            }
            return executeSystemVoiceAction({ type: 'SELECT_PATIENT', query: answerText });
          }
          return executeSystemVoiceAction({ type: 'OPEN_CONSULTA', query: answerText });
        }
      }

      // 3. UNIVERSAL "Apolonia" PAUSE-WAIT WINDOW:
      //    If the dentist says ONLY "Apolonia" and pauses, open a 6-second `awaiting_command` window
      //    on ANY screen so the next spoken fragment executes without needing to repeat "Apolonia"!
      const mentionsApolonia = hasApoloniaMention(trimmed);
      const rawPayload = extractApoloniaCommandPayload(trimmed);

      if (!fromTypedInput && mentionsApolonia && !rawPayload) {
        if (!isFinalSource) {
          return false;
        }
        schedulePendingDraft({
          stage: 'awaiting_command',
          accumulatedPayload: '',
          timeoutMs: VOICE_STAGE_TIMEOUT_COMMAND_MS,
          commitOnTimeout: false,
        });
        setInterimTranscript('');
        setInterimHasApolonia(false);
        return true;
      }

      // If `awaiting_command` (or empty `awaiting_tooth`) is open and user speaks the follow-up fragment
      // without repeating "Apolonia", synthesize `Apolonia <fragment>` so ALL commands work seamlessly!
      const continuingAfterBareApolonia =
        !fromTypedInput &&
        !mentionsApolonia &&
        activeDraft !== null &&
        (activeDraft.stage === 'awaiting_command' ||
          (activeDraft.stage === 'awaiting_tooth' && !activeDraft.accumulatedPayload));

      const effectiveText = continuingAfterBareApolonia
        ? `Apolonia ${trimmed}`
        : hasApoloniaMention(trimmed)
          ? normalizeWakeWordForDisplay(trimmed)
          : trimmed;

      // 4. Help command ("Apolonia ayuda" / "Apolonia comandos") — works from anywhere!
      if (
        isHelpVoiceCommand(effectiveText) ||
        (fromTypedInput && /^(?:ayuda|comandos|help|commands)$/i.test(stripAccents(trimmed)))
      ) {
        clearPendingDraft();
        setLastFinalTranscript(effectiveText);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', effectiveText);
        setPanelTab('guide');
        setPanelOpen(true);
        speakConfirmation(
          langRef.current === 'es'
            ? 'Aquí tienes la guía de comandos de voz de Apolonia.'
            : 'Here is the Apolonia voice command guide.'
        );
        return true;
      }

      // 5. Camera commands (when Step 2 Fotos Clínicas is active)
      if (cameraBridge) {
        const camAction = parseCameraVoiceCommand(
          effectiveText,
          cameraBridge.isCameraOpen(),
          !fromTypedInput
        );
        if (camAction) {
          clearPendingDraft();
          setLastFinalTranscript(effectiveText);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          appendLog('user', effectiveText);
          cameraBridge.onCameraCommand(camAction, effectiveText);
          return true;
        }
      }

      // 6. Global Wake / Sleep ("Apolonia activar" / "Apolonia desactivar")
      const effectiveWake = detectWakeWordCommand(effectiveText);
      if (effectiveWake?.kind === 'DEACTIVATE') {
        clearPendingDraft();
        isArmedRef.current = false;
        setVoiceStatus(micRunningRef.current ? 'standby' : 'off');
        setLastFinalTranscript(effectiveText);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', effectiveText);
        odontoBridge?.onActivationChange?.(false, !fromTypedInput);
        speakConfirmation(langRef.current === 'es' ? 'Apolonia desactivada' : 'Apolonia deactivated');
        return true;
      }

      if (effectiveWake?.kind === 'ACTIVATE') {
        if (fromTypedInput && !isArmedRef.current) {
          isArmedRef.current = true;
          if (micRunningRef.current) setVoiceStatus('active');
        }
        if (effectiveWake.remainder) {
          return processRecognizedTranscript(`Apolonia ${effectiveWake.remainder}`, isFinalSource, fromTypedInput);
        }
        if (fromTypedInput) {
          appendLog('user', effectiveText);
          speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
          return true;
        }
        return false;
      }

      // 7. System Navigation, Patient Search/Select, Expediente, Consultation & 8 Consultation Steps
      const sysAction = parseSystemVoiceCommand(effectiveText, {
        requireWakePrefix: !fromTypedInput,
        isConsultaOpen: Boolean(consultBridgeRef.current?.isConsultaOpen()),
      });
      if (sysAction) {
        // On interim, do not open awaiting_patient_* before final speech arrives
        if (
          !isFinalSource &&
          (sysAction.type === 'SEARCH_PATIENT' || sysAction.type === 'SELECT_PATIENT') &&
          !sysAction.query &&
          !(
            sysAction.type === 'SELECT_PATIENT' &&
            (sysAction.selectFirst || sysAction.selectIndex !== undefined)
          )
        ) {
          return false;
        }
        clearPendingDraft();
        setLastFinalTranscript(effectiveText);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', effectiveText);
        return executeSystemVoiceAction(sysAction);
      }

      // 8. Odontograma staged dictation (when OdontogramaEditor is active)
      if (odontoBridge) {
        if (fromTypedInput) {
          clearPendingDraft();
          setLastFinalTranscript(trimmed);
          appendLog('user', trimmed);
          odontoBridge.onExecutePayload(trimmed);
          return true;
        }

        // Convert `awaiting_command` draft seamlessly into `awaiting_tooth` for odontogram evaluator
        const odontoDraft =
          activeDraft &&
          (activeDraft.stage === 'awaiting_tooth' ||
            activeDraft.stage === 'awaiting_tool' ||
            activeDraft.stage === 'awaiting_surface' ||
            activeDraft.stage === 'awaiting_note')
            ? activeDraft
            : null;

        const resolution = evaluateStagedVoiceTranscript(
          effectiveText,
          odontoDraft,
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
        const display = hasApoloniaMention(effectiveText) ? effectiveText : `Apolonia ${resolution.payload}`;
        setLastFinalTranscript(display);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        appendLog('user', display);
        odontoBridge.onExecutePayload(resolution.payload);
        return true;
      }

      // 9. Unrecognized manual typed command feedback
      if (fromTypedInput) {
        appendLog('user', trimmed);
        speakConfirmation(
          langRef.current === 'es'
            ? 'No reconocí ese comando. Di "Apolonia ayuda" o revisa la Guía de Comandos.'
            : 'Command not recognized. Say "Apolonia help" or check the Command Guide.'
        );
        return true;
      }

      return false;
    },
    [appendLog, clearPendingDraft, executeSystemVoiceAction, schedulePendingDraft, speakConfirmation]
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
      recognitionActiveRef.current = false;
    }

    const rec = new recognitionCtor();
    rec.lang = langRef.current === 'es' ? 'es-MX' : 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      recognitionActiveRef.current = true;
      recognitionStartedOnceRef.current = true;
      consecutiveRestartFailsRef.current = 0;
      setNeedsGestureResume(false);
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
        const transcript = pickBestRecognitionAlternative(result);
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

        const continuingBareApolonia =
          isArmedRef.current &&
          !hasApoloniaMention(interim) &&
          activeDraft !== null &&
          (activeDraft.stage === 'awaiting_command' ||
            (activeDraft.stage === 'awaiting_tooth' && !activeDraft.accumulatedPayload));

        const standbyContinuing =
          !isArmedRef.current &&
          standbyWakeUntilRef.current > Date.now() &&
          !hasApoloniaMention(interim);

        const effectiveInterim =
          continuingBareApolonia || standbyContinuing ? `Apolonia ${interim}` : interim;

        const mentionsApolonia =
          hasApoloniaMention(interim) ||
          Boolean(detectWakeWordCommand(effectiveInterim)) ||
          (isArmedRef.current && Boolean(activeDraft));

        setInterimTranscript(interim);
        setInterimHasApolonia(mentionsApolonia);

        // Keep active waiting timeout alive while user is actively speaking a relevant next word
        if (isArmedRef.current && activeDraft) {
          if (
            activeDraft.stage === 'awaiting_command' ||
            activeDraft.stage === 'awaiting_patient_search' ||
            activeDraft.stage === 'awaiting_patient_select' ||
            activeDraft.stage === 'awaiting_patient_consulta'
          ) {
            schedulePendingDraft(activeDraft);
          } else if (odontoBridge) {
            const previewRes = evaluateStagedVoiceTranscript(
              effectiveInterim,
              activeDraft,
              odontoBridge.getActiveTool()
            );
            if (previewRes.kind === 'BUFFER' || previewRes.kind === 'EXECUTE') {
              schedulePendingDraft(activeDraft);
            }
          }
        }

        clearFastExecTimer();
        if (mentionsApolonia) {
          let delayMs: number | null = null;

          if (activeDraft && isCancelDraftCommand(interim)) {
            delayMs = 500;
          } else if (isHelpVoiceCommand(effectiveInterim)) {
            delayMs = 500;
          } else if (cameraBridge) {
            const camDelay = getCameraFastExecDelayMs(effectiveInterim, cameraBridge.isCameraOpen());
            if (camDelay !== null) delayMs = camDelay;
          }

          if (delayMs === null && isArmedRef.current) {
            const sysDelay = getSystemFastExecDelayMs(
              effectiveInterim,
              Boolean(consultBridgeRef.current?.isConsultaOpen())
            );
            if (sysDelay !== null) delayMs = sysDelay;
          }

          if (delayMs === null && odontoBridge) {
            const odontoDraft =
              activeDraft &&
              (activeDraft.stage === 'awaiting_tooth' ||
                activeDraft.stage === 'awaiting_tool' ||
                activeDraft.stage === 'awaiting_surface' ||
                activeDraft.stage === 'awaiting_note')
                ? activeDraft
                : null;
            delayMs = getStagedFastExecDelayMs(
              effectiveInterim,
              odontoDraft,
              odontoBridge.getActiveTool(),
              isArmedRef.current
            );
          }

          if (delayMs === null) {
            const wake = detectWakeWordCommand(effectiveInterim);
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
        // On iOS WebKit, background restarts after TTS or modal transitions can transiently emit
        // not-allowed/service-not-allowed even when permission was already granted; keep the agent
        // armed and re-attach seamlessly on the next user tap instead of shutting down the mic.
        if (isIOSRef.current && recognitionStartedOnceRef.current && micRunningRef.current) {
          recognitionActiveRef.current = false;
          consecutiveRestartFailsRef.current += 1;
          setNeedsGestureResume(true);
          return;
        }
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
        if (isIOSRef.current && recognitionStartedOnceRef.current && micRunningRef.current) {
          recognitionActiveRef.current = false;
          consecutiveRestartFailsRef.current += 1;
          setNeedsGestureResume(true);
          return;
        }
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
      const wasActive = recognitionActiveRef.current;
      recognitionActiveRef.current = false;
      recognitionRef.current = null;
      if (micRunningRef.current) {
        if (isIOSRef.current) {
          if (isSpeakingRef.current) {
            // Wait for speakConfirmation's finishSpeak handler to restart cleanly
            return;
          }
          if (!wasActive) {
            consecutiveRestartFailsRef.current += 1;
          }
          if (consecutiveRestartFailsRef.current >= 2) {
            setNeedsGestureResume(true);
            return;
          }
        }
        restartTimerRef.current = window.setTimeout(() => {
          if (micRunningRef.current && !recognitionActiveRef.current) {
            startRecognitionInstance();
          }
        }, isIOSRef.current ? 420 : 260);
      } else {
        setVoiceStatus('off');
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      recognitionActiveRef.current = false;
      recognitionRef.current = null;
      if (isIOSRef.current) {
        consecutiveRestartFailsRef.current += 1;
        if (consecutiveRestartFailsRef.current >= 2) {
          setNeedsGestureResume(true);
          return;
        }
      }
      restartTimerRef.current = window.setTimeout(() => {
        if (micRunningRef.current && !recognitionActiveRef.current) {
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

  useEffect(() => {
    startRecognitionRef.current = startRecognitionInstance;
  }, [startRecognitionInstance]);

  const resumeMicFromGesture = useCallback(() => {
    if (!supported || !enabled || !micRunningRef.current) return;
    if (recognitionActiveRef.current) {
      setNeedsGestureResume(false);
      return;
    }
    consecutiveRestartFailsRef.current = 0;
    setNeedsGestureResume(false);
    // Cancel any stalled iOS speechSynthesis so AVAudioSession immediately returns to recording
    if (isIOSRef.current && isSpeakingRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }
    startRecognitionInstance();
  }, [supported, enabled, startRecognitionInstance]);

  // On iOS WebKit (especially iPhone Chrome/Safari), SpeechRecognition stopped by TTS or
  // full-screen drawer/navigation transitions often requires a fresh user gesture to call rec.start().
  // Automatically re-attach synchronously on the next tap anywhere (except explicit Turn-Off buttons).
  useEffect(() => {
    if (!isIOSRef.current || !enabled || !supported) return;

    const handleUserGesture = (e: Event) => {
      if (!micRunningRef.current || recognitionActiveRef.current || recognitionRef.current) return;
      const now = Date.now();
      if (now - lastGestureResumeAtRef.current < 450) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-voice-turnoff="true"]')) return;
      lastGestureResumeAtRef.current = now;
      consecutiveRestartFailsRef.current = 0;
      setNeedsGestureResume(false);
      if (isSpeakingRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      }
      startRecognitionRef.current();
    };

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        micRunningRef.current &&
        !recognitionActiveRef.current &&
        !recognitionRef.current
      ) {
        consecutiveRestartFailsRef.current = 0;
        startRecognitionRef.current();
      }
    };

    window.addEventListener('touchend', handleUserGesture, { capture: true, passive: true });
    window.addEventListener('click', handleUserGesture, true);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('touchend', handleUserGesture, true);
      window.removeEventListener('click', handleUserGesture, true);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, supported]);

  const activateAgent = useCallback(() => {
    if (!supported || !enabled) return;
    setErrorMessage(null);
    isArmedRef.current = true;
    standbyWakeUntilRef.current = 0;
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
        deactivateToStandby,
        turnOffMic,
        resumeMicFromGesture,
        toggleListening,
        cancelPendingDraft: clearPendingDraft,
        speakConfirmation,
        testVoice,
        processTypedCommand,
        registerOdontogramaBridge,
        registerCameraBridge,
        registerNavigationBridge,
        registerConsultationBridge,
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
