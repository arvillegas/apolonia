import test from 'node:test';
import assert from 'node:assert/strict';
import {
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
});

test('parses all 8 consultation step commands by name and number without colliding with odontogram/camera', () => {
  assert.deepEqual(parseSystemVoiceCommand('Apolonia paso 1'), { type: 'GO_TO_CONSULTA_STEP', step: 1 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia historial de consultas'), { type: 'GO_TO_CONSULTA_STEP', step: 1 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia fotos clínicas'), { type: 'GO_TO_CONSULTA_STEP', step: 2 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia paso dos'), { type: 'GO_TO_CONSULTA_STEP', step: 2 });
  assert.deepEqual(parseSystemVoiceCommand('Apolonia odontograma'), { type: 'GO_TO_CONSULTA_STEP', step: 3 });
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
  assert.equal(getSystemFastExecDelayMs('Apolonia paso 3', true), 500);
  assert.equal(getSystemFastExecDelayMs('Apolonia odontograma', true), 500);
});
