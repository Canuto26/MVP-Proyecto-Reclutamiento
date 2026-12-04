import { PROGRAMA_FIJO } from '../auth/auth.service.js'
import { pool } from '../db.js'

const ACADEMIC = ['estudiante', 'egresado']
const AVAILABILITY = ['disponible', 'abierto', 'no_disponible', 'sin_dato']
const MODALITY = ['remoto', 'hibrido', 'presencial', 'sin_dato']
const KYC = ['no_solicitado', 'pendiente', 'en_revision_interna', 'verificado', 'rechazado']
const COMPLETENESS = [0, 20, 40, 60, 80, 100]
const ORG = ['empresa', 'startup', 'microempresa', 'otro', 'sin_dato']

function countsBy(rows, keys) {
  const map = new Map(rows.map((row) => [String(row.key), Number(row.count)]))
  return keys.map((key) => ({ key, count: map.get(String(key)) || 0 }))
}

function namedCounts(rows) {
  return rows.map((row) => ({ name: row.name, count: Number(row.count) }))
}

function completenessCounts(rows) {
  const map = new Map(rows.map((row) => [Number(row.key), Number(row.count)]))
  const known = COMPLETENESS.map((pct) => ({ pct, count: map.get(pct) || 0 }))
  const extra = [...map.keys()]
    .filter((pct) => !COMPLETENESS.includes(pct))
    .sort((a, b) => a - b)
    .map((pct) => ({ pct, count: map.get(pct) }))
  return [...known, ...extra]
}

export async function getCharacterization(academicStatus = null) {
  const params = [academicStatus]
  const [
    aspirantTotal,
    academic,
    availability,
    modality,
    specialties,
    specialtyMissing,
    completeness,
    kyc,
    published,
    competencies,
    recruiterTotal,
    orgType,
    zones,
    zoneMissing,
    interests,
  ] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS count
       FROM aspirant_profiles
       WHERE ($1::text IS NULL OR academic_status = $1)`,
      params,
    ),
    pool.query(
      `SELECT academic_status AS key, COUNT(*)::int AS count
       FROM aspirant_profiles
       WHERE ($1::text IS NULL OR academic_status = $1)
       GROUP BY 1`,
      params,
    ),
    pool.query(
      `SELECT COALESCE(NULLIF(btrim(availability_status), ''), 'sin_dato') AS key,
              COUNT(*)::int AS count
       FROM aspirant_profiles
       WHERE ($1::text IS NULL OR academic_status = $1)
       GROUP BY 1`,
      params,
    ),
    pool.query(
      `SELECT COALESCE(NULLIF(btrim(work_modality), ''), 'sin_dato') AS key,
              COUNT(*)::int AS count
       FROM aspirant_profiles
       WHERE ($1::text IS NULL OR academic_status = $1)
       GROUP BY 1`,
      params,
    ),
    pool.query(
      `SELECT btrim(primary_specialty) AS name, COUNT(*)::int AS count
       FROM aspirant_profiles
       WHERE primary_specialty IS NOT NULL AND btrim(primary_specialty) <> ''
         AND ($1::text IS NULL OR academic_status = $1)
       GROUP BY 1
       ORDER BY count DESC, name ASC`,
      params,
    ),
    pool.query(
      `SELECT COUNT(*)::int AS count
       FROM aspirant_profiles
       WHERE (primary_specialty IS NULL OR btrim(primary_specialty) = '')
         AND ($1::text IS NULL OR academic_status = $1)`,
      params,
    ),
    pool.query(
      `SELECT completeness_pct AS key, COUNT(*)::int AS count
       FROM aspirant_profiles
       WHERE ($1::text IS NULL OR academic_status = $1)
       GROUP BY 1
       ORDER BY 1`,
      params,
    ),
    pool.query(
      `WITH latest AS (
         SELECT DISTINCT ON (aspirant_profile_id)
                aspirant_profile_id,
                status
         FROM kyc_verifications
         ORDER BY aspirant_profile_id, requested_at DESC, id DESC
       )
       SELECT COALESCE(latest.status, 'no_solicitado') AS key,
              COUNT(*)::int AS count
       FROM aspirant_profiles profiles
       LEFT JOIN latest ON latest.aspirant_profile_id = profiles.id
       WHERE ($1::text IS NULL OR profiles.academic_status = $1)
       GROUP BY 1`,
      params,
    ),
    pool.query(
      `SELECT
         COUNT(*) FILTER (
           WHERE linkedin_url IS NOT NULL AND btrim(linkedin_url) <> ''
         )::int AS linkedin,
         COUNT(*) FILTER (
           WHERE github_url IS NOT NULL AND btrim(github_url) <> ''
         )::int AS github,
         COUNT(*) FILTER (
           WHERE portfolio_url IS NOT NULL AND btrim(portfolio_url) <> ''
         )::int AS portfolio,
         COUNT(*) FILTER (
           WHERE cv_stored_name IS NOT NULL AND btrim(cv_stored_name) <> ''
         )::int AS cv
       FROM aspirant_profiles
       WHERE ($1::text IS NULL OR academic_status = $1)`,
      params,
    ),
    pool.query(
      `SELECT MIN(btrim(competencies.name)) AS name,
              COUNT(DISTINCT competencies.aspirant_profile_id)::int AS count
       FROM aspirant_competencies competencies
       JOIN aspirant_profiles profiles ON profiles.id = competencies.aspirant_profile_id
       WHERE btrim(competencies.name) <> ''
         AND ($1::text IS NULL OR profiles.academic_status = $1)
       GROUP BY lower(btrim(competencies.name))
       ORDER BY count DESC, name ASC`,
      params,
    ),
    pool.query('SELECT COUNT(*)::int AS count FROM recruiter_profiles'),
    pool.query(
      `SELECT COALESCE(NULLIF(btrim(org_type), ''), 'sin_dato') AS key,
              COUNT(*)::int AS count
       FROM recruiter_profiles
       GROUP BY 1`,
    ),
    pool.query(
      `SELECT btrim(zone) AS name, COUNT(*)::int AS count
       FROM recruiter_profiles
       WHERE zone IS NOT NULL AND btrim(zone) <> ''
       GROUP BY 1
       ORDER BY count DESC, name ASC`,
    ),
    pool.query(
      `SELECT COUNT(*)::int AS count
       FROM recruiter_profiles
       WHERE zone IS NULL OR btrim(zone) = ''`,
    ),
    pool.query(
      `SELECT COUNT(*)::int AS count
       FROM recruiter_interests interests
       JOIN aspirant_profiles profiles ON profiles.id = interests.aspirant_profile_id
       WHERE ($1::text IS NULL OR profiles.academic_status = $1)`,
      params,
    ),
  ])

  const links = published.rows[0]

  return {
    program: PROGRAMA_FIJO,
    ...(academicStatus ? { academicStatus } : {}),
    aspirants: {
      total: aspirantTotal.rows[0].count,
      academicStatus: countsBy(academic.rows, ACADEMIC),
      availability: countsBy(availability.rows, AVAILABILITY),
      modality: countsBy(modality.rows, MODALITY),
      specialties: namedCounts(specialties.rows),
      specialtyMissing: specialtyMissing.rows[0].count,
      completeness: completenessCounts(completeness.rows),
      kyc: countsBy(kyc.rows, KYC),
      published: {
        linkedin: links.linkedin,
        github: links.github,
        portfolio: links.portfolio,
        cv: links.cv,
      },
      competencies: namedCounts(competencies.rows),
    },
    recruiters: {
      total: recruiterTotal.rows[0].count,
      orgType: countsBy(orgType.rows, ORG),
      zones: namedCounts(zones.rows),
      zoneMissing: zoneMissing.rows[0].count,
    },
    interests: {
      total: interests.rows[0].count,
    },
  }
}
