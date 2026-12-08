import { api, downloadFile } from './api.js'

export function getAspirantProfile() {
  return api('/api/v1/aspirante/perfil')
}

export function listAspirantInterests() {
  return api('/api/v1/aspirante/intereses')
}

export function patchAspirantProfile(body) {
  return api('/api/v1/aspirante/perfil', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function uploadAspirantCv(file) {
  const body = new FormData()
  body.append('file', file)
  return api('/api/v1/aspirante/perfil/hoja-de-vida', { method: 'POST', body })
}

export function downloadAspirantCv() {
  return downloadFile('/api/v1/aspirante/perfil/hoja-de-vida', 'hoja-de-vida.pdf')
}

export function listCompetencies() {
  return api('/api/v1/aspirante/competencias')
}

export function createCompetency(body) {
  return api('/api/v1/aspirante/competencias', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function deleteCompetency(id) {
  return api(`/api/v1/aspirante/competencias/${id}`, { method: 'DELETE' })
}

export function createExperience(body) {
  return api('/api/v1/aspirante/experiencias', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function updateExperience(id, body) {
  return api(`/api/v1/aspirante/experiencias/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function deleteExperience(id) {
  return api(`/api/v1/aspirante/experiencias/${id}`, { method: 'DELETE' })
}

export function createCertification(body) {
  return api('/api/v1/aspirante/certificaciones', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function updateCertification(id, body) {
  return api(`/api/v1/aspirante/certificaciones/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function deleteCertification(id) {
  return api(`/api/v1/aspirante/certificaciones/${id}`, { method: 'DELETE' })
}

export function getRecruiterProfile() {
  return api('/api/v1/reclutador/perfil')
}

export function patchRecruiterProfile(body) {
  return api('/api/v1/reclutador/perfil', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function fieldErrorsFromApi(error) {
  const map = {}
  for (const item of error.details || []) {
    if (item.field) map[item.field] = item.message
  }
  return map
}
