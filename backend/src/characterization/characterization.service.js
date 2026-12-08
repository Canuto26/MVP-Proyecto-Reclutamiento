import { PROGRAMA_FIJO } from '../auth/auth.service.js'
import { compatibilityIndex } from '../dashboard/compatibility.js'
import { pool } from '../db.js'
import { PROFILE_KYC_NONE } from '../kyc/kycStatus.js'
import { BOGOTA_TIME_ZONE, EMPLOYMENT_STATUSES, SECTORS } from '../profile/graduateFields.js'

const ACADEMIC = ['estudiante', 'egresado']
const AVAILABILITY = ['disponible', 'abierto', 'no_disponible', 'sin_dato']
const MODALITY = ['remoto', 'hibrido', 'presencial', 'sin_dato']
const KYC = [
  'no_solicitado',
  'pendiente',
  'en_revision_interna',
  'verificado',
  'rechazado',
  'requiere_correccion',
]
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

const EMPLOYMENT_KEYS = [...EMPLOYMENT_STATUSES, 'sin_dato']
const SECTOR_KEYS = [...SECTORS, 'sin_dato']

function bogotaMonthStart() {
  return `date_trunc('month', (NOW() AT TIME ZONE '${BOGOTA_TIME_ZONE}'))`
}

function inCurrentMonth(column) {
  const start = bogotaMonthStart()
  return `(${column} AT TIME ZONE '${BOGOTA_TIME_ZONE}') >= ${start}
    AND (${column} AT TIME ZONE '${BOGOTA_TIME_ZONE}') < ${start} + interval '1 month'`
}

async function characterizationSlice(monthOnly) {
  const where = [
    `p.academic_status = 'egresado'`,
    monthOnly ? inCurrentMonth('p.updated_at') : null,
  ]
    .filter(Boolean)
    .join(' AND ')

  const [years, yearMissing, employment, sectors, technologies] = await Promise.all([
    pool.query(
      `SELECT p.graduation_year AS year, COUNT(*)::int AS count
       FROM aspirant_profiles p
       WHERE ${where} AND p.graduation_year IS NOT NULL
       GROUP BY 1
       ORDER BY 1 DESC`,
    ),
    pool.query(
      `SELECT COUNT(*)::int AS count
       FROM aspirant_profiles p
       WHERE ${where} AND p.graduation_year IS NULL`,
    ),
    pool.query(
      `SELECT COALESCE(p.employment_status, 'sin_dato') AS key, COUNT(*)::int AS count
       FROM aspirant_profiles p
       WHERE ${where}
       GROUP BY 1`,
    ),
    pool.query(
      `SELECT COALESCE(p.sector, 'sin_dato') AS key, COUNT(*)::int AS count
       FROM aspirant_profiles p
       WHERE ${where}
       GROUP BY 1`,
    ),
    pool.query(
      `SELECT btrim(tech) AS name, COUNT(*)::int AS count
       FROM aspirant_profiles p
       CROSS JOIN LATERAL unnest(p.technologies) AS tech
       WHERE ${where} AND btrim(tech) <> ''
       GROUP BY 1
       ORDER BY count DESC, name ASC`,
    ),
  ])

  return {
    graduationYears: years.rows.map((row) => ({ year: Number(row.year), count: Number(row.count) })),
    graduationYearMissing: yearMissing.rows[0].count,
    employment: countsBy(employment.rows, EMPLOYMENT_KEYS),
    sectors: countsBy(sectors.rows, SECTOR_KEYS),
    technologies: namedCounts(technologies.rows),
  }
}

async function graduateReport() {
  const [monthRegistrations, historyRegistrations, monthSlice, historySlice] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS count
       FROM aspirant_profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.academic_status = 'egresado'
         AND ${inCurrentMonth('u.created_at')}`,
    ),
    pool.query(
      `SELECT to_char(date_trunc('month', u.created_at AT TIME ZONE '${BOGOTA_TIME_ZONE}'), 'YYYY-MM') AS month,
              COUNT(*)::int AS count
       FROM aspirant_profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.academic_status = 'egresado'
       GROUP BY 1
       ORDER BY 1`,
    ),
    characterizationSlice(true),
    characterizationSlice(false),
  ])

  return {
    registrations: {
      month: monthRegistrations.rows[0].count,
      history: historyRegistrations.rows.map((row) => ({
        month: row.month,
        count: Number(row.count),
      })),
    },
    characterization: {
      month: monthSlice,
      history: historySlice,
    },
  }
}

async function groupTrends(academicStatus) {
  const [certifications, experiences, demanded, profiles, searches] = await Promise.all([
    pool.query(
      `SELECT MIN(btrim(certs.name)) AS name,
              COUNT(DISTINCT certs.aspirant_profile_id)::int AS count
       FROM certifications certs
       JOIN aspirant_profiles profiles ON profiles.id = certs.aspirant_profile_id
       WHERE btrim(certs.name) <> ''
         AND profiles.academic_status = $1
       GROUP BY lower(btrim(certs.name))
       ORDER BY count DESC, name ASC`,
      [academicStatus],
    ),
    pool.query(
      `SELECT MIN(btrim(experiences.title)) AS name,
              COUNT(DISTINCT experiences.aspirant_profile_id)::int AS count
       FROM work_experiences experiences
       JOIN aspirant_profiles profiles ON profiles.id = experiences.aspirant_profile_id
       WHERE btrim(experiences.title) <> ''
         AND profiles.academic_status = $1
       GROUP BY lower(btrim(experiences.title))
       ORDER BY count DESC, name ASC`,
      [academicStatus],
    ),
    pool.query(
      `SELECT MIN(btrim(competencies.name)) AS name,
              COUNT(DISTINCT searches.recruiter_profile_id)::int AS count
       FROM recruiter_search_competencies competencies
       JOIN recruiter_searches searches ON searches.id = competencies.search_id
       WHERE btrim(competencies.name) <> ''
       GROUP BY lower(btrim(competencies.name))
       ORDER BY count DESC, name ASC`,
    ),
    pool.query(
      `SELECT profiles.primary_specialty,
              COALESCE(latest.status, $2) AS kyc_status,
              (SELECT COUNT(*)::int FROM work_experiences experiences
                WHERE experiences.aspirant_profile_id = profiles.id) AS exp_count,
              (SELECT COUNT(*)::int FROM certifications certs
                WHERE certs.aspirant_profile_id = profiles.id) AS cert_count,
              COALESCE(
                (SELECT array_agg(btrim(competencies.name))
                 FROM aspirant_competencies competencies
                 WHERE competencies.aspirant_profile_id = profiles.id
                   AND btrim(competencies.name) <> ''),
                ARRAY[]::varchar[]
              ) AS skills
       FROM aspirant_profiles profiles
       LEFT JOIN LATERAL (
         SELECT status
         FROM kyc_verifications
         WHERE aspirant_profile_id = profiles.id
         ORDER BY requested_at DESC, id DESC
         LIMIT 1
       ) latest ON TRUE
       WHERE profiles.academic_status = $1`,
      [academicStatus, PROFILE_KYC_NONE],
    ),
    pool.query(
      `SELECT searches.specialty,
              searches.requires_experience,
              searches.requires_certification,
              COALESCE(
                json_agg(json_build_object('name', btrim(competencies.name)))
                  FILTER (WHERE competencies.id IS NOT NULL AND btrim(competencies.name) <> ''),
                '[]'::json
              ) AS competencies
       FROM recruiter_searches searches
       LEFT JOIN recruiter_search_competencies competencies
         ON competencies.search_id = searches.id
       GROUP BY searches.id`,
    ),
  ])

  const searchList = searches.rows.map((row) => ({
    specialty: row.specialty,
    requiresExperience: row.requires_experience,
    requiresCertification: row.requires_certification,
    competencies: Array.isArray(row.competencies) ? row.competencies : [],
  }))

  let compatibilityAverage = null
  if (searchList.length > 0 && profiles.rows.length > 0) {
    const means = profiles.rows.map((row) => {
      const profile = {
        primarySpecialty: row.primary_specialty,
        competencyNames: row.skills || [],
        experienceCount: Number(row.exp_count) || 0,
        certificationCount: Number(row.cert_count) || 0,
        kycStatus: row.kyc_status || PROFILE_KYC_NONE,
      }
      const total = searchList.reduce((sum, search) => {
        return sum + compatibilityIndex({ search, profile }).score
      }, 0)
      return total / searchList.length
    })
    const mean = means.reduce((sum, value) => sum + value, 0) / means.length
    compatibilityAverage = Math.round(mean)
  }

  return {
    certifications: namedCounts(certifications.rows),
    experiences: namedCounts(experiences.rows),
    demandedCompetencies: namedCounts(demanded.rows),
    compatibilityAverage,
  }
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
  const [trends, graduates] = await Promise.all([
    academicStatus ? groupTrends(academicStatus) : null,
    academicStatus === 'egresado' ? graduateReport() : null,
  ])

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
    ...(trends ? { trends } : {}),
    ...(graduates ? { graduates } : {}),
  }
}
