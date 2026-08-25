export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'
export const LOGIN_ERROR_GENERIC = 'Correo o contraseña incorrectos.'

const SESSION_KEY = 'apto.session'
const USERS_KEY = 'apto.users'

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

function readUsers() {
  try {
    return JSON.parse(sessionStorage.getItem(USERS_KEY) || '[]')
  } catch {
    return []
  }
}

export function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null')
  } catch {
    return null
  }
}

export function saveLocalSession(session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY)
}

export function homePathForRole(role) {
  return role === 'reclutador' ? '/inicio/reclutador' : '/inicio/aspirante'
}

function omitPassword(account) {
  return Object.fromEntries(
    Object.entries(account).filter(([key]) => key !== 'password'),
  )
}

export function registerLocalUser(account) {
  const email = account.email.trim().toLowerCase()
  const users = readUsers().filter((user) => user.email !== email)
  users.push({
    ...account,
    email,
    password: account.password,
  })
  sessionStorage.setItem(USERS_KEY, JSON.stringify(users))
  saveLocalSession(omitPassword({ ...account, email }))
}

export function loginLocal(email, password) {
  const normalized = email.trim().toLowerCase()
  const user = readUsers().find(
    (entry) => entry.email === normalized && entry.password === password,
  )
  if (!user) return null

  const session = omitPassword(user)
  saveLocalSession(session)
  return session
}
