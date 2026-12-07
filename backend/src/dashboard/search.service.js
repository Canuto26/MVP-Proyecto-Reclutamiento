import { pool } from '../db.js'
import { ProfileError, fieldError, requireJsonObject } from '../profile/errors.js'

const MODALITIES = new Set(['remoto', 'hibrido', 'presencial'])
const AVAILABILITY = new Set(['disponible', 'abierto', 'no_disponible'])
const LEVELS = new Set(['basico', 'intermedio', 'avanzado'])
const MAX_COMPETENCIES = 15

function mapSearch(row, competencies) {
  return {
    specialty: row.specialty,
    workModality: row.work_modality,
    availabilityStatus: row.availability_status,
    requiresExperience: row.requires_experience,
    requiresCertification: row.requires_certification,
    competencies: competencies.map((item) => ({ name: item.name, level: item.level })),
  }
}

async function requireRecruiterProfileId(userId) {
  const result = await pool.query(`SELECT id FROM recruiter_profiles WHERE user_id = $1`, [userId])
  const row = result.rows[0]
  if (!row) throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')
  return row.id
}

export async function getSearch(user) {
  const recruiterId = await requireRecruiterProfileId(user.id)
  const search = await pool.query(
    `SELECT * FROM recruiter_searches WHERE recruiter_profile_id = $1`,
    [recruiterId],
  )
  const row = search.rows[0]
  if (!row) return { search: null }
  const competencies = await pool.query(
    `SELECT name, level
     FROM recruiter_search_competencies
     WHERE search_id = $1
     ORDER BY created_at ASC, name ASC`,
    [row.id],
  )
  return { search: mapSearch(row, competencies.rows) }
}

export async function saveSearch(user, body) {
  requireJsonObject(body)
  const details = []
  const specialty = String(body?.specialty || '').trim()
  if (!specialty) details.push(fieldError('specialty', 'Selecciona la especialidad.'))
  else if (specialty.length > 120) {
    details.push(fieldError('specialty', 'La especialidad no puede superar 120 caracteres.'))
  }

  const workModality = String(body?.workModality || '').trim()
  if (!MODALITIES.has(workModality)) {
    details.push(fieldError('workModality', 'Selecciona una modalidad válida.'))
  }

  const availabilityStatus = String(body?.availabilityStatus || '').trim()
  if (!AVAILABILITY.has(availabilityStatus)) {
    details.push(fieldError('availabilityStatus', 'Selecciona una disponibilidad válida.'))
  }

  const raw = body?.competencies
  const competencies = []
  const seen = new Set()
  if (!Array.isArray(raw)) {
    details.push(fieldError('competencies', 'Indica las competencias de la búsqueda.'))
  } else if (raw.length > MAX_COMPETENCIES) {
    details.push(fieldError('competencies', 'Puedes indicar hasta 15 competencias.'))
  } else {
    raw.forEach((item, index) => {
      const name = String(item?.name || '').trim()
      const level = String(item?.level || '').trim()
      if (!name || name.length > 80) {
        details.push(fieldError(`competencies.${index}.name`, 'Indica el nombre de la competencia.'))
      }
      if (!LEVELS.has(level)) {
        details.push(fieldError(`competencies.${index}.level`, 'El nivel debe ser basico, intermedio o avanzado.'))
      }
      const key = name.toLowerCase()
      if (name && seen.has(key)) {
        details.push(fieldError(`competencies.${index}.name`, 'Esa competencia ya está en la búsqueda.'))
      }
      if (name) seen.add(key)
      if (name && LEVELS.has(level)) competencies.push({ name, level })
    })
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  const recruiterId = await requireRecruiterProfileId(user.id)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const saved = await client.query(
      `INSERT INTO recruiter_searches (
         recruiter_profile_id, specialty, work_modality, availability_status,
         requires_experience, requires_certification, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (recruiter_profile_id) DO UPDATE SET
         specialty = EXCLUDED.specialty,
         work_modality = EXCLUDED.work_modality,
         availability_status = EXCLUDED.availability_status,
         requires_experience = EXCLUDED.requires_experience,
         requires_certification = EXCLUDED.requires_certification,
         updated_at = NOW()
       RETURNING *`,
      [
        recruiterId,
        specialty,
        workModality,
        availabilityStatus,
        Boolean(body.requiresExperience),
        Boolean(body.requiresCertification),
      ],
    )
    const searchId = saved.rows[0].id
    await client.query(`DELETE FROM recruiter_search_competencies WHERE search_id = $1`, [searchId])
    for (const item of competencies) {
      await client.query(
        `INSERT INTO recruiter_search_competencies (search_id, name, level) VALUES ($1, $2, $3)`,
        [searchId, item.name, item.level],
      )
    }
    await client.query('COMMIT')
    return { search: mapSearch(saved.rows[0], competencies) }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
