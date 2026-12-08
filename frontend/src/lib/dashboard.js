import { api, downloadFile } from './api.js'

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

export function downloadCandidateCv(profileId) {
  return downloadFile(`/api/v1/reclutador/candidatos/${profileId}/hoja-de-vida`, 'hoja-de-vida.pdf')
}

export function registerInterest(profileId, note) {
  const text = String(note || '').trim()
  return api(`/api/v1/reclutador/candidatos/${profileId}/interes`, {
    method: 'POST',
    body: JSON.stringify({ note: text || null }),
  })
}

export function cancelInterest(profileId) {
  return api(`/api/v1/reclutador/candidatos/${profileId}/interes`, { method: 'DELETE' })
}

export function listInterests() {
  return api('/api/v1/reclutador/intereses')
}

export function getSearch() {
  return api('/api/v1/reclutador/busqueda')
}

export function recommendCandidates(query) {
  return api('/api/v1/reclutador/recomendaciones', {
    method: 'POST',
    body: JSON.stringify({ query: String(query || '').trim() }),
  })
}

export function saveSearch(body) {
  return api('/api/v1/reclutador/busqueda', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}
