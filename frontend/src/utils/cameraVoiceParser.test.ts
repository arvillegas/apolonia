import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCameraFastExecDelayMs,
  parseCameraVoiceCommand,
} from './cameraVoiceParser.ts';

test('detects activate and deactivate camera commands without collision', () => {
  assert.deepEqual(parseCameraVoiceCommand('Apolonia activa cámara', false), {
    type: 'ACTIVATE_CAMERA',
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia activar la cámara', false), {
    type: 'ACTIVATE_CAMERA',
  });
  assert.deepEqual(parseCameraVoiceCommand('Polonia abre cámara', false), {
    type: 'ACTIVATE_CAMERA',
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia open camera', false), {
    type: 'ACTIVATE_CAMERA',
  });

  // Deactivate MUST take precedence over activate
  assert.deepEqual(parseCameraVoiceCommand('Apolonia desactiva cámara', true), {
    type: 'DEACTIVATE_CAMERA',
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia desactivar cámara', true), {
    type: 'DEACTIVATE_CAMERA',
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia cierra la cámara', true), {
    type: 'DEACTIVATE_CAMERA',
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia desactivar', true), {
    type: 'DEACTIVATE_CAMERA',
  });
  // Short "Apolonia desactivar" should NOT fire when camera is closed
  assert.equal(parseCameraVoiceCommand('Apolonia desactivar', false), null);
});

test('detects photo capture, save, retake, and FDI tooth tagging', () => {
  assert.deepEqual(parseCameraVoiceCommand('Apolonia toma foto', true), {
    type: 'CAPTURE_PHOTO',
    fdis: [],
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia toma foto pieza dieciséis', true), {
    type: 'CAPTURE_PHOTO',
    fdis: ['16'],
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia capturar', true), {
    type: 'CAPTURE_PHOTO',
    fdis: [],
  });

  assert.deepEqual(parseCameraVoiceCommand('Apolonia guarda foto', true), {
    type: 'SAVE_PHOTO',
    fdis: [],
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia guardar la foto pieza 34', true), {
    type: 'SAVE_PHOTO',
    fdis: ['34'],
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia guardar', true), {
    type: 'SAVE_PHOTO',
    fdis: [],
  });

  assert.deepEqual(parseCameraVoiceCommand('Apolonia repetir foto', true), {
    type: 'RETAKE_PHOTO',
  });
  assert.deepEqual(parseCameraVoiceCommand('Apolonia descartar', true), {
    type: 'RETAKE_PHOTO',
  });

  assert.deepEqual(parseCameraVoiceCommand('Apolonia pieza treinta y seis', true), {
    type: 'SET_TOOTH',
    fdis: ['36'],
  });
});

test('ignores normal clinical conversation without Apolonia prefix and computes fast delays', () => {
  assert.equal(parseCameraVoiceCommand('Abre la boca para tomar la foto', true), null);
  assert.equal(parseCameraVoiceCommand('Activa cámara', false), null);
  assert.equal(parseCameraVoiceCommand('Guarda foto', true), null);

  assert.equal(getCameraFastExecDelayMs('Apolonia activa cámara', false), 450);
  assert.equal(getCameraFastExecDelayMs('Apolonia toma foto', true), 650);
  assert.equal(getCameraFastExecDelayMs('Apolonia toma foto pieza 16', true), 450);
  assert.equal(getCameraFastExecDelayMs('Apolonia guarda foto', true), 650);
  assert.equal(getCameraFastExecDelayMs('Apolonia desactiva cámara', true), 450);
  assert.equal(getCameraFastExecDelayMs('Abre un poquito más', true), null);
});
