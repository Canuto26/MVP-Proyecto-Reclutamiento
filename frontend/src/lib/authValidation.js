export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'
export const PROGRAMAS = [
  'Ingeniería de Sistemas',
  'Ingeniería de Sistemas y Computación',
]
export const LOGIN_ERROR_GENERIC = 'Correo o contraseña incorrectos.'
export const FORGOT_MESSAGE = 'Si el correo existe, recibirás instrucciones.'

import { inspectPassword } from './passwordPolicy.js'

export function validatePasswords(password, confirm, context = {}) {
  const report = inspectPassword(password, context)
  if (report.error) return report.error
  if (password !== confirm) return 'Las contraseñas no coinciden.'
  return null
}

const PERSON_NAME = /^[\p{L}]+(?:[ -][\p{L}]+)*$/u

export function validatePersonName(value, emptyMessage) {
  const name = String(value || '').trim()
  if (!name) return emptyMessage
  if (name.length > 150) return 'El nombre de la persona no puede superar 150 caracteres.'
  if (!PERSON_NAME.test(name)) return 'No se aceptan caracteres numéricos.'
  return null
}

export function validateConsent(accepted) {
  if (!accepted) {
    return 'Debes aceptar el aviso de privacidad para crear la cuenta.'
  }
  return null
}

export function homePathForRole(role) {
  if (role === 'reclutador') return '/inicio/reclutador'
  if (role === 'administrador') return '/inicio/administrador'
  if (role === 'moderador') return '/inicio/moderador'
  return '/inicio/aspirante'
}
