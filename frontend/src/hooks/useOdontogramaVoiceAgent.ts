import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/translations';
import {
  detectWakeWordCommand,
  evaluateStagedVoiceTranscript,
  getStagedFastExecDelayMs,
  hasApoloniaMention,
  type VoiceOdontogramaTool,
  type VoicePendingDraft,
} from '../utils/odontogramaVoiceParser';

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

export interface VoiceOptionItem {
  name: string;
  lang: string;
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

interface UseOdontogramaVoiceAgentOptions {
  enabled: boolean;
  lang: Lang;
  activeTool?: VoiceOdontogramaTool;
  onFinalTranscript: (transcript: string) => void;
  onActivationChange?: (active: boolean, viaVoice: boolean) => void;
}

export function useOdontogramaVoiceAgent({
  enabled,
  lang,
  activeTool = 'caries',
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
  const [interimHasApolonia, setInterimHasApolonia] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<VoicePendingDraft | null>(null);
  const [lastFinalTranscript, setLastFinalTranscript] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [activeMicLabel, setActiveMicLabel] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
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

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const selectedVoiceNameRef = useRef<string>(selectedVoiceName);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const micRunningRef = useRef<boolean>(false);
  const isArmedRef = useRef<boolean>(false);
  const restartTimerRef = useRef<number | null>(null);
  const fastExecTimerRef = useRef<number | null>(null);
  const draftTimeoutRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<VoicePendingDraft | null>(null);
  const executedIndicesRef = useRef<Set<number>>(new Set());
  const isSpeakingRef = useRef<boolean>(false);
  const echoCooldownUntilRef = useRef<number>(0);
  const onFinalRef = useRef(onFinalTranscript);
  const onActivationRef = useRef(onActivationChange);
  const voiceFeedbackRef = useRef(voiceFeedback);
  const langRef = useRef(lang);
  const activeToolRef = useRef<VoiceOdontogramaTool>(activeTool);

  // Live microphone audio meter refs (Web Audio API)
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const meterStartingRef = useRef<boolean>(false);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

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

  useEffect(() => {
    selectedVoiceNameRef.current = selectedVoiceName;
  }, [selectedVoiceName]);

  // Load installed browser speech synthesis voices (async in Chrome/Edge)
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
      // Stage 3 (`awaiting_surface`): auto-commit default Oclusal/Incisal after 3s of silence.
      // Stages 1/2/note: Option A -> cancel silently without marking anything.
      if (activeDraft.commitOnTimeout && activeDraft.accumulatedPayload) {
        setLastFinalTranscript(`Apolonia ${activeDraft.accumulatedPayload}`);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        onFinalRef.current(activeDraft.accumulatedPayload);
      }
    }, draft.timeoutMs);
  }, []);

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
          // Scale human speech RMS (~0.02..0.22) cleanly to 0..1
          const normalized = Math.min(1, Math.max(0, (rms - 0.012) * 5.2));
          setMicLevel(normalized);
        }
        meterRafRef.current = window.requestAnimationFrame(tick);
      };
      meterRafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Never block SpeechRecognition if audio meter fails
      setMicLevel(0);
    } finally {
      meterStartingRef.current = false;
    }
  }, []);

  const turnOffMic = useCallback(
    (nextStatus: VoiceAgentStatus = 'paused') => {
      micRunningRef.current = false;
      isArmedRef.current = false;
      clearRestartTimer();
      clearFastExecTimer();
      clearPendingDraft();
      executedIndicesRef.current.clear();
      stopAudioMeter();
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
      setStatus(nextStatus);
    },
    [clearRestartTimer, clearFastExecTimer, clearPendingDraft, stopAudioMeter]
  );

  const speakConfirmation = useCallback((text: string, force = false) => {
    if (!force && !voiceFeedbackRef.current) return;
    if (!text.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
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
      echoCooldownUntilRef.current = Date.now() + 2500;
      setStatus((prev) => (prev === 'listening' ? 'speaking' : prev));

      const finishSpeak = () => {
        isSpeakingRef.current = false;
        echoCooldownUntilRef.current = Date.now() + 180;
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

  const processRecognizedTranscript = useCallback(
    (transcript: string, isFinalSource: boolean): boolean => {
      const wake = detectWakeWordCommand(transcript);

      if (!isArmedRef.current) {
        // In Standby mode: ONLY respond to "Apolonia activar"
        if (wake?.kind === 'ACTIVATE') {
          clearPendingDraft();
          isArmedRef.current = true;
          setLastFinalTranscript(transcript);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          setStatus('listening');
          onActivationRef.current?.(true, true);
          if (wake.remainder) {
            const res = evaluateStagedVoiceTranscript(
              `Apolonia ${wake.remainder}`,
              null,
              activeToolRef.current
            );
            if (res.kind === 'EXECUTE') {
              onFinalRef.current(res.payload);
            } else if (res.kind === 'BUFFER') {
              if (!isFinalSource && res.draft.commitOnTimeout && res.draft.accumulatedPayload) {
                onFinalRef.current(res.draft.accumulatedPayload);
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

      // In Active listening mode: check wake/sleep (also supports "Apolonia" + pause + "desactivar")
      const effectiveWake =
        wake ||
        (pendingDraftRef.current?.stage === 'awaiting_tooth' && !pendingDraftRef.current.accumulatedPayload
          ? detectWakeWordCommand(`Apolonia ${transcript}`)
          : null);

      if (effectiveWake?.kind === 'DEACTIVATE') {
        clearPendingDraft();
        isArmedRef.current = false;
        setLastFinalTranscript(transcript);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        setStatus('standby');
        onActivationRef.current?.(false, true);
        speakConfirmation(langRef.current === 'es' ? 'Apolonia desactivada' : 'Apolonia deactivated');
        return true;
      }

      if (effectiveWake?.kind === 'ACTIVATE') {
        if (effectiveWake.remainder) {
          clearPendingDraft();
          setLastFinalTranscript(transcript);
          setInterimTranscript('');
          setInterimHasApolonia(false);
          const res = evaluateStagedVoiceTranscript(
            `Apolonia ${effectiveWake.remainder}`,
            null,
            activeToolRef.current
          );
          if (res.kind === 'EXECUTE') {
            onFinalRef.current(res.payload);
            return true;
          }
          if (res.kind === 'BUFFER') {
            if (!isFinalSource && res.draft.commitOnTimeout && res.draft.accumulatedPayload) {
              onFinalRef.current(res.draft.accumulatedPayload);
            } else {
              schedulePendingDraft(res.draft);
            }
            return true;
          }
        }
        return false;
      }

      // Evaluate transcript against the 3-stage guided dictation buffer (tooth -> tool -> surface)
      const resolution = evaluateStagedVoiceTranscript(
        transcript,
        pendingDraftRef.current,
        activeToolRef.current
      );

      if (resolution.kind === 'IGNORE' || resolution.kind === 'KEEP_DRAFT') {
        return false;
      }

      if (resolution.kind === 'CANCEL_DRAFT') {
        clearPendingDraft();
        setInterimTranscript('');
        setInterimHasApolonia(false);
        return true;
      }

      if (resolution.kind === 'BUFFER') {
        if (!isFinalSource) {
          // On 3s interim silence timeout for `awaiting_surface`, auto-commit default Oclusal/Incisal
          if (resolution.draft.commitOnTimeout && resolution.draft.accumulatedPayload) {
            clearPendingDraft();
            setLastFinalTranscript(`Apolonia ${resolution.draft.accumulatedPayload}`);
            setInterimTranscript('');
            setInterimHasApolonia(false);
            onFinalRef.current(resolution.draft.accumulatedPayload);
            return true;
          }
          return false;
        }
        schedulePendingDraft(resolution.draft);
        setInterimTranscript('');
        setInterimHasApolonia(false);
        return true;
      }

      // Complete command ready to execute
      if (!isFinalSource && resolution.parsed.actions.length === 0) {
        return false;
      }

      clearPendingDraft();
      setLastFinalTranscript(
        hasApoloniaMention(transcript) ? transcript : `Apolonia ${resolution.payload}`
      );
      setInterimTranscript('');
      setInterimHasApolonia(false);
      onFinalRef.current(resolution.payload);
      return true;
    },
    [speakConfirmation, clearPendingDraft, schedulePendingDraft]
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
      let latestInterimIdx = -1;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript?.trim() || '';
        if (!transcript) continue;

        if (result.isFinal) {
          clearFastExecTimer();
          setInterimTranscript('');
          setInterimHasApolonia(false);
          if (executedIndicesRef.current.has(i)) {
            continue;
          }
          executedIndicesRef.current.add(i);
          processRecognizedTranscript(transcript, true);
        } else {
          if (executedIndicesRef.current.has(i)) {
            continue;
          }
          interim = interim ? `${interim} ${transcript}` : transcript;
          latestInterimIdx = i;
        }
      }

      if (interim && latestInterimIdx >= 0) {
        const activeDraft = pendingDraftRef.current;
        // Highlight in emerald whenever "Apolonia" is detected OR a staged dictation draft is open
        const mentionsApolonia =
          hasApoloniaMention(interim) ||
          Boolean(detectWakeWordCommand(interim)) ||
          (isArmedRef.current && Boolean(activeDraft));
        setInterimTranscript(interim);
        setInterimHasApolonia(mentionsApolonia);

        // Keep the current stage timeout alive while the dentist is actively dictating a relevant next fragment
        if (isArmedRef.current && activeDraft) {
          const previewRes = evaluateStagedVoiceTranscript(interim, activeDraft, activeToolRef.current);
          if (previewRes.kind === 'BUFFER' || previewRes.kind === 'EXECUTE') {
            schedulePendingDraft(activeDraft);
          }
        }

        // Smart fast-execution: wait for tooth/tool/surface before firing early on interim
        clearFastExecTimer();
        if (mentionsApolonia) {
          const delayMs = getStagedFastExecDelayMs(
            interim,
            pendingDraftRef.current,
            activeToolRef.current,
            isArmedRef.current
          );
          if (delayMs !== null) {
            const capturedText = interim;
            const capturedIdx = latestInterimIdx;
            fastExecTimerRef.current = window.setTimeout(() => {
              if (!micRunningRef.current || isSpeakingRef.current) return;
              if (executedIndicesRef.current.has(capturedIdx)) return;
              const didExecute = processRecognizedTranscript(capturedText, false);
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
    clearFastExecTimer();
    clearPendingDraft();
    setInterimTranscript('');
    setInterimHasApolonia(false);
    onActivationRef.current?.(false, false);
    if (micRunningRef.current) {
      setStatus('standby');
      speakConfirmation(langRef.current === 'es' ? 'Apolonia desactivada' : 'Apolonia deactivated');
    } else {
      setStatus('paused');
    }
  }, [supported, enabled, clearFastExecTimer, clearPendingDraft, speakConfirmation]);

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
    interimHasApolonia,
    pendingDraft,
    cancelPendingDraft: clearPendingDraft,
    lastFinalTranscript,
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
    testVoice: () =>
      speakConfirmation(
        langRef.current === 'es'
          ? 'Hola, soy Apolonia, tu asistente dental.'
          : 'Hello, I am Apolonia, your dental assistant.',
        true
      ),
    activateAgent,
    deactivateToStandby,
    turnOffMic,
    toggleListening,
    speakConfirmation,
  };
}
