import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VOICE_STAGE_TIMEOUT_SURFACE_MS,
  VOICE_STAGE_TIMEOUT_TOOL_MS,
  VOICE_STAGE_TIMEOUT_TOOTH_MS,
  detectWakeWordCommand,
  evaluateStagedVoiceTranscript,
  extractApoloniaCommandPayload,
  getFastExecDelayMs,
  getStagedFastExecDelayMs,
  hasApoloniaMention,
  isCancelDraftCommand,
  isValidFdi,
  normalizeWakeWordForDisplay,
  parseOdontogramaVoiceTranscript,
  resolveAnatomicalSurface,
} from './odontogramaVoiceParser.ts';

test('validates adult and primary FDI tooth codes and rejects invalid numbers', () => {
  assert.equal(isValidFdi('11'), true);
  assert.equal(isValidFdi('18'), true);
  assert.equal(isValidFdi('48'), true);
  assert.equal(isValidFdi('55'), true);
  assert.equal(isValidFdi('85'), true);

  assert.equal(isValidFdi('19'), false);
  assert.equal(isValidFdi('29'), false);
  assert.equal(isValidFdi('56'), false);
  assert.equal(isValidFdi('99'), false);
});

test('maps anatomical surfaces accurately across all 4 quadrants', () => {
  // Q1 (upper right)
  assert.equal(resolveAnatomicalSurface('16', 'oclusal'), 'center');
  assert.equal(resolveAnatomicalSurface('16', 'vestibular'), 'top');
  assert.equal(resolveAnatomicalSurface('16', 'palatino'), 'bottom');
  assert.equal(resolveAnatomicalSurface('16', 'mesial'), 'right');
  assert.equal(resolveAnatomicalSurface('16', 'distal'), 'left');

  // Q2 (upper left)
  assert.equal(resolveAnatomicalSurface('26', 'vestibular'), 'top');
  assert.equal(resolveAnatomicalSurface('26', 'palatino'), 'bottom');
  assert.equal(resolveAnatomicalSurface('26', 'mesial'), 'left');
  assert.equal(resolveAnatomicalSurface('26', 'distal'), 'right');

  // Q3 (lower left)
  assert.equal(resolveAnatomicalSurface('36', 'vestibular'), 'bottom');
  assert.equal(resolveAnatomicalSurface('36', 'lingual'), 'top');
  assert.equal(resolveAnatomicalSurface('36', 'mesial'), 'left');
  assert.equal(resolveAnatomicalSurface('36', 'distal'), 'right');

  // Q4 (lower right)
  assert.equal(resolveAnatomicalSurface('46', 'vestibular'), 'bottom');
  assert.equal(resolveAnatomicalSurface('46', 'lingual'), 'top');
  assert.equal(resolveAnatomicalSurface('46', 'mesial'), 'right');
  assert.equal(resolveAnatomicalSurface('46', 'distal'), 'left');
});

test('paints default center (Oclusal/Incisal) when no surface is dictated', () => {
  const res = parseOdontogramaVoiceTranscript('Pieza 16 caries', 'obturacion');
  assert.equal(res.actions.length, 1);
  assert.deepEqual(res.actions[0], {
    type: 'PAINT_SURFACE',
    fdi: '16',
    tool: 'caries',
    surfaces: ['center'],
    surfaceLabelsEs: ['Oclusal'],
    surfaceLabelsEn: ['Occlusal'],
  });
});

test('paints Incisal label on anterior teeth by default', () => {
  const res = parseOdontogramaVoiceTranscript('Diente 11 fractura', 'caries');
  assert.equal(res.actions.length, 1);
  assert.equal(res.actions[0].type, 'PAINT_SURFACE');
  if (res.actions[0].type === 'PAINT_SURFACE') {
    assert.deepEqual(res.actions[0].surfaces, ['center']);
    assert.deepEqual(res.actions[0].surfaceLabelsEs, ['Incisal']);
  }
});

test('parses explicit multiple surfaces and MOD abbreviations', () => {
  const res = parseOdontogramaVoiceTranscript('Pieza 26 resina en mesial y oclusal', 'caries');
  assert.equal(res.actions.length, 1);
  assert.equal(res.actions[0].type, 'PAINT_SURFACE');
  if (res.actions[0].type === 'PAINT_SURFACE') {
    assert.equal(res.actions[0].fdi, '26');
    assert.equal(res.actions[0].tool, 'obturacion');
    assert.deepEqual(res.actions[0].surfaces.sort(), ['center', 'left']);
  }

  const modRes = parseOdontogramaVoiceTranscript('Pieza 14 caries MOD', 'caries');
  assert.equal(modRes.actions.length, 1);
  if (modRes.actions[0].type === 'PAINT_SURFACE') {
    assert.deepEqual(modRes.actions[0].surfaces.sort(), ['center', 'left', 'right']);
  }

  const allRes = parseOdontogramaVoiceTranscript('Pieza 46 caries todas las caras', 'caries');
  assert.equal(allRes.actions.length, 1);
  if (allRes.actions[0].type === 'PAINT_SURFACE') {
    assert.equal(allRes.actions[0].surfaces.length, 5);
  }
});

test('parses spoken Spanish numbers and digit pairs', () => {
  const r1 = parseOdontogramaVoiceTranscript('Pieza dieciséis caries oclusal', 'caries');
  assert.equal(r1.actions.length, 1);
  assert.equal(r1.actions[0].type === 'PAINT_SURFACE' ? r1.actions[0].fdi : '', '16');

  const r2 = parseOdontogramaVoiceTranscript('Muela cuatro ocho extracción indicada', 'caries');
  assert.equal(r2.actions.length, 1);
  assert.deepEqual(r2.actions[0], {
    type: 'SET_TOOTH_STATE',
    fdi: '48',
    tool: 'extraccion_indicada',
  });

  const r3 = parseOdontogramaVoiceTranscript('Pieza treinta y seis conducto', 'caries');
  assert.equal(r3.actions.length, 1);
  assert.deepEqual(r3.actions[0], {
    type: 'SET_TOOTH_STATE',
    fdi: '36',
    tool: 'endodoncia',
  });

  const r4 = parseOdontogramaVoiceTranscript('Pieza cincuenta y cinco sellante', 'caries');
  assert.equal(r4.actions.length, 1);
  assert.equal(r4.actions[0].type === 'PAINT_SURFACE' ? r4.actions[0].fdi : '', '55');
});

test('parses all whole-tooth tools and synonyms', () => {
  const cases: Array<[string, string, string]> = [
    ['Pieza 11 corona', '11', 'corona'],
    ['Pieza 36 endodoncia', '36', 'endodoncia'],
    ['Pieza 48 exodoncia', '48', 'extraccion_indicada'],
    ['Pieza 38 ausente', '38', 'ausente'],
    ['Pieza 24 implante', '24', 'implante'],
    ['Pieza 25 puente', '25', 'protesis'],
  ];
  for (const [phrase, fdi, expectedTool] of cases) {
    const res = parseOdontogramaVoiceTranscript(phrase, 'caries');
    assert.deepEqual(res.actions, [{ type: 'SET_TOOTH_STATE', fdi, tool: expectedTool }]);
  }
});

test('supports continuous dictation using current active tool and multi-command phrases', () => {
  const toolOnly = parseOdontogramaVoiceTranscript('Herramienta sellante', 'caries');
  assert.deepEqual(toolOnly.actions, [{ type: 'SET_ACTIVE_TOOL', tool: 'sellante' }]);

  const toothOnly = parseOdontogramaVoiceTranscript('Pieza 26', 'sellante');
  assert.equal(toothOnly.actions.length, 1);
  assert.equal(toothOnly.actions[0].type === 'PAINT_SURFACE' ? toothOnly.actions[0].tool : '', 'sellante');

  const multi = parseOdontogramaVoiceTranscript(
    'Pieza 16 caries en mesial y oclusal y pieza 36 endodoncia',
    'caries'
  );
  assert.equal(multi.actions.length, 2);
  assert.equal(multi.actions[0].type, 'PAINT_SURFACE');
  assert.equal(multi.actions[1].type, 'SET_TOOTH_STATE');
  if (multi.actions[1].type === 'SET_TOOTH_STATE') {
    assert.equal(multi.actions[1].fdi, '36');
    assert.equal(multi.actions[1].tool, 'endodoncia');
  }
});

test('parses clear, notes, dentition switch, undo, save, pause, and flags invalid FDI', () => {
  assert.deepEqual(parseOdontogramaVoiceTranscript('Limpiar pieza 16', 'caries').actions, [
    { type: 'CLEAR_TOOTH', fdi: '16' },
  ]);
  assert.deepEqual(parseOdontogramaVoiceTranscript('Nota en pieza 26 dolor a la percusión', 'caries').actions, [
    { type: 'ADD_NOTE', fdi: '26', note: 'dolor a la percusión' },
  ]);
  assert.deepEqual(parseOdontogramaVoiceTranscript('Cambiar a dentición infantil', 'caries').actions, [
    { type: 'SET_DENTITION', denticion: 'infantil' },
  ]);
  assert.deepEqual(parseOdontogramaVoiceTranscript('Deshacer', 'caries').actions, [{ type: 'UNDO' }]);
  assert.deepEqual(parseOdontogramaVoiceTranscript('Guardar odontograma', 'caries').actions, [{ type: 'SAVE' }]);
  assert.deepEqual(parseOdontogramaVoiceTranscript('Pausar agente', 'caries').actions, [{ type: 'PAUSE' }]);

  const invalid = parseOdontogramaVoiceTranscript('Pieza 19 caries', 'caries');
  assert.equal(invalid.actions.length, 0);
  assert.deepEqual(invalid.ignoredNumbers, ['19']);
});

test('detects Apolonia activar / desactivar wake words including phonetic variants and remainder', () => {
  assert.deepEqual(detectWakeWordCommand('Apolonia activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Polonia activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('a Polonia activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Apolonía activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Polonía activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Polonio activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Bolonia activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Apolo activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Colonia activar'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Activar Apolonia'), { kind: 'ACTIVATE', remainder: '' });
  assert.deepEqual(detectWakeWordCommand('Apolonia activar, pieza 16 caries'), {
    kind: 'ACTIVATE',
    remainder: 'pieza 16 caries',
  });

  assert.deepEqual(detectWakeWordCommand('Apolonia desactivar'), { kind: 'DEACTIVATE' });
  assert.deepEqual(detectWakeWordCommand('a Polonia desactivar'), { kind: 'DEACTIVATE' });
  assert.deepEqual(detectWakeWordCommand('Desactivar Apolonia'), { kind: 'DEACTIVATE' });
  assert.deepEqual(detectWakeWordCommand('Apolonia pausar'), { kind: 'DEACTIVATE' });
  assert.deepEqual(detectWakeWordCommand('Apolonia deactivate'), { kind: 'DEACTIVATE' });

  // Normal clinical conversation should NOT trigger wake/sleep
  assert.equal(detectWakeWordCommand('Abre la boca por favor'), null);
  assert.equal(detectWakeWordCommand('Pieza 16 caries'), null);
});

test('extracts Apolonia-prefixed commands and ignores normal conversation when prefix is required', () => {
  // Single command with Apolonia prefix & real Chrome es-MX phonetic variants
  assert.equal(extractApoloniaCommandPayload('Apolonia pieza 34 caries mesial'), 'pieza 34 caries mesial');
  assert.equal(extractApoloniaCommandPayload('Polonia, pieza 16 resina oclusal'), 'pieza 16 resina oclusal');
  assert.equal(extractApoloniaCommandPayload('a Polonia bajar'), 'bajar');
  assert.equal(extractApoloniaCommandPayload('Polonía buscar paciente Camila'), 'buscar paciente Camila');
  assert.equal(extractApoloniaCommandPayload('Apolonio abrir consulta'), 'abrir consulta');
  assert.equal(extractApoloniaCommandPayload('Bolonia ir hasta abajo'), 'ir hasta abajo');
  assert.equal(extractApoloniaCommandPayload('Boloña pieza 16 caries'), 'pieza 16 caries');
  assert.equal(extractApoloniaCommandPayload('Apolo bajar'), 'bajar');
  assert.equal(extractApoloniaCommandPayload('Colonia bajar'), 'bajar');
  assert.equal(extractApoloniaCommandPayload('Oye Apolonia pieza 36 endodoncia'), 'pieza 36 endodoncia');

  assert.equal(normalizeWakeWordForDisplay('a Polonia pieza 34 caries'), 'Apolonia pieza 34 caries');
  assert.equal(normalizeWakeWordForDisplay('Polonía bajar'), 'Apolonia bajar');
  assert.equal(hasApoloniaMention('a Polonia'), true);
  assert.equal(hasApoloniaMention('Polonía'), true);
  // Patient address mentioning "colonia" must NOT trigger Apolonia!
  assert.equal(hasApoloniaMention('vivo en la colonia Roma Norte'), false);
  assert.equal(extractApoloniaCommandPayload('vivo en la colonia Roma Norte'), null);

  // Multiple Apolonia-prefixed commands in one utterance
  assert.equal(
    extractApoloniaCommandPayload('Apolonia pieza 34 caries mesial, Apolonia pieza 16 corona'),
    'pieza 34 caries mesial; pieza 16 corona'
  );

  // Conversation without Apolonia is ignored
  assert.equal(extractApoloniaCommandPayload('Te duele la pieza 34?'), null);
  assert.equal(extractApoloniaCommandPayload('Abre la boca, mira esta caries en la 16'), null);
  assert.equal(extractApoloniaCommandPayload('Apolonia'), null);

  assert.equal(hasApoloniaMention('Apolonia pieza 34'), true);
  assert.equal(hasApoloniaMention('Abre un poco más'), false);

  // Strict microphone mode (requireWakePrefix: true)
  const ignored = parseOdontogramaVoiceTranscript('Te duele la pieza 34 caries mesial', 'caries', {
    requireWakePrefix: true,
  });
  assert.equal(ignored.actions.length, 0);

  const single = parseOdontogramaVoiceTranscript('Apolonia pieza 34 caries mesial', 'obturacion', {
    requireWakePrefix: true,
  });
  assert.equal(single.actions.length, 1);
  assert.equal(single.actions[0].type, 'PAINT_SURFACE');
  if (single.actions[0].type === 'PAINT_SURFACE') {
    assert.equal(single.actions[0].fdi, '34');
    assert.equal(single.actions[0].tool, 'caries');
    assert.deepEqual(single.actions[0].surfaces, ['left']);
    assert.deepEqual(single.actions[0].surfaceLabelsEs, ['Mesial']);
  }

  const chained = parseOdontogramaVoiceTranscript(
    'Apolonia pieza 34 caries mesial, Apolonia pieza 16 corona',
    'caries',
    { requireWakePrefix: true }
  );
  assert.equal(chained.actions.length, 2);
  assert.equal(chained.actions[0].type, 'PAINT_SURFACE');
  assert.deepEqual(chained.actions[1], { type: 'SET_TOOTH_STATE', fdi: '16', tool: 'corona' });

  const note = parseOdontogramaVoiceTranscript('Apolonia nota en pieza 26 Dolor al frío', 'caries', {
    requireWakePrefix: true,
  });
  assert.deepEqual(note.actions, [{ type: 'ADD_NOTE', fdi: '26', note: 'Dolor al frío' }]);

  const undo = parseOdontogramaVoiceTranscript('Apolonia deshacer', 'caries', {
    requireWakePrefix: true,
  });
  assert.deepEqual(undo.actions, [{ type: 'UNDO' }]);

  // Manual keyboard mode (requireWakePrefix omitted / false): works both WITH and WITHOUT "Apolonia"
  const manualWithPrefix = parseOdontogramaVoiceTranscript('Apolonia pieza 34 caries mesial', 'caries');
  const manualWithoutPrefix = parseOdontogramaVoiceTranscript('pieza 34 caries mesial', 'caries');
  assert.deepEqual(manualWithPrefix.actions, manualWithoutPrefix.actions);
});

test('fast interim execution waits when tool is not yet spoken, and fires quickly on complete commands', () => {
  // Incomplete: tooth spoken without explicit tool -> MUST return null (wait for tool!)
  assert.equal(getFastExecDelayMs('Apolonia pieza 34', 'caries', true), null);
  assert.equal(getFastExecDelayMs('Apolonia pieza', 'caries', true), null);

  // Surface tool without explicit surface yet -> waits full 3s (3000ms) so doctor can add "mesial", "distal", etc.
  assert.equal(getFastExecDelayMs('Apolonia pieza 34 caries', 'caries', true), VOICE_STAGE_TIMEOUT_SURFACE_MS);

  // Standalone tool word without "herramienta" -> wait 1350ms in case tooth follows
  assert.equal(getFastExecDelayMs('Apolonia caries', 'caries', true), 1350);

  // Explicit complete commands -> fast (650ms)
  assert.equal(getFastExecDelayMs('Apolonia pieza 34 caries mesial', 'caries', true), 650);
  assert.equal(getFastExecDelayMs('Apolonia pieza 36 endodoncia', 'caries', true), 650);
  assert.equal(getFastExecDelayMs('Apolonia herramienta resina', 'caries', true), 650);
  assert.equal(getFastExecDelayMs('Apolonia deshacer', 'caries', true), 650);

  // Wake / sleep commands -> immediate (550ms)
  assert.equal(getFastExecDelayMs('Apolonia activar', 'caries', false), 550);
  assert.equal(getFastExecDelayMs('Apolonia desactivar', 'caries', true), 550);

  // Note -> generous pause (1400ms)
  assert.equal(getFastExecDelayMs('Apolonia nota en pieza 26 sensibilidad', 'caries', true), 1400);
});

test('staged voice buffer guides Apolonia -> Pieza -> Herramienta -> Posicion across pauses', () => {
  // Stage 1: "Apolonia" alone opens 6s awaiting_tooth window (Option A: does not commit on timeout)
  const s1 = evaluateStagedVoiceTranscript('Apolonia', null, 'caries');
  assert.equal(s1.kind, 'BUFFER');
  if (s1.kind !== 'BUFFER') return;
  assert.equal(s1.draft.stage, 'awaiting_tooth');
  assert.equal(s1.draft.timeoutMs, VOICE_STAGE_TIMEOUT_TOOTH_MS);
  assert.equal(s1.draft.commitOnTimeout, false);

  // Still Stage 1 if dentist pauses after saying "pieza"
  const s1b = evaluateStagedVoiceTranscript('pieza', s1.draft, 'caries');
  assert.equal(s1b.kind, 'BUFFER');
  if (s1b.kind !== 'BUFFER') return;
  assert.equal(s1b.draft.stage, 'awaiting_tooth');
  assert.equal(s1b.draft.timeoutMs, VOICE_STAGE_TIMEOUT_TOOTH_MS);

  // Stage 2: Tooth number arrives without repeating "Apolonia" -> 6s awaiting_tool (Option A: cancel on timeout)
  const s2 = evaluateStagedVoiceTranscript('34', s1b.draft, 'caries');
  assert.equal(s2.kind, 'BUFFER');
  if (s2.kind !== 'BUFFER') return;
  assert.equal(s2.draft.stage, 'awaiting_tool');
  assert.equal(s2.draft.fdi, '34');
  assert.equal(s2.draft.timeoutMs, VOICE_STAGE_TIMEOUT_TOOL_MS);
  assert.equal(s2.draft.commitOnTimeout, false);

  // Stage 3: Surface tool arrives -> 3s awaiting_surface (auto-commits Oclusal/Incisal on timeout)
  const s3 = evaluateStagedVoiceTranscript('caries', s2.draft, 'caries');
  assert.equal(s3.kind, 'BUFFER');
  if (s3.kind !== 'BUFFER') return;
  assert.equal(s3.draft.stage, 'awaiting_surface');
  assert.equal(s3.draft.fdi, '34');
  assert.equal(s3.draft.tool, 'caries');
  assert.equal(s3.draft.timeoutMs, VOICE_STAGE_TIMEOUT_SURFACE_MS);
  assert.equal(s3.draft.commitOnTimeout, true);

  // Final fragment: explicit surface arrives within 3s -> EXECUTE immediately!
  const s4 = evaluateStagedVoiceTranscript('mesial', s3.draft, 'caries');
  assert.equal(s4.kind, 'EXECUTE');
  if (s4.kind !== 'EXECUTE') return;
  assert.equal(s4.parsed.actions.length, 1);
  assert.deepEqual(s4.parsed.actions[0], {
    type: 'PAINT_SURFACE',
    fdi: '34',
    tool: 'caries',
    surfaces: ['left'],
    surfaceLabelsEs: ['Mesial'],
    surfaceLabelsEn: ['Mesial'],
  });

  // Fast-exec delay when completing awaiting_surface with "mesial" is 650ms
  assert.equal(getStagedFastExecDelayMs('mesial', s3.draft, 'caries', true), 650);
});

test('staged voice buffer executes whole-tooth tools immediately and works even with corona/inspeccionar active', () => {
  // Even if activeTool is 'corona' or 'inspeccionar', "Apolonia pieza 36" MUST wait in awaiting_tool (Option A)
  const withCorona = evaluateStagedVoiceTranscript('Apolonia pieza 36', null, 'corona');
  assert.equal(withCorona.kind, 'BUFFER');
  if (withCorona.kind !== 'BUFFER') return;
  assert.equal(withCorona.draft.stage, 'awaiting_tool');
  assert.equal(withCorona.draft.fdi, '36');
  assert.equal(withCorona.draft.commitOnTimeout, false);

  const withInspect = evaluateStagedVoiceTranscript('Apolonia pieza 36', null, 'inspeccionar');
  assert.equal(withInspect.kind, 'BUFFER');
  if (withInspect.kind !== 'BUFFER') return;
  assert.equal(withInspect.draft.stage, 'awaiting_tool');
  assert.equal(withInspect.draft.fdi, '36');

  // Speaking a whole-tooth tool completes immediately without waiting for surface
  const done = evaluateStagedVoiceTranscript('endodoncia', withInspect.draft, 'inspeccionar');
  assert.equal(done.kind, 'EXECUTE');
  if (done.kind !== 'EXECUTE') return;
  assert.deepEqual(done.parsed.actions, [{ type: 'SET_TOOTH_STATE', fdi: '36', tool: 'endodoncia' }]);
});

test('staged voice buffer handles cancellation, chatter filtering, fresh Apolonia override, and paused notes', () => {
  // Normal conversation with no draft is ignored
  assert.equal(evaluateStagedVoiceTranscript('Abre la boca, pieza 34', null, 'caries').kind, 'IGNORE');

  // Cancellation phrases (without colliding with "cancelar ultimo" / UNDO)
  assert.equal(isCancelDraftCommand('cancelar'), true);
  assert.equal(isCancelDraftCommand('Apolonia cancelar'), true);
  assert.equal(isCancelDraftCommand('olvídalo'), true);
  assert.equal(isCancelDraftCommand('Apolonia cancelar último'), false);

  const awaitingTool = evaluateStagedVoiceTranscript('Apolonia pieza 34', null, 'caries');
  assert.equal(awaitingTool.kind, 'BUFFER');
  if (awaitingTool.kind !== 'BUFFER') return;

  // Unrelated chatter while waiting for tool returns KEEP_DRAFT (does not pollute or reset timer)
  assert.equal(
    evaluateStagedVoiceTranscript('abre un poquito más por favor', awaitingTool.draft, 'caries').kind,
    'KEEP_DRAFT'
  );

  // Saying "cancelar" aborts the draft cleanly
  assert.equal(
    evaluateStagedVoiceTranscript('cancelar', awaitingTool.draft, 'caries').kind,
    'CANCEL_DRAFT'
  );

  // Starting a new "Apolonia ..." command replaces the old draft cleanly
  const override = evaluateStagedVoiceTranscript('Apolonia deshacer', awaitingTool.draft, 'caries');
  assert.equal(override.kind, 'EXECUTE');
  if (override.kind === 'EXECUTE') {
    assert.deepEqual(override.parsed.actions, [{ type: 'UNDO' }]);
  }

  // Note dictated with a pause after the tooth number
  const noteStart = evaluateStagedVoiceTranscript('Apolonia nota en pieza 26', null, 'caries');
  assert.equal(noteStart.kind, 'BUFFER');
  if (noteStart.kind !== 'BUFFER') return;
  assert.equal(noteStart.draft.stage, 'awaiting_note');
  assert.equal(noteStart.draft.fdi, '26');
  assert.equal(noteStart.draft.commitOnTimeout, false);

  const noteFinish = evaluateStagedVoiceTranscript('dolor al frío', noteStart.draft, 'caries');
  assert.equal(noteFinish.kind, 'EXECUTE');
  if (noteFinish.kind === 'EXECUTE') {
    assert.deepEqual(noteFinish.parsed.actions, [{ type: 'ADD_NOTE', fdi: '26', note: 'dolor al frío' }]);
  }
});
