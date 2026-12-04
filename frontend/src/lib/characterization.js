import { api } from './api.js'

export function fetchCharacterization(academicStatus) {
  const query = academicStatus ? `?academicStatus=${encodeURIComponent(academicStatus)}` : ''
  return api(`/api/v1/admin/caracterizacion${query}`)
}
