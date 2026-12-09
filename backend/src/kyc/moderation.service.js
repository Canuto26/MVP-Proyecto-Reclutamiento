import { pool } from '../db.js'
import { listChildren } from '../profile/children.service.js'
import { readProfileCv } from '../profile/cv.service.js'
import { ProfileError, fieldError, requireJsonObject } from '../profile/errors.js'
import { publicConsultation } from './sources.js'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const QUEUE_STATUS = 'en_revision_interna'
const DECISIONS = ['verificado', 'rechazado', 'requiere_correccion']
const NOTE_MAX = 800

function requireUuid(id) {
  if (!UUID_RE.test(String(id || ''))) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return id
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

function mapCase(row, children) {
  const payload = asPayload(row.result_payload)
  return {
    id: row.id,
    status: row.status,
    source: row.source,
    requestedAt: row.requested_at,
    rejectionReason: row.rejection_reason ?? null,
    consultation: publicConsultation(payload),
    checks: payload?.rules?.checks || [],
    profile: {
      fullName: row.full_name,
      headline: row.headline,
      academicStatus: row.academic_status,
      program: row.program,
      linkedinUrl: row.linkedin_url,
      githubUrl: row.github_url,
      portfolioUrl: row.portfolio_url,
      cv: row.cv_file_name
        ? { fileName: row.cv_file_name, sizeBytes: row.cv_size_bytes }
        : null,
    },
    competencies: children?.competencies || [],
    experiences: children?.experiences || [],
    certifications: children?.certifications || [],
  }
}

const CASE_SQL = `
  SELECT v.id, v.status, v.source, v.rejection_reason, v.requested_at, v.result_payload,
         p.id AS profile_id, p.full_name, p.headline, p.academic_status, p.program,
         p.linkedin_url, p.github_url, p.portfolio_url, p.cv_file_name, p.cv_size_bytes
  FROM kyc_verifications v
  JOIN aspirant_profiles p ON p.id = v.aspirant_profile_id
`

const LIST_STATUSES = ['en_revision_interna', 'requiere_correccion', 'verificado', 'rechazado']

export async function listReviewQueue() {
  const result = await pool.query(
    `SELECT v.id, v.status, v.requested_at,
            p.full_name, p.headline, p.academic_status,
            (SELECT COUNT(*)::int FROM aspirant_competencies c WHERE c.aspirant_profile_id = p.id) AS competency_count,
            (SELECT COUNT(*)::int FROM work_experiences e WHERE e.aspirant_profile_id = p.id) AS experience_count,
            (SELECT COUNT(*)::int FROM certifications cert WHERE cert.aspirant_profile_id = p.id) AS certification_count,
            EXISTS (
              SELECT 1 FROM kyc_verifications older
              WHERE older.aspirant_profile_id = p.id AND older.id <> v.id
            ) AS resubmitted
     FROM kyc_verifications v
     JOIN aspirant_profiles p ON p.id = v.aspirant_profile_id
     WHERE v.status = ANY($1::varchar[])
     ORDER BY v.requested_at ASC, v.id ASC`,
    [LIST_STATUSES],
  )
  return {
    items: result.rows.map((row) => ({
      id: row.id,
      status: row.status,
      fullName: row.full_name,
      headline: row.headline,
      academicStatus: row.academic_status,
      requestedAt: row.requested_at,
      competencyCount: row.competency_count,
      experienceCount: row.experience_count,
      certificationCount: row.certification_count,
      resubmitted: Boolean(row.resubmitted),
    })),
  }
}

async function loadQueuedCase(id) {
  const result = await pool.query(`${CASE_SQL} WHERE v.id = $1`, [requireUuid(id)])
  const row = result.rows[0]
  if (!row || row.status !== QUEUE_STATUS) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return row
}

export async function getReviewCase(id) {
  const row = await loadQueuedCase(id)
  const children = await listChildren(row.profile_id)
  return { review: mapCase(row, children) }
}

export async function readReviewCv(id) {
  const row = await loadQueuedCase(id)
  return readProfileCv(row.profile_id)
}

export async function decideReview(user, id, body) {
  requireJsonObject(body)
  const status = body?.status
  const note = String(body?.note || '').trim()
  const details = []
  if (!DECISIONS.includes(status)) {
    details.push(fieldError('status', 'Elige verificado, no aprobado o requiere corrección.'))
  }
  if (status && status !== 'verificado' && !note) {
    details.push(fieldError('note', 'Escribe la nota para el aspirante.'))
  }
  if (note.length > NOTE_MAX) {
    details.push(fieldError('note', `La nota puede tener hasta ${NOTE_MAX} caracteres.`))
  }
  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const row = await loadQueuedCase(id)
  const closed = status === 'verificado' || status === 'rechazado'
  const updated = await pool.query(
    `UPDATE kyc_verifications
     SET status = $2,
         rejection_reason = $3,
         reviewer_user_id = $4,
         reviewed_at = NOW(),
         resolved_at = CASE WHEN $5::boolean THEN NOW() ELSE NULL END
     WHERE id = $1 AND status = $6
     RETURNING id, status`,
    [row.id, status, note || null, user.id, closed, QUEUE_STATUS],
  )
  if (!updated.rows[0]) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return { review: { id: updated.rows[0].id, status: updated.rows[0].status } }
}
