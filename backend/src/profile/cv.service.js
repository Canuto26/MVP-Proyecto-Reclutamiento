import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractText } from 'unpdf'
import { pool } from '../db.js'
import { ProfileError, fieldError } from './errors.js'

export const CV_MAX_BYTES = 5 * 1024 * 1024
export const CV_TEXT_MAX = 20000

const CV_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/cv')
let cvBytesReady = null

function ensureCvBytes() {
  cvBytesReady ??= pool.query(
    'ALTER TABLE aspirant_profiles ADD COLUMN IF NOT EXISTS cv_bytes BYTEA',
  )
  return cvBytesReady
}
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function displayName(original) {
  const base = path.basename(String(original || 'hoja-de-vida.pdf')).replace(/[\r\n"]/g, '')
  const trimmed = base.slice(0, 120) || 'hoja-de-vida.pdf'
  return trimmed.toLowerCase().endsWith('.pdf') ? trimmed : `${trimmed}.pdf`
}

export function mapCv(row) {
  if (!row?.cv_file_name) return null
  return {
    fileName: row.cv_file_name,
    sizeBytes: row.cv_size_bytes,
    uploadedAt: row.cv_uploaded_at,
  }
}

export function cvContentDisposition(fileName) {
  const safe = displayName(fileName)
  return `attachment; filename="${safe}"`
}

function cvError(message) {
  return new ProfileError(400, 'VALIDATION_ERROR', message, [fieldError('file', message)])
}

export async function extractCvText(buffer) {
  try {
    const { text } = await extractText(new Uint8Array(buffer), { mergePages: true })
    const raw = Array.isArray(text) ? text.join('\n') : String(text || '')
    return raw.replace(/\s+/g, ' ').trim().slice(0, CV_TEXT_MAX)
  } catch {
    return ''
  }
}

export async function rememberCvText(profileId, storedName, currentText) {
  if (currentText !== null && currentText !== undefined) return currentText || ''
  if (!storedName) return ''
  let text = ''
  try {
    const { body } = await readStored({ cv_stored_name: storedName, cv_file_name: 'hoja-de-vida.pdf' })
    text = await extractCvText(body)
  } catch {
    text = ''
  }
  await pool.query(
    `UPDATE aspirant_profiles SET cv_text = $2 WHERE id = $1 AND cv_text IS NULL`,
    [profileId, text],
  )
  return text
}

async function readStored(row) {
  await ensureCvBytes()
  if (row.cv_bytes?.length) {
    const body = Buffer.isBuffer(row.cv_bytes) ? row.cv_bytes : Buffer.from(row.cv_bytes)
    return { fileName: row.cv_file_name || 'hoja-de-vida.pdf', body }
  }
  if (!row.cv_stored_name) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  const target = path.join(CV_DIR, path.basename(row.cv_stored_name))
  try {
    const body = await readFile(target)
    return { fileName: row.cv_file_name || 'hoja-de-vida.pdf', body }
  } catch {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
}

export async function saveAspirantCv(user, file) {
  if (!file?.buffer?.length) throw cvError('Adjunta un PDF.')
  if (file.buffer.length > CV_MAX_BYTES) throw cvError('El PDF no puede superar 5 MB.')

  const header = file.buffer.subarray(0, 5).toString('utf8')
  if (file.mimetype !== 'application/pdf' || !header.startsWith('%PDF-')) {
    throw cvError('La hoja de vida debe ser un PDF.')
  }

  const profile = await pool.query(
    `SELECT id FROM aspirant_profiles WHERE user_id = $1`,
    [user.id],
  )
  const row = profile.rows[0]
  if (!row) throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')

  const storedName = `${row.id}.pdf`
  const cvText = await extractCvText(file.buffer)
  await ensureCvBytes()
  await mkdir(CV_DIR, { recursive: true })
  const target = path.join(CV_DIR, storedName)
  const temporary = `${target}.uploading`
  await writeFile(temporary, file.buffer)
  await unlink(target).catch(() => {})
  try {
    await rename(temporary, target)
  } catch (error) {
    await unlink(temporary).catch(() => {})
    throw error
  }

  const updated = await pool.query(
    `UPDATE aspirant_profiles
     SET cv_file_name = $2,
         cv_stored_name = $3,
         cv_size_bytes = $4,
         cv_text = $5,
         cv_bytes = $6,
         cv_uploaded_at = NOW(),
         updated_at = NOW()
     WHERE id = $1
     RETURNING cv_file_name, cv_size_bytes, cv_uploaded_at`,
    [row.id, displayName(file.originalname), storedName, file.buffer.length, cvText, file.buffer],
  )
  return { cv: mapCv(updated.rows[0]) }
}

export async function inspectStoredCv(row) {
  if (!row?.cv_stored_name) return 'absent'
  try {
    const { body } = await readStored(row)
    return body.subarray(0, 5).toString('utf8').startsWith('%PDF-') ? 'ok' : 'broken'
  } catch {
    return 'broken'
  }
}

export function cvInlineDisposition(fileName) {
  const safe = displayName(fileName)
  return `inline; filename="${safe}"`
}

export async function readProfileCv(profileId) {
  if (!UUID_RE.test(String(profileId || ''))) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  await ensureCvBytes()
  const result = await pool.query(
    `SELECT cv_file_name, cv_stored_name, cv_bytes
     FROM aspirant_profiles
     WHERE id = $1`,
    [profileId],
  )
  const row = result.rows[0]
  if (!row?.cv_stored_name) {
    throw new ProfileError(404, 'NOT_FOUND', 'No hay hoja de vida.')
  }
  return readStored(row)
}

export async function readAspirantCv(user) {
  await ensureCvBytes()
  const result = await pool.query(
    `SELECT cv_file_name, cv_stored_name, cv_bytes
     FROM aspirant_profiles
     WHERE user_id = $1`,
    [user.id],
  )
  const row = result.rows[0]
  if (!row?.cv_stored_name) {
    throw new ProfileError(404, 'NOT_FOUND', 'No hay hoja de vida.')
  }
  return readStored(row)
}

export async function readCandidateCv(user, profileId) {
  if (!UUID_RE.test(String(profileId || ''))) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  await ensureCvBytes()

  const result = await pool.query(
    `SELECT p.cv_file_name, p.cv_stored_name, p.cv_bytes
     FROM recruiter_profiles rp
     JOIN recruiter_interests i ON i.recruiter_profile_id = rp.id
     JOIN aspirant_profiles p ON p.id = i.aspirant_profile_id
     WHERE rp.user_id = $1 AND p.id = $2`,
    [user.id, profileId],
  )
  const row = result.rows[0]
  if (!row?.cv_stored_name) {
    throw new ProfileError(404, 'NOT_FOUND', 'No se encontró el recurso.')
  }
  return readStored(row)
}
