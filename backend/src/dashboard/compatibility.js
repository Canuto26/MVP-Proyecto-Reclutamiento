export const COMPATIBILITY_MAX = {
  competencies: 35,
  experience: 20,
  certifications: 20,
  formation: 10,
  verification: 15,
}

function normalizeName(value) {
  return String(value || '').trim().toLowerCase()
}

function requestedNames(competencies) {
  if (!Array.isArray(competencies)) return []
  return [
    ...new Set(
      competencies
        .map((item) => normalizeName(typeof item === 'string' ? item : item?.name))
        .filter(Boolean),
    ),
  ]
}

function competencyPoints(searchNames, profileNames) {
  const requested = requestedNames(searchNames)
  if (requested.length === 0) return 0
  const have = new Set((profileNames || []).map(normalizeName).filter(Boolean))
  const matched = requested.filter((name) => have.has(name)).length
  return Math.round((COMPATIBILITY_MAX.competencies * matched) / requested.length)
}

export function compatibilityIndex({ search, profile } = {}) {
  if (!search) return null

  const aspirant = profile || {}
  const parts = {
    competencies: competencyPoints(search.competencies, aspirant.competencyNames),
    experience:
      !search.requiresExperience || Number(aspirant.experienceCount) >= 1
        ? COMPATIBILITY_MAX.experience
        : 0,
    certifications:
      !search.requiresCertification || Number(aspirant.certificationCount) >= 1
        ? COMPATIBILITY_MAX.certifications
        : 0,
    formation:
      normalizeName(search.specialty) &&
      normalizeName(search.specialty) === normalizeName(aspirant.primarySpecialty)
        ? COMPATIBILITY_MAX.formation
        : 0,
    verification: aspirant.kycStatus === 'verificado' ? COMPATIBILITY_MAX.verification : 0,
  }
  const score = Object.values(parts).reduce((total, value) => total + value, 0)
  return { score, parts }
}
