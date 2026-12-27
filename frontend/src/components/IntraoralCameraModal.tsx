import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Camera,
  Check,
  FlipHorizontal2,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { Lang } from '../i18n/translations';
import type { CatalogoTipoArchivo } from '../types/clinic';

const STORAGE_CAMERA_DEVICE_ID = 'apolonia_intraoral_camera_id';

const EXTERNAL_CAMERA_HINTS = [
  'intraoral',
  'dental',
  'uvc',
  'usb',
  'microscope',
  'endoscope',
  'otoscope',
  'capture',
  'webcam',
];

const INTEGRATED_CAMERA_HINTS = ['integrated', 'built-in', 'facetime', 'internal', 'laptop', 'front'];

function pickPreferredCameraId(devices: MediaDeviceInfo[], savedId: string): string {
  if (devices.length === 0) return '';
  if (savedId && devices.some((d) => d.deviceId === savedId)) {
    return savedId;
  }
  const scored = [...devices].sort((a, b) => {
    const score = (d: MediaDeviceInfo) => {
      const label = (d.label || '').toLowerCase();
      let s = 0;
      if (EXTERNAL_CAMERA_HINTS.some((h) => label.includes(h))) s += 50;
      if (INTEGRATED_CAMERA_HINTS.some((h) => label.includes(h))) s -= 30;
      return s;
    };
    return score(b) - score(a);
  });
  return scored[0].deviceId;
}

export interface IntraoralCameraModalHandle {
  capturePhoto: (fdis?: string[]) => boolean;
  savePhoto: (fdis?: string[]) => Promise<boolean>;
  retakePhoto: () => boolean;
  setTeeth: (fdis: string[]) => void;
  hasCapturedPhoto: () => boolean;
}

interface CapturedPhotoState {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

interface SavedSessionThumb {
  id: string;
  previewUrl: string;
  titulo: string;
  piezas: string;
}

interface Props {
  open: boolean;
  lang: Lang;
  pacienteId: string;
  pacienteNombre: string;
  consultaId?: string | null;
  subidoPor?: string | null;
  tiposArchivo: CatalogoTipoArchivo[];
  voiceSupported: boolean;
  voiceListening: boolean;
  interimTranscript: string;
  interimHasApolonia: boolean;
  onToggleVoice: () => void;
  onSpeak: (text: string) => void;
  onPhotoSaved: () => Promise<void> | void;
  onClose: () => void;
  onToast: (message: string, isError?: boolean) => void;
}

export const IntraoralCameraModal = forwardRef<IntraoralCameraModalHandle, Props>(
  function IntraoralCameraModal(
    {
      open,
      lang,
      pacienteId,
      pacienteNombre,
      consultaId,
      subidoPor,
      tiposArchivo,
      voiceSupported,
      voiceListening,
      interimTranscript,
      interimHasApolonia,
      onToggleVoice,
      onSpeak,
      onPhotoSaved,
      onClose,
      onToast,
    },
    ref
  ) {
    const isEs = lang === 'es';

    const defaultTipoCodigo =
      tiposArchivo.find((t) => t.codigo === 'fotografia_intraoral')?.codigo ||
      tiposArchivo.find((t) => t.codigo.toLowerCase().includes('foto'))?.codigo ||
      tiposArchivo[0]?.codigo ||
      'fotografia_intraoral';

    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>(() => {
      try {
        return window.localStorage.getItem(STORAGE_CAMERA_DEVICE_ID) || '';
      } catch {
        return '';
      }
    });
    const [cameraReady, setCameraReady] = useState(false);
    const [cameraLoading, setCameraLoading] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [resolution, setResolution] = useState<{ w: number; h: number } | null>(null);
    const [mirror, setMirror] = useState(false);
    const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
    const [flashActive, setFlashActive] = useState(false);

    const [captured, setCaptured] = useState<CapturedPhotoState | null>(null);
    const [saving, setSaving] = useState(false);
    const [tipoCodigo, setTipoCodigo] = useState(defaultTipoCodigo);
    const [titulo, setTitulo] = useState('');
    const [piezasFdi, setPiezasFdi] = useState('');
    const [observacion, setObservacion] = useState('');
    const [savedThumbs, setSavedThumbs] = useState<SavedSessionThumb[]>([]);

    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const capturedRef = useRef<CapturedPhotoState | null>(null);
    const savingRef = useRef(false);
    const sessionCountRef = useRef(0);
    const savedThumbsRef = useRef<SavedSessionThumb[]>([]);
    const mirrorRef = useRef(mirror);
    const rotationRef = useRef(rotation);
    const tipoCodigoRef = useRef(tipoCodigo);
    const tituloRef = useRef(titulo);
    const piezasFdiRef = useRef(piezasFdi);
    const observacionRef = useRef(observacion);

    useEffect(() => {
      capturedRef.current = captured;
    }, [captured]);

    useEffect(() => {
      savingRef.current = saving;
    }, [saving]);

    useEffect(() => {
      mirrorRef.current = mirror;
    }, [mirror]);

    useEffect(() => {
      rotationRef.current = rotation;
    }, [rotation]);

    useEffect(() => {
      tipoCodigoRef.current = tipoCodigo;
    }, [tipoCodigo]);

    useEffect(() => {
      tituloRef.current = titulo;
    }, [titulo]);

    useEffect(() => {
      piezasFdiRef.current = piezasFdi;
    }, [piezasFdi]);

    useEffect(() => {
      observacionRef.current = observacion;
    }, [observacion]);

    useEffect(() => {
      savedThumbsRef.current = savedThumbs;
    }, [savedThumbs]);

    const stopCurrentStream = useCallback(() => {
      if (streamRef.current) {
        try {
          streamRef.current.getTracks().forEach((t) => t.stop());
        } catch {
          // ignore
        }
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCameraReady(false);
      setResolution(null);
    }, []);

    const refreshDevices = useCallback(async (activeTrackDeviceId?: string) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
      try {
        const all = await navigator.mediaDevices.enumerateDevices();
        const cams = all.filter((d) => d.kind === 'videoinput');
        setDevices(cams);
        setSelectedDeviceId((prev) => {
          if (activeTrackDeviceId && cams.some((c) => c.deviceId === activeTrackDeviceId)) {
            return activeTrackDeviceId;
          }
          if (prev && cams.some((c) => c.deviceId === prev)) {
            return prev;
          }
          let saved = '';
          try {
            saved = window.localStorage.getItem(STORAGE_CAMERA_DEVICE_ID) || '';
          } catch {
            saved = '';
          }
          return pickPreferredCameraId(cams, saved);
        });
      } catch {
        // ignore enumerate error
      }
    }, []);

    const startCameraStream = useCallback(
      async (requestedDeviceId?: string) => {
        if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
          setCameraError(
            isEs
              ? 'Tu navegador no soporta acceso a cámara USB o requiere HTTPS.'
              : 'Your browser does not support USB camera access or requires HTTPS.'
          );
          return;
        }

        stopCurrentStream();
        setCameraLoading(true);
        setCameraError(null);

        const buildVideoConstraints = (devId?: string): MediaTrackConstraints => ({
          ...(devId ? { deviceId: { exact: devId } } : {}),
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        });

        try {
          let stream: MediaStream;
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: buildVideoConstraints(requestedDeviceId),
              audio: false,
            });
          } catch {
            // Fallback to default constraints if saved USB device was unplugged or rejected 1080p
            stream = await navigator.mediaDevices.getUserMedia({
              video: requestedDeviceId ? { deviceId: { ideal: requestedDeviceId } } : true,
              audio: false,
            });
          }

          streamRef.current = stream;
          const track = stream.getVideoTracks()[0];
          const actualDeviceId = track?.getSettings?.().deviceId;
          if (actualDeviceId) {
            setSelectedDeviceId(actualDeviceId);
            try {
              window.localStorage.setItem(STORAGE_CAMERA_DEVICE_ID, actualDeviceId);
            } catch {
              // ignore
            }
          }

          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play().catch(() => {});
          }

          await refreshDevices(actualDeviceId);
          setCameraReady(true);
        } catch (err) {
          const domErr = err as DOMException | Error;
          const name = (domErr as DOMException)?.name || '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            setCameraError(
              isEs
                ? 'Permiso de cámara denegado. Autoriza el acceso a la cámara en la barra del navegador.'
                : 'Camera permission denied. Allow camera access in your browser bar.'
            );
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setCameraError(
              isEs
                ? 'No se detectó ninguna cámara USB conectada. Conecta tu cámara intraoral y pulsa "Actualizar".'
                : 'No USB camera detected. Connect your intraoral camera and click Refresh.'
            );
          } else if (name === 'NotReadableError' || name === 'TrackStartError') {
            setCameraError(
              isEs
                ? 'La cámara está siendo usada por otra aplicación. Ciérrala e intenta de nuevo.'
                : 'The camera is in use by another app. Close it and try again.'
            );
          } else {
            setCameraError(
              domErr?.message ||
                (isEs ? 'No se pudo iniciar la cámara intraoral.' : 'Could not start intraoral camera.')
            );
          }
        } finally {
          setCameraLoading(false);
        }
      },
      [isEs, stopCurrentStream, refreshDevices]
    );

    // Re-attach active stream to <video> when returning from captured preview to live video
    useEffect(() => {
      if (open && !captured && streamRef.current && videoRef.current) {
        if (videoRef.current.srcObject !== streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
        }
        videoRef.current.play().catch(() => {});
      }
    }, [open, captured]);

    // Lifecycle: start camera on open, clean up stream & URLs on close
    useEffect(() => {
      if (!open) {
        stopCurrentStream();
        if (capturedRef.current) {
          URL.revokeObjectURL(capturedRef.current.previewUrl);
          setCaptured(null);
        }
        savedThumbsRef.current.forEach((t) => URL.revokeObjectURL(t.previewUrl));
        setSavedThumbs([]);
        sessionCountRef.current = 0;
        setTitulo('');
        setPiezasFdi('');
        setObservacion('');
        setTipoCodigo(defaultTipoCodigo);
        setCameraError(null);
        return;
      }

      let savedId = '';
      try {
        savedId = window.localStorage.getItem(STORAGE_CAMERA_DEVICE_ID) || '';
      } catch {
        savedId = '';
      }

      // First enumerate devices to pick preferred USB camera if labels are already accessible
      let cancelled = false;
      (async () => {
        let initialDevice = savedId;
        if (!initialDevice && navigator.mediaDevices?.enumerateDevices) {
          try {
            const list = (await navigator.mediaDevices.enumerateDevices()).filter(
              (d) => d.kind === 'videoinput'
            );
            if (!cancelled && list.length > 0) {
              initialDevice = pickPreferredCameraId(list, savedId);
            }
          } catch {
            // ignore
          }
        }
        if (!cancelled) {
          await startCameraStream(initialDevice || undefined);
        }
      })();

      const handleDeviceChange = () => {
        refreshDevices();
      };
      navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);

      return () => {
        cancelled = true;
        navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
        stopCurrentStream();
      };
    }, [open, defaultTipoCodigo, startCameraStream, stopCurrentStream, refreshDevices]);

    const handleDeviceChange = (nextDeviceId: string) => {
      setSelectedDeviceId(nextDeviceId);
      try {
        window.localStorage.setItem(STORAGE_CAMERA_DEVICE_ID, nextDeviceId);
      } catch {
        // ignore
      }
      if (capturedRef.current) {
        URL.revokeObjectURL(capturedRef.current.previewUrl);
        setCaptured(null);
      }
      startCameraStream(nextDeviceId);
    };

    const buildDefaultTitle = useCallback(
      (fdiStr: string, seqNum: number) => {
        const cleanFdi = fdiStr.trim();
        if (cleanFdi) {
          return isEs ? `Foto intraoral · Pieza ${cleanFdi}` : `Intraoral photo · Tooth ${cleanFdi}`;
        }
        return isEs ? `Foto intraoral #${seqNum}` : `Intraoral photo #${seqNum}`;
      },
      [isEs]
    );

    const capturePhoto = useCallback(
      (fdis?: string[]): boolean => {
        const video = videoRef.current;
        if (!video || !streamRef.current || video.videoWidth === 0 || video.videoHeight === 0) {
          onToast(
            isEs
              ? 'La cámara aún no tiene imagen lista para capturar.'
              : 'Camera video is not ready to capture yet.',
            true
          );
          return false;
        }

        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const rot = rotationRef.current;
        const isRotated90 = rot === 90 || rot === 270;

        const canvas = document.createElement('canvas');
        canvas.width = isRotated90 ? vh : vw;
        canvas.height = isRotated90 ? vw : vh;
        const ctx = canvas.getContext('2d');
        if (!ctx) return false;

        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        if (rot !== 0) {
          ctx.rotate((rot * Math.PI) / 180);
        }
        if (mirrorRef.current) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, -vw / 2, -vh / 2, vw, vh);
        ctx.restore();

        // Trigger visual flash
        setFlashActive(true);
        window.setTimeout(() => setFlashActive(false), 180);

        // Prepare synchronous dataUrl fallback -> Blob via canvas.toBlob
        canvas.toBlob(
          (blob) => {
            if (!blob) return;
            if (capturedRef.current) {
              URL.revokeObjectURL(capturedRef.current.previewUrl);
            }
            const previewUrl = URL.createObjectURL(blob);
            const nextFdiStr = fdis && fdis.length > 0 ? fdis.join(', ') : piezasFdiRef.current;
            if (fdis && fdis.length > 0) {
              setPiezasFdi(nextFdiStr);
            }
            const nextSeq = sessionCountRef.current + 1;
            setTitulo(buildDefaultTitle(nextFdiStr, nextSeq));
            setCaptured({
              blob,
              previewUrl,
              width: canvas.width,
              height: canvas.height,
            });
          },
          'image/jpeg',
          0.92
        );

        return true;
      },
      [isEs, onToast, buildDefaultTitle]
    );

    const retakePhoto = useCallback((): boolean => {
      if (!capturedRef.current) return false;
      URL.revokeObjectURL(capturedRef.current.previewUrl);
      setCaptured(null);
      setTitulo('');
      setObservacion('');
      return true;
    }, []);

    const savePhoto = useCallback(
      async (fdis?: string[]): Promise<boolean> => {
        const current = capturedRef.current;
        if (!current) {
          onToast(
            isEs
              ? 'Primero toma una foto (“Apolonia toma foto” o botón Capturar).'
              : 'Take a photo first (“Apolonia take photo” or Capture button).',
            true
          );
          onSpeak(isEs ? 'Primero toma la foto' : 'Take a photo first');
          return false;
        }
        if (savingRef.current) return false;

        setSaving(true);
        try {
          const effectivePiezas =
            fdis && fdis.length > 0 ? fdis.join(', ') : piezasFdiRef.current.trim();
          const nextNum = sessionCountRef.current + 1;
          const effectiveTitle =
            tituloRef.current.trim() || buildDefaultTitle(effectivePiezas, nextNum);

          const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
          const safeFdiSlug = effectivePiezas ? `_pieza_${effectivePiezas.replace(/[^0-9]+/g, '-')}` : '';
          const filename = `intraoral${safeFdiSlug}_${stamp}.jpg`;
          const file = new File([current.blob], filename, { type: 'image/jpeg' });

          const fd = new FormData();
          fd.append('archivo', file);
          fd.append('tipo', tipoCodigoRef.current || defaultTipoCodigo);
          fd.append('titulo', effectiveTitle);
          if (observacionRef.current.trim()) {
            fd.append('descripcion', observacionRef.current.trim());
          }
          if (effectivePiezas) {
            fd.append('piezasDentales', effectivePiezas);
          }
          if (consultaId) {
            fd.append('consultaId', consultaId);
          }
          if (subidoPor) {
            fd.append('subidoPor', subidoPor);
          }

          await api.subirArchivo(pacienteId, fd);

          sessionCountRef.current = nextNum;
          // Preserve a thumbnail copy for the bottom session strip while modal stays open
          const thumbUrl = URL.createObjectURL(current.blob);
          setSavedThumbs((prev) => [
            {
              id: `${Date.now()}-${nextNum}`,
              previewUrl: thumbUrl,
              titulo: effectiveTitle,
              piezas: effectivePiezas,
            },
            ...prev,
          ]);

          // Clear current preview and immediately return to live camera for the next shot!
          URL.revokeObjectURL(current.previewUrl);
          setCaptured(null);
          setTitulo('');
          setPiezasFdi('');
          setObservacion('');

          await onPhotoSaved();
          onToast(
            isEs
              ? `Foto #${nextNum} guardada en el expediente. Cámara lista para la siguiente toma.`
              : `Photo #${nextNum} saved to chart. Camera ready for next shot.`
          );
          onSpeak(
            isEs
              ? 'Foto guardada, lista para la siguiente'
              : 'Photo saved, ready for the next one'
          );
          return true;
        } catch (err) {
          onToast((err as Error).message, true);
          onSpeak(isEs ? 'Error al guardar la foto' : 'Error saving photo');
          return false;
        } finally {
          setSaving(false);
        }
      },
      [
        pacienteId,
        consultaId,
        subidoPor,
        defaultTipoCodigo,
        isEs,
        buildDefaultTitle,
        onPhotoSaved,
        onToast,
        onSpeak,
      ]
    );

    const setTeeth = useCallback(
      (fdis: string[]) => {
        const joined = fdis.join(', ');
        setPiezasFdi(joined);
        if (capturedRef.current) {
          setTitulo(buildDefaultTitle(joined, sessionCountRef.current + 1));
        }
      },
      [buildDefaultTitle]
    );

    useImperativeHandle(
      ref,
      () => ({
        capturePhoto,
        savePhoto,
        retakePhoto,
        setTeeth,
        hasCapturedPhoto: () => Boolean(capturedRef.current),
      }),
      [capturePhoto, savePhoto, retakePhoto, setTeeth]
    );

    // Keyboard & USB shutter/pedal shortcuts while modal is open
    useEffect(() => {
      if (!open) return;
      function onKeyDown(e: KeyboardEvent) {
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);

        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
          return;
        }
        if (isTyping) return;

        // Many USB intraoral camera shutter buttons or foot pedals send Space or Enter
        if ((e.code === 'Space' || e.key === 'Enter') && !capturedRef.current) {
          e.preventDefault();
          capturePhoto();
        } else if (e.ctrlKey && e.key === 'Enter' && capturedRef.current) {
          e.preventDefault();
          savePhoto();
        }
      }
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, capturePhoto, savePhoto, onClose]);

    if (!open) return null;

    const previewTransformStyle = {
      transform: `${rotation ? `rotate(${rotation}deg)` : ''} ${mirror ? 'scaleX(-1)' : ''}`.trim() || undefined,
    };

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={isEs ? 'Cámara Intraoral USB' : 'USB Intraoral Camera'}
      >
        <div className="w-full max-w-4xl rounded-2xl bg-card border border-cyanBrand/40 shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-obsidian/95 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-cyanBrand/20 border border-cyanBrand/45 flex items-center justify-center text-cyanBrand shrink-0">
                <Camera className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-bold text-sm sm:text-base text-white truncate">
                    {isEs ? 'Cámara Intraoral USB' : 'USB Intraoral Camera'}
                  </h3>
                  {cameraReady && !captured && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold uppercase shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {isEs ? 'En vivo' : 'Live'}
                    </span>
                  )}
                  {captured && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-extrabold uppercase shrink-0">
                      {isEs ? 'Vista previa' : 'Preview'}
                    </span>
                  )}
                  {resolution && (
                    <span className="hidden sm:inline text-[10px] font-mono text-slate-400">
                      {resolution.w}×{resolution.h}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {isEs ? 'Paciente:' : 'Patient:'} <strong className="text-slate-200">{pacienteNombre}</strong>
                  {savedThumbs.length > 0 && (
                    <span className="ml-2 text-emerald-300 font-semibold">
                      · {savedThumbs.length}{' '}
                      {isEs
                        ? savedThumbs.length === 1
                          ? 'foto guardada'
                          : 'fotos guardadas'
                        : savedThumbs.length === 1
                          ? 'photo saved'
                          : 'photos saved'}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {voiceSupported && (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                    voiceListening
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                      : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                  }`}
                >
                  {voiceListening ? <Mic className="w-3.5 h-3.5 animate-pulse" /> : <MicOff className="w-3.5 h-3.5" />}
                  <span>
                    {voiceListening
                      ? isEs
                        ? 'Voz Apolonia ON'
                        : 'Apolonia Voice ON'
                      : isEs
                        ? 'Activar voz'
                        : 'Enable voice'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                title={isEs ? 'Desactivar cámara y cerrar (o di "Apolonia desactiva cámara")' : 'Close camera'}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">{isEs ? 'Cerrar cámara' : 'Close camera'}</span>
              </button>
            </div>
          </div>

          {/* Voice command guidance bar inside modal */}
          {voiceSupported && (
            <div className="px-4 py-2 bg-obsidian/70 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-300 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
                {interimTranscript ? (
                  <span className={interimHasApolonia ? 'text-emerald-300 font-semibold italic truncate' : 'text-slate-400 italic truncate'}>
                    “{interimTranscript}”
                  </span>
                ) : captured ? (
                  <span>
                    {isEs
                      ? 'Di “Apolonia guarda foto”, “Apolonia pieza 16”, “Apolonia repetir foto” o “Apolonia desactiva cámara”.'
                      : 'Say “Apolonia save photo”, “Apolonia tooth 16”, “Apolonia retake photo” or “Apolonia close camera”.'}
                  </span>
                ) : (
                  <span>
                    {isEs
                      ? 'Di “Apolonia toma foto” (o pulsa Espacio / botón de la cámara) · “Apolonia desactiva cámara” para salir.'
                      : 'Say “Apolonia take photo” (or press Space / camera shutter) · “Apolonia close camera” to exit.'}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Main body */}
          <div className="p-4 space-y-3 overflow-y-auto flex-1">
            {/* Device selector + orientation controls */}
            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[220px]">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  {isEs ? 'Cámara conectada (USB / Intraoral)' : 'Connected camera (USB / Intraoral)'}
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => handleDeviceChange(e.target.value)}
                    disabled={devices.length === 0}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  >
                    {devices.length === 0 ? (
                      <option value="">
                        {isEs ? 'Buscando cámaras conectadas...' : 'Searching cameras...'}
                      </option>
                    ) : (
                      devices.map((cam, idx) => (
                        <option key={cam.deviceId} value={cam.deviceId}>
                          {cam.label || `${isEs ? 'Cámara' : 'Camera'} ${idx + 1}`}
                        </option>
                      ))
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={() => startCameraStream(selectedDeviceId || undefined)}
                    title={isEs ? 'Actualizar lista de cámaras USB' : 'Refresh USB cameras'}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${cameraLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {!captured && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMirror((m) => !m)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      mirror
                        ? 'bg-cyanBrand/20 border-cyanBrand/50 text-cyanBrand'
                        : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Espejo' : 'Mirror'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border bg-white/5 hover:bg-white/15 border-white/15 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{rotation}°</span>
                  </button>
                </div>
              )}
            </div>

            {/* Viewport: Live Video OR Frozen Captured Photo */}
            <div className="relative w-full aspect-video max-h-[52vh] rounded-2xl bg-black border border-white/15 overflow-hidden flex items-center justify-center">
              {cameraError ? (
                <div className="p-6 text-center space-y-3 max-w-md">
                  <Video className="w-10 h-10 text-rose-400 mx-auto" />
                  <p className="text-sm font-bold text-rose-200">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => startCameraStream(selectedDeviceId || undefined)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyanBrand hover:bg-sky-300 text-obsidian text-xs font-extrabold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Reintentar conexión' : 'Retry camera'}</span>
                  </button>
                </div>
              ) : captured ? (
                <img
                  src={captured.previewUrl}
                  alt={isEs ? 'Foto intraoral capturada' : 'Captured intraoral photo'}
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (v.videoWidth > 0 && v.videoHeight > 0) {
                        setResolution({ w: v.videoWidth, h: v.videoHeight });
                      }
                    }}
                    style={previewTransformStyle}
                    className="w-full h-full object-contain bg-black transition-transform duration-150"
                  />
                  {cameraLoading && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <span className="text-xs font-bold text-cyanBrand animate-pulse">
                        {isEs ? 'Conectando cámara intraoral...' : 'Connecting intraoral camera...'}
                      </span>
                    </div>
                  )}
                </>
              )}

              {flashActive && (
                <div className="absolute inset-0 bg-white/80 pointer-events-none transition-opacity duration-150" />
              )}
            </div>

            {/* Action Area: Live Capture vs Preview Metadata & Save */}
            {!captured ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                  <label className="text-[11px] font-semibold text-slate-400 shrink-0">
                    {isEs ? 'Pieza FDI (opcional):' : 'Tooth FDI (optional):'}
                  </label>
                  <input
                    type="text"
                    value={piezasFdi}
                    onChange={(e) => setPiezasFdi(e.target.value)}
                    placeholder={isEs ? 'Ej. 16' : 'e.g. 16'}
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-obsidian border border-white/15 text-white text-xs"
                  />
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={!cameraReady}
                    onClick={() => capturePhoto()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-40 text-obsidian text-sm font-extrabold shadow-cyan-glow cursor-pointer transition-all"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{isEs ? 'Tomar Foto' : 'Take Photo'}</span>
                    <span className="hidden sm:inline text-[10px] font-mono opacity-75">Espacio</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-obsidian/90 border border-cyanBrand/35 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Tipo de estudio' : 'Study type'}
                    </label>
                    <select
                      value={tipoCodigo}
                      onChange={(e) => setTipoCodigo(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white text-xs"
                    >
                      {tiposArchivo.length > 0 ? (
                        tiposArchivo.map((ta) => (
                          <option key={ta.id} value={ta.codigo}>
                            {ta.nombre}
                          </option>
                        ))
                      ) : (
                        <option value="fotografia_intraoral">Fotografía intraoral</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Título de la foto' : 'Photo title'}
                    </label>
                    <input
                      type="text"
                      value={titulo}
                      onChange={(e) => setTitulo(e.target.value)}
                      placeholder={isEs ? 'Ej. Foto intraoral pieza 16' : 'e.g. Intraoral photo tooth 16'}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Piezas FDI (opcional)' : 'Teeth FDI (optional)'}
                    </label>
                    <input
                      type="text"
                      value={piezasFdi}
                      onChange={(e) => setPiezasFdi(e.target.value)}
                      placeholder={isEs ? 'Ej. 16, 17' : 'e.g. 16, 17'}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isEs ? 'Observación breve' : 'Short note'}
                    </label>
                    <input
                      type="text"
                      value={observacion}
                      onChange={(e) => setObservacion(e.target.value)}
                      placeholder={isEs ? 'Ej. Caries oclusal profunda' : 'e.g. Deep occlusal caries'}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-white/15 text-white text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={retakePhoto}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Repetir foto' : 'Retake photo'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={retakePhoto}
                      title={isEs ? 'Descartar foto actual' : 'Discard current photo'}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{isEs ? 'Descartar' : 'Discard'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => savePhoto()}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-obsidian text-xs font-extrabold shadow-lg cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {saving
                          ? isEs
                            ? 'Guardando...'
                            : 'Saving...'
                          : isEs
                            ? 'Guardar Foto y Seguir'
                            : 'Save Photo & Continue'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Session saved thumbnails strip */}
            {savedThumbs.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  {isEs
                    ? `Guardadas en esta sesión (${savedThumbs.length}) — sigue tomando fotos o di "Apolonia desactiva cámara"`
                    : `Saved in this session (${savedThumbs.length}) — keep shooting or say "Apolonia close camera"`}
                </p>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {savedThumbs.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-obsidian border border-emerald-400/30 shrink-0"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.titulo}
                        className="w-10 h-8 rounded object-cover border border-white/10"
                      />
                      <div className="text-[10px] leading-tight">
                        <p className="font-bold text-slate-200 max-w-[140px] truncate">{item.titulo}</p>
                        {item.piezas && (
                          <p className="text-cyanBrand font-mono">
                            {isEs ? 'Pieza' : 'Tooth'} {item.piezas}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
