import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractVoiceSelectionIndex,
  getSystemFastExecDelayMs,
  matchPatientsByVoice,
  parseSystemVoiceCommand,
  type VoicePatientCandidate,
} from './systemVoiceParser.ts';

const SAMPLE_PATIENTS: VoicePatientCandidate[] = [
  { id: 'p1', numeroExpediente: 'EXP-2026-0101', nombre: 'Camila', apellidos: 'Fernández Ruiz', telefonoPrincipal: '5511223344' },
  { id: 'p2', numeroExpediente: 'EXP-2026-0102', nombre: 'Alejandro', apellidos: 'Morales Vega', telefonoPrincipal: '5599887766' },
  { id: 'p3', numeroExpediente: 'EXP-2026-0103', nombre: 'Mateo', apellidos: 'Delgado Soto', telefonoPrincipal: '5544332211' },
];

test('parses patient search, selection, expediente, and consultation commands', () => {
  assert.deepEqual(parseSystemVoiceCommand('Apolonia buscar paciente Camila'), {
    type: 'SEARCH_PATIENT',
    query: 'camila',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia buscar paciente'), {
    type: 'SEARCH_PATIENT',
    query: '',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia seleccionar paciente Alejandro Morales'), {
    type: 'SELECT_PATIENT',
    query: 'alejandro morales',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia seleccionar paciente primero'), {
    type: 'SELECT_PATIENT',
    query: '',
    selectFirst: true,
    selectIndex: 0,
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia seleccionar segundo'), {
    type: 'SELECT_PATIENT',
    query: '',
    selectFirst: undefined,
    selectIndex: 1,
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia seleccionar paciente'), {
    type: 'SELECT_PATIENT',
    query: '',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia abrir expediente'), {
    type: 'OPEN_EXPEDIENTE',
    query: '',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia abrir expediente Camila'), {
    type: 'OPEN_EXPEDIENTE',
    query: 'camila',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia abrir consulta'), {
    type: 'OPEN_CONSULTA',
    query: '',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia iniciar consulta Mateo'), {
    type: 'OPEN_CONSULTA',
    query: 'mateo',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia cerrar consulta'), {
    type: 'CLOSE_CONSULTA',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia cierra la consulta'), {
    type: 'CLOSE_CONSULTA',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia salir de la consulta'), {
    type: 'CLOSE_CONSULTA',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia regresar a la página de inicio'), {
    type: 'GO_HOME',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia volver a inicio'), {
    type: 'GO_HOME',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia inicio'), {
    type: 'GO_HOME',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia cerrar expediente'), {
    type: 'CLOSE_EXPEDIENTE',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia salir del expediente'), {
    type: 'CLOSE_EXPEDIENTE',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia regresar a expediente'), {
    type: 'RETURN_TO_EXPEDIENTE',
  });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia volver al expediente'), {
    type: 'RETURN_TO_EXPEDIENTE',
  });
  assert.equal(extractVoiceSelectionIndex('el primero'), 0);
  assert.equal(extractVoiceSelectionIndex('segundo'), 1);
  assert.equal(extractVoiceSelectionIndex('Camila'), null);
});

test('parses all 8 consultation step commands by name and number without colliding with odontogram/camera', () => {
  assert.deepEqual(parseSystemVoiceCommand('Apolonia paso 1'), { type: 'GO_TO_CONSULTA_STEP', step: 1 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia historial de consultas'), { type: 'GO_TO_CONSULTA_STEP', step: 1 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia fotos clínicas'), { type: 'GO_TO_CONSULTA_STEP', step: 2 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia paso dos'), { type: 'GO_TO_CONSULTA_STEP', step: 2 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia odontograma'), { type: 'GO_TO_CONSULTA_STEP', step: 3 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia Odonto Grama'), { type: 'GO_TO_CONSULTA_STEP', step: 3 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia ir al odonto grama'), { type: 'GO_TO_CONSULTA_STEP', step: 3 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia abrir odontograma'), { type: 'GO_TO_CONSULTA_STEP', step: 3 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia paso 3 odontograma'), { type: 'GO_TO_CONSULTA_STEP', step: 3 });
  assert.deepEqual(parseSystemVoiceCommand('Polonia Odonto Grama'), { type: 'GO_TO_CONSULTA_STEP', step: 3 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia tratamientos'), { type: 'GO_TO_CONSULTA_STEP', step: 4 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia plan de tratamiento'), { type: 'GO_TO_CONSULTA_STEP', step: 4 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia generar recetas'), { type: 'GO_TO_CONSULTA_STEP', step: 5 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia recetas'), { type: 'GO_TO_CONSULTA_STEP', step: 5 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia notas de consulta'), { type: 'GO_TO_CONSULTA_STEP', step: 6 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia resumen del paciente'), { type: 'GO_TO_CONSULTA_STEP', step: 7 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia finalizar consulta'), { type: 'GO_TO_CONSULTA_STEP', step: 8 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia siguiente paso'), { type: 'NEXT_CONSULTA_STEP' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia paso anterior'), { type: 'PREV_CONSULTA_STEP' });

  // Must NOT collide with odontogram or camera actions
  assert.equal(parseSystemVoiceCommand('Apolonia guardar odontograma'), null);
  assert.equal(parseSystemVoiceCommand('Apolonia guardar odonto grama'), null);
  assert.equal(parseSystemVoiceCommand('Apolonia nota en pieza 26 dolor al frío'), null);
  assert.equal(parseSystemVoiceCommand('Apolonia toma foto'), null);
  assert.equal(parseSystemVoiceCommand('Apolonia activa cámara'), null);
  assert.equal(parseSystemVoiceCommand('Apolonia pieza 34 caries mesial'), null);
});

test('matches patients accurately by first name, surname, accent-insensitive, or expediente digits', () => {
  const m1 = matchPatientsByVoice('Camila', SAMPLE_PATIENTS);
  assert.equal(m1[0]?.id, 'p1');

  const m2 = matchPatientsByVoice('fernandez', SAMPLE_PATIENTS);
  assert.equal(m2[0]?.id, 'p1');

  const m3 = matchPatientsByVoice('0102', SAMPLE_PATIENTS);
  assert.equal(m3[0]?.id, 'p2');

  const m4 = matchPatientsByVoice('Mateo Delgado', SAMPLE_PATIENTS);
  assert.equal(m4[0]?.id, 'p3');

  assert.equal(matchPatientsByVoice('Inexistente', SAMPLE_PATIENTS).length, 0);
});

test('fast interim delay waits when patient name is not yet dictated', () => {
  assert.equal(getSystemFastExecDelayMs('Apolonia buscar paciente', false), null);
  assert.equal(getSystemFastExecDelayMs('Apolonia seleccionar paciente', false), null);
  assert.equal(getSystemFastExecDelayMs('Apolonia buscar paciente Camila', false), 1100);
  assert.equal(getSystemFastExecDelayMs('Apolonia regresar a inicio', false), 500);
  assert.equal(getSystemFastExecDelayMs('Apolonia cerrar consulta', true), 500);
  assert.equal(getSystemFastExecDelayMs('Apolonia cerrar expediente', false), 500);
  assert.equal(getSystemFastExecDelayMs('Apolonia regresar a expediente', true), 500);
  assert.equal(getSystemFastExecDelayMs('Apolonia bajar', false), 350);
  assert.equal(getSystemFastExecDelayMs('Apolonia hasta abajo', true), 350);
  assert.equal(getSystemFastExecDelayMs('Apolonia paso 3', true), 500);
  assert.equal(getSystemFastExecDelayMs('Apolonia odontograma', true), 500);
});

test('parses scroll up/down/top/bottom commands without colliding with Go Home', () => {
  assert.deepEqual(parseSystemVoiceCommand('Apolonia bajar'), { type: 'SCROLL_DOWN' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia scroll para abajo'), { type: 'SCROLL_DOWN' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia scrollear hacia abajo'), { type: 'SCROLL_DOWN' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia para abajo'), { type: 'SCROLL_DOWN' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia subir'), { type: 'SCROLL_UP' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia scroll para arriba'), { type: 'SCROLL_UP' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia scrollear hacia arriba'), { type: 'SCROLL_UP' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia ir hasta abajo'), { type: 'SCROLL_BOTTOM' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia hasta abajo'), { type: 'SCROLL_BOTTOM' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia ir al final'), { type: 'SCROLL_BOTTOM' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia regresar al inicio del scroll'), { type: 'SCROLL_TOP' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia inicio del scroll'), { type: 'SCROLL_TOP' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia ir hasta arriba'), { type: 'SCROLL_TOP' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia subir todo'), { type: 'SCROLL_TOP' });

  // Must NOT hijack Go Home
  assert.deepEqual(parseSystemVoiceCommand('Apolonia regresar a la página de inicio'), { type: 'GO_HOME' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia regresar a inicio'), { type: 'GO_HOME' });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia inicio'), { type: 'GO_HOME' });
});
