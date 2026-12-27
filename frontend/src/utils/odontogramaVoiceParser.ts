import type {
  OdontogramaSurfaceCondition,
  OdontogramaSurfaceKey,
  OdontogramaToothState,
} from '../types/clinic';

export type VoiceOdontogramaTool =
  | OdontogramaSurfaceCondition
  | Exclude<OdontogramaToothState, 'normal'>
  | 'sano'
  | 'inspeccionar';

export type AnatomicalSurfaceName =
  | 'oclusal'
  | 'incisal'
  | 'vestibular'
  | 'palatino'
  | 'lingual'
  | 'mesial'
  | 'distal';

export type OdontogramaVoiceAction =
  | {
      type: 'PAINT_SURFACE';
      fdi: string;
      tool: OdontogramaSurfaceCondition;
      surfaces: OdontogramaSurfaceKey[];
      surfaceLabelsEs: string[];
      surfaceLabelsEn: string[];
    }
  | {
      type: 'SET_TOOTH_STATE';
      fdi: string;
      tool: Exclude<OdontogramaToothState, 'normal'>;
    }
  | {
      type: 'CLEAR_TOOTH';
      fdi: string;
    }
  | {
      type: 'ADD_NOTE';
      fdi: string;
      note: string;
    }
  | {
      type: 'SET_ACTIVE_TOOL';
      tool: VoiceOdontogramaTool;
    }
  | {
      type: 'SET_DENTITION';
      denticion: 'adulto' | 'infantil' | 'mixta';
    }
  | { type: 'UNDO' }
  | { type: 'SAVE' }
  | { type: 'PAUSE' };

export interface ParseVoiceResult {
  actions: OdontogramaVoiceAction[];
  ignoredNumbers: string[];
  rawTranscript: string;
  /** True when at least one tooth action fell back to the active tool instead of an explicit tool word. */
  usedImplicitTool?: boolean;
  /** True when at least one surface-paint action defaulted to center (Oclusal/Incisal) with no spoken surface. */
  usedImplicitSurface?: boolean;
  /** True when at least one explicit surface word or abbreviation (mesial, oclusal, MOD, etc.) was spoken. */
  hasExplicitSurface?: boolean;
  /** All valid FDI tooth codes detected in the transcript (even if active tool is 'inspeccionar'). */
  detectedFdis?: string[];
}

export const VOICE_STAGE_TIMEOUT_COMMAND_MS = 6000;
export const VOICE_STAGE_TIMEOUT_TOOTH_MS = 6000;
export const VOICE_STAGE_TIMEOUT_TOOL_MS = 6000;
export const VOICE_STAGE_TIMEOUT_SURFACE_MS = 3000;
export const VOICE_STAGE_TIMEOUT_NOTE_MS = 6000;

export type VoicePendingStage =
  | 'awaiting_command'
  | 'awaiting_patient_search'
  | 'awaiting_patient_select'
  | 'awaiting_patient_consulta'
  | 'awaiting_tooth'
  | 'awaiting_tool'
  | 'awaiting_surface'
  | 'awaiting_note';

export interface VoicePendingDraft {
  stage: VoicePendingStage;
  /** Accumulated command text without the leading "Apolonia" prefix. */
  accumulatedPayload: string;
  /** Primary valid FDI code detected so far (e.g. "34"). */
  fdi?: string;
  /** Explicit tool detected so far (e.g. "caries"). */
  tool?: VoiceOdontogramaTool;
  /** How long (ms) to wait in this stage before timing out. */
  timeoutMs: number;
  /** True only in `awaiting_surface`, where silence auto-commits Oclusal/Incisal. */
  commitOnTimeout: boolean;
}

export type StagedVoiceResolution =
  | { kind: 'IGNORE' }
  | { kind: 'KEEP_DRAFT' }
  | { kind: 'CANCEL_DRAFT' }
  | { kind: 'BUFFER'; draft: VoicePendingDraft }
  | { kind: 'EXECUTE'; payload: string; parsed: ParseVoiceResult };

export function getVoiceToolLabel(tool: VoiceOdontogramaTool, isEs: boolean): string {
  switch (tool) {
    case 'caries':
      return 'Caries';
    case 'obturacion':
      return isEs ? 'Obturación / Resina' : 'Filling / Resin';
    case 'sellante':
      return isEs ? 'Sellante' : 'Sealant';
    case 'fractura':
      return isEs ? 'Fractura' : 'Fracture';
    case 'corona':
      return isEs ? 'Corona' : 'Crown';
    case 'endodoncia':
      return isEs ? 'Endodoncia' : 'Root Canal';
    case 'extraccion_indicada':
      return isEs ? 'Extracción indicada' : 'Extraction';
    case 'ausente':
      return isEs ? 'Ausente' : 'Missing';
    case 'implante':
      return isEs ? 'Implante' : 'Implant';
    case 'protesis':
      return isEs ? 'Prótesis' : 'Prosthesis';
    case 'sano':
      return isEs ? 'Sano / Limpiar' : 'Healthy / Clear';
    case 'inspeccionar':
      return isEs ? 'Inspeccionar' : 'Inspect';
  }
}

export type WakeWordCommand =
  | { kind: 'ACTIVATE'; remainder: string }
  | { kind: 'DEACTIVATE' };

// Shared phonetic wake-word token covering Chrome/Edge es-MX ASR confusions of "Apolonia"
// (dropped initial "A", accents on í/ó, masculine -o, Bolonia/Boloña, Apolo, and "Colonia" only before a command verb).
const APOLONIA_SIMPLE_WAKE_CLEAN =
  '(?:(?:(?:a|la|o)\\s+)?(?:a?pol+oni[ao]|a?pol+ona|bol+on(?:i[ao]|a)|apolo|apolon))';

const APOLONIA_COLONIA_CMD_LOOKAHEAD =
  '(?=\\s+(?:activar|activa|desactivar|desactiva|ayuda|comandos|pieza|diente|buscar|busca|seleccionar|selecciona|abrir|abre|cerrar|cierra|regresar|regresa|volver|vuelve|bajar|baja|subir|sube|scroll|scrollear|ir|paso|siguiente|anterior|fotos|odonto(?:\\s*grama)?|tratamientos|recetas|notas|resumen|finalizar|toma|tomar|captura|capturar|guarda|guardar|herramienta|limpiar|deshacer|hasta|para|hacia)\\b)';

const APOLONIA_WAKE_TOKEN_CLEAN = `(?:${APOLONIA_SIMPLE_WAKE_CLEAN}|colonia${APOLONIA_COLONIA_CMD_LOOKAHEAD})`;

const APOLONIA_WAKE_RAW_TOKEN =
  '(?:(?:(?:a|la|o)\\s+)?(?:[aá]?p[oó]l+[oó]n[ií][ao]|[aá]?p[oó]l+[oó]na|b[oó]l+[oó](?:n[ií][ao]|ña)|[aá]p[oó]lo(?:n)?)|c[oó]l[oó]n[ií]a(?=\\s+(?:activar|activa|desactivar|desactiva|ayuda|comandos|pieza|diente|buscar|busca|seleccionar|selecciona|abrir|abre|cerrar|cierra|regresar|regresa|volver|vuelve|bajar|baja|subir|sube|scroll|scrollear|ir|paso|siguiente|anterior|fotos|odonto(?:\\s*grama)?|tratamientos|recetas|notas|resumen|finalizar|toma|tomar|captura|capturar|guarda|guardar|herramienta|limpiar|deshacer|hasta|para|hacia)\\b))';

const APOLONIA_PREFIX_REGEX = new RegExp(
  `(?:^|[\\s,.;:!?¿¡]+)(?:(?:oye|hey|hola|ok)\\s+)?${APOLONIA_WAKE_RAW_TOKEN}(?=$|[\\s,.;:!?-])`,
  'gi'
);

const DEACTIVATE_WAKE_REGEX = new RegExp(
  `\\b(?:(?:${APOLONIA_WAKE_TOKEN_CLEAN})\\s+(?:desactivar|desactiva|desactivarse|apagar|apaga|pausar|pausa|detener|detente|deactivate|disable|sleep|pause|off)|(?:desactivar|desactiva|apagar|apaga|pausar|detener|deactivate|disable)\\s+(?:${APOLONIA_SIMPLE_WAKE_CLEAN}|agente(?:\\s+de\\s+voz)?|voz|microfono|voice(?:\\s+agent)?))\\b`
);

const ACTIVATE_WAKE_REGEX = new RegExp(
  `\\b(?:(?:${APOLONIA_WAKE_TOKEN_CLEAN})\\s+(?:activar|activa|activarse|encender|enciende|escuchar|escucha|iniciar|inicia|despertar|despierta|activate|enable|start|wake(?:\\s+up)?|on)|(?:activar|activa|encender|iniciar|activate|enable|start)\\s+(?:${APOLONIA_SIMPLE_WAKE_CLEAN}|agente(?:\\s+de\\s+voz)?|voz|voice(?:\\s+agent)?))\\b`
);

/**
 * Detects explicit wake/sleep phrases like "Apolonia activar" / "Apolonia desactivar"
 * (including common SpeechRecognition phonetic variants such as "Polonia", "a Polonia",
 * "Apolonía", "Polonio", "Bolonia", or "Apolo").
 * If the user says a command in the same breath ("Apolonia activar, pieza 16 caries"),
 * returns the trailing text in `remainder`.
 */
export function detectWakeWordCommand(rawTranscript: string): WakeWordCommand | null {
  const cleaned = stripAccents(rawTranscript.toLowerCase())
    .replace(/[¿?¡!"'.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  // Deactivate patterns first (so "desactivar" never accidentally matches "activar")
  if (DEACTIVATE_WAKE_REGEX.test(cleaned)) {
    return { kind: 'DEACTIVATE' };
  }

  // Activate patterns
  const match = cleaned.match(ACTIVATE_WAKE_REGEX);
  if (match && match.index !== undefined) {
    const afterMatch = cleaned.slice(match.index + match[0].length).trim();
    return { kind: 'ACTIVATE', remainder: afterMatch };
  }

  return null;
}

/**
 * Normalizes phonetic ASR wake-word variants ("Polonia", "a Polonia", "Polonio", "Bolonia", etc.)
 * into clean "Apolonia" for display in the voice log & live bar.
 */
export function normalizeWakeWordForDisplay(rawTranscript: string): string {
  const trimmed = rawTranscript.trim();
  if (!trimmed) return '';
  APOLONIA_PREFIX_REGEX.lastIndex = 0;
  return trimmed
    .replace(APOLONIA_PREFIX_REGEX, (match) => {
      const leading = match.match(/^[\s,.;:!?¿¡]+/)?.[0] ?? '';
      return `${leading}Apolonia`;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts one or more command payloads prefixed by "Apolonia" (including phonetic variants
 * like "Apollonia" or "Polonia"). Returns `null` if the transcript does not address Apolonia
 * or has no instruction after the prefix, preventing clinical conversation from triggering actions.
 */
export function extractApoloniaCommandPayload(rawTranscript: string): string | null {
  const trimmed = rawTranscript.trim();
  if (!trimmed) return null;

  APOLONIA_PREFIX_REGEX.lastIndex = 0;
  const matches: Array<{ index: number; length: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = APOLONIA_PREFIX_REGEX.exec(trimmed)) !== null) {
    matches.push({ index: m.index, length: m[0].length });
  }

  if (matches.length === 0) return null;

  const chunks: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + matches[i].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : trimmed.length;
    const body = trimmed
      .slice(start, end)
      .replace(/^[\s,.;:!?-]+/, '')
      .replace(/[\s,.;:!?-]+$/, '')
      .trim();
    if (body) chunks.push(body);
  }

  return chunks.length > 0 ? chunks.join('; ') : null;
}

export function hasApoloniaMention(rawTranscript: string): boolean {
  APOLONIA_PREFIX_REGEX.lastIndex = 0;
  return APOLONIA_PREFIX_REGEX.test(rawTranscript);
}

export const VALID_ADULT_FDI = new Set<string>([
  '18', '17', '16', '15', '14', '13', '12', '11',
  '21', '22', '23', '24', '25', '26', '27', '28',
  '31', '32', '33', '34', '35', '36', '37', '38',
  '48', '47', '46', '45', '44', '43', '42', '41',
]);

export const VALID_CHILD_FDI = new Set<string>([
  '55', '54', '53', '52', '51',
  '61', '62', '63', '64', '65',
  '71', '72', '73', '74', '75',
  '85', '84', '83', '82', '81',
]);

export const ALL_VALID_FDI = new Set<string>([...VALID_ADULT_FDI, ...VALID_CHILD_FDI]);

export const SURFACE_TOOLS = new Set<string>(['caries', 'obturacion', 'sellante', 'fractura']);
export const TOOTH_STATE_TOOLS = new Set<string>([
  'corona',
  'endodoncia',
  'extraccion_indicada',
  'ausente',
  'implante',
  'protesis',
]);

const ALL_SURFACE_KEYS: OdontogramaSurfaceKey[] = ['top', 'right', 'bottom', 'left', 'center'];

export function isValidFdi(code: string): boolean {
  return ALL_VALID_FDI.has(code);
}

export function isChildFdi(code: string): boolean {
  return VALID_CHILD_FDI.has(code);
}

export function isAdultFdi(code: string): boolean {
  return VALID_ADULT_FDI.has(code);
}

/**
 * Maps an anatomical surface name to the exact visual surface key (`top` | `bottom` | `left` | `right` | `center`)
 * for a given FDI tooth code, matching OdontogramaEditor.getSurfaceLabel().
 */
export function resolveAnatomicalSurface(
  fdi: string,
  anatomical: AnatomicalSurfaceName
): OdontogramaSurfaceKey {
  const q = Number(fdi[0]);
  const isUpper = q === 1 || q === 2 || q === 5 || q === 6;
  const isRight = q === 1 || q === 4 || q === 5 || q === 8;

  switch (anatomical) {
    case 'oclusal':
    case 'incisal':
      return 'center';
    case 'vestibular':
      return isUpper ? 'top' : 'bottom';
    case 'palatino':
      return isUpper ? 'bottom' : 'top';
    case 'lingual':
      return isUpper ? 'bottom' : 'top';
    case 'mesial':
      return isRight ? 'right' : 'left';
    case 'distal':
      return isRight ? 'left' : 'right';
  }
}

export function getSurfaceLabelForVoice(
  fdi: string,
  surface: OdontogramaSurfaceKey,
  isEs: boolean
): string {
  const q = Number(fdi[0]);
  const isUpper = q === 1 || q === 2 || q === 5 || q === 6;
  const isRight = q === 1 || q === 4 || q === 5 || q === 8;
  const pos = Number(fdi[1]);
  const isAnterior = pos <= 3;

  if (surface === 'center') return isAnterior ? 'Incisal' : isEs ? 'Oclusal' : 'Occlusal';
  if (surface === 'top') return isUpper ? (isEs ? 'Vestibular' : 'Buccal') : 'Lingual';
  if (surface === 'bottom') return isUpper ? (isEs ? 'Palatino' : 'Palatal') : isEs ? 'Vestibular' : 'Buccal';
  if (surface === 'left') return isRight ? 'Distal' : 'Mesial';
  return isRight ? 'Mesial' : 'Distal';
}

function stripAccents(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const COMPOUND_NUMBER_MAP: Array<[RegExp, string]> = [
  // Spanish 11-29
  [/\bonce\b/g, '11'],
  [/\bdoce\b/g, '12'],
  [/\btrece\b/g, '13'],
  [/\bcatorce\b/g, '14'],
  [/\bquince\b/g, '15'],
  [/\bdieciseis\b|\bdiez y seis\b/g, '16'],
  [/\bdiecisiete\b|\bdiez y siete\b/g, '17'],
  [/\bdieciocho\b|\bdiez y ocho\b/g, '18'],
  [/\bveintiuno\b|\bveintiun\b|\bveinte y uno\b/g, '21'],
  [/\bveintidos\b|\bveinte y dos\b/g, '22'],
  [/\bveintitres\b|\bveinte y tres\b/g, '23'],
  [/\bveinticuatro\b|\bveinte y cuatro\b/g, '24'],
  [/\bveinticinco\b|\bveinte y cinco\b/g, '25'],
  [/\bveintiseis\b|\bveinte y seis\b/g, '26'],
  [/\bveintisiete\b|\bveinte y siete\b/g, '27'],
  [/\bveintiocho\b|\bveinte y ocho\b/g, '28'],
  // Spanish 31-85
  [/\btreinta y uno\b|\btreinta y un\b/g, '31'],
  [/\btreinta y dos\b/g, '32'],
  [/\btreinta y tres\b/g, '33'],
  [/\btreinta y cuatro\b/g, '34'],
  [/\btreinta y cinco\b/g, '35'],
  [/\btreinta y seis\b/g, '36'],
  [/\btreinta y siete\b/g, '37'],
  [/\btreinta y ocho\b/g, '38'],
  [/\bcuarenta y uno\b|\bcuarenta y un\b/g, '41'],
  [/\bcuarenta y dos\b/g, '42'],
  [/\bcuarenta y tres\b/g, '43'],
  [/\bcuarenta y cuatro\b/g, '44'],
  [/\bcuarenta y cinco\b/g, '45'],
  [/\bcuarenta y seis\b/g, '46'],
  [/\bcuarenta y siete\b/g, '47'],
  [/\bcuarenta y ocho\b/g, '48'],
  [/\bcincuenta y uno\b|\bcincuenta y un\b/g, '51'],
  [/\bcincuenta y dos\b/g, '52'],
  [/\bcincuenta y tres\b/g, '53'],
  [/\bcincuenta y cuatro\b/g, '54'],
  [/\bcincuenta y cinco\b/g, '55'],
  [/\bsesenta y uno\b|\bsesenta y un\b/g, '61'],
  [/\bsesenta y dos\b/g, '62'],
  [/\bsesenta y tres\b/g, '63'],
  [/\bsesenta y cuatro\b/g, '64'],
  [/\bsesenta y cinco\b/g, '65'],
  [/\bsetenta y uno\b|\bsetenta y un\b/g, '71'],
  [/\bsetenta y dos\b/g, '72'],
  [/\bsetenta y tres\b/g, '73'],
  [/\bsetenta y cuatro\b/g, '74'],
  [/\bsetenta y cinco\b/g, '75'],
  [/\bochenta y uno\b|\bochenta y un\b/g, '81'],
  [/\bochenta y dos\b/g, '82'],
  [/\bochenta y tres\b/g, '83'],
  [/\bochenta y cuatro\b/g, '84'],
  [/\bochenta y cinco\b/g, '85'],
  // English 11-85
  [/\beleven\b/g, '11'],
  [/\btwelve\b/g, '12'],
  [/\bthirteen\b/g, '13'],
  [/\bfourteen\b/g, '14'],
  [/\bfifteen\b/g, '15'],
  [/\bsixteen\b/g, '16'],
  [/\bseventeen\b/g, '17'],
  [/\beighteen\b/g, '18'],
  [/\btwenty[\s-]one\b/g, '21'],
  [/\btwenty[\s-]two\b/g, '22'],
  [/\btwenty[\s-]three\b/g, '23'],
  [/\btwenty[\s-]four\b/g, '24'],
  [/\btwenty[\s-]five\b/g, '25'],
  [/\btwenty[\s-]six\b/g, '26'],
  [/\btwenty[\s-]seven\b/g, '27'],
  [/\btwenty[\s-]eight\b/g, '28'],
  [/\bthirty[\s-]one\b/g, '31'],
  [/\bthirty[\s-]two\b/g, '32'],
  [/\bthirty[\s-]three\b/g, '33'],
  [/\bthirty[\s-]four\b/g, '34'],
  [/\bthirty[\s-]five\b/g, '35'],
  [/\bthirty[\s-]six\b/g, '36'],
  [/\bthirty[\s-]seven\b/g, '37'],
  [/\bthirty[\s-]eight\b/g, '38'],
  [/\bforty[\s-]one\b/g, '41'],
  [/\bforty[\s-]two\b/g, '42'],
  [/\bforty[\s-]three\b/g, '43'],
  [/\bforty[\s-]four\b/g, '44'],
  [/\bforty[\s-]five\b/g, '45'],
  [/\bforty[\s-]six\b/g, '46'],
  [/\bforty[\s-]seven\b/g, '47'],
  [/\bforty[\s-]eight\b/g, '48'],
];

const SINGLE_DIGIT_WORD: Record<string, string> = {
  uno: '1',
  un: '1',
  one: '1',
  dos: '2',
  two: '2',
  tres: '3',
  three: '3',
  cuatro: '4',
  four: '4',
  cinco: '5',
  five: '5',
  seis: '6',
  six: '6',
  siete: '7',
  seven: '7',
  ocho: '8',
  eight: '8',
};

const DIGIT_WORD_PATTERN = Object.keys(SINGLE_DIGIT_WORD).join('|');
const DIGIT_PAIR_REGEX = new RegExp(`\\b(${DIGIT_WORD_PATTERN})\\s+(${DIGIT_WORD_PATTERN})\\b`, 'g');

export function normalizeSpokenNumbers(text: string): string {
  let out = text;
  for (const [pattern, replacement] of COMPOUND_NUMBER_MAP) {
    out = out.replace(pattern, replacement);
  }
  // Convert spoken digit pairs like "uno seis" -> "16" or "cuatro ocho" -> "48"
  out = out.replace(DIGIT_PAIR_REGEX, (match, d1: string, d2: string) => {
    const combined = `${SINGLE_DIGIT_WORD[d1]}${SINGLE_DIGIT_WORD[d2]}`;
    return isValidFdi(combined) ? combined : match;
  });
  // Also handle spaced numeric digits like "1 6" -> "16" when preceded by tooth cue or standalone pair
  out = out.replace(/\b([1-8])\s+([1-8])\b/g, (match, d1: string, d2: string) => {
    const combined = `${d1}${d2}`;
    return isValidFdi(combined) ? combined : match;
  });
  return out;
}

const TOOL_PATTERNS: Array<{ tool: VoiceOdontogramaTool; regex: RegExp }> = [
  // Multi-word / specific phrases first
  {
    tool: 'extraccion_indicada',
    regex: /\b(extraccion\s+indicada|extraccion|exodoncia|extraer|sacar|extraction)\b/,
  },
  {
    tool: 'endodoncia',
    regex: /\b(tratamiento\s+de\s+conductos?|endodoncia|conductos?|root\s+canal)\b/,
  },
  {
    tool: 'caries',
    regex: /\b(caries|cariada|cariado|picadura|picada|cavitacion|cavity)\b/,
  },
  {
    tool: 'obturacion',
    regex: /\b(obturacion|obturado|obturada|resina|amalgama|empaste|restauracion|curacion|filling|resin)\b/,
  },
  {
    tool: 'sellante',
    regex: /\b(sellante|sellador|sellado|sealant)\b/,
  },
  {
    tool: 'fractura',
    regex: /\b(fractura|fracturado|fracturada|roto|rota|fisura|fracture|broken)\b/,
  },
  {
    tool: 'corona',
    regex: /\b(corona|funda|crown)\b/,
  },
  {
    tool: 'ausente',
    regex: /\b(ausente|faltante|perdida|perdido|no\s+presente|missing)\b/,
  },
  {
    tool: 'implante',
    regex: /\b(implante|implant)\b/,
  },
  {
    tool: 'protesis',
    regex: /\b(protesis|puente|prosthesis|bridge)\b/,
  },
  {
    tool: 'sano',
    regex: /\b(sano|sana|limpiar|borrar|quitar|eliminar|healthy|clear)\b/,
  },
];

function detectTool(segment: string): VoiceOdontogramaTool | null {
  for (const entry of TOOL_PATTERNS) {
    if (entry.regex.test(segment)) {
      return entry.tool;
    }
  }
  return null;
}

function detectSurfaces(segment: string, fdi: string): { surfaces: OdontogramaSurfaceKey[]; explicit: boolean } {
  // Check "all / complete"
  if (/\b(todas(\s+las\s+caras)?|completa|completo|toda\s+la\s+corona|all(\s+surfaces)?)\b/.test(segment)) {
    return { surfaces: [...ALL_SURFACE_KEYS], explicit: true };
  }

  const found = new Set<OdontogramaSurfaceKey>();

  // Dental abbreviations (MOD, MO, DO, OM, OD, MV, DV, MP, DP, ML, DL)
  const abbrevMatches = segment.match(/\b(mod|mo|do|om|od|mv|dv|mp|dp|ml|dl)\b/g);
  if (abbrevMatches) {
    for (const abbr of abbrevMatches) {
      // Avoid confusing "od" ("órgano dental") before a tooth number with Oclusal-Distal
      if (abbr === 'od' && /\bod\s+\d{2}\b/.test(segment)) continue;
      for (const ch of abbr) {
        if (ch === 'm') found.add(resolveAnatomicalSurface(fdi, 'mesial'));
        if (ch === 'o') found.add(resolveAnatomicalSurface(fdi, 'oclusal'));
        if (ch === 'd') found.add(resolveAnatomicalSurface(fdi, 'distal'));
        if (ch === 'v') found.add(resolveAnatomicalSurface(fdi, 'vestibular'));
        if (ch === 'p') found.add(resolveAnatomicalSurface(fdi, 'palatino'));
        if (ch === 'l') found.add(resolveAnatomicalSurface(fdi, 'lingual'));
      }
    }
  }

  if (/\b(oclusal|occlusal|incisal|centro|central)\b/.test(segment)) {
    found.add(resolveAnatomicalSurface(fdi, 'oclusal'));
  }
  if (/\b(vestibular|bucal|buccal|labial)\b/.test(segment)) {
    found.add(resolveAnatomicalSurface(fdi, 'vestibular'));
  }
  if (/\b(palatino|palatina|palatal)\b/.test(segment)) {
    found.add(resolveAnatomicalSurface(fdi, 'palatino'));
  }
  if (/\b(lingual)\b/.test(segment)) {
    found.add(resolveAnatomicalSurface(fdi, 'lingual'));
  }
  if (/\b(mesial|mesio)\b/.test(segment)) {
    found.add(resolveAnatomicalSurface(fdi, 'mesial'));
  }
  if (/\b(distal|disto)\b/.test(segment)) {
    found.add(resolveAnatomicalSurface(fdi, 'distal'));
  }

  if (found.size > 0) {
    return { surfaces: Array.from(found), explicit: true };
  }
  // Default per approved spec: center surface (Oclusal / Incisal)
  return { surfaces: ['center'], explicit: false };
}

function splitIntoCommandSegments(normalized: string): string[] {
  // First split by punctuation (, ; .)
  const rough = normalized
    .split(/[,;.\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments: string[] = [];
  for (const part of rough) {
    // Split on " y " / " and " ONLY when followed by a new tooth cue or a new control verb
    const subParts = part
      .split(/\s+(?:y|and)\s+(?=(?:pieza|diente|muela|organo|tooth|limpiar|borrar|nota|deshacer|guardar|pausar|herramienta)\b)/g)
      .map((s) => s.trim())
      .filter(Boolean);
    segments.push(...subParts);
  }
  return segments;
}

export interface ParseVoiceOptions {
  /** When true (microphone mode), ignores transcripts that do not include the "Apolonia" prefix. */
  requireWakePrefix?: boolean;
}

export function parseOdontogramaVoiceTranscript(
  rawTranscript: string,
  currentActiveTool: VoiceOdontogramaTool,
  options: ParseVoiceOptions = {}
): ParseVoiceResult {
  const rawTrimmed = rawTranscript.trim();
  if (!rawTrimmed) {
    return { actions: [], ignoredNumbers: [], rawTranscript };
  }

  const extracted = extractApoloniaCommandPayload(rawTrimmed);
  if (options.requireWakePrefix && !extracted) {
    return { actions: [], ignoredNumbers: [], rawTranscript };
  }

  const trimmed = extracted ?? rawTrimmed;
  if (!trimmed) {
    return { actions: [], ignoredNumbers: [], rawTranscript };
  }

  // Check note command BEFORE aggressive normalization so we preserve note wording/case
  const strippedRaw = stripAccents(trimmed);
  const noteMatch = strippedRaw.match(
    /^(?:agregar\s+|poner\s+)?nota\s+(?:en\s+)?(?:(?:la\s+)?(?:pieza|diente|muela|organo(?:\s+dental)?|tooth)\s+)?([a-z0-9\s]{1,22}?)[:\-,]?\s+(?:que\s+diga\s+)?(.+)$/i
  );
  if (noteMatch) {
    const numCandidate = normalizeSpokenNumbers(noteMatch[1].toLowerCase()).match(/\b(\d{2})\b/);
    if (numCandidate && isValidFdi(numCandidate[1])) {
      // Extract original note substring from rawTranscript using approximate tail match
      const cleanNote = noteMatch[2].trim();
      const idx = strippedRaw.toLowerCase().lastIndexOf(cleanNote.toLowerCase());
      const originalNote = idx >= 0 ? trimmed.slice(idx).trim() : cleanNote;
      if (originalNote) {
        return {
          actions: [{ type: 'ADD_NOTE', fdi: numCandidate[1], note: originalNote }],
          ignoredNumbers: [],
          rawTranscript,
        };
      }
    }
  }

  const lowerClean = stripAccents(trimmed.toLowerCase()).replace(/[¿?¡!"]/g, ' ').replace(/\s+/g, ' ').trim();
  const normalized = normalizeSpokenNumbers(lowerClean);
  const segments = splitIntoCommandSegments(normalized);

  const actions: OdontogramaVoiceAction[] = [];
  const ignoredNumbers: string[] = [];
  const detectedFdis: string[] = [];
  let runningTool: VoiceOdontogramaTool = currentActiveTool;
  let usedImplicitTool = false;
  let usedImplicitSurface = false;
  let hasExplicitSurface = false;

  for (const seg of segments) {
    // 1. Global control commands
    if (/\b(deshacer|revertir|cancelar\s+ultimo|paso\s+atras|undo)\b/.test(seg)) {
      actions.push({ type: 'UNDO' });
      continue;
    }
    if (/\b(guardar\s+(?:el\s+)?odonto\s*grama|guardar\s+cambios|guardar|save\s+odonto\s*gram|save)\b/.test(seg)) {
      actions.push({ type: 'SAVE' });
      continue;
    }
    if (/\b(pausar(\s+agente)?|detener(\s+escucha)?|dejar\s+de\s+escuchar|silenciar\s+microfono|pause|stop\s+listening)\b/.test(seg)) {
      actions.push({ type: 'PAUSE' });
      continue;
    }

    // 2. Dentition switch
    if (/\b(denticion|vista|modo)\b/.test(seg) && /\b(infantil|temporal|decidua|nino|ninos|primary|child)\b/.test(seg)) {
      actions.push({ type: 'SET_DENTITION', denticion: 'infantil' });
      continue;
    }
    if (/\b(denticion|vista|modo)\b/.test(seg) && /\b(mixta|mixto|ambas|mixed)\b/.test(seg)) {
      actions.push({ type: 'SET_DENTITION', denticion: 'mixta' });
      continue;
    }
    if (/\b(denticion|vista|modo)\b/.test(seg) && /\b(adulto|permanente|adult)\b/.test(seg)) {
      actions.push({ type: 'SET_DENTITION', denticion: 'adulto' });
      continue;
    }

    // 3. Extract candidate 2-digit numbers
    const allNums = seg.match(/\b\d{2}\b/g) || [];
    const validFdis: string[] = [];
    for (const n of allNums) {
      if (isValidFdi(n)) {
        if (!validFdis.includes(n)) validFdis.push(n);
        if (!detectedFdis.includes(n)) detectedFdis.push(n);
      } else {
        ignoredNumbers.push(n);
      }
    }

    const detectedTool = detectTool(seg);

    // 4. Tool-only command (no numbers attempted): switches active tool for subsequent dictated teeth
    if (validFdis.length === 0) {
      if (allNums.length === 0 && detectedTool) {
        runningTool = detectedTool;
        actions.push({ type: 'SET_ACTIVE_TOOL', tool: detectedTool });
      }
      continue;
    }

    // 5. Tooth command(s) with explicit or active tool
    const effectiveTool = detectedTool || runningTool;
    if (detectedTool) {
      runningTool = detectedTool;
    } else {
      usedImplicitTool = true;
    }

    for (const fdi of validFdis) {
      if (effectiveTool === 'sano') {
        actions.push({ type: 'CLEAR_TOOTH', fdi });
      } else if (SURFACE_TOOLS.has(effectiveTool)) {
        const { surfaces, explicit } = detectSurfaces(seg, fdi);
        if (explicit) {
          hasExplicitSurface = true;
        } else {
          usedImplicitSurface = true;
        }
        actions.push({
          type: 'PAINT_SURFACE',
          fdi,
          tool: effectiveTool as OdontogramaSurfaceCondition,
          surfaces,
          surfaceLabelsEs: surfaces.map((s) => getSurfaceLabelForVoice(fdi, s, true)),
          surfaceLabelsEn: surfaces.map((s) => getSurfaceLabelForVoice(fdi, s, false)),
        });
      } else if (TOOTH_STATE_TOOLS.has(effectiveTool)) {
        actions.push({
          type: 'SET_TOOTH_STATE',
          fdi,
          tool: effectiveTool as Exclude<OdontogramaToothState, 'normal'>,
        });
      }
    }
  }

  return {
    actions,
    ignoredNumbers,
    rawTranscript,
    usedImplicitTool,
    usedImplicitSurface,
    hasExplicitSurface,
    detectedFdis,
  };
}

/**
 * Detects a draft-cancellation phrase like "cancelar", "Apolonia cancelar", "olvídalo",
 * without colliding with "cancelar último" (UNDO).
 */
export function isCancelDraftCommand(rawTranscript: string): boolean {
  const cleaned = stripAccents(rawTranscript.toLowerCase())
    .replace(/[¿?¡!"'.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  return /^(?:(?:oye|hey|hola|ok)\s+)?(?:a?pol+onia\s+)?(?:cancelar|cancela|olvidalo|olvida|abortar|cancel|abort)$/.test(
    cleaned
  );
}

function hasToothDraftProgressCue(text: string): boolean {
  const cleaned = stripAccents(text.toLowerCase()).trim();
  if (!cleaned) return false;
  return (
    /\d/.test(cleaned) ||
    /\b(pieza|diente|muela|organo|tooth|nota|denticion|vista|modo|herramienta|limpiar|borrar|deshacer|guardar|pausar)\b/.test(
      cleaned
    ) ||
    new RegExp(`\\b(${DIGIT_WORD_PATTERN})\\b`).test(cleaned)
  );
}

function extractValidFdisFromText(text: string): string[] {
  const lowerClean = stripAccents(text.toLowerCase()).replace(/[¿?¡!"]/g, ' ').replace(/\s+/g, ' ').trim();
  const normalized = normalizeSpokenNumbers(lowerClean);
  const nums = normalized.match(/\b\d{2}\b/g) || [];
  const valid: string[] = [];
  for (const n of nums) {
    if (isValidFdi(n) && !valid.includes(n)) {
      valid.push(n);
    }
  }
  return valid;
}

/**
 * Evaluates a spoken transcript against an optional multi-stage dictation draft:
 *  - Stage 1 (`awaiting_tooth`, 6s): after "Apolonia" / "Apolonia pieza", waits for FDI number.
 *  - Stage 2 (`awaiting_tool`, 6s): after tooth FDI with no tool yet, waits for explicit tool;
 *    if timeout expires, cancels silently without painting anything (Option A).
 *  - Stage 3 (`awaiting_surface`, 3s): after tooth + surface tool with no surface yet, waits 3s
 *    for anatomical position; if timeout expires, auto-commits default Oclusal/Incisal (`center`).
 */
export function evaluateStagedVoiceTranscript(
  rawTranscript: string,
  currentDraft: VoicePendingDraft | null,
  currentActiveTool: VoiceOdontogramaTool
): StagedVoiceResolution {
  const trimmed = rawTranscript.trim();
  if (!trimmed) return { kind: 'IGNORE' };

  const mentionsApolonia = hasApoloniaMention(trimmed);

  // Explicit draft cancellation ("cancelar", "Apolonia cancelar", "olvídalo")
  if (isCancelDraftCommand(trimmed)) {
    return currentDraft || mentionsApolonia ? { kind: 'CANCEL_DRAFT' } : { kind: 'IGNORE' };
  }

  let combined = '';
  let startedFresh = false;

  if (mentionsApolonia) {
    startedFresh = true;
    const payload = extractApoloniaCommandPayload(trimmed);
    if (!payload) {
      return {
        kind: 'BUFFER',
        draft: {
          stage: 'awaiting_tooth',
          accumulatedPayload: '',
          timeoutMs: VOICE_STAGE_TIMEOUT_TOOTH_MS,
          commitOnTimeout: false,
        },
      };
    }
    combined = payload;
  } else {
    if (!currentDraft) {
      return { kind: 'IGNORE' };
    }
    combined = currentDraft.accumulatedPayload
      ? `${currentDraft.accumulatedPayload} ${trimmed}`
      : trimmed;
  }

  // Handle note commands (complete or waiting for tooth / note body)
  const strippedCombined = stripAccents(combined).trim();
  if (/^(?:agregar\s+|poner\s+)?nota\b/i.test(strippedCombined)) {
    const parsedNote = parseOdontogramaVoiceTranscript(combined, currentActiveTool);
    if (parsedNote.actions.some((a) => a.type === 'ADD_NOTE')) {
      return { kind: 'EXECUTE', payload: combined, parsed: parsedNote };
    }
    const noteFdis = extractValidFdisFromText(strippedCombined);
    if (noteFdis.length > 0) {
      return {
        kind: 'BUFFER',
        draft: {
          stage: 'awaiting_note',
          accumulatedPayload: combined,
          fdi: noteFdis[0],
          timeoutMs: VOICE_STAGE_TIMEOUT_NOTE_MS,
          commitOnTimeout: false,
        },
      };
    }
    return {
      kind: 'BUFFER',
      draft: {
        stage: 'awaiting_tooth',
        accumulatedPayload: combined,
        timeoutMs: VOICE_STAGE_TIMEOUT_TOOTH_MS,
        commitOnTimeout: false,
      },
    };
  }

  const parsed = parseOdontogramaVoiceTranscript(combined, currentActiveTool);
  const detectedFdis = parsed.detectedFdis ?? [];
  const primaryFdi = detectedFdis[0];

  // If continuing `awaiting_surface`, only an explicit surface completes it; chatter keeps the 3s timer running
  if (!startedFresh && currentDraft?.stage === 'awaiting_surface') {
    if (parsed.hasExplicitSurface && parsed.actions.length > 0) {
      return { kind: 'EXECUTE', payload: combined, parsed };
    }
    return { kind: 'KEEP_DRAFT' };
  }

  // Case 1: No actions and no valid FDI yet (e.g. "Apolonia pieza", "Apolonia pieza 3")
  if (parsed.actions.length === 0 && detectedFdis.length === 0) {
    // Invalid FDI number spoken (e.g. "Apolonia pieza 99") -> let editor report invalid FDI immediately
    if (parsed.ignoredNumbers.length > 0) {
      return { kind: 'EXECUTE', payload: combined, parsed };
    }
    if (startedFresh) {
      return {
        kind: 'BUFFER',
        draft: {
          stage: 'awaiting_tooth',
          accumulatedPayload: hasToothDraftProgressCue(combined) ? combined : '',
          timeoutMs: VOICE_STAGE_TIMEOUT_TOOTH_MS,
          commitOnTimeout: false,
        },
      };
    }
    if (currentDraft?.stage === 'awaiting_tooth' && hasToothDraftProgressCue(trimmed)) {
      return {
        kind: 'BUFFER',
        draft: {
          stage: 'awaiting_tooth',
          accumulatedPayload: combined,
          timeoutMs: VOICE_STAGE_TIMEOUT_TOOTH_MS,
          commitOnTimeout: false,
        },
      };
    }
    return { kind: 'KEEP_DRAFT' };
  }

  // Case 2: Tooth FDI detected WITHOUT explicit tool and WITHOUT explicit surface -> wait for tool (6s, Option A)
  if (detectedFdis.length > 0 && parsed.usedImplicitTool && !parsed.hasExplicitSurface) {
    if (!startedFresh && currentDraft?.stage === 'awaiting_tool') {
      const addedFdis = extractValidFdisFromText(trimmed);
      if (addedFdis.length === 0) {
        // Unrelated chatter while waiting for a tool: keep existing draft and timer untouched
        return { kind: 'KEEP_DRAFT' };
      }
    }
    return {
      kind: 'BUFFER',
      draft: {
        stage: 'awaiting_tool',
        accumulatedPayload: combined,
        fdi: primaryFdi,
        timeoutMs: VOICE_STAGE_TIMEOUT_TOOL_MS,
        commitOnTimeout: false,
      },
    };
  }

  // Case 3: Surface tool on tooth WITHOUT explicit surface yet -> wait 3s for position (silence = Oclusal/Incisal)
  const lastAction = parsed.actions[parsed.actions.length - 1];
  if (parsed.usedImplicitSurface && lastAction?.type === 'PAINT_SURFACE') {
    return {
      kind: 'BUFFER',
      draft: {
        stage: 'awaiting_surface',
        accumulatedPayload: combined,
        fdi: lastAction.fdi,
        tool: lastAction.tool,
        timeoutMs: VOICE_STAGE_TIMEOUT_SURFACE_MS,
        commitOnTimeout: true,
      },
    };
  }

  // Case 4: Complete command (whole-tooth tool, surface tool + explicit surface, global control, tool switch, etc.)
  return { kind: 'EXECUTE', payload: combined, parsed };
}

/**
 * Computes how long (ms) the voice agent should wait on a stable interim transcript
 * before executing early, or `null` if it MUST wait for more speech / Chrome's `isFinal`.
 */
export function getStagedFastExecDelayMs(
  rawTranscript: string,
  currentDraft: VoicePendingDraft | null,
  currentActiveTool: VoiceOdontogramaTool,
  isArmed: boolean
): number | null {
  const wake = detectWakeWordCommand(rawTranscript);
  if (!isArmed) {
    if (wake?.kind === 'ACTIVATE') {
      if (!wake.remainder) return 550;
      return getStagedFastExecDelayMs(`Apolonia ${wake.remainder}`, null, currentActiveTool, true);
    }
    return null;
  }

  if (wake?.kind === 'DEACTIVATE') return 550;
  if (wake?.kind === 'ACTIVATE') {
    return wake.remainder
      ? getStagedFastExecDelayMs(`Apolonia ${wake.remainder}`, null, currentActiveTool, true)
      : null;
  }

  // Allow "Apolonia" + pause + "desactivar" to deactivate swiftly
  if (currentDraft?.stage === 'awaiting_tooth' && !currentDraft.accumulatedPayload) {
    const combinedWake = detectWakeWordCommand(`Apolonia ${rawTranscript}`);
    if (combinedWake?.kind === 'DEACTIVATE') return 550;
  }

  const resolution = evaluateStagedVoiceTranscript(rawTranscript, currentDraft, currentActiveTool);

  if (resolution.kind === 'CANCEL_DRAFT') return 550;
  if (resolution.kind === 'IGNORE' || resolution.kind === 'KEEP_DRAFT') return null;

  if (resolution.kind === 'BUFFER') {
    // Wait full 3s for position when a surface tool was dictated without explicit surface;
    // never fast-execute while waiting for tooth, tool, or note body.
    return resolution.draft.commitOnTimeout ? resolution.draft.timeoutMs : null;
  }

  const { parsed, payload } = resolution;
  if (parsed.actions.length === 0) return null;

  // Notes need a wider pause so long sentences aren't cut short
  if (parsed.actions.some((a) => a.type === 'ADD_NOTE')) return 1400;

  // Tooth + explicit surface without explicit tool (e.g. "Apolonia pieza 34 mesial")
  if (parsed.usedImplicitTool) return 1200;

  // Standalone tool word without "herramienta" (e.g. "Apolonia caries" before "pieza 34")
  if (
    parsed.actions.length === 1 &&
    parsed.actions[0].type === 'SET_ACTIVE_TOOL' &&
    !/\b(herramienta|modo|seleccionar|cambiar|tool|mode)\b/i.test(stripAccents(payload))
  ) {
    return 1350;
  }

  // Complete explicit command (e.g. "Apolonia pieza 34 caries mesial", "Apolonia pieza 36 endodoncia", "Apolonia deshacer")
  return 650;
}

/**
 * Convenience wrapper for stateless interim delay evaluation (no active draft).
 */
export function getFastExecDelayMs(
  rawTranscript: string,
  currentActiveTool: VoiceOdontogramaTool,
  isArmed: boolean
): number | null {
  return getStagedFastExecDelayMs(rawTranscript, null, currentActiveTool, isArmed);
}
