import {
  extractApoloniaCommandPayload,
  hasApoloniaMention,
} from './odontogramaVoiceParser.ts';

export type SystemVoiceAction =
  | { type: 'SEARCH_PATIENT'; query: string }
  | { type: 'SELECT_PATIENT'; query: string; selectFirst?: boolean }
  | { type: 'OPEN_EXPEDIENTE'; query: string }
  | { type: 'OPEN_CONSULTA'; query: string; step?: number }
  | { type: 'CLOSE_CONSULTA' }
  | { type: 'GO_TO_CONSULTA_STEP'; step: number }
  | { type: 'NEXT_CONSULTA_STEP' }
  | { type: 'PREV_CONSULTA_STEP' };

export interface VoicePatientCandidate {
  id: string;
  numeroExpediente: string;
  nombre: string;
  apellidos: string;
  telefonoPrincipal?: string | null;
}

export const CONSULTA_STEP_NAMES: Record<number, { es: string; en: string }> = {
  1: { es: 'Paso 1: Historial de Consultas', en: 'Step 1: Visit History' },
  2: { es: 'Paso 2: Fotos Clínicas', en: 'Step 2: Clinical Photos' },
  3: { es: 'Paso 3: Odontograma', en: 'Step 3: Odontogram' },
  4: { es: 'Paso 4: Tratamientos', en: 'Step 4: Treatments' },
  5: { es: 'Paso 5: Generar Recetas', en: 'Step 5: Prescriptions' },
  6: { es: 'Paso 6: Notas de Consulta', en: 'Step 6: Clinical Notes' },
  7: { es: 'Paso 7: Resumen del Paciente', en: 'Step 7: Patient Summary' },
  8: { es: 'Paso 8: Finalizar Consulta', en: 'Step 8: Finish Consultation' },
};

function stripAccents(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function cleanQueryText(raw: string): string {
  return raw
    .replace(/^[\s,.;:!?¿¡-]+/, '')
    .replace(/[\s,.;:!?¿¡-]+$/, '')
    .replace(/^(?:a\s+la\s+|al\s+|a\s+|de\s+la\s+|del\s+|de\s+|el\s+|la\s+)/i, '')
    .replace(/^(?:paciente\s+)/i, '')
    .trim();
}

function parseStepNumberWord(cleaned: string): number | null {
  const m = cleaned.match(
    /^(?:ir\s+al?\s+|abrir\s+(?:el\s+)?|ver\s+(?:el\s+)?|cambiar\s+al?\s+|pestana\s+(?:de\s+)?)?paso\s+(1|2|3|4|5|6|7|8|uno|un|primero|dos|segundo|tres|tercero|cuatro|cuarto|cinco|quinto|seis|sexto|siete|septimo|ocho|octavo)\b/
  );
  if (!m) return null;
  const map: Record<string, number> = {
    '1': 1, uno: 1, un: 1, primero: 1,
    '2': 2, dos: 2, segundo: 2,
    '3': 3, tres: 3, tercero: 3,
    '4': 4, cuatro: 4, cuarto: 4,
    '5': 5, cinco: 5, quinto: 5,
    '6': 6, seis: 6, sexto: 6,
    '7': 7, siete: 7, septimo: 7,
    '8': 8, ocho: 8, octavo: 8,
  };
  return map[m[1]] ?? null;
}

function parseNamedConsultaStep(cleaned: string): number | null {
  const navPrefix = '(?:(?:ir\\s+a|abrir|abre|mostrar|muestra|ver|pasar\\s+a|cambiar\\s+a|pestana(?:\\s+de)?|seccion(?:\\s+de)?)\\s+)?(?:el\\s+|la\\s+|las\\s+|los\\s+)?';

  // Step 1: Historial de Consultas
  if (
    new RegExp(
      `^${navPrefix}(?:historial(?:\\s+de\\s+consultas?|\\s+clinico)?|consultas\\s+previas|visit\\s+history)$`
    ).test(cleaned)
  ) {
    return 1;
  }

  // Step 2: Fotos Clínicas (avoid colliding with camera verbs like "toma foto", "guarda foto", "activa camara")
  if (
    new RegExp(
      `^${navPrefix}(?:fotos(?:\\s+clinicas)?|fotografias(?:\\s+clinicas)?|radiografias|galeria(?:\\s+clinica)?|clinical\\s+photos)$`
    ).test(cleaned)
  ) {
    return 2;
  }

  // Step 3: Odontograma (must NOT match "guardar odontograma")
  if (new RegExp(`^${navPrefix}(?:odontograma|odontogram)$`).test(cleaned)) {
    return 3;
  }

  // Step 4: Tratamientos / Plan de tratamiento
  if (
    new RegExp(
      `^${navPrefix}(?:tratamientos?|plan\\s+de\\s+tratamientos?|presupuestos?|treatments?)$`
    ).test(cleaned)
  ) {
    return 4;
  }

  // Step 5: Generar Recetas
  if (
    new RegExp(
      `^${navPrefix}(?:generar\\s+recetas?|recetas?(?:\\s+medicas?)?|prescripcion(?:es)?|prescriptions?)$`
    ).test(cleaned)
  ) {
    return 5;
  }

  // Step 6: Notas de Consulta (must NOT match "nota en pieza 26 ...")
  if (
    new RegExp(
      `^${navPrefix}(?:notas?(?:\\s+de(?:\\s+la)?\\s+consulta|\\s+clinicas?|\\s+medicas?|\\s+de\\s+evolucion)?|evolucion|clinical\\s+notes?)$`
    ).test(cleaned)
  ) {
    return 6;
  }

  // Step 7: Resumen Paciente
  if (
    new RegExp(
      `^${navPrefix}(?:resumen(?:\\s+del?\\s+paciente|\\s+clinico)?|patient\\s+summary)$`
    ).test(cleaned)
  ) {
    return 7;
  }

  // Step 8: Finalizar
  if (
    new RegExp(
      `^${navPrefix}(?:finalizar(?:\\s+consulta)?|terminar(?:\\s+consulta)?|finish(?:\\s+consultation)?)$`
    ).test(cleaned)
  ) {
    return 8;
  }

  return null;
}

/**
 * Parses system-level patient search, selection, expediente, consultation, and consultation-step
 * voice commands. Designed to avoid collisions with Odontogram and Intraoral Camera commands.
 */
export function parseSystemVoiceCommand(
  rawTranscript: string,
  options: { requireWakePrefix?: boolean; isConsultaOpen?: boolean } = {}
): SystemVoiceAction | null {
  const { requireWakePrefix = true, isConsultaOpen = false } = options;
  const trimmed = rawTranscript.trim();
  if (!trimmed) return null;

  const extracted = extractApoloniaCommandPayload(trimmed);
  if (requireWakePrefix && !extracted) {
    return null;
  }

  const originalBody = (extracted ?? trimmed).trim();
  if (!originalBody) return null;

  const cleaned = stripAccents(originalBody.toLowerCase())
    .replace(/[¿?¡!"'.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  // 1. Next / Previous step inside consultation
  if (
    /^(?:siguiente\s+paso|paso\s+siguiente|siguiente\s+pestana|avanzar(?:\s+paso)?|next\s+step)$/.test(cleaned)
  ) {
    return { type: 'NEXT_CONSULTA_STEP' };
  }
  if (
    /^(?:paso\s+anterior|anterior\s+paso|pestana\s+anterior|regresar\s+paso|previous\s+step)$/.test(cleaned)
  ) {
    return { type: 'PREV_CONSULTA_STEP' };
  }

  // 2. Explicit consultation step by number ("paso 1".."paso 8") or by tab name
  const stepByNum = parseStepNumberWord(cleaned);
  if (stepByNum !== null) {
    return { type: 'GO_TO_CONSULTA_STEP', step: stepByNum };
  }

  const stepByName = parseNamedConsultaStep(cleaned);
  if (stepByName !== null) {
    return { type: 'GO_TO_CONSULTA_STEP', step: stepByName };
  }

  // 3. Close Consultation / Return to Datos del Paciente
  if (
    /^(?:cerrar|salir\s+de|volver\s+de)\s+(?:la\s+)?consulta$/.test(cleaned) ||
    /^(?:abrir\s+|ver\s+|ir\s+a\s+)?datos\s+del\s+paciente$/.test(cleaned)
  ) {
    return { type: 'CLOSE_CONSULTA' };
  }

  // 4. Open Consultation (optionally with patient name: "Apolonia abrir consulta Camila")
  const openConsultaMatch = cleaned.match(
    /^(?:(?:abrir|abre|iniciar|inicia|empezar|empieza|comenzar|nueva|entrar\s+a|ir\s+a)\s+)?(?:la\s+)?consulta(?:\s+(?:de\s+|del\s+|con\s+|para\s+)?(?:paciente\s+)?(.+))?$/
  );
  if (openConsultaMatch) {
    const tail = openConsultaMatch[1] ? cleanQueryText(openConsultaMatch[1]) : '';
    return { type: 'OPEN_CONSULTA', query: tail };
  }

  // 5. Open Expediente directly (optionally with patient name/code: "Apolonia abrir expediente Camila")
  const openExpMatch = cleaned.match(
    /^(?:(?:abrir|abre|ver|mostrar|muestra|ir\s+a)\s+)?(?:el\s+|los\s+)?expedientes?(?:\s+(?:de\s+|del\s+)?(?:paciente\s+)?(.+))?$/
  );
  if (openExpMatch) {
    const tail = openExpMatch[1] ? cleanQueryText(openExpMatch[1]) : '';
    return { type: 'OPEN_EXPEDIENTE', query: tail };
  }

  // 6. Select patient & open expediente ("Apolonia seleccionar paciente Camila" / "Apolonia abrir paciente Camila")
  const selectPatientMatch = cleaned.match(
    /^(?:seleccionar?|selecciona|elegir|elige|escoger|escoge|abrir|abre)\s+(?:al?\s+|el\s+|la\s+)?paciente(?:\s+(.+))?$/
  );
  if (selectPatientMatch) {
    const tail = selectPatientMatch[1] ? cleanQueryText(selectPatientMatch[1]) : '';
    if (/^(?:primero|primer|primera|uno|1)$/.test(tail)) {
      return { type: 'SELECT_PATIENT', query: '', selectFirst: true };
    }
    return { type: 'SELECT_PATIENT', query: tail };
  }

  // Short "Apolonia seleccionar primero" / "Apolonia seleccionar a Camila"
  const selectShortMatch = cleaned.match(/^(?:seleccionar?|selecciona|elegir|elige)\s+(?:al?\s+)?(.+)$/);
  if (selectShortMatch && !isConsultaOpen) {
    const tail = cleanQueryText(selectShortMatch[1]);
    if (/^(?:primero|primer|primera|uno|1)$/.test(tail)) {
      return { type: 'SELECT_PATIENT', query: '', selectFirst: true };
    }
    if (tail && !/\b(?:herramienta|caries|resina|sellante|fractura|corona|endodoncia)\b/.test(tail)) {
      return { type: 'SELECT_PATIENT', query: tail };
    }
  }

  // 7. Search patient ("Apolonia buscar paciente Camila" / "Apolonia buscar paciente")
  const searchPatientMatch = cleaned.match(
    /^(?:buscar|busca|encontrar|encuentra|filtrar|filtra)\s+(?:al?\s+|el\s+|la\s+)?(?:paciente|pacientes)(?:\s+(.+))?$/
  );
  if (searchPatientMatch) {
    const tail = searchPatientMatch[1] ? cleanQueryText(searchPatientMatch[1]) : '';
    return { type: 'SEARCH_PATIENT', query: tail };
  }

  // Short "Apolonia buscar Camila" (only when not followed by a clinical/tool keyword)
  const searchShortMatch = cleaned.match(/^(?:buscar|busca)\s+(?:al?\s+)?(.+)$/);
  if (searchShortMatch) {
    const tail = cleanQueryText(searchShortMatch[1]);
    if (tail) {
      return { type: 'SEARCH_PATIENT', query: tail };
    }
  }

  return null;
}

/**
 * Finds the best matching patient from a spoken name, partial surname, expediente number, or phone digits.
 */
export function matchPatientsByVoice(
  rawQuery: string,
  patients: VoicePatientCandidate[]
): VoicePatientCandidate[] {
  const cleaned = stripAccents(cleanQueryText(rawQuery).toLowerCase())
    .replace(/[¿?¡!"'.,;:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || patients.length === 0) return [];

  const tokens = cleaned.split(' ').filter((t) => t.length >= 2 || /^\d+$/.test(t));
  const queryDigits = cleaned.replace(/\D/g, '');

  const scored: Array<{ patient: VoicePatientCandidate; score: number }> = [];

  for (const p of patients) {
    const fullName = stripAccents(`${p.nombre} ${p.apellidos}`.toLowerCase()).replace(/\s+/g, ' ').trim();
    const firstName = stripAccents(p.nombre.toLowerCase()).trim();
    const expNorm = stripAccents((p.numeroExpediente || '').toLowerCase()).replace(/[^a-z0-9]/g, '');
    const phoneDigits = (p.telefonoPrincipal || '').replace(/\D/g, '');

    let score = 0;

    if (fullName === cleaned) score += 120;
    else if (fullName.startsWith(cleaned)) score += 95;
    else if (firstName === cleaned) score += 90;
    else if (fullName.includes(cleaned)) score += 75;

    if (queryDigits.length >= 3) {
      if (expNorm.endsWith(queryDigits) || expNorm.includes(queryDigits)) score += 100;
      if (phoneDigits && phoneDigits.endsWith(queryDigits)) score += 85;
    }

    if (tokens.length > 0) {
      const nameWords = fullName.split(' ');
      let matchedTokens = 0;
      for (const tok of tokens) {
        if (nameWords.some((w) => w === tok)) {
          matchedTokens += 1;
          score += 32;
        } else if (nameWords.some((w) => w.startsWith(tok))) {
          matchedTokens += 1;
          score += 24;
        } else if (fullName.includes(tok) || expNorm.includes(tok)) {
          matchedTokens += 1;
          score += 14;
        }
      }
      if (matchedTokens === tokens.length && tokens.length >= 2) {
        score += 30;
      }
    }

    if (score >= 24) {
      scored.push({ patient: p, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).map((s) => s.patient);
}

/**
 * Computes fast-execution delay (ms) on an interim transcript for system navigation commands.
 * Commands that can accept a trailing patient name (e.g. "Apolonia buscar paciente") return `null`
 * until the doctor finishes speaking the name or Chrome emits `isFinal`!
 */
export function getSystemFastExecDelayMs(
  rawTranscript: string,
  isConsultaOpen: boolean
): number | null {
  if (!hasApoloniaMention(rawTranscript)) return null;
  const action = parseSystemVoiceCommand(rawTranscript, {
    requireWakePrefix: true,
    isConsultaOpen,
  });
  if (!action) return null;

  // Never fire early on interim for "Apolonia buscar paciente" / "Apolonia seleccionar paciente" without name yet!
  if (
    (action.type === 'SEARCH_PATIENT' || action.type === 'SELECT_PATIENT') &&
    !action.query &&
    !(action.type === 'SELECT_PATIENT' && action.selectFirst)
  ) {
    return null;
  }

  // Wait slightly longer when typing/speaking a name so surnames aren't cut off
  if (
    (action.type === 'SEARCH_PATIENT' ||
      action.type === 'SELECT_PATIENT' ||
      action.type === 'OPEN_EXPEDIENTE' ||
      action.type === 'OPEN_CONSULTA') &&
    action.query
  ) {
    return 1100;
  }

  // "Apolonia abrir expediente" / "Apolonia abrir consulta" without name -> short grace period in case name follows
  if (action.type === 'OPEN_EXPEDIENTE' || action.type === 'OPEN_CONSULTA') {
    return 1000;
  }

  // Step switches & next/prev -> snappy!
  return 500;
}
