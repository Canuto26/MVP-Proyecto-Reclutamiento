import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PASSWORD_MESSAGES } from './passwordPolicy.js'
import {
  homePathForRole,
  validateConsent,
  validatePasswords,
  validatePersonName,
} from './authValidation.js'

const strong = 'Ruta!Nube#Solar9'

test('validatePasswords exige variedad, confirma y rechaza patrones débiles', () => {
  assert.equal(validatePasswords('corta', 'corta'), PASSWORD_MESSAGES.min)
  assert.equal(validatePasswords(strong, 'Otra!Nube#Solar9'), 'Las contraseñas no coinciden.')
  assert.equal(validatePasswords(strong, strong), null)
  assert.equal(validatePasswords('Clave1234', 'Clave1234'), PASSWORD_MESSAGES.variety)
  assert.equal(validatePasswords('Password1!', 'Password1!'), PASSWORD_MESSAGES.weak)
  assert.equal(
    validatePasswords(strong, strong, { name: 'Ruta Solar' }),
    PASSWORD_MESSAGES.personal,
  )
  assert.equal(validatePasswords('a'.repeat(73), 'a'.repeat(73)), PASSWORD_MESSAGES.max)
})

test('validateConsent es bloqueante', () => {
  assert.equal(validateConsent(false), 'Debes aceptar el aviso de privacidad para crear la cuenta.')
  assert.equal(validateConsent(true), null)
})

test('validatePersonName rechaza cifras y acepta letras, espacios y guion', () => {
  assert.equal(validatePersonName('   ', 'Ingresa tu nombre completo.'), 'Ingresa tu nombre completo.')
  assert.equal(validatePersonName('Ana 2', 'Ingresa tu nombre completo.'), 'No se aceptan caracteres numéricos.')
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
  assert.equal(homePathForRole('moderador'), '/inicio/moderador')
})
