export const REJECTION = {
  INCOMPLETE: 'Perfil incompleto tras la solicitud',
  EVIDENCE: 'Faltan evidencias',
  LINKS: 'Enlaces inválidos o inaccesibles',
}

function check(code, passed, message) {
  return { code, passed, message }
}

function sourceIsInternal(source) {
  return source === 'interna'
}

function hasOkSource(payload) {
  return payload?.linkedin?.status === 'ok' || payload?.github?.status === 'ok'
}

function identityLooksValid(payload) {
  if (payload?.linkedin?.status === 'ok' && !payload.linkedin.slug) return false
  if (payload?.github?.status === 'ok' && !payload.github.login) return false
  return true
}

export function evaluateKycRules({ readyForKyc, flags = {}, source, payload = {} }) {
  const checks = [
    check('profile_complete', Boolean(readyForKyc), 'Perfil completo mínimo'),
    check('has_evidence', Boolean(flags.hasEvidence), 'Al menos una experiencia o certificación'),
  ]

  if (sourceIsInternal(source)) {
    checks.push(check('internal_review', true, 'Vía interna: no exige señal LinkedIn/GitHub'))
  } else {
    checks.push(
      check('external_signal', hasOkSource(payload), 'Al menos una fuente externa consultada'),
    )
    checks.push(
      check('accessible_identity', identityLooksValid(payload), 'Enlaces públicos identificables'),
    )
  }

  const failed = checks.find((item) => !item.passed)
  if (!failed) {
    return { status: 'verificado', reason: null, checks }
  }

  let reason = REJECTION.INCOMPLETE
  if (failed.code === 'has_evidence') reason = REJECTION.EVIDENCE
  if (failed.code === 'external_signal' || failed.code === 'accessible_identity') {
    reason = REJECTION.LINKS
  }

  return { status: 'rechazado', reason, checks }
}
