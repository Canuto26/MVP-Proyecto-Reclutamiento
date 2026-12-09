export const GREEN = '#00592D'
export const FOREST_MID = '#047857'
export const EMERALD = '#16A34A'
export const LIME = '#65A30D'
export const LIME_BRIGHT = '#84BD00'
export const AMBER = '#D97706'
export const GOLD = '#EAB308'
export const CORAL = '#DC2626'
export const MUTED = '#94A3B8'

const GREEN_STOPS = [GREEN, FOREST_MID, EMERALD, LIME, LIME_BRIGHT]

function mixHex(from, to, amount) {
  const channel = (hex, offset) => Number.parseInt(hex.slice(offset, offset + 2), 16)
  const mixed = [1, 3, 5].map((offset) => {
    const start = channel(from, offset)
    const end = channel(to, offset)
    return Math.round(start + (end - start) * amount)
      .toString(16)
      .padStart(2, '0')
  })
  return `#${mixed.join('')}`
}

export function greenShade(amount) {
  const t = Math.min(1, Math.max(0, amount))
  const scaled = t * (GREEN_STOPS.length - 1)
  const index = Math.min(Math.floor(scaled), GREEN_STOPS.length - 2)
  return mixHex(GREEN_STOPS[index], GREEN_STOPS[index + 1], scaled - index)
}

export function shadeMonoSeries(items) {
  if (!items?.length) return items || []
  const colored = items.filter((item) => item.fill && item.fill.toLowerCase() !== MUTED.toLowerCase())
  const fills = new Set(colored.map((item) => item.fill.toLowerCase()))
  if (fills.size !== 1) return items
  const counts = colored.map((item) => Number(item.count) || 0)
  const max = Math.max(...counts)
  const min = Math.min(...counts)
  return items.map((item) => {
    if (!item.fill || item.fill.toLowerCase() === MUTED.toLowerCase()) return item
    const count = Number(item.count) || 0
    const amount = max === min ? 0 : (max - count) / (max - min)
    return { ...item, fill: greenShade(amount) }
  })
}

export function placeMissingLast(items) {
  const named = []
  const missing = []
  for (const item of items || []) {
    if (String(item.label || '').startsWith('Sin ')) missing.push(item)
    else named.push(item)
  }
  return [...named, ...missing]
}

export function totalOf(items) {
  return (items || []).reduce((sum, item) => sum + (Number(item.count) || 0), 0)
}

export function plainLabel(value, lookup) {
  if (value === 'sin_dato') return 'Sin dato'
  return lookup(value)
}

export function monthLabel(value, month = 'long') {
  const [year, monthNumber] = String(value).split('-')
  const date = new Date(Date.UTC(Number(year), Number(monthNumber) - 1, 1))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('es-CO', { month, year: 'numeric', timeZone: 'UTC' })
}

export function percentOf(count, total) {
  if (!total) return 0
  return Math.round((Number(count) / total) * 100)
}

export function namedRanking(items, missingLabel, missingCount) {
  return [
    { label: missingLabel, count: Number(missingCount) || 0 },
    ...(items || []).map((item) => ({ label: item.name, count: Number(item.count) || 0 })),
  ].sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, 'es'))
}

export function availabilityFill(key) {
  if (key === 'disponible') return LIME
  if (key === 'abierto') return LIME_BRIGHT
  if (key === 'no_disponible') return CORAL
  return MUTED
}

export function verificationFill(key) {
  if (key === 'verificado') return LIME
  if (key === 'pendiente') return AMBER
  if (key === 'en_revision_interna') return GOLD
  if (key === 'rechazado' || key === 'requiere_correccion') return CORAL
  return MUTED
}

export function employmentFill(key) {
  if (key === 'empleado_area') return LIME
  if (key === 'empleado_otra') return GREEN
  if (key === 'independiente') return LIME_BRIGHT
  if (key === 'buscando') return AMBER
  return MUTED
}

export function catalogFill(label) {
  return String(label).startsWith('Sin ') ? MUTED : GREEN
}

export function registrationColumns(history) {
  return (history || []).map((item) => ({
    label: monthLabel(item.month),
    short: monthLabel(item.month, 'short'),
    count: Number(item.count) || 0,
    fill: GREEN,
  }))
}
