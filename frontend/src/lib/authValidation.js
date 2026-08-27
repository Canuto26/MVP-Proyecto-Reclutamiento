export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'
export const LOGIN_ERROR_GENERIC = 'Correo o contraseña incorrectos.'
export const FORGOT_MESSAGE = 'Si el correo existe, recibirás instrucciones.'

export function validatePasswords(password, confirm) {
  if (!password || password.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  if (password !== confirm) {
    return 'Las contraseñas no coinciden.'
  }
  return null
}

export function validateConsent(accepted) {
  if (!accepted) {
    return 'Debes aceptar el aviso de privacidad para crear la cuenta.'
  }
  return null
}

export function homePathForRole(role) {
  return role === 'reclutador' ? '/inicio/reclutador' : '/inicio/aspirante'
}
