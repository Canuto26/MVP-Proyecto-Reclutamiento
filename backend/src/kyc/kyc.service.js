import { pool } from '../db.js'
import { listChildren } from '../profile/children.service.js'
import { inspectStoredCv } from '../profile/cv.service.js'
import { computeCompleteness } from '../profile/completeness.js'
import { ProfileError, fieldError, requireJsonObject } from '../profile/errors.js'
import { KYC_SOURCES, kycStatusFromLatest, PROFILE_KYC_NONE } from './kycStatus.js'
import { evaluateFormReview } from './rules.js'
import { consultExternalSources, publicConsultation } from './sources.js'

export { KYC_ROW_STATUSES, KYC_SOURCES, PROFILE_KYC_NONE, kycStatusFromLatest } from './kycStatus.js'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const OPEN_STATUSES = ['pendiente', 'en_revision_interna']
const CORRECTION_STATUS = 'requiere_correccion'
const REPLACE_ON_CHANGE = ['pendiente', 'en_revision_interna', 'requiere_correccion']

const INCOMPLETE_HINTS = [
  ['hasHeadline', 'headline', 'Completa el resumen profesional.'],
  ['hasSpecialty', 'primarySpecialty', 'Indica tu especialidad.'],
  ['hasAvailability', 'availabilityStatus', 'Indica tu disponibilidad.'],
  ['hasCompetency', 'competencies', 'Agrega al menos una competencia.'],
  ['hasEvidence', 'evidence', 'Agrega experiencia o una certificación.'],
]

function requireUuid(id) {
  if (!UUID_RE.test(String(id || ''))) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return id
}

function trimOrNull(value) {
  if (value === undefined) return undefined
  if (value === null) return null
  const text = String(value).trim()
  return text === '' ? null : text
}

function optionalHttpUrl(value, field, details) {
  const normalized = trimOrNull(value)
  if (normalized === undefined) return undefined
  if (normalized === null) return null
  if (!/^https?:\/\/.+/i.test(normalized)) {
    details.push(fieldError(field, 'Ingresa una URL que empiece por http:// o https://.'))
  }
  return normalized
}

function asPayload(value) {
  if (!value) return null
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return null
    }
  }
  return value
}

function mapVerification(row) {
  if (!row) return null
  const payload = asPayload(row.result_payload)
  return {
    id: row.id,
    status: row.status,
    source: row.source,
    requestedAt: row.requested_at,
    resolvedAt: row.resolved_at,
    rejectionReason: row.rejection_reason ?? null,
    consultation: publicConsultation(payload),
    checks: payload?.rules?.checks || null,
  }
}

async function reviewForm(profile, children, decided) {
  const verdict = evaluateFormReview({
    readyForKyc: profile.readyForKyc,
    flags: profile.flags,
    linkedinUrl: profile.linkedinUrl,
    githubUrl: profile.githubUrl,
    portfolioUrl: profile.portfolioUrl,
    experiences: children.experiences,
    certifications: children.certifications,
    cvState: profile.cvState,
  })
  return {
    status: verdict.status,
    source: decided.source,
    payload: {
      ...decided.payload,
      rules: { checks: verdict.checks, decidedAt: new Date().toISOString() },
    },
    rejectionReason: verdict.reason,
  }
}

async function getAspirantRow(userId) {
  const result = await pool.query(`SELECT * FROM aspirant_profiles WHERE user_id = $1`, [userId])
  const row = result.rows[0]
  if (!row) {
    throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')
  }
  return row
}

export async function getLatestKycForProfile(profileId) {
  const result = await pool.query(
    `SELECT id, status, source, rejection_reason, requested_at, resolved_at, result_payload
     FROM kyc_verifications
     WHERE aspirant_profile_id = $1
     ORDER BY requested_at DESC
     LIMIT 1`,
    [profileId],
  )
  return result.rows[0] || null
}

export async function getProfileKycStatus(profileId) {
  const latest = await getLatestKycForProfile(profileId)
  return kycStatusFromLatest(latest)
}

function skippedPayload(reason) {
  return {
    reason,
    linkedin: { status: 'skipped' },
    github: { status: 'skipped' },
    fallbackSuggested: false,
    externalUnavailable: false,
  }
}

async function consultAndDecide(intent, profile) {
  if (intent.source === 'interna') {
    return {
      status: 'en_revision_interna',
      source: 'interna',
      payload: skippedPayload('prefer_internal_or_no_urls'),
    }
  }

  const wantLinkedin = intent.source === 'linkedin' || intent.source === 'mixta'
  const wantGithub = intent.source === 'github' || intent.source === 'mixta'
  const consult = await consultExternalSources({
    wantLinkedin,
    wantGithub,
    linkedinUrl: profile.linkedin_url,
    githubUrl: profile.github_url,
  })

  const payload = {
    linkedin: consult.linkedin,
    github: consult.github,
    fallbackSuggested: consult.fallbackSuggested,
    externalUnavailable: consult.allFailed,
    consultedAt: new Date().toISOString(),
  }

  if (consult.allFailed) {
    return { status: 'en_revision_interna', source: 'interna', payload }
  }

  return { status: 'pendiente', source: intent.source, payload }
}

function parseSources(raw, details) {
  if (raw === undefined) return undefined
  if (!Array.isArray(raw)) {
    details.push(fieldError('sources', 'Indica las fuentes en una lista.'))
    return []
  }
  const sources = []
  for (const item of raw) {
    const value = String(item || '').trim().toLowerCase()
    if (value && !KYC_SOURCES.includes(value) && value !== 'linkedin' && value !== 'github') {
      details.push(fieldError('sources', 'Las fuentes válidas son linkedin y github.'))
      break
    }
    if (value === 'linkedin' || value === 'github') sources.push(value)
  }
  return [...new Set(sources)]
}

function resolveIntent({ preferInternal, sources, linkedinUrl, githubUrl, profile }) {
  if (preferInternal) {
    return { status: 'en_revision_interna', source: 'interna' }
  }

  const explicit = Array.isArray(sources) ? sources : []
  const wantsLinkedin = explicit.includes('linkedin')
  const wantsGithub = explicit.includes('github')
  if (explicit.length > 0) {
    if (wantsLinkedin && wantsGithub) return { status: 'pendiente', source: 'mixta' }
    if (wantsLinkedin) return { status: 'pendiente', source: 'linkedin' }
    if (wantsGithub) return { status: 'pendiente', source: 'github' }
  }

  const linkedin = linkedinUrl !== undefined ? linkedinUrl : profile.linkedin_url
  const github = githubUrl !== undefined ? githubUrl : profile.github_url
  if (linkedin && github) return { status: 'pendiente', source: 'mixta' }
  if (linkedin) return { status: 'pendiente', source: 'linkedin' }
  if (github) return { status: 'pendiente', source: 'github' }
  return { status: 'en_revision_interna', source: 'interna' }
}

export async function requestKyc(user, rawBody) {
  const body = rawBody == null ? {} : rawBody
  requireJsonObject(body)

  const row = await getAspirantRow(user.id)
  const children = await listChildren(row.id)
  const completeness = computeCompleteness({
    headline: row.headline,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    competencyCount: children.competencies.length,
    experienceCount: children.experiences.length,
    certificationCount: children.certifications.length,
  })

  if (!completeness.readyForKyc) {
    const details = INCOMPLETE_HINTS.filter(([flag]) => !completeness.flags[flag]).map(
      ([, field, message]) => fieldError(field, message),
    )
    throw new ProfileError(
      422,
      'PROFILE_INCOMPLETE',
      'Completa el perfil mínimo antes de solicitar verificación.',
      details,
    )
  }

  const latest = await getLatestKycForProfile(row.id)
  if (latest?.status === 'verificado') {
    throw new ProfileError(409, 'KYC_ALREADY_VERIFIED', 'Tu perfil ya está verificado.')
  }
  if (latest && OPEN_STATUSES.includes(latest.status)) {
    throw new ProfileError(
      409,
      'KYC_ALREADY_PENDING',
      'Ya tienes una solicitud de verificación en curso.',
    )
  }

  const details = []
  if (body.preferInternal !== undefined && typeof body.preferInternal !== 'boolean') {
    details.push(fieldError('preferInternal', 'Indica si prefieres verificación interna.'))
  }
  const sources = parseSources(body.sources, details)
  const linkedinUrl = optionalHttpUrl(body.linkedinUrl, 'linkedinUrl', details)
  const githubUrl = optionalHttpUrl(body.githubUrl, 'githubUrl', details)
  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const urlUpdates = []
  const urlValues = []
  if (linkedinUrl !== undefined) {
    urlValues.push(linkedinUrl)
    urlUpdates.push(`linkedin_url = $${urlValues.length}`)
  }
  if (githubUrl !== undefined) {
    urlValues.push(githubUrl)
    urlUpdates.push(`github_url = $${urlValues.length}`)
  }
  if (urlUpdates.length > 0) {
    urlValues.push(row.id)
    await pool.query(
      `UPDATE aspirant_profiles
       SET ${urlUpdates.join(', ')}, updated_at = NOW()
       WHERE id = $${urlValues.length}`,
      urlValues,
    )
    if (linkedinUrl !== undefined) row.linkedin_url = linkedinUrl
    if (githubUrl !== undefined) row.github_url = githubUrl
  }

  const intent = resolveIntent({
    preferInternal: body.preferInternal === true,
    sources,
    linkedinUrl,
    githubUrl,
    profile: row,
  })
  const decided = await consultAndDecide(intent, row)
  const resolved = await reviewForm(
    {
      readyForKyc: completeness.readyForKyc,
      flags: completeness.flags,
      linkedinUrl: row.linkedin_url,
      githubUrl: row.github_url,
      portfolioUrl: row.portfolio_url,
      cvState: await inspectStoredCv(row),
    },
    children,
    decided,
  )

  const returning =
    'id, status, source, rejection_reason, requested_at, resolved_at, result_payload'
  try {
    if (latest?.status === CORRECTION_STATUS) {
      const updated = await pool.query(
        `UPDATE kyc_verifications
         SET status = $2,
             source = $3,
             rejection_reason = $4,
             resolved_at = NULL,
             reviewer_user_id = NULL,
             reviewed_at = NULL,
             result_payload = $5::jsonb
         WHERE id = $1
         RETURNING ${returning}`,
        [
          latest.id,
          resolved.status,
          resolved.source,
          resolved.rejectionReason,
          JSON.stringify(resolved.payload),
        ],
      )
      return { verification: mapVerification(updated.rows[0]) }
    }

    const inserted = await pool.query(
      `INSERT INTO kyc_verifications
         (aspirant_profile_id, status, source, rejection_reason, resolved_at, result_payload)
       VALUES ($1, $2, $3, $4, NULL, $5::jsonb)
       RETURNING ${returning}`,
      [
        row.id,
        resolved.status,
        resolved.source,
        resolved.rejectionReason,
        JSON.stringify(resolved.payload),
      ],
    )
    return { verification: mapVerification(inserted.rows[0]) }
  } catch (error) {
    if (error.code === '23505') {
      throw new ProfileError(
        409,
        'KYC_ALREADY_PENDING',
        'Ya tienes una solicitud de verificación en curso.',
      )
    }
    throw error
  }
}

export async function reopenKycAfterProfileChange(user) {
  const row = await getAspirantRow(user.id)
  const latest = await getLatestKycForProfile(row.id)
  if (!latest) return null

  const children = await listChildren(row.id)
  const completeness = computeCompleteness({
    headline: row.headline,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    competencyCount: children.competencies.length,
    experienceCount: children.experiences.length,
    certificationCount: children.certifications.length,
  })
  const intent = resolveIntent({
    preferInternal: false,
    sources: [],
    profile: row,
  })
  const decided = await consultAndDecide(intent, row)
  const resolved = await reviewForm(
    {
      readyForKyc: completeness.readyForKyc,
      flags: completeness.flags,
      linkedinUrl: row.linkedin_url,
      githubUrl: row.github_url,
      portfolioUrl: row.portfolio_url,
      cvState: await inspectStoredCv(row),
    },
    children,
    decided,
  )

  const returning =
    'id, status, source, rejection_reason, requested_at, resolved_at, result_payload'
  const values = [
    resolved.status,
    resolved.source,
    resolved.rejectionReason,
    JSON.stringify(resolved.payload),
  ]

  if (REPLACE_ON_CHANGE.includes(latest.status)) {
    const updated = await pool.query(
      `UPDATE kyc_verifications
       SET status = $2,
           source = $3,
           rejection_reason = $4,
           requested_at = NOW(),
           resolved_at = NULL,
           reviewer_user_id = NULL,
           reviewed_at = NULL,
           result_payload = $5::jsonb
       WHERE id = $1
       RETURNING ${returning}`,
      [latest.id, ...values],
    )
    return {
      verification: mapVerification(updated.rows[0]),
      kycStatus: updated.rows[0].status,
    }
  }

  const inserted = await pool.query(
    `INSERT INTO kyc_verifications
       (aspirant_profile_id, status, source, rejection_reason, resolved_at, result_payload)
     VALUES ($1, $2, $3, $4, NULL, $5::jsonb)
     RETURNING ${returning}`,
    [row.id, ...values],
  )
  return {
    verification: mapVerification(inserted.rows[0]),
    kycStatus: inserted.rows[0].status,
  }
}

export async function getOwnKyc(user, { history = false } = {}) {
  const row = await getAspirantRow(user.id)
  const latest = await getLatestKycForProfile(row.id)
  const payload = {
    verification: mapVerification(latest),
    kycStatus: kycStatusFromLatest(latest),
  }
  if (!history) return payload

  const listed = await pool.query(
    `SELECT id, status, source, rejection_reason, requested_at, resolved_at, result_payload
     FROM kyc_verifications
     WHERE aspirant_profile_id = $1
     ORDER BY requested_at DESC`,
    [row.id],
  )
  payload.history = listed.rows.map(mapVerification)
  return payload
}

export async function getOwnKycById(user, id) {
  const verificationId = requireUuid(id)
  const row = await getAspirantRow(user.id)
  const result = await pool.query(
    `SELECT id, status, source, rejection_reason, requested_at, resolved_at, result_payload
     FROM kyc_verifications
     WHERE id = $1 AND aspirant_profile_id = $2`,
    [verificationId, row.id],
  )
  const verification = result.rows[0]
  if (!verification) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return { verification: mapVerification(verification) }
}

export async function requestInternalFallback(user, id) {
  const verificationId = requireUuid(id)
  const row = await getAspirantRow(user.id)
  const current = await pool.query(
    `SELECT id, status, source, rejection_reason, requested_at, resolved_at, result_payload
     FROM kyc_verifications
     WHERE id = $1 AND aspirant_profile_id = $2`,
    [verificationId, row.id],
  )
  const verification = current.rows[0]
  if (!verification) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  if (verification.status !== 'pendiente') {
    throw new ProfileError(
      422,
      'KYC_NOT_FALLBACK_ELIGIBLE',
      'Esta solicitud ya tiene un resultado y no puede pasar a revisión interna.',
    )
  }

  const children = await listChildren(row.id)
  const completeness = computeCompleteness({
    headline: row.headline,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    competencyCount: children.competencies.length,
    experienceCount: children.experiences.length,
    certificationCount: children.certifications.length,
  })
  const previous = asPayload(verification.result_payload) || {}
  const nextPayload = {
    ...previous,
    fallbackRequested: true,
    fallbackSuggested: true,
  }
  const resolved = await reviewForm(
    {
      readyForKyc: completeness.readyForKyc,
      flags: completeness.flags,
      linkedinUrl: row.linkedin_url,
      githubUrl: row.github_url,
      portfolioUrl: row.portfolio_url,
      cvState: await inspectStoredCv(row),
    },
    children,
    { source: 'interna', payload: nextPayload },
  )

  const updated = await pool.query(
    `UPDATE kyc_verifications
     SET status = $3,
         source = $4,
         rejection_reason = $5,
         resolved_at = NULL,
         reviewer_user_id = NULL,
         reviewed_at = NULL,
         result_payload = $6::jsonb
     WHERE id = $1 AND aspirant_profile_id = $2
     RETURNING id, status, source, rejection_reason, requested_at, resolved_at, result_payload`,
    [
      verificationId,
      row.id,
      resolved.status,
      resolved.source,
      resolved.rejectionReason,
      JSON.stringify(resolved.payload),
    ],
  )
  return { verification: mapVerification(updated.rows[0]) }
}
