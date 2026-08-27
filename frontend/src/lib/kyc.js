import { api } from './api.js'

export function getOwnKyc() {
  return api('/api/v1/aspirante/kyc')
}

export function requestKyc(body) {
  return api('/api/v1/aspirante/kyc/solicitar', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function requestKycFallback(id) {
  return api(`/api/v1/aspirante/kyc/${id}/fallback`, { method: 'POST' })
}
