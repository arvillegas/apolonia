import {
  extractApoloniaCommandPayload,
  hasApoloniaMention,
  isValidFdi,
  normalizeSpokenNumbers,
} from './odontogramaVoiceParser.ts';

export type CameraVoiceAction =
  | { type: 'ACTIVATE_CAMERA' }
  | { type: 'DEACTIVATE_CAMERA' }
  | { type: 'CAPTURE_PHOTO'; fdis: string[] }
  | { type: 'SAVE_PHOTO'; fdis: string[] }
  | { type: 'RETAKE_PHOTO' }
  | { type: 'SET_TOOTH'; fdis: string[] };

function stripAccents(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function extractValidFdis(normalizedText: string): string[] {
  const nums = normalizedText.match(/\b\d{2}\b/g) || [];
  const fdis: string[] = [];
  for (const n of nums) {
    if (isValidFdi(n) && !fdis.includes(n)) {
      fdis.push(n);
    }
  }
  return fdis;
}

/**
 * Parses spoken voice commands prefixed with "Apolonia" for the Intraoral Camera workflow
 * in Consultation Step 2 (Fotos Clínicas).
 *
 * Returns `null` for normal clinical conversation without "Apolonia" or unrecognized speech.
 */
export function parseCameraVoiceCommand(
  rawTranscript: string,
  isCameraOpen: boolean,
  requireWakePrefix = true
): CameraVoiceAction | null {
  const trimmed = rawTranscript.trim();
  if (!trimmed) return null;

  const extracted = extractApoloniaCommandPayload(trimmed);
  if (requireWakePrefix && !extracted) {
    return null;
  }

  const body = (extracted ?? trimmed).trim();
  if (!body) return null;

  const cleaned = stripAccents(body.toLowerCase())
    .replace(/[¿?¡!"'.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  const normalized = normalizeSpokenNumbers(cleaned);
  const fdis = extractValidFdis(normalized);

  // 1. Deactivate / Close camera FIRST (so "desactiva camara" never matches "activa camara")
  const deactivateExplicit =
    /\b(?:desactivar?|apagar?|cerrar?|cierra|detener|salir(?:\s+de)?|deactivate|close|stop|turn\s+off)\s+(?:la\s+)?(?:camara(?:\s+intraoral)?|camera|video)\b/;
  const deactivateShortWhenOpen =
    isCameraOpen && /^(?:desactivar?|apagar?|cerrar?|cierra|salir|deactivate|close|stop)$/.test(cleaned);
  if (deactivateExplicit.test(cleaned) || deactivateShortWhenOpen) {
    return { type: 'DEACTIVATE_CAMERA' };
  }

  // 2. Activate / Open camera
  const activateCamera =
    /\b(?:activar?|abrir?|abre|encender|enciende|prender|prende|iniciar?|usar?|activate|open|start|turn\s+on)\s+(?:la\s+)?(?:camara(?:\s+intraoral)?|camera)\b|^(?:camara(?:\s+intraoral)?|camera)$/;
  if (activateCamera.test(cleaned)) {
    return { type: 'ACTIVATE_CAMERA' };
  }

  // 3. Save captured photo (only meaningful when camera modal is open, or explicit "guarda foto")
  const saveExplicit =
    /\b(?:guardar?|almacenar?|subir?|save|store|upload)\s+(?:la\s+|esta\s+)?(?:foto(?:grafia)?|imagen|captura|photo|picture|image)\b/;
  const saveShortWhenOpen =
    isCameraOpen && /^(?:guardar?|aceptar?|confirmar?|listo|save|keep)$/.test(cleaned);
  if (saveExplicit.test(cleaned) || saveShortWhenOpen) {
    return { type: 'SAVE_PHOTO', fdis };
  }

  // 4. Retake / Discard captured photo
  if (
    isCameraOpen &&
    (/\b(?:repetir|repite|descartar?|borrar?|eliminar?|retake|discard|retry)\b/.test(cleaned) ||
      /\b(?:cancelar?|otra)\s+(?:la\s+|esta\s+)?(?:foto(?:grafia)?|imagen|captura|photo|picture)\b/.test(cleaned))
  ) {
    return { type: 'RETAKE_PHOTO' };
  }

  // 5. Capture / Take photo
  const capturePhoto =
    /\b(?:tomar?|toma|capturar?|captura|sacar?|saca|disparar?|dispara|hacer|haz|take|capture|snap|shoot)\s+(?:una\s+|la\s+)?(?:foto(?:grafia)?|imagen|captura|photo|picture|shot)\b|^(?:capturar?|captura|disparar?|dispara|foto|snap|capture)$/;
  if (capturePhoto.test(cleaned)) {
    return { type: 'CAPTURE_PHOTO', fdis };
  }

  // 6. Set FDI tooth number(s) while camera modal is open (e.g. "Apolonia pieza 16")
  if (isCameraOpen && fdis.length > 0 && /\b(?:pieza|piezas|diente|dientes|muela|organo|tooth)\b/.test(normalized)) {
    return { type: 'SET_TOOTH', fdis };
  }

  return null;
}

/**
 * Computes fast-execution delay (ms) for an interim transcript in Step 2 camera voice mode,
 * or `null` if we should keep waiting.
 */
export function getCameraFastExecDelayMs(
  rawTranscript: string,
  isCameraOpen: boolean
): number | null {
  if (!hasApoloniaMention(rawTranscript)) return null;
  const action = parseCameraVoiceCommand(rawTranscript, isCameraOpen, true);
  if (!action) return null;

  // Give a slight breath if dentist might append a tooth number ("Apolonia toma foto pieza 16")
  if (action.type === 'CAPTURE_PHOTO' || action.type === 'SAVE_PHOTO') {
    return action.fdis.length > 0 ? 450 : 650;
  }
  return 450;
}
