export function computeCompleteness({
  headline,
  primarySpecialty,
  availabilityStatus,
  competencyCount = 0,
  experienceCount = 0,
  certificationCount = 0,
}) {
  const hasHeadline = Boolean(String(headline || '').trim())
  const hasSpecialty = Boolean(String(primarySpecialty || '').trim())
  const hasAvailability = Boolean(availabilityStatus)
  const hasCompetency = Number(competencyCount) >= 1
  const hasEvidence = Number(experienceCount) >= 1 || Number(certificationCount) >= 1

  const basico = hasHeadline && hasSpecialty && hasAvailability && hasCompetency
  const completoMinimo = basico && hasEvidence
  const filled = [hasHeadline, hasSpecialty, hasAvailability, hasCompetency, hasEvidence].filter(
    Boolean,
  ).length

  return {
    completenessPct: filled * 20,
    readyForKyc: completoMinimo,
    tier: completoMinimo ? 'completo_minimo' : basico ? 'basico' : 'vacio',
    flags: {
      hasHeadline,
      hasSpecialty,
      hasAvailability,
      hasCompetency,
      hasEvidence,
    },
  }
}
