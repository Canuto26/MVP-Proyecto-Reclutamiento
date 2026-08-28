import { pool } from '../db.js'
import { ProfileError, fieldError } from '../profile/errors.js'
import { PROFILE_KYC_NONE } from '../kyc/kycStatus.js'

export { ProfileError }

export const DEFAULT_PAGE = 1
export const DEFAULT_LIMIT = 20
export const MAX_LIMIT = 50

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

export function parseListQuery(query = {}) {
  const details = []
  let page = DEFAULT_PAGE
  let limit = DEFAULT_LIMIT

  if (query.page !== undefined && query.page !== '') {
    const parsed = parsePositiveInt(query.page, 'page', details, {
      min: 1,
      max: 10_000,
    })
    if (parsed != null) page = parsed
  }

  if (query.limit !== undefined && query.limit !== '') {
    const parsed = parsePositiveInt(query.limit, 'limit', details, {
      min: 1,
      max: MAX_LIMIT,
    })
    if (parsed != null) limit = parsed
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  return { page, limit, offset: (page - 1) * limit }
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

export async function listCandidates(query) {
  const { page, limit, offset } = parseListQuery(query)

  const countResult = await pool.query(`SELECT COUNT(*)::int AS total FROM aspirant_profiles`)
  const total = countResult.rows[0].total

  const listResult = await pool.query(
    `WITH latest_kyc AS (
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
     )
     SELECT
       p.id,
       p.full_name,
       p.headline,
       p.primary_specialty,
       p.availability_status,
       p.work_modality,
       COALESCE(k.status, $3) AS kyc_status,
       k.source AS kyc_source,
       COALESCE(s.skills, ARRAY[]::varchar[]) AS skills
     FROM aspirant_profiles p
     LEFT JOIN latest_kyc k ON k.aspirant_profile_id = p.id
     LEFT JOIN skills s ON s.aspirant_profile_id = p.id
     ORDER BY
       CASE
         WHEN COALESCE(k.status, $3) = 'verificado' AND p.availability_status = 'disponible' THEN 1
         WHEN COALESCE(k.status, $3) = 'verificado' AND p.availability_status = 'abierto' THEN 2
         WHEN COALESCE(k.status, $3) IN ('pendiente', 'en_revision_interna') THEN 3
         ELSE 4
       END,
       p.full_name ASC,
       p.id ASC
     LIMIT $1 OFFSET $2`,
    [limit, offset, PROFILE_KYC_NONE],
  )

  return {
    items: listResult.rows.map(mapCandidate),
    page,
    limit,
    total,
  }
}
