export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'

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

export function saveLocalSession(session) {
  sessionStorage.setItem('apto.session', JSON.stringify(session))
}
