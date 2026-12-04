import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/translations';
import { detectWakeWordCommand } from '../utils/odontogramaVoiceParser';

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

export type VoiceAgentStatus = 'idle' | 'standby' | 'listening' | 'speaking' | 'paused' | 'error';
export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unknown';

const STORAGE_AUTO_START = 'apolonia_odonto_voice_autostart';
const STORAGE_VOICE_TTS = 'apolonia_odonto_voice_tts';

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

interface UseOdontogramaVoiceAgentOptions {
  enabled: boolean;
  lang: Lang;
  onFinalTranscript: (transcript: string) => void;
  onActivationChange?: (active: boolean, viaVoice: boolean) => void;
}

export function useOdontogramaVoiceAgent({
  enabled,
  lang,
  onFinalTranscript,
  onActivationChange,
}: UseOdontogramaVoiceAgentOptions) {
  const isEs = lang === 'es';
  const recognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition || null
      : null;
  const supported = Boolean(recognitionCtor);

  const [status, setStatus] = useState<VoiceAgentStatus>('idle');
  const [permissionState, setPermissionState] = useState<MicPermissionState>('unknown');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastFinalTranscript, setLastFinalTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoStart, setAutoStartState] = useState<boolean>(() => readBoolPref(STORAGE_AUTO_START, true));
  const [voiceFeedback, setVoiceFeedbackState] = useState<boolean>(() => readBoolPref(STORAGE_VOICE_TTS, true));

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const micRunningRef = useRef<boolean>(false);
  const isArmedRef = useRef<boolean>(false);
  const restartTimerRef = useRef<number | null>(null);
  const isSpeakingRef = useRef<boolean>(false);
  const echoCooldownUntilRef = useRef<number>(0);
  const onFinalRef = useRef(onFinalTranscript);
  const onActivationRef = useRef(onActivationChange);
  const voiceFeedbackRef = useRef(voiceFeedback);
  const langRef = useRef(lang);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    onActivationRef.current = onActivationChange;
  }, [onActivationChange]);

  useEffect(() => {
    voiceFeedbackRef.current = voiceFeedback;
  }, [voiceFeedback]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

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

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const turnOffMic = useCallback(
    (nextStatus: VoiceAgentStatus = 'paused') => {
      micRunningRef.current = false;
      isArmedRef.current = false;
      clearRestartTimer();
      setInterimTranscript('');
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
      setStatus(nextStatus);
    },
    [clearRestartTimer]
  );

  const speakConfirmation = useCallback((text: string) => {
    if (!voiceFeedbackRef.current) return;
    if (!text.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = langRef.current === 'es' ? 'es-MX' : 'en-US';
      utterance.rate = 1.08;
      utterance.pitch = 1.0;
      utterance.volume = 0.9;
      isSpeakingRef.current = true;
      echoCooldownUntilRef.current = Date.now() + 2500;
      setStatus((prev) => (prev === 'listening' ? 'speaking' : prev));

      const finishSpeak = () => {
        isSpeakingRef.current = false;
        echoCooldownUntilRef.current = Date.now() + 350;
        setStatus((prev) => {
          if (prev === 'error' || prev === 'paused' || prev === 'idle') return prev;
          if (!micRunningRef.current) return 'paused';
          return isArmedRef.current ? 'listening' : 'standby';
        });
      };
      utterance.onend = finishSpeak;
      utterance.onerror = finishSpeak;
      window.speechSynthesis.speak(utterance);
    } catch {
      isSpeakingRef.current = false;
    }
  }, []);

  const startRecognitionInstance = useCallback(() => {
    if (!recognitionCtor || !micRunningRef.current) return;
    clearRestartTimer();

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
      if (isArmedRef.current) {
        setStatus(isSpeakingRef.current ? 'speaking' : 'listening');
      } else {
        setStatus('standby');
      }
    };

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      if (isSpeakingRef.current || Date.now() < echoCooldownUntilRef.current) {
        return;
      }
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript?.trim() || '';
        if (!transcript) continue;

        if (result.isFinal) {
          setInterimTranscript('');
          const wake = detectWakeWordCommand(transcript);

          if (!isArmedRef.current) {
            // In Standby mode: ONLY respond to "Apolonia activar"
            if (wake?.kind === 'ACTIVATE') {
              isArmedRef.current = true;
              setLastFinalTranscript(transcript);
              setStatus('listening');
              onActivationRef.current?.(true, true);
              if (wake.remainder) {
                onFinalRef.current(wake.remainder);
              } else {
                speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
              }
            }
            continue;
          }

          // In Active listening mode
          if (wake?.kind === 'DEACTIVATE') {
            isArmedRef.current = false;
            setLastFinalTranscript(transcript);
            setStatus('standby');
            onActivationRef.current?.(false, true);
            speakConfirmation(langRef.current === 'es' ? 'Apolonia desactivada' : 'Apolonia deactivated');
            continue;
          }

          if (wake?.kind === 'ACTIVATE') {
            setLastFinalTranscript(transcript);
            if (wake.remainder) {
              onFinalRef.current(wake.remainder);
            }
            continue;
          }

          setLastFinalTranscript(transcript);
          onFinalRef.current(transcript);
        } else {
          interim = interim ? `${interim} ${transcript}` : transcript;
        }
      }

      if (interim) {
        if (isArmedRef.current || /pol+onia|activar/i.test(interim)) {
          setInterimTranscript(interim);
        }
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const err = event.error;
      if (err === 'no-speech' || err === 'aborted') {
        return;
      }
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setPermissionState('denied');
        setErrorMessage(
          langRef.current === 'es'
            ? 'Permiso de micrófono denegado. Habilítalo en la barra del navegador.'
            : 'Microphone permission denied. Enable it in your browser bar.'
        );
        turnOffMic('error');
        return;
      }
      if (err === 'audio-capture') {
        setErrorMessage(
          langRef.current === 'es'
            ? 'No se detectó ningún micrófono disponible.'
            : 'No microphone was detected.'
        );
        turnOffMic('error');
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
        setStatus((prev) => (prev === 'error' ? 'error' : 'paused'));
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
  }, [recognitionCtor, clearRestartTimer, speakConfirmation, turnOffMic]);

  const activateAgent = useCallback(() => {
    if (!supported || !enabled) return;
    setErrorMessage(null);
    isArmedRef.current = true;
    onActivationRef.current?.(true, false);
    if (micRunningRef.current && recognitionRef.current) {
      setStatus('listening');
      speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
      return;
    }
    micRunningRef.current = true;
    setStatus('listening');
    startRecognitionInstance();
    speakConfirmation(langRef.current === 'es' ? 'Apolonia activada' : 'Apolonia activated');
  }, [supported, enabled, startRecognitionInstance, speakConfirmation]);

  const deactivateToStandby = useCallback(() => {
    if (!supported || !enabled) return;
    isArmedRef.current = false;
    setInterimTranscript('');
    onActivationRef.current?.(false, false);
    if (micRunningRef.current) {
      setStatus('standby');
      speakConfirmation(langRef.current === 'es' ? 'Apolonia desactivada' : 'Apolonia deactivated');
    } else {
      setStatus('paused');
    }
  }, [supported, enabled, speakConfirmation]);

  const toggleListening = useCallback(() => {
    if (isArmedRef.current) {
      deactivateToStandby();
    } else {
      activateAgent();
    }
  }, [activateAgent, deactivateToStandby]);

  // Monitor permission state & auto-enter Standby mode (listening for "Apolonia activar") when odontogram opens
  useEffect(() => {
    if (!supported) return;
    if (!enabled) {
      turnOffMic('idle');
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
            setStatus('standby');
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
      turnOffMic('idle');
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

  // Keyboard shortcut: Alt + V toggles active / standby
  useEffect(() => {
    if (!enabled || !supported) return;
    function onKeyDown(e: KeyboardEvent) {
      if (!e.altKey || e.key.toLowerCase() !== 'v') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
      toggleListening();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, supported, toggleListening]);

  return {
    supported,
    isEs,
    status,
    isListening: status === 'listening' || status === 'speaking',
    isStandby: status === 'standby',
    isMicOpen: status === 'standby' || status === 'listening' || status === 'speaking',
    permissionState,
    interimTranscript,
    lastFinalTranscript,
    errorMessage,
    autoStart,
    setAutoStart,
    voiceFeedback,
    setVoiceFeedback,
    activateAgent,
    deactivateToStandby,
    turnOffMic,
    toggleListening,
    speakConfirmation,
  };
}
