const MODALITIES = ['remoto', 'hibrido', 'presencial']
const AVAILABILITY = ['disponible', 'abierto', 'no_disponible']

export const COMPATIBILITY_MAX = {
  specialty: 30,
  competencies: 25,
  modality: 15,
  availability: 10,
  verification: 15,
  completeness: 5,
}

function pointsForCompleteness(completenessPct) {
  const pct = Number(completenessPct)
  if (!Number.isFinite(pct)) return 0
  const bounded = Math.min(100, Math.max(0, pct))
  return Math.round((bounded / 100) * COMPATIBILITY_MAX.completeness)
}

export function compatibilityIndex({
  primarySpecialty,
  competencyCount = 0,
  workModality,
  availabilityStatus,
  kycStatus,
  completenessPct = 0,
} = {}) {
  const parts = {
    specialty: String(primarySpecialty || '').trim() ? COMPATIBILITY_MAX.specialty : 0,
    competencies: Number(competencyCount) >= 1 ? COMPATIBILITY_MAX.competencies : 0,
    modality: MODALITIES.includes(workModality) ? COMPATIBILITY_MAX.modality : 0,
    availability: AVAILABILITY.includes(availabilityStatus) ? COMPATIBILITY_MAX.availability : 0,
    verification: kycStatus === 'verificado' ? COMPATIBILITY_MAX.verification : 0,
    completeness: pointsForCompleteness(completenessPct),
  }
  const score = Object.values(parts).reduce((total, value) => total + value, 0)
  return { score, parts }
}
