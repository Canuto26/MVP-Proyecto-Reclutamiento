import { api } from './api.js'
import { clearSession, getSession, saveSession } from './session.js'

export {
  FORGOT_MESSAGE,
  LOGIN_ERROR_GENERIC,
  PROGRAMA_FIJO,
  PROGRAMAS,
  homePathForRole,
  validateConsent,
  validatePasswords,
  validatePersonName,
} from './authValidation.js'

export { clearSession, getSession }

export async function registerAccount(body) {
  return api('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function confirmEmail(email, code) {
  const data = await api('/api/v1/auth/email/confirm', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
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

export async function resetPassword(email, code, newPassword) {
  return api('/api/v1/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ email, code, newPassword }),
  })
}
