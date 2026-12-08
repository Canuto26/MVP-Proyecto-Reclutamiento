const HTTP_URL = /^https?:\/\/.+/i

function check(code, passed, message) {
  return { code, passed, message }
}

function hostname(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}

function hostMatches(url, names) {
  const host = hostname(url)
  return names.some((name) => host === name || host.endsWith(`.${name}`))
}

function dateKey(value) {
  if (!value) return null
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')
    return `${value.getFullYear()}-${month}-${day}`
  }
  const text = String(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null
}

export function evaluateFormReview({
  readyForKyc,
  flags = {},
  linkedinUrl = null,
  githubUrl = null,
  portfolioUrl = null,
  experiences = [],
  certifications = [],
  cvState = 'absent',
} = {}) {
  const checks = [
    check('profile_complete', Boolean(readyForKyc), 'Perfil completo mínimo.'),
    check('has_evidence', Boolean(flags.hasEvidence), 'Al menos una experiencia o certificación.'),
  ]

  if (linkedinUrl) {
    checks.push(
      check(
        'linkedin_host',
        hostMatches(linkedinUrl, ['linkedin.com', 'lnkd.in']),
        'El enlace de LinkedIn debe ir a linkedin.com o lnkd.in.',
      ),
    )
  }
  if (githubUrl) {
    checks.push(
      check(
        'github_host',
        hostMatches(githubUrl, ['github.com']),
        'El enlace de GitHub debe ir a github.com.',
      ),
    )
  }
  if (portfolioUrl) {
    checks.push(
      check('portfolio_url', HTTP_URL.test(portfolioUrl), 'El portafolio debe ser una URL http o https.'),
    )
  }

  const datesOk = experiences.every((item) => {
    const start = dateKey(item.startDate ?? item.start_date)
    const end = dateKey(item.endDate ?? item.end_date)
    if (!start) return false
    if (!end) return true
    return end >= start
  })
  checks.push(
    check(
      'experience_dates',
      datesOk,
      'Las fechas de experiencia deben ser válidas y el fin no puede ser anterior al inicio.',
    ),
  )

  const yearsOk = certifications.every((item) => {
    const year = Number(item.yearEarned ?? item.year_earned)
    return Number.isInteger(year) && year >= 1980 && year <= 2100
  })
  checks.push(
    check(
      'certification_year',
      yearsOk,
      'El año de la certificación debe estar entre 1980 y 2100.',
    ),
  )

  for (const item of certifications) {
    const evidenceUrl = item.evidenceUrl ?? item.evidence_url
    if (!evidenceUrl) continue
    checks.push(
      check(
        'evidence_url',
        HTTP_URL.test(evidenceUrl),
        'La evidencia de la certificación debe ser una URL http o https.',
      ),
    )
  }

  if (cvState !== 'absent') {
    checks.push(
      check('cv_file', cvState === 'ok', 'La hoja de vida debe ser un PDF que se pueda abrir.'),
    )
  }

  const failed = checks.filter((item) => !item.passed)
  if (failed.length > 0) {
    return {
      status: 'requiere_correccion',
      reason: failed.map((item) => item.message).join(' '),
      checks,
    }
  }
  return { status: 'en_revision_interna', reason: null, checks }
}
