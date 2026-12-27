import {
  extractApoloniaCommandPayload,
  hasApoloniaMention,
} from './odontogramaVoiceParser.ts';

export type SystemVoiceAction =
  | { type: 'GO_HOME' }
  | { type: 'SCROLL_DOWN' }
  | { type: 'SCROLL_UP' }
  | { type: 'SCROLL_BOTTOM' }
  | { type: 'SCROLL_TOP' }
  | { type: 'SEARCH_PATIENT'; query: string }
  | { type: 'SELECT_PATIENT'; query: string; selectFirst?: boolean; selectIndex?: number }
  | { type: 'OPEN_EXPEDIENTE'; query: string }
  | { type: 'RETURN_TO_EXPEDIENTE' }
  | { type: 'CLOSE_EXPEDIENTE' }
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

function parseOrdinalIndex(raw: string): number | null {
  const norm = stripAccents(raw.toLowerCase())
    .replace(/[¿?¡!"'.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:el\s+|la\s+|al\s+|numero\s+|opcion\s+)/, '')
    .trim();

  const map: Record<string, number> = {
    '1': 0, uno: 0, primero: 0, primer: 0, primera: 0, first: 0,
    '2': 1, dos: 1, segundo: 1, segunda: 1, second: 1,
    '3': 2, tres: 2, tercero: 2, tercer: 2, tercera: 2, third: 2,
    '4': 3, cuatro: 3, cuarto: 3, cuarta: 3, fourth: 3,
    '5': 4, cinco: 4, quinto: 4, quinta: 4, fifth: 4,
  };
  return norm in map ? map[norm] : null;
}

export function extractVoiceSelectionIndex(raw: string): number | null {
  return parseOrdinalIndex(raw);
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
  const navPrefix = '(?:(?:ir\\s+al?|ve\\s+al?|abrir|abre|mostrar|muestra|ver|pasar\\s+al?|cambiar\\s+al?|entrar?\\s+al?|pestana(?:\\s+de)?|seccion(?:\\s+de)?)\\s+)?(?:el\\s+|la\\s+|las\\s+|los\\s+)?';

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
      `^${navPrefix}(?:fotos(?:\\s+clinicas)?|foto\\s*grafias(?:\\s+clinicas)?|radio\\s*grafias?|galeria(?:\\s+clinica)?|clinical\\s+photos)$`
    ).test(cleaned)
  ) {
    return 2;
  }

  // Step 3: Odontograma (must NOT match "guardar odontograma"; tolerates ASR splits like "odonto grama")
  if (
    new RegExp(
      `^${navPrefix}(?:odonto\\s*gramas?|odonto\\s*gram|adonto\\s*gramas?|donto\\s*gramas?|autograma|odonto)$`
    ).test(cleaned)
  ) {
    return 3;
  }

  // Step 4: Tratamientos / Plan de tratamiento
  if (
    new RegExp(
      `^${navPrefix}(?:tratamientos?|plan\\s+de\\s+tratamientos?|pre\\s*supuestos?|treatments?)$`
    ).test(cleaned)
  ) {
    return 4;
  }

  // Step 5: Generar Recetas
  if (
    new RegExp(
      `^${navPrefix}(?:generar\\s+recetas?|recetas?(?:\\s+medicas?)?|pre\\s*scripcion(?:es)?|prescriptions?)$`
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

  // 2b. Page scroll commands (for Datos del Paciente & Consulta hands-free navigation)
  // Check TOP & BOTTOM before GO_HOME and before incremental UP / DOWN!
  if (
    /^(?:(?:ir|ve|subir|sube|regresar|regresa|volver|vuelve|scroll(?:ear)?|deslizar?|desplazar?)\s+)?(?:(?:a\s+la\s+|al\s+|hacia\s+|para\s+)?(?:inicio\s+del\s+scroll|principio(?:\s+de\s+la\s+pagina|\s+del\s+scroll)?|inicio\s+de\s+la\s+pagina|tope)|(?:hasta\s+arriba|arriba\s+del\s+todo|todo\s+arriba)|(?:subir|sube)\s+(?:todo|hasta\s+arriba)|(?:regresar|regresa|volver|vuelve|ir)\s+(?:hasta\s+)?arriba|scroll\s+al\s+inicio)$/.test(
      cleaned
    ) ||
    /^(?:(?:scroll|go|back|return)\s+(?:to\s+)?)?(?:the\s+)?top$/.test(cleaned)
  ) {
    return { type: 'SCROLL_TOP' };
  }

  if (
    /^(?:(?:ir|ve|bajar|baja|scroll(?:ear)?|deslizar?|desplazar?)\s+)?(?:(?:hasta\s+abajo|abajo\s+del\s+todo|todo\s+abajo)|(?:al\s+)?final(?:\s+de\s+la\s+pagina|\s+del\s+scroll)?|(?:bajar|baja)\s+(?:todo|hasta\s+abajo))$/.test(
      cleaned
    ) ||
    /^(?:(?:scroll|go)\s+(?:to\s+)?)?(?:the\s+)?bottom$/.test(cleaned)
  ) {
    return { type: 'SCROLL_BOTTOM' };
  }

  if (
    /^(?:(?:bajar|baja)(?:\s+(?:la\s+)?(?:pantalla|pagina)|(?:\s+el)?\s+scroll|\s+(?:un\s+poco|mas))?|(?:(?:scroll(?:ear)?|deslizar?|desplazar?|mover)\s+)?(?:(?:para|hacia)\s+)?abajo|scroll\s+down|page\s+down)$/.test(
      cleaned
    )
  ) {
    return { type: 'SCROLL_DOWN' };
  }

  if (
    /^(?:(?:subir|sube)(?:\s+(?:la\s+)?(?:pantalla|pagina)|(?:\s+el)?\s+scroll|\s+(?:un\s+poco|mas))?|(?:(?:scroll(?:ear)?|deslizar?|desplazar?|mover)\s+)?(?:(?:para|hacia)\s+)?arriba|scroll\s+up|page\s+up)$/.test(
      cleaned
    )
  ) {
    return { type: 'SCROLL_UP' };
  }

  // 3. Go to Home page ("Apolonia regresar a la página de inicio" / "Apolonia ir a inicio" / "Apolonia inicio")
  if (
    /^(?:(?:regresar|regresa|volver|vuelve|ir|ve|abrir|abre|mostrar|muestra)\s+(?:a\s+la\s+|al\s+|a\s+|la\s+)?)?(?:pagina\s+de\s+inicio|pantalla\s+de\s+inicio|inicio|agenda\s+del\s+dia)$/.test(
      cleaned
    ) ||
    /^(?:(?:go|back|return)\s+(?:to\s+)?)?home(?:\s+page)?$/.test(cleaned)
  ) {
    return { type: 'GO_HOME' };
  }

  // 4. Close Consultation / Return to Datos del Paciente
  if (
    /^(?:cerrar|cierra|salir\s+de|sal\s+de|volver\s+de|regresar\s+de)\s+(?:la\s+)?consulta$/.test(cleaned) ||
    /^(?:(?:regresar|regresa|volver|vuelve|ir|abrir|ver)\s+(?:a\s+(?:los\s+)?)?)?datos\s+del\s+paciente$/.test(
      cleaned
    ) ||
    /^(?:close|exit)\s+consultation$/.test(cleaned)
  ) {
    return { type: 'CLOSE_CONSULTA' };
  }

  // 5. Close Expediente ("Apolonia cerrar expediente" / "Apolonia salir del expediente")
  if (
    /^(?:cerrar|cierra|salir\s+de)\s+(?:el\s+|del\s+)?(?:expediente(?:\s+(?:del\s+)?paciente)?|paciente)$/.test(
      cleaned
    ) ||
    /^(?:salir|sal)\s+del\s+expediente(?:\s+(?:del\s+)?paciente)?$/.test(cleaned) ||
    /^(?:close|exit)\s+(?:the\s+)?(?:patient\s+)?(?:chart|record)$/.test(cleaned)
  ) {
    return { type: 'CLOSE_EXPEDIENTE' };
  }

  // 6. Return to Expediente ("Apolonia regresar a expediente" / "Apolonia volver al expediente")
  if (
    /^(?:regresar|regresa|volver|vuelve)\s+(?:al?\s+)?expedientes?(?:\s+(?:del\s+)?paciente)?$/.test(cleaned) ||
    /^(?:back|return)\s+to\s+(?:the\s+)?(?:patient\s+)?(?:chart|record)$/.test(cleaned)
  ) {
    return { type: 'RETURN_TO_EXPEDIENTE' };
  }

  // 7. Open Consultation (optionally with patient name: "Apolonia abrir consulta Camila")
  const openConsultaMatch = cleaned.match(
    /^(?:(?:abrir|abre|iniciar|inicia|empezar|empieza|comenzar|nueva|entrar\s+a|ir\s+a)\s+)?(?:la\s+)?consulta(?:\s+(?:de\s+|del\s+|con\s+|para\s+)?(?:paciente\s+)?(.+))?$/
  );
  if (openConsultaMatch) {
    const tail = openConsultaMatch[1] ? cleanQueryText(openConsultaMatch[1]) : '';
    return { type: 'OPEN_CONSULTA', query: tail };
  }

  // 8. Open Expediente directly (optionally with patient name/code: "Apolonia abrir expediente Camila")
  const openExpMatch = cleaned.match(
    /^(?:(?:abrir|abre|ver|mostrar|muestra|ir\s+a)\s+)?(?:el\s+|los\s+)?expedientes?(?:\s+(?:de\s+|del\s+)?(?:paciente\s+)?(.+))?$/
  );
  if (openExpMatch) {
    const tail = openExpMatch[1] ? cleanQueryText(openExpMatch[1]) : '';
    return { type: 'OPEN_EXPEDIENTE', query: tail };
  }

  // 9. Select patient & open expediente ("Apolonia seleccionar paciente Camila" / "Apolonia abrir paciente Camila")
  const selectPatientMatch = cleaned.match(
    /^(?:seleccionar?|selecciona|elegir|elige|escoger|escoge|abrir|abre)\s+(?:al?\s+|el\s+|la\s+)?paciente(?:\s+(.+))?$/
  );
  if (selectPatientMatch) {
    const rawTail = selectPatientMatch[1] ? selectPatientMatch[1].trim() : '';
    const ordIdx = rawTail ? parseOrdinalIndex(rawTail) : null;
    if (ordIdx !== null) {
      return {
        type: 'SELECT_PATIENT',
        query: '',
        selectFirst: ordIdx === 0 ? true : undefined,
        selectIndex: ordIdx,
      };
    }
    const tail = rawTail ? cleanQueryText(rawTail) : '';
    return { type: 'SELECT_PATIENT', query: tail };
  }

  // Short "Apolonia seleccionar primero" / "Apolonia seleccionar a Camila" / "Apolonia seleccionar"
  if (/^(?:seleccionar|selecciona|elegir|elige)$/.test(cleaned) && !isConsultaOpen) {
    return { type: 'SELECT_PATIENT', query: '' };
  }
  const selectShortMatch = cleaned.match(/^(?:seleccionar?|selecciona|elegir|elige)\s+(?:al?\s+)?(.+)$/);
  if (selectShortMatch && !isConsultaOpen) {
    const rawTail = selectShortMatch[1].trim();
    const ordIdx = parseOrdinalIndex(rawTail);
    if (ordIdx !== null) {
      return {
        type: 'SELECT_PATIENT',
        query: '',
        selectFirst: ordIdx === 0 ? true : undefined,
        selectIndex: ordIdx,
      };
    }
    const tail = cleanQueryText(rawTail);
    if (tail && !/\b(?:herramienta|caries|resina|sellante|fractura|corona|endodoncia)\b/.test(tail)) {
      return { type: 'SELECT_PATIENT', query: tail };
    }
  }

  // 10. Search patient ("Apolonia buscar paciente Camila" / "Apolonia buscar paciente")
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
    !(action.type === 'SELECT_PATIENT' && (action.selectFirst || action.selectIndex !== undefined))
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

  // Scroll commands -> extra snappy!
  if (
    action.type === 'SCROLL_DOWN' ||
    action.type === 'SCROLL_UP' ||
    action.type === 'SCROLL_BOTTOM' ||
    action.type === 'SCROLL_TOP'
  ) {
    return 350;
  }

  // Step switches & next/prev -> snappy!
  return 500;
}
