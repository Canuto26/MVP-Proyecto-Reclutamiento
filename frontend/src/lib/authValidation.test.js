import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  homePathForRole,
  validateConsent,
  validatePasswords,
  validatePersonName,
} from './authValidation.js'

test('validatePasswords exige 8 caracteres y confirmación', () => {
  assert.equal(validatePasswords('corta', 'corta'), 'La contraseña debe tener al menos 8 caracteres.')
  assert.equal(validatePasswords('clave1234', 'otra'), 'Las contraseñas no coinciden.')
  assert.equal(validatePasswords('clave1234', 'clave1234'), null)
  assert.equal(
    validatePasswords('a'.repeat(73), 'a'.repeat(73)),
    'La contraseña no puede superar 72 bytes.',
  )
})

test('validateConsent es bloqueante', () => {
  assert.equal(validateConsent(false), 'Debes aceptar el aviso de privacidad para crear la cuenta.')
  assert.equal(validateConsent(true), null)
})

test('validatePersonName rechaza cifras y acepta letras, espacios y guion', () => {
  assert.equal(validatePersonName('   ', 'Ingresa tu nombre completo.'), 'Ingresa tu nombre completo.')
  assert.equal(validatePersonName('Ana 2', 'Ingresa tu nombre completo.'), 'El nombre de la persona no admite cifras.')
  assert.equal(validatePersonName('Ana María Núñez-León', 'Ingresa tu nombre completo.'), null)
  assert.equal(
    validatePersonName('A'.repeat(151), 'Ingresa tu nombre completo.'),
    'El nombre de la persona no puede superar 150 caracteres.',
  )
})

test('homePathForRole apunta al home del rol', () => {
  assert.equal(homePathForRole('aspirante'), '/inicio/aspirante')
  assert.equal(homePathForRole('reclutador'), '/inicio/reclutador')
  assert.equal(homePathForRole('administrador'), '/inicio/administrador')
})
