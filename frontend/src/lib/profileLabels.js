export const SPECIALTIES = [
  'Desarrollo web',
  'Datos',
  'Redes',
  'Soporte',
  'Ciberseguridad',
]

export function specialtyOptions(current) {
  if (current && !SPECIALTIES.includes(current)) {
    return [current, ...SPECIALTIES]
  }
  return SPECIALTIES
}

export const AVAILABILITY_OPTIONS = [
  { value: 'disponible', label: 'Disponible para oportunidades' },
  { value: 'abierto', label: 'Abierto a ofertas' },
  { value: 'no_disponible', label: 'No disponible por ahora' },
]

export const WORK_MODALITY_OPTIONS = [
  { value: 'remoto', label: 'Remoto' },
  { value: 'hibrido', label: 'Híbrido' },
  { value: 'presencial', label: 'Presencial' },
]

export const LEVEL_OPTIONS = [
  { value: 'basico', label: 'Básico' },
  { value: 'intermedio', label: 'Intermedio' },
  { value: 'avanzado', label: 'Avanzado' },
]

export const ORG_TYPE_OPTIONS = [
  { value: 'empresa', label: 'Empresa' },
  { value: 'startup', label: 'Startup' },
  { value: 'microempresa', label: 'Microempresa' },
  { value: 'otro', label: 'Otro' },
]

export const COMPETENCY_CATALOG = [
  'JavaScript',
  'TypeScript',
  'Python',
  'SQL',
  'Git',
  'Linux',
  'React',
  'Node.js',
  'PostgreSQL',
]

export const ACADEMIC_LABELS = {
  estudiante: 'Estudiante',
  egresado: 'Egresado',
}

export function availabilityLabel(value) {
  return AVAILABILITY_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function modalityLabel(value) {
  return WORK_MODALITY_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function levelLabel(value) {
  return LEVEL_OPTIONS.find((item) => item.value === value)?.label || value || ''
}

export function monthFromDate(isoDate) {
  if (!isoDate) return ''
  return String(isoDate).slice(0, 7)
}

export function dateFromMonth(monthValue) {
  if (!monthValue) return null
  return `${monthValue}-01`
}

export function formatMonthRange(startDate, endDate) {
  const start = monthFromDate(startDate)
  if (!start) return ''
  if (!endDate) return `${start} — vigente`
  return `${start} — ${monthFromDate(endDate)}`
}
