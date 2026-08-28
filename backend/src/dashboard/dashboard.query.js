import { ProfileError, fieldError } from '../profile/errors.js'

export const DEFAULT_PAGE = 1
export const DEFAULT_LIMIT = 20
export const MAX_LIMIT = 50

export const AVAILABILITY_FILTERS = ['disponible', 'abierto', 'no_disponible']
export const KYC_FILTERS = ['verificado', 'pendiente', 'no_solicitado', 'rechazado']
export const MODALITY_FILTERS = ['remoto', 'hibrido', 'presencial']
export const EXPERIENCE_FILTERS = ['sin', 'practica', '0-1', '1-3', '3plus']

const TEXT_MAX = 80

function parsePositiveInt(value, field, details, { min, max }) {
  const text = String(value ?? '').trim()
  if (!/^\d+$/.test(text)) {
    details.push(fieldError(field, `Usa un número entero entre ${min} y ${max}.`))
    return null
  }
  const parsed = Number(text)
  if (parsed < min || parsed > max) {
    details.push(fieldError(field, `Usa un número entero entre ${min} y ${max}.`))
    return null
  }
  return parsed
}

function scalar(value, field, details) {
  if (Array.isArray(value)) {
    details.push(fieldError(field, 'Envía un solo valor.'))
    return undefined
  }
  return value
}

function optionalEnum(query, field, allowed, details) {
  const raw = scalar(query[field], field, details)
  if (raw === undefined || raw === '') return null
  const value = String(raw).trim()
  if (!allowed.includes(value)) {
    details.push(fieldError(field, 'Selecciona un valor válido.'))
    return null
  }
  return value
}

function optionalText(query, field, details, { max = TEXT_MAX } = {}) {
  const raw = scalar(query[field], field, details)
  if (raw === undefined || raw === '') return null
  const value = String(raw).trim()
  if (!value) return null
  if (value.length > max) {
    details.push(fieldError(field, `No puede superar ${max} caracteres.`))
    return null
  }
  return value
}

export function sanitizeSearchText(text) {
  return String(text || '')
    .replace(/[%_\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function likeContains(text) {
  const sanitized = sanitizeSearchText(text)
  if (!sanitized) return null
  return `%${sanitized}%`
}

export function parseListQuery(query = {}) {
  const details = []
  let page = DEFAULT_PAGE
  let limit = DEFAULT_LIMIT

  if (query.page !== undefined && query.page !== '') {
    const parsed = parsePositiveInt(scalar(query.page, 'page', details), 'page', details, {
      min: 1,
      max: 10_000,
    })
    if (parsed != null) page = parsed
  }

  if (query.limit !== undefined && query.limit !== '') {
    const parsed = parsePositiveInt(scalar(query.limit, 'limit', details), 'limit', details, {
      min: 1,
      max: MAX_LIMIT,
    })
    if (parsed != null) limit = parsed
  }

  const specialty = optionalText(query, 'specialty', details)
  const availability = optionalEnum(query, 'availability', AVAILABILITY_FILTERS, details)
  const kycStatus = optionalEnum(query, 'kycStatus', KYC_FILTERS, details)
  const modality = optionalEnum(query, 'modality', MODALITY_FILTERS, details)
  const experience = optionalEnum(query, 'experience', EXPERIENCE_FILTERS, details)
  const q = optionalText(query, 'q', details)

  if (q && !sanitizeSearchText(q)) {
    details.push(fieldError('q', 'El texto de búsqueda no es válido.'))
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit,
    specialty,
    availability,
    kycStatus,
    modality,
    experience,
    q,
  }
}
