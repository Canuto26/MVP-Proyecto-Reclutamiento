import { pool } from '../db.js'
import { computeCompleteness } from './completeness.js'
import { ProfileError, fieldError, requireJsonObject } from './errors.js'

export const MAX_COMPETENCIES = 15
const LEVELS = new Set(['basico', 'intermedio', 'avanzado'])
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function trimOrNull(value) {
  if (value === undefined) return undefined
  if (value === null) return null
  const text = String(value).trim()
  return text === '' ? null : text
}

function requiredText(value, field, details, maxLength) {
  const text = String(value || '').trim()
  if (!text) {
    details.push(fieldError(field, 'Este campo es obligatorio.'))
    return text
  }
  if (maxLength && text.length > maxLength) {
    details.push(fieldError(field, `No puede superar ${maxLength} caracteres.`))
  }
  return text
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

function parseIsoDate(value, field, details, { required = false } = {}) {
  if (value === undefined) {
    if (required) details.push(fieldError(field, 'Ingresa una fecha.'))
    return undefined
  }
  if (value === null || value === '') {
    if (required) details.push(fieldError(field, 'Ingresa una fecha.'))
    return null
  }
  const text = String(value).trim().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    details.push(fieldError(field, 'Usa una fecha con formato AAAA-MM-DD.'))
    return text
  }
  const [year, month, day] = text.split('-').map(Number)
  const dt = new Date(Date.UTC(year, month - 1, day))
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    details.push(fieldError(field, 'La fecha no es válida.'))
  }
  return text
}

function requireUuid(id) {
  if (!UUID_RE.test(String(id || ''))) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return id
}

function mapCompetency(row) {
  return {
    id: row.id,
    name: row.name,
    level: row.level,
    createdAt: row.created_at,
  }
}

function mapExperience(row) {
  return {
    id: row.id,
    title: row.title,
    organization: row.organization,
    startDate: row.start_date,
    endDate: row.end_date,
    description: row.description,
    createdAt: row.created_at,
  }
}

function mapCertification(row) {
  return {
    id: row.id,
    name: row.name,
    issuer: row.issuer,
    yearEarned: Number(row.year_earned),
    evidenceUrl: row.evidence_url,
    createdAt: row.created_at,
  }
}

async function requireProfileId(userId) {
  const result = await pool.query(`SELECT id FROM aspirant_profiles WHERE user_id = $1`, [userId])
  const row = result.rows[0]
  if (!row) {
    throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')
  }
  return row.id
}

async function persistCompleteness(profileId) {
  const profile = await pool.query(
    `SELECT headline, primary_specialty, availability_status FROM aspirant_profiles WHERE id = $1`,
    [profileId],
  )
  const row = profile.rows[0]
  const counts = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM aspirant_competencies WHERE aspirant_profile_id = $1) AS competencies,
       (SELECT COUNT(*)::int FROM work_experiences WHERE aspirant_profile_id = $1) AS experiences,
       (SELECT COUNT(*)::int FROM certifications WHERE aspirant_profile_id = $1) AS certifications`,
    [profileId],
  )
  const completeness = computeCompleteness({
    headline: row.headline,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    competencyCount: counts.rows[0].competencies,
    experienceCount: counts.rows[0].experiences,
    certificationCount: counts.rows[0].certifications,
  })
  await pool.query(
    `UPDATE aspirant_profiles
     SET completeness_pct = $2, updated_at = NOW()
     WHERE id = $1`,
    [profileId, completeness.completenessPct],
  )
  return completeness
}

function mutationPayload(item, completeness) {
  return {
    item,
    completenessPct: completeness.completenessPct,
    readyForKyc: completeness.readyForKyc,
    tier: completeness.tier,
    flags: completeness.flags,
  }
}

function rethrowDb(error, conflictMessage) {
  if (error instanceof ProfileError) throw error
  if (error.code === '23505') {
    throw new ProfileError(409, 'COMPETENCY_EXISTS', conflictMessage)
  }
  if (error.code === '23514') {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.')
  }
  if (error.code === '22P02') {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  throw error
}

export async function listChildren(profileId) {
  const [competencies, experiences, certifications] = await Promise.all([
    pool.query(
      `SELECT * FROM aspirant_competencies WHERE aspirant_profile_id = $1 ORDER BY created_at ASC`,
      [profileId],
    ),
    pool.query(
      `SELECT * FROM work_experiences WHERE aspirant_profile_id = $1 ORDER BY start_date DESC, created_at DESC`,
      [profileId],
    ),
    pool.query(
      `SELECT * FROM certifications WHERE aspirant_profile_id = $1 ORDER BY year_earned DESC, created_at DESC`,
      [profileId],
    ),
  ])

  return {
    competencies: competencies.rows.map(mapCompetency),
    experiences: experiences.rows.map(mapExperience),
    certifications: certifications.rows.map(mapCertification),
  }
}

export async function listCompetencies(user) {
  const profileId = await requireProfileId(user.id)
  const result = await pool.query(
    `SELECT * FROM aspirant_competencies WHERE aspirant_profile_id = $1 ORDER BY created_at ASC`,
    [profileId],
  )
  return { items: result.rows.map(mapCompetency) }
}

export async function createCompetency(user, body) {
  requireJsonObject(body)
  const details = []
  const name = requiredText(body?.name, 'name', details, 80)
  const level = String(body?.level || '').trim()
  if (!LEVELS.has(level)) {
    details.push(fieldError('level', 'El nivel debe ser basico, intermedio o avanzado.'))
  }
  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const profileId = await requireProfileId(user.id)
  const count = await pool.query(
    `SELECT COUNT(*)::int AS total FROM aspirant_competencies WHERE aspirant_profile_id = $1`,
    [profileId],
  )
  if (count.rows[0].total >= MAX_COMPETENCIES) {
    throw new ProfileError(
      422,
      'COMPETENCY_LIMIT',
      `Puedes registrar hasta ${MAX_COMPETENCIES} competencias.`,
    )
  }

  const duplicate = await pool.query(
    `SELECT id FROM aspirant_competencies
     WHERE aspirant_profile_id = $1 AND LOWER(name) = LOWER($2)`,
    [profileId, name],
  )
  if (duplicate.rows[0]) {
    throw new ProfileError(409, 'COMPETENCY_EXISTS', 'Ya registraste esta competencia.')
  }

  try {
    const inserted = await pool.query(
      `INSERT INTO aspirant_competencies (aspirant_profile_id, name, level)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [profileId, name, level],
    )
    const completeness = await persistCompleteness(profileId)
    return mutationPayload(mapCompetency(inserted.rows[0]), completeness)
  } catch (error) {
    rethrowDb(error, 'Ya registraste esta competencia.')
  }
}

export async function patchCompetency(user, id, body) {
  requireJsonObject(body)
  const competencyId = requireUuid(id)
  const details = []
  const updates = []
  const values = []

  if (body?.name !== undefined) {
    const name = requiredText(body.name, 'name', details, 80)
    if (name) {
      values.push(name)
      updates.push(`name = $${values.length}`)
    }
  }

  if (body?.level !== undefined) {
    const level = String(body.level || '').trim()
    if (!LEVELS.has(level)) {
      details.push(fieldError('level', 'El nivel debe ser basico, intermedio o avanzado.'))
    }
    values.push(level)
    updates.push(`level = $${values.length}`)
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }
  if (updates.length === 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'No hay campos para actualizar.')
  }

  const profileId = await requireProfileId(user.id)

  if (body?.name !== undefined) {
    const duplicate = await pool.query(
      `SELECT id FROM aspirant_competencies
       WHERE aspirant_profile_id = $1 AND LOWER(name) = LOWER($2) AND id <> $3`,
      [profileId, String(body.name).trim(), competencyId],
    )
    if (duplicate.rows[0]) {
      throw new ProfileError(409, 'COMPETENCY_EXISTS', 'Ya registraste esta competencia.')
    }
  }

  values.push(competencyId, profileId)
  try {
    const result = await pool.query(
      `UPDATE aspirant_competencies
       SET ${updates.join(', ')}
       WHERE id = $${values.length - 1} AND aspirant_profile_id = $${values.length}
       RETURNING *`,
      values,
    )
    if (!result.rows[0]) {
      throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
    }
    const completeness = await persistCompleteness(profileId)
    return mutationPayload(mapCompetency(result.rows[0]), completeness)
  } catch (error) {
    rethrowDb(error, 'Ya registraste esta competencia.')
  }
}

export async function deleteCompetency(user, id) {
  const competencyId = requireUuid(id)
  const profileId = await requireProfileId(user.id)
  const result = await pool.query(
    `DELETE FROM aspirant_competencies
     WHERE id = $1 AND aspirant_profile_id = $2
     RETURNING id`,
    [competencyId, profileId],
  )
  if (!result.rows[0]) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  await persistCompleteness(profileId)
}

export async function listExperiences(user) {
  const profileId = await requireProfileId(user.id)
  const result = await pool.query(
    `SELECT * FROM work_experiences
     WHERE aspirant_profile_id = $1
     ORDER BY start_date DESC, created_at DESC`,
    [profileId],
  )
  return { items: result.rows.map(mapExperience) }
}

export async function createExperience(user, body) {
  requireJsonObject(body)
  const details = []
  const title = requiredText(body?.title, 'title', details, 200)
  const organization = requiredText(body?.organization, 'organization', details, 200)
  const startDate = parseIsoDate(body?.startDate, 'startDate', details, { required: true })
  const endDate = parseIsoDate(body?.endDate, 'endDate', details)
  const description = trimOrNull(body?.description)

  if (startDate && endDate && endDate < startDate) {
    details.push(fieldError('endDate', 'La fecha de fin no puede ser anterior al inicio.'))
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const profileId = await requireProfileId(user.id)
  try {
    const inserted = await pool.query(
      `INSERT INTO work_experiences
         (aspirant_profile_id, title, organization, start_date, end_date, description)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [profileId, title, organization, startDate, endDate, description ?? null],
    )
    const completeness = await persistCompleteness(profileId)
    return mutationPayload(mapExperience(inserted.rows[0]), completeness)
  } catch (error) {
    rethrowDb(error, 'No se pudo guardar la experiencia.')
  }
}

export async function patchExperience(user, id, body) {
  requireJsonObject(body)
  const experienceId = requireUuid(id)
  const details = []
  const updates = []
  const values = []
  let nextStart
  let nextEnd
  let hasStart = false
  let hasEnd = false

  function setColumn(column, value) {
    if (value === undefined) return
    values.push(value)
    updates.push(`${column} = $${values.length}`)
  }

  if (body?.title !== undefined) setColumn('title', requiredText(body.title, 'title', details, 200))
  if (body?.organization !== undefined) {
    setColumn('organization', requiredText(body.organization, 'organization', details, 200))
  }
  if (body?.description !== undefined) setColumn('description', trimOrNull(body.description))

  if (body?.startDate !== undefined) {
    nextStart = parseIsoDate(body.startDate, 'startDate', details, { required: true })
    hasStart = true
    setColumn('start_date', nextStart)
  }
  if (body?.endDate !== undefined) {
    nextEnd = parseIsoDate(body.endDate, 'endDate', details)
    hasEnd = true
    setColumn('end_date', nextEnd)
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }
  if (updates.length === 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'No hay campos para actualizar.')
  }

  const profileId = await requireProfileId(user.id)
  const current = await pool.query(
    `SELECT * FROM work_experiences WHERE id = $1 AND aspirant_profile_id = $2`,
    [experienceId, profileId],
  )
  if (!current.rows[0]) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }

  const startDate = hasStart ? nextStart : current.rows[0].start_date
  const endDate = hasEnd ? nextEnd : current.rows[0].end_date
  if (startDate && endDate && String(endDate).slice(0, 10) < String(startDate).slice(0, 10)) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', [
      fieldError('endDate', 'La fecha de fin no puede ser anterior al inicio.'),
    ])
  }

  values.push(experienceId, profileId)
  try {
    const result = await pool.query(
      `UPDATE work_experiences
       SET ${updates.join(', ')}
       WHERE id = $${values.length - 1} AND aspirant_profile_id = $${values.length}
       RETURNING *`,
      values,
    )
    const completeness = await persistCompleteness(profileId)
    return mutationPayload(mapExperience(result.rows[0]), completeness)
  } catch (error) {
    rethrowDb(error, 'No se pudo guardar la experiencia.')
  }
}

export async function deleteExperience(user, id) {
  const experienceId = requireUuid(id)
  const profileId = await requireProfileId(user.id)
  const result = await pool.query(
    `DELETE FROM work_experiences
     WHERE id = $1 AND aspirant_profile_id = $2
     RETURNING id`,
    [experienceId, profileId],
  )
  if (!result.rows[0]) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  await persistCompleteness(profileId)
}

export async function listCertifications(user) {
  const profileId = await requireProfileId(user.id)
  const result = await pool.query(
    `SELECT * FROM certifications
     WHERE aspirant_profile_id = $1
     ORDER BY year_earned DESC, created_at DESC`,
    [profileId],
  )
  return { items: result.rows.map(mapCertification) }
}

function parseYear(value, field, details, { required = false } = {}) {
  if (value === undefined) {
    if (required) details.push(fieldError(field, 'Ingresa el año.'))
    return undefined
  }
  const year = Number(value)
  if (!Number.isInteger(year) || year < 1980 || year > 2100) {
    details.push(fieldError(field, 'El año debe estar entre 1980 y 2100.'))
    return year
  }
  return year
}

export async function createCertification(user, body) {
  requireJsonObject(body)
  const details = []
  const name = requiredText(body?.name, 'name', details, 200)
  const issuer = requiredText(body?.issuer, 'issuer', details, 200)
  const yearEarned = parseYear(body?.yearEarned, 'yearEarned', details, { required: true })
  const evidenceUrl = optionalHttpUrl(body?.evidenceUrl, 'evidenceUrl', details)

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const profileId = await requireProfileId(user.id)
  try {
    const inserted = await pool.query(
      `INSERT INTO certifications
         (aspirant_profile_id, name, issuer, year_earned, evidence_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [profileId, name, issuer, yearEarned, evidenceUrl ?? null],
    )
    const completeness = await persistCompleteness(profileId)
    return mutationPayload(mapCertification(inserted.rows[0]), completeness)
  } catch (error) {
    rethrowDb(error, 'No se pudo guardar la certificación.')
  }
}

export async function patchCertification(user, id, body) {
  requireJsonObject(body)
  const certificationId = requireUuid(id)
  const details = []
  const updates = []
  const values = []

  function setColumn(column, value) {
    if (value === undefined) return
    values.push(value)
    updates.push(`${column} = $${values.length}`)
  }

  if (body?.name !== undefined) setColumn('name', requiredText(body.name, 'name', details, 200))
  if (body?.issuer !== undefined) {
    setColumn('issuer', requiredText(body.issuer, 'issuer', details, 200))
  }
  if (body?.yearEarned !== undefined) {
    setColumn('year_earned', parseYear(body.yearEarned, 'yearEarned', details, { required: true }))
  }
  if (body?.evidenceUrl !== undefined) {
    setColumn('evidence_url', optionalHttpUrl(body.evidenceUrl, 'evidenceUrl', details))
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }
  if (updates.length === 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'No hay campos para actualizar.')
  }

  const profileId = await requireProfileId(user.id)
  values.push(certificationId, profileId)
  try {
    const result = await pool.query(
      `UPDATE certifications
       SET ${updates.join(', ')}
       WHERE id = $${values.length - 1} AND aspirant_profile_id = $${values.length}
       RETURNING *`,
      values,
    )
    if (!result.rows[0]) {
      throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
    }
    const completeness = await persistCompleteness(profileId)
    return mutationPayload(mapCertification(result.rows[0]), completeness)
  } catch (error) {
    rethrowDb(error, 'No se pudo guardar la certificación.')
  }
}

export async function deleteCertification(user, id) {
  const certificationId = requireUuid(id)
  const profileId = await requireProfileId(user.id)
  const result = await pool.query(
    `DELETE FROM certifications
     WHERE id = $1 AND aspirant_profile_id = $2
     RETURNING id`,
    [certificationId, profileId],
  )
  if (!result.rows[0]) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  await persistCompleteness(profileId)
}
