export const REVIEW_SECTIONS = [
  { key: 'enlaces', label: 'Enlaces' },
  { key: 'competencias', label: 'Competencias' },
  { key: 'experiencias', label: 'Experiencias' },
  { key: 'certificaciones', label: 'Certificaciones' },
  { key: 'hoja', label: 'Hoja de vida' },
]

export function sectionResultLabel(value) {
  if (value === 'aprobado') return 'Aprobado.'
  if (value === 'no_aprobado') return 'No aprobado.'
  return ''
}

export function composeReviewNote(comment, verdicts) {
  const lines = REVIEW_SECTIONS.map((section) => {
    const result = sectionResultLabel(verdicts?.[section.key])
    return result ? `${section.label}: ${result}` : ''
  }).filter(Boolean)
  const text = String(comment || '').trim()
  if (!text) return lines.join('\n')
  if (lines.length === 0) return text
  return `${text}\n${lines.join('\n')}`
}

export function reviewStatus(verdicts) {
  const values = REVIEW_SECTIONS.map((section) => section.key)
    .filter((key) => verdicts && Object.prototype.hasOwnProperty.call(verdicts, key))
    .map((key) => verdicts[key])
  if (values.length === 0) return null
  if (values.some((value) => value !== 'aprobado' && value !== 'no_aprobado')) return null
  return values.every((value) => value === 'aprobado') ? 'verificado' : 'requiere_correccion'
}
