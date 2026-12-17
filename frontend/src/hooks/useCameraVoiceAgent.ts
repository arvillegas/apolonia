import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/translations';
import { hasApoloniaMention } from '../utils/odontogramaVoiceParser';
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
  'andrea',
  'elena',
  'aria',
  'jenny',
  'samantha',
  'zira',
  'google español',
  'female',
];

const MALE_VOICE_HINTS = ['raul', 'raúl', 'jorge', 'pablo', 'alvaro', 'diego', 'tomas', 'david', 'mark', 'guy', 'male'];

function pickFemaleVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  let savedName = '';
  try {
    savedName = window.localStorage.getItem(STORAGE_VOICE_NAME) || '';
  } catch {
    savedName = '';
  }
  if (savedName) {
    const exact = voices.find((v) => v.name === savedName);
    if (exact) return exact;
  }
  const prefix = lang === 'es' ? 'es' : 'en';
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (!matching.length) return null;
  return [...matching].sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) => {
      const name = v.name.toLowerCase();
      const vLang = v.lang.toLowerCase();
      let s = 10;
      if (lang === 'es' && (vLang === 'es-mx' || vLang === 'es-419')) s += 25;
      if (name.includes('natural') || name.includes('online')) s += 30;
      if (FEMALE_VOICE_HINTS.some((h) => name.includes(h))) s += 50;
      if (MALE_VOICE_HINTS.some((h) => name.includes(h))) s -= 60;
      return s;
    };
    return score(b) - score(a);
  })[0];
}

interface UseCameraVoiceAgentOptions {
  enabled: boolean;
  isCameraOpen: boolean;
  lang: Lang;
  onCommand: (action: CameraVoiceAction, rawTranscript: string) => void;
}

export function useCameraVoiceAgent({
  enabled,
  isCameraOpen,
  lang,
  onCommand,
}: UseCameraVoiceAgentOptions) {
  const recognitionCtor: SpeechRecognitionConstructor | null =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor }).SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionConstructor }).webkitSpeechRecognition ||
          null)
      : null;
  const supported = Boolean(recognitionCtor);

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [interimHasApolonia, setInterimHasApolonia] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [voiceFeedback, setVoiceFeedbackState] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_VOICE_TTS);
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  });

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const micRunningRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const fastExecTimerRef = useRef<number | null>(null);
  const executedIndicesRef = useRef<Set<number>>(new Set());
  const isSpeakingRef = useRef(false);
  const echoCooldownUntilRef = useRef(0);

  const isCameraOpenRef = useRef(isCameraOpen);
  const onCommandRef = useRef(onCommand);
  const langRef = useRef(lang);
  const voiceFeedbackRef = useRef(voiceFeedback);

  useEffect(() => {
    isCameraOpenRef.current = isCameraOpen;
  }, [isCameraOpen]);

  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    voiceFeedbackRef.current = voiceFeedback;
  }, [voiceFeedback]);

  const setVoiceFeedback = useCallback((value: boolean) => {
    setVoiceFeedbackState(value);
    try {
      window.localStorage.setItem(STORAGE_VOICE_TTS, String(value));
    } catch {
      // ignore
    }
    if (!value && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (fastExecTimerRef.current !== null) {
      window.clearTimeout(fastExecTimerRef.current);
      fastExecTimerRef.current = null;
    }
  }, []);

  const speakConfirmation = useCallback((text: string) => {
    if (!voiceFeedbackRef.current || !text.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const chosen = pickFemaleVoice(window.speechSynthesis.getVoices() || [], langRef.current);
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      } else {
        utterance.lang = langRef.current === 'es' ? 'es-MX' : 'en-US';
      }
      utterance.rate = 1.06;
      utterance.pitch = 1.04;
      utterance.volume = 0.9;
      isSpeakingRef.current = true;
      echoCooldownUntilRef.current = Date.now() + 2200;
      const done = () => {
        isSpeakingRef.current = false;
        echoCooldownUntilRef.current = Date.now() + 200;
      };
      utterance.onend = done;
      utterance.onerror = done;
      window.speechSynthesis.speak(utterance);
    } catch {
      isSpeakingRef.current = false;
    }
  }, []);

  const stopListening = useCallback(() => {
    micRunningRef.current = false;
    clearTimers();
    executedIndicesRef.current.clear();
    setInterimTranscript('');
    setInterimHasApolonia(false);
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
    setIsListening(false);
  }, [clearTimers]);

  const startRecognitionInstance = useCallback(() => {
    if (!recognitionCtor || !micRunningRef.current) return;
    clearTimers();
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
      setIsListening(true);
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
          if (fastExecTimerRef.current !== null) {
            window.clearTimeout(fastExecTimerRef.current);
            fastExecTimerRef.current = null;
          }
          setInterimTranscript('');
          setInterimHasApolonia(false);
          if (executedIndicesRef.current.has(i)) continue;
          executedIndicesRef.current.add(i);

          const action = parseCameraVoiceCommand(transcript, isCameraOpenRef.current, true);
          if (action) {
            onCommandRef.current(action, transcript);
          }
        } else {
          if (executedIndicesRef.current.has(i)) continue;
          interim = interim ? `${interim} ${transcript}` : transcript;
          latestInterimIdx = i;
        }
      }

      if (interim && latestInterimIdx >= 0) {
        const mentions = hasApoloniaMention(interim);
        setInterimTranscript(interim);
        setInterimHasApolonia(mentions);

        if (fastExecTimerRef.current !== null) {
          window.clearTimeout(fastExecTimerRef.current);
          fastExecTimerRef.current = null;
        }

        if (mentions) {
          const delayMs = getCameraFastExecDelayMs(interim, isCameraOpenRef.current);
          if (delayMs !== null) {
            const capturedText = interim;
            const capturedIdx = latestInterimIdx;
            fastExecTimerRef.current = window.setTimeout(() => {
              if (!micRunningRef.current || isSpeakingRef.current) return;
              if (executedIndicesRef.current.has(capturedIdx)) return;
              const action = parseCameraVoiceCommand(capturedText, isCameraOpenRef.current, true);
              if (action) {
                executedIndicesRef.current.add(capturedIdx);
                setInterimTranscript('');
                setInterimHasApolonia(false);
                onCommandRef.current(action, capturedText);
              }
            }, delayMs);
          }
        }
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorMessage(
          langRef.current === 'es'
            ? 'Permiso de micrófono denegado en el navegador.'
            : 'Microphone permission denied in browser.'
        );
        stopListening();
        return;
      }
      if (event.error === 'audio-capture') {
        setErrorMessage(
          langRef.current === 'es' ? 'No se detectó micrófono.' : 'No microphone detected.'
        );
        stopListening();
      }
    };

    rec.onend = () => {
      recognitionRef.current = null;
      if (micRunningRef.current) {
        restartTimerRef.current = window.setTimeout(() => {
          if (micRunningRef.current) {
            startRecognitionInstance();
          }
        }, 280);
      } else {
        setIsListening(false);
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
  }, [recognitionCtor, clearTimers, stopListening]);

  const startListening = useCallback(() => {
    if (!supported || !enabled) return;
    setErrorMessage(null);
    if (micRunningRef.current && recognitionRef.current) return;
    micRunningRef.current = true;
    startRecognitionInstance();
  }, [supported, enabled, startRecognitionInstance]);

  const toggleListening = useCallback(() => {
    if (micRunningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  // Auto-start when entering Step 2 if microphone permission is already granted
  useEffect(() => {
    if (!supported) return;
    if (!enabled) {
      stopListening();
      return;
    }

    let cancelled = false;
    async function checkAndAutoStart() {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        try {
          const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          if (!cancelled && perm.state === 'granted' && !micRunningRef.current) {
            micRunningRef.current = true;
            startRecognitionInstance();
          }
        } catch {
          // ignore permission query unsupported
        }
      }
    }
    checkAndAutoStart();

    return () => {
      cancelled = true;
      stopListening();
    };
  }, [supported, enabled, startRecognitionInstance, stopListening]);

  return {
    supported,
    isListening,
    interimTranscript,
    interimHasApolonia,
    errorMessage,
    voiceFeedback,
    setVoiceFeedback,
    startListening,
    stopListening,
    toggleListening,
    speakConfirmation,
  };
}
