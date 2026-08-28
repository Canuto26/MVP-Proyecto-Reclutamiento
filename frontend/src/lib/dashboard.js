import { api } from './api.js'

export function listCandidates(params = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, String(value))
  }
  const qs = query.toString()
  return api(`/api/v1/reclutador/candidatos${qs ? `?${qs}` : ''}`)
}

export function getCandidate(profileId) {
  return api(`/api/v1/reclutador/candidatos/${profileId}`)
}

export function registerInterest(profileId, note) {
  const text = String(note || '').trim()
  return api(`/api/v1/reclutador/candidatos/${profileId}/interes`, {
    method: 'POST',
    body: JSON.stringify({ note: text || null }),
  })
}

export function listInterests() {
  return api('/api/v1/reclutador/intereses')
}
