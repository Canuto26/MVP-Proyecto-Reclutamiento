import { api } from './api.js'

export function fetchCharacterization() {
  return api('/api/v1/admin/caracterizacion')
}
