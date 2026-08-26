import { api } from './api.js'
import { clearSession, getSession, saveSession } from './session.js'

export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'
export const LOGIN_ERROR_GENERIC = 'Correo o contraseña incorrectos.'
export const FORGOT_MESSAGE = 'Si el correo existe, recibirás instrucciones.'

export { clearSession, getSession }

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

export async function registerAccount(body) {
  const data = await api('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  saveSession(data)
  return data
}

export async function loginAccount(email, password) {
  const data = await api('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  saveSession(data)
  return data
}

export async function logoutAccount() {
  try {
    await api('/api/v1/auth/logout', { method: 'POST' })
  } catch {
    // La sesión local se limpia igual (token ya inválido o API caída).
  } finally {
    clearSession()
  }
}

export async function fetchCurrentUser() {
  return api('/api/v1/auth/me')
}

export async function hydrateSession() {
  const session = getSession()
  if (!session?.token) return null

  try {
    const data = await fetchCurrentUser()
    saveSession({ token: session.token, user: data.user })
    return getSession()
  } catch (error) {
    if (error.status === 401 || error.code === 'UNAUTHORIZED') {
      clearSession()
      return null
    }
    return session
  }
}

export async function requestPasswordReset(email) {
  return api('/api/v1/auth/password/forgot', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}
