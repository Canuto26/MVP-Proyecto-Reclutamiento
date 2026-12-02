import { api } from './api.js'
import { clearSession, getSession, saveSession } from './session.js'

export {
  FORGOT_MESSAGE,
  LOGIN_ERROR_GENERIC,
  PROGRAMA_FIJO,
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

const confirmations = new Map()

export function confirmEmail(token) {
  if (!confirmations.has(token)) {
    const pending = api('/api/v1/auth/email/confirm', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then((data) => {
        saveSession(data)
        return data
      })
      .catch((error) => {
        confirmations.delete(token)
        throw error
      })
    confirmations.set(token, pending)
  }
  return confirmations.get(token)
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
