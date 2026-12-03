const DRAFT_KEY = 'apto.registerDraft'
const RETURN_PATHS = ['/registro/aspirante', '/registro/reclutador', '/kyc']

function storage() {
  if (typeof sessionStorage === 'undefined') return null
  return sessionStorage
}

export function privacyReturnPath(from) {
  if (RETURN_PATHS.includes(from)) return from
  const stored = readStoredFrom()
  return RETURN_PATHS.includes(stored) ? stored : '/registro/aspirante'
}

export function rememberPrivacyFrom(from) {
  if (!RETURN_PATHS.includes(from)) return
  storage()?.setItem(DRAFT_KEY, JSON.stringify({ from, form: readRegisterDraft(from) }))
}

export function saveRegisterDraft(from, form) {
  if (!RETURN_PATHS.includes(from)) return
  storage()?.setItem(DRAFT_KEY, JSON.stringify({ from, form }))
}

export function readRegisterDraft(from) {
  try {
    const raw = storage()?.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.from !== from || !parsed.form || typeof parsed.form !== 'object') return null
    return parsed.form
  } catch {
    return null
  }
}

export function clearRegisterDraft() {
  storage()?.removeItem(DRAFT_KEY)
}

function readStoredFrom() {
  try {
    const raw = storage()?.getItem(DRAFT_KEY)
    if (!raw) return ''
    return JSON.parse(raw)?.from || ''
  } catch {
    return ''
  }
}
