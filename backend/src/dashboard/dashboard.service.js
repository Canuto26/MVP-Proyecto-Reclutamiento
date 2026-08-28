import { pool } from '../db.js'
import { getLatestKycForProfile, kycStatusFromLatest } from '../kyc/kyc.service.js'
import { listChildren } from '../profile/children.service.js'
import { ProfileError, fieldError, requireJsonObject } from '../profile/errors.js'
import { PROFILE_KYC_NONE } from '../kyc/kycStatus.js'

export { ProfileError }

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

function likeContains(text) {
  const sanitized = text.replace(/[%_\\]/g, ' ').replace(/\s+/g, ' ').trim()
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

function mapCandidate(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    headline: row.headline,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    kycStatus: row.kyc_status || PROFILE_KYC_NONE,
    kycSource: row.kyc_source ?? null,
    skills: Array.isArray(row.skills) ? row.skills : [],
    workModality: row.work_modality,
  }
}

const FROM_SQL = `
  FROM aspirant_profiles p
  LEFT JOIN latest_kyc k ON k.aspirant_profile_id = p.id
  LEFT JOIN skills s ON s.aspirant_profile_id = p.id
  LEFT JOIN experience_stats e ON e.aspirant_profile_id = p.id
`

const WITH_SQL = `
  WITH latest_kyc AS (
    SELECT DISTINCT ON (aspirant_profile_id)
      aspirant_profile_id,
      status,
      source
    FROM kyc_verifications
    ORDER BY aspirant_profile_id, requested_at DESC
  ),
  skills AS (
    SELECT
      aspirant_profile_id,
      array_agg(name ORDER BY created_at, name) AS skills
    FROM aspirant_competencies
    GROUP BY aspirant_profile_id
  ),
  experience_stats AS (
    SELECT
      aspirant_profile_id,
      COUNT(*)::int AS exp_count,
      BOOL_OR(
        title ILIKE '%práctic%'
        OR title ILIKE '%practic%'
        OR organization ILIKE '%práctic%'
        OR organization ILIKE '%practic%'
      ) AS has_practica,
      COALESCE(
        SUM(GREATEST((COALESCE(end_date, CURRENT_DATE) - start_date), 0)),
        0
      )::numeric / 365.25 AS years
    FROM work_experiences
    GROUP BY aspirant_profile_id
  )
`

function buildFilterClause(filters) {
  const params = []
  const where = []
  const add = (value) => {
    params.push(value)
    return `$${params.length}`
  }

  if (filters.specialty) {
    where.push(`LOWER(p.primary_specialty) = LOWER(${add(filters.specialty)})`)
  }
  if (filters.availability) {
    where.push(`p.availability_status = ${add(filters.availability)}`)
  }
  if (filters.modality) {
    where.push(`p.work_modality = ${add(filters.modality)}`)
  }
  if (filters.kycStatus === 'no_solicitado') {
    where.push('k.status IS NULL')
  } else if (filters.kycStatus === 'pendiente') {
    where.push(`k.status IN ('pendiente', 'en_revision_interna')`)
  } else if (filters.kycStatus) {
    where.push(`k.status = ${add(filters.kycStatus)}`)
  }
  if (filters.experience === 'sin') {
    where.push('COALESCE(e.exp_count, 0) = 0')
  } else if (filters.experience === 'practica') {
    where.push('e.has_practica = TRUE')
  } else if (filters.experience === '0-1') {
    where.push('COALESCE(e.exp_count, 0) > 0 AND COALESCE(e.years, 0) < 1')
  } else if (filters.experience === '1-3') {
    where.push('COALESCE(e.years, 0) >= 1 AND COALESCE(e.years, 0) < 3')
  } else if (filters.experience === '3plus') {
    where.push('COALESCE(e.years, 0) >= 3')
  }

  const qPattern = filters.q ? likeContains(filters.q) : null
  if (qPattern) {
    const qParam = add(qPattern)
    where.push(`(
      p.full_name ILIKE ${qParam}
      OR COALESCE(p.headline, '') ILIKE ${qParam}
      OR EXISTS (
        SELECT 1 FROM aspirant_competencies c
        WHERE c.aspirant_profile_id = p.id AND c.name ILIKE ${qParam}
      )
    )`)
  }

  return {
    params,
    whereSql: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '',
  }
}

export async function listCandidates(query) {
  const filters = parseListQuery(query)
  const { params, whereSql } = buildFilterClause(filters)
  const noneSql = `'${PROFILE_KYC_NONE}'`

  const countResult = await pool.query(
    `${WITH_SQL} SELECT COUNT(*)::int AS total ${FROM_SQL} ${whereSql}`,
    params,
  )
  const total = countResult.rows[0].total

  const listParams = [...params, filters.limit, filters.offset]
  const limitParam = `$${listParams.length - 1}`
  const offsetParam = `$${listParams.length}`

  const listResult = await pool.query(
    `${WITH_SQL}
     SELECT
       p.id,
       p.full_name,
       p.headline,
       p.primary_specialty,
       p.availability_status,
       p.work_modality,
       COALESCE(k.status, ${noneSql}) AS kyc_status,
       k.source AS kyc_source,
       COALESCE(s.skills, ARRAY[]::varchar[]) AS skills
     ${FROM_SQL}
     ${whereSql}
     ORDER BY
       CASE
         WHEN COALESCE(k.status, ${noneSql}) = 'verificado' AND p.availability_status = 'disponible' THEN 1
         WHEN COALESCE(k.status, ${noneSql}) = 'verificado' AND p.availability_status = 'abierto' THEN 2
         WHEN COALESCE(k.status, ${noneSql}) IN ('pendiente', 'en_revision_interna') THEN 3
         ELSE 4
       END,
       p.full_name ASC,
       p.id ASC
     LIMIT ${limitParam} OFFSET ${offsetParam}`,
    listParams,
  )

  return {
    items: listResult.rows.map(mapCandidate),
    page: filters.page,
    limit: filters.limit,
    total,
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const NOTE_MAX = 500

function requireUuid(id) {
  if (!UUID_RE.test(String(id || ''))) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return id
}

async function requireRecruiterProfileId(userId) {
  const result = await pool.query(`SELECT id FROM recruiter_profiles WHERE user_id = $1`, [userId])
  const row = result.rows[0]
  if (!row) {
    throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')
  }
  return row.id
}

export async function getCandidate(profileId) {
  const id = requireUuid(profileId)
  const result = await pool.query(`SELECT * FROM aspirant_profiles WHERE id = $1`, [id])
  const row = result.rows[0]
  if (!row) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }

  const [children, latest] = await Promise.all([
    listChildren(id),
    getLatestKycForProfile(id),
  ])

  return {
    id: row.id,
    fullName: row.full_name,
    headline: row.headline,
    city: row.city,
    academicStatus: row.academic_status,
    program: row.program,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    workModality: row.work_modality,
    linkedinUrl: row.linkedin_url,
    githubUrl: row.github_url,
    portfolioUrl: row.portfolio_url,
    kycStatus: kycStatusFromLatest(latest),
    kycSource: latest?.source ?? null,
    kycResolvedAt: latest?.resolved_at ?? null,
    competencies: children.competencies,
    experiences: children.experiences,
    certifications: children.certifications,
  }
}

export async function registerInterest(user, profileId, body) {
  requireJsonObject(body ?? {})
  const id = requireUuid(profileId)
  const details = []
  let note = null

  if (body?.note !== undefined && body?.note !== null) {
    const text = String(body.note).trim()
    if (text.length > NOTE_MAX) {
      details.push(fieldError('note', `No puede superar ${NOTE_MAX} caracteres.`))
    } else {
      note = text || null
    }
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const candidate = await pool.query(`SELECT id FROM aspirant_profiles WHERE id = $1`, [id])
  if (!candidate.rows[0]) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }

  const recruiterProfileId = await requireRecruiterProfileId(user.id)
  const inserted = await pool.query(
    `INSERT INTO recruiter_interests (recruiter_profile_id, aspirant_profile_id, note)
     VALUES ($1, $2, $3)
     RETURNING id, created_at`,
    [recruiterProfileId, id, note],
  )
  const row = inserted.rows[0]
  return { id: row.id, createdAt: row.created_at }
}

export async function listInterests(user) {
  const recruiterProfileId = await requireRecruiterProfileId(user.id)
  const result = await pool.query(
    `SELECT
       i.id,
       i.note,
       i.created_at,
       p.id AS candidate_id,
       p.full_name,
       p.headline,
       COALESCE(k.status, $2) AS kyc_status
     FROM recruiter_interests i
     JOIN aspirant_profiles p ON p.id = i.aspirant_profile_id
     LEFT JOIN LATERAL (
       SELECT status
       FROM kyc_verifications
       WHERE aspirant_profile_id = p.id
       ORDER BY requested_at DESC
       LIMIT 1
     ) k ON TRUE
     WHERE i.recruiter_profile_id = $1
     ORDER BY i.created_at DESC`,
    [recruiterProfileId, PROFILE_KYC_NONE],
  )

  return {
    items: result.rows.map((row) => ({
      id: row.id,
      note: row.note,
      createdAt: row.created_at,
      candidate: {
        id: row.candidate_id,
        fullName: row.full_name,
        headline: row.headline,
        kycStatus: row.kyc_status,
      },
    })),
  }
}
