const FAIL_MARKERS = ['stub-fail', 'stub-unavailable', '/unavailable']
const TIMEOUT_MARKERS = ['stub-timeout']

function envForce(kind) {
  const raw =
    kind === 'linkedin'
      ? String(process.env.KYC_STUB_LINKEDIN || '').toLowerCase()
      : String(process.env.KYC_STUB_GITHUB || '').toLowerCase()
  if (raw === 'fail' || raw === 'unavailable') return 'fail'
  if (raw === 'ok') return 'ok'
  return null
}

function urlSignals(url) {
  const lower = String(url || '').toLowerCase()
  if (TIMEOUT_MARKERS.some((marker) => lower.includes(marker))) return 'timeout'
  if (FAIL_MARKERS.some((marker) => lower.includes(marker))) return 'fail'
  return 'ok'
}

export function parseGithubLogin(url) {
  if (!url) return null
  try {
    const { pathname } = new URL(url)
    const login = pathname.split('/').filter(Boolean)[0]
    return login || null
  } catch {
    return null
  }
}

export function parseLinkedinSlug(url) {
  if (!url) return null
  try {
    const { pathname } = new URL(url)
    const parts = pathname.split('/').filter(Boolean)
    const inIndex = parts.indexOf('in')
    if (inIndex >= 0 && parts[inIndex + 1]) return parts[inIndex + 1]
    return parts[0] || null
  } catch {
    return null
  }
}

function resolveOutcome(kind, url) {
  const fromUrl = urlSignals(url)
  if (fromUrl === 'timeout' || fromUrl === 'fail') return fromUrl
  if (envForce(kind) === 'fail') return 'fail'
  return 'ok'
}

export function consultStub(kind, url) {
  if (!url) {
    return {
      status: 'unavailable',
      reason: 'missing_url',
      code: 'EXTERNAL_KYC_UNAVAILABLE',
      mode: 'stub',
    }
  }

  const outcome = resolveOutcome(kind, url)
  if (outcome === 'timeout') {
    return {
      status: 'unavailable',
      reason: 'timeout',
      code: 'EXTERNAL_KYC_UNAVAILABLE',
      mode: 'stub',
    }
  }
  if (outcome === 'fail') {
    return {
      status: 'unavailable',
      reason: 'upstream_error',
      code: 'EXTERNAL_KYC_UNAVAILABLE',
      mode: 'stub',
    }
  }

  if (kind === 'github') {
    return {
      status: 'ok',
      mode: 'stub',
      login: parseGithubLogin(url),
      publicReposHint: 3,
    }
  }

  return {
    status: 'ok',
    mode: 'stub',
    slug: parseLinkedinSlug(url),
    publicProfile: true,
  }
}
