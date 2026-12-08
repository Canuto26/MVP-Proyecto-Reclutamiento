import { pool } from '../db.js'
import { getLatestKycForProfile, kycStatusFromLatest } from '../kyc/kyc.service.js'
import { listChildren } from '../profile/children.service.js'
import { ProfileError, fieldError, requireJsonObject } from '../profile/errors.js'
import { PROFILE_KYC_NONE } from '../kyc/kycStatus.js'
import { likeContains, parseListQuery } from './dashboard.query.js'
import { compatibilityIndex } from './compatibility.js'
import { getSearch } from './search.service.js'
import { portfolioFrameableFor } from '../profile/portfolioPreview.js'

export { ProfileError }
export {
  AVAILABILITY_FILTERS,
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  EXPERIENCE_FILTERS,
  KYC_FILTERS,
  MAX_LIMIT,
  MODALITY_FILTERS,
  parseListQuery,
} from './dashboard.query.js'

function mapCandidate(row, search) {
  const skills = Array.isArray(row.skills) ? row.skills : []
  return {
    id: row.id,
    fullName: row.full_name,
    headline: row.headline,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    kycStatus: row.kyc_status || PROFILE_KYC_NONE,
    kycSource: row.kyc_source ?? null,
    skills,
    workModality: row.work_modality,
    compatibility: compatibilityIndex({
      search,
      profile: {
        primarySpecialty: row.primary_specialty,
        competencyNames: skills,
        experienceCount: row.exp_count,
        certificationCount: row.cert_count,
        kycStatus: row.kyc_status,
      },
    }),
  }
}

function compatibilityOrder(search, paramOffset) {
  if (!search) {
    return { sql: 'p.full_name ASC, p.id ASC', params: [] }
  }

  const names = Array.isArray(search.competencies)
    ? search.competencies.map((item) => item.name).filter(Boolean)
    : []
  const params = [search.specialty, Boolean(search.requiresExperience), Boolean(search.requiresCertification)]
  const specialtySql = `$${paramOffset + 1}::text`
  const experienceSql = `$${paramOffset + 2}::boolean`
  const certificationSql = `$${paramOffset + 3}::boolean`
  let namesSql = 'ARRAY[]::varchar[]'
  if (names.length > 0) {
    params.push(names)
    namesSql = `$${paramOffset + params.length}::varchar[]`
  }

  const requestedSql = `
    SELECT DISTINCT LOWER(btrim(requested_name)) AS name
    FROM unnest(${namesSql}) AS requested(requested_name)
    WHERE btrim(requested_name) <> ''
  `

  return {
    params,
    sql: `(
      CASE
        WHEN (SELECT COUNT(*) FROM (${requestedSql}) requested) = 0 THEN 0
        ELSE ROUND(
          35.0 * (
            SELECT COUNT(*)::numeric
            FROM (${requestedSql}) requested
            WHERE EXISTS (
              SELECT 1
              FROM unnest(COALESCE(s.skills, ARRAY[]::varchar[])) AS have(skill_name)
              WHERE LOWER(btrim(have.skill_name)) = requested.name
            )
          )
          / (SELECT COUNT(*) FROM (${requestedSql}) requested)
        )::int
      END
      + CASE
          WHEN ${experienceSql} IS FALSE OR COALESCE(e.exp_count, 0) >= 1 THEN 20
          ELSE 0
        END
      + CASE
          WHEN ${certificationSql} IS FALSE OR COALESCE(cert.cert_count, 0) >= 1 THEN 20
          ELSE 0
        END
      + CASE
          WHEN btrim(${specialtySql}) <> ''
           AND LOWER(btrim(COALESCE(p.primary_specialty, ''))) = LOWER(btrim(${specialtySql}))
          THEN 10
          ELSE 0
        END
      + CASE WHEN k.status = 'verificado' THEN 15 ELSE 0 END
    ) DESC, p.full_name ASC, p.id ASC`,
  }
}

const FROM_SQL = `
  FROM aspirant_profiles p
  LEFT JOIN latest_kyc k ON k.aspirant_profile_id = p.id
  LEFT JOIN skills s ON s.aspirant_profile_id = p.id
  LEFT JOIN experience_stats e ON e.aspirant_profile_id = p.id
  LEFT JOIN cert_stats cert ON cert.aspirant_profile_id = p.id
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
  ),
  cert_stats AS (
    SELECT aspirant_profile_id, COUNT(*)::int AS cert_count
    FROM certifications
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
    where.push(`k.status IN ('pendiente', 'en_revision_interna', 'requiere_correccion')`)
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

export async function listCandidates(user, query) {
  const filters = parseListQuery(query)
  const { params, whereSql } = buildFilterClause(filters)
  const noneSql = `'${PROFILE_KYC_NONE}'`
  const { search } = await getSearch(user)
  const order = compatibilityOrder(search, params.length)

  const countResult = await pool.query(
    `${WITH_SQL} SELECT COUNT(*)::int AS total ${FROM_SQL} ${whereSql}`,
    params,
  )
  const total = countResult.rows[0].total

  const listParams = [...params, ...order.params, filters.limit, filters.offset]
  const limitParam = `$${params.length + order.params.length + 1}`
  const offsetParam = `$${params.length + order.params.length + 2}`

  const listResult = await pool.query(
    `${WITH_SQL}
     SELECT
       p.id,
       p.full_name,
       p.headline,
       p.primary_specialty,
       p.availability_status,
       p.work_modality,
       COALESCE(e.exp_count, 0) AS exp_count,
       COALESCE(cert.cert_count, 0) AS cert_count,
       COALESCE(k.status, ${noneSql}) AS kyc_status,
       k.source AS kyc_source,
       COALESCE(s.skills, ARRAY[]::varchar[]) AS skills
     ${FROM_SQL}
     ${whereSql}
     ORDER BY ${order.sql}
     LIMIT ${limitParam} OFFSET ${offsetParam}`,
    listParams,
  )

  return {
    items: listResult.rows.map((row) => mapCandidate(row, search)),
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

async function contactEmailIfInterested(recruiterProfileId, aspirantProfileId) {
  const result = await pool.query(
    `SELECT u.email
     FROM recruiter_interests i
     JOIN aspirant_profiles p ON p.id = i.aspirant_profile_id
     JOIN users u ON u.id = p.user_id
     WHERE i.recruiter_profile_id = $1 AND i.aspirant_profile_id = $2
     LIMIT 1`,
    [recruiterProfileId, aspirantProfileId],
  )
  return result.rows[0]?.email || null
}

export async function getCandidate(user, profileId) {
  const id = requireUuid(profileId)
  const result = await pool.query(`SELECT * FROM aspirant_profiles WHERE id = $1`, [id])
  const row = result.rows[0]
  if (!row) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }

  const recruiterProfileId = await requireRecruiterProfileId(user.id)
  const [children, latest, email, savedSearch] = await Promise.all([
    listChildren(id),
    getLatestKycForProfile(id),
    contactEmailIfInterested(recruiterProfileId, id),
    getSearch(user),
  ])

  const payload = {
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
    compatibility: compatibilityIndex({
      search: savedSearch.search,
      profile: {
        primarySpecialty: row.primary_specialty,
        competencyNames: children.competencies.map((item) => item.name),
        experienceCount: children.experiences.length,
        certificationCount: children.certifications.length,
        kycStatus: kycStatusFromLatest(latest),
      },
    }),
  }
  if (row.portfolio_url) {
    payload.portfolioFrameable = await portfolioFrameableFor(row.portfolio_url)
  }
  if (email) {
    payload.email = email
    if (row.cv_file_name) {
      payload.cv = { fileName: row.cv_file_name, sizeBytes: row.cv_size_bytes }
    }
  }
  return payload
}

export async function registerInterest(user, profileId, body) {
  requireJsonObject(body ?? {})
  const id = requireUuid(profileId)
  const details = []
  let note = null

  if (body?.note !== undefined && body?.note !== null) {
    if (typeof body.note !== 'string') {
      details.push(fieldError('note', 'La nota debe ser texto.'))
    } else {
      const text = body.note.trim()
      if (text.length > NOTE_MAX) {
        details.push(fieldError('note', `No puede superar ${NOTE_MAX} caracteres.`))
      } else {
        note = text || null
      }
    }
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const candidate = await pool.query(
    `SELECT p.id, u.email
     FROM aspirant_profiles p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = $1`,
    [id],
  )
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
  return { id: row.id, createdAt: row.created_at, email: candidate.rows[0].email }
}

export async function cancelInterest(user, profileId) {
  const id = requireUuid(profileId)
  const recruiterProfileId = await requireRecruiterProfileId(user.id)
  const deleted = await pool.query(
    `DELETE FROM recruiter_interests
     WHERE recruiter_profile_id = $1 AND aspirant_profile_id = $2
     RETURNING id`,
    [recruiterProfileId, id],
  )
  if (!deleted.rows.length) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el interés.')
  }
}

export async function listAspirantInterests(user) {
  const profile = await pool.query(`SELECT id FROM aspirant_profiles WHERE user_id = $1`, [user.id])
  if (!profile.rows[0]) {
    throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')
  }

  const result = await pool.query(
    `SELECT i.id, i.note, i.created_at, r.company_name
     FROM recruiter_interests i
     JOIN recruiter_profiles r ON r.id = i.recruiter_profile_id
     WHERE i.aspirant_profile_id = $1
     ORDER BY i.created_at DESC, i.id DESC`,
    [profile.rows[0].id],
  )

  return {
    items: result.rows.map((row) => ({
      id: row.id,
      companyName: row.company_name,
      note: row.note,
      createdAt: row.created_at,
    })),
  }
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
       u.email AS candidate_email,
       COALESCE(k.status, $2) AS kyc_status
     FROM recruiter_interests i
     JOIN aspirant_profiles p ON p.id = i.aspirant_profile_id
     JOIN users u ON u.id = p.user_id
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
        email: row.candidate_email,
        kycStatus: row.kyc_status,
      },
    })),
  }
}
