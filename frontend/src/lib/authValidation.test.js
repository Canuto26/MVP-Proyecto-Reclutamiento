import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  homePathForRole,
  validateConsent,
  validatePasswords,
} from './authValidation.js'

test('validatePasswords exige 8 caracteres y confirmación', () => {
  assert.equal(validatePasswords('corta', 'corta'), 'La contraseña debe tener al menos 8 caracteres.')
  assert.equal(validatePasswords('clave1234', 'otra'), 'Las contraseñas no coinciden.')
  assert.equal(validatePasswords('clave1234', 'clave1234'), null)
})

test('validateConsent es bloqueante', () => {
  assert.equal(validateConsent(false), 'Debes aceptar el aviso de privacidad para crear la cuenta.')
  assert.equal(validateConsent(true), null)
})

test('homePathForRole apunta al home del rol', () => {
  assert.equal(homePathForRole('aspirante'), '/inicio/aspirante')
  assert.equal(homePathForRole('reclutador'), '/inicio/reclutador')
})
