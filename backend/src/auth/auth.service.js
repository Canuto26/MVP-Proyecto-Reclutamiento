import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { pool } from '../db.js'
import { hashToken, signAccessToken, toAuthEnvelope } from './jwt.js'

export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'
export const FORGOT_MESSAGE = 'Si el correo existe, recibirás instrucciones.'
const SALT_ROUNDS = 10

export class AuthError extends Error {
  constructor(status, code, message, details = []) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

function fieldError(field, message) {
  return { field, message }
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

async function persistSession(queryable, userId, token) {
  await queryable.query(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '8 hours')`,
    [userId, hashToken(token)],
  )
}

export function validateRegisterBody(body) {
  const details = []
  const email = normalizeEmail(body?.email)
  const password = body?.password
  const role = body?.role
  const consentAccepted = body?.consentAccepted === true

  if (!email) details.push(fieldError('email', 'Ingresa un correo electrónico.'))
  if (!password || String(password).length < 8) {
    details.push(fieldError('password', 'La contraseña debe tener al menos 8 caracteres.'))
  }
  if (role !== 'aspirante' && role !== 'reclutador') {
    details.push(fieldError('role', 'El rol debe ser aspirante o reclutador.'))
  }
  if (!consentAccepted) {
    details.push(fieldError('consentAccepted', 'Debes aceptar el aviso de privacidad.'))
  }

  let profile = null
  if (role === 'aspirante') {
    const fullName = String(body?.aspirante?.fullName || '').trim()
    const academicStatus = body?.aspirante?.academicStatus
    const program = String(body?.aspirante?.program || PROGRAMA_FIJO).trim() || PROGRAMA_FIJO
    if (!fullName) details.push(fieldError('aspirante.fullName', 'Ingresa tu nombre completo.'))
    if (academicStatus !== 'estudiante' && academicStatus !== 'egresado') {
      details.push(fieldError('aspirante.academicStatus', 'Selecciona tu condición académica.'))
    }
    profile = { fullName, academicStatus, program }
  }

  if (role === 'reclutador') {
    const contactName = String(body?.reclutador?.contactName || '').trim()
    const companyName = String(body?.reclutador?.companyName || '').trim()
    const contactRole = String(body?.reclutador?.contactRole || '').trim() || null
    if (!contactName) details.push(fieldError('reclutador.contactName', 'Ingresa el nombre del contacto.'))
    if (!companyName) details.push(fieldError('reclutador.companyName', 'Ingresa el nombre de la empresa.'))
    profile = { contactName, companyName, contactRole }
  }

  if (details.length > 0) {
    throw new AuthError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }

  return { email, password, role, profile }
}

export async function registerUser(body) {
  const { email, password, role, profile } = validateRegisterBody(body)
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)
  const client = await pool.connect()

  try {
    await client.query('BEGIN')

    const userResult = await client.query(
      `INSERT INTO users (email, password_hash, role, consent_accepted_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING id, email, role`,
      [email, passwordHash, role],
    )
    const user = userResult.rows[0]

    if (role === 'aspirante') {
      await client.query(
        `INSERT INTO aspirant_profiles (user_id, full_name, academic_status, program)
         VALUES ($1, $2, $3, $4)`,
        [user.id, profile.fullName, profile.academicStatus, profile.program],
      )
    } else {
      await client.query(
        `INSERT INTO recruiter_profiles (user_id, contact_name, company_name, contact_role)
         VALUES ($1, $2, $3, $4)`,
        [user.id, profile.contactName, profile.companyName, profile.contactRole],
      )
    }

    const token = signAccessToken(user)
    await persistSession(client, user.id, token)
    await client.query('COMMIT')
    return toAuthEnvelope(user, token)
  } catch (error) {
    await client.query('ROLLBACK')
    if (error.code === '23505') {
      throw new AuthError(409, 'EMAIL_EXISTS', 'Ya existe una cuenta con ese correo.')
    }
    throw error
  } finally {
    client.release()
  }
}

export async function loginUser(body) {
  const email = normalizeEmail(body?.email)
  const password = body?.password

  if (!email || !password) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.')
  }

  const result = await pool.query(
    `SELECT id, email, role, password_hash, is_active
     FROM users
     WHERE email = $1`,
    [email],
  )
  const user = result.rows[0]
  const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false

  if (!user || !user.is_active || !passwordOk) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.')
  }

  const token = signAccessToken(user)
  await persistSession(pool, user.id, token)
  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id])
  return toAuthEnvelope(user, token)
}

export async function findActiveSession(token) {
  const result = await pool.query(
    `SELECT id, user_id
     FROM sessions
     WHERE token_hash = $1 AND expires_at > NOW()`,
    [hashToken(token)],
  )
  return result.rows[0] || null
}

export async function getUserById(id) {
  const result = await pool.query(
    `SELECT id, email, role, is_active
     FROM users
     WHERE id = $1`,
    [id],
  )
  return result.rows[0] || null
}

export async function getMe(user) {
  let profileSummary = null

  if (user.role === 'aspirante') {
    const result = await pool.query(
      `SELECT full_name, academic_status, program
       FROM aspirant_profiles
       WHERE user_id = $1`,
      [user.id],
    )
    const row = result.rows[0]
    profileSummary = row
      ? {
          fullName: row.full_name,
          academicStatus: row.academic_status,
          program: row.program,
        }
      : null
  }

  if (user.role === 'reclutador') {
    const result = await pool.query(
      `SELECT contact_name, company_name, contact_role
       FROM recruiter_profiles
       WHERE user_id = $1`,
      [user.id],
    )
    const row = result.rows[0]
    profileSummary = row
      ? {
          contactName: row.contact_name,
          companyName: row.company_name,
          contactRole: row.contact_role,
        }
      : null
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    profileSummary,
  }
}

export async function logoutUser(token) {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)])
}

export async function forgotPassword(emailInput) {
  const email = normalizeEmail(emailInput)
  if (!email) return { message: FORGOT_MESSAGE }

  const result = await pool.query(
    `SELECT id FROM users WHERE email = $1 AND is_active = TRUE`,
    [email],
  )
  const user = result.rows[0]
  if (!user) return { message: FORGOT_MESSAGE }

  const rawToken = randomBytes(32).toString('hex')
  await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
    [user.id, hashToken(rawToken)],
  )

  if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
    console.log(`[auth] token de recuperación (solo local) para ${email}: ${rawToken}`)
  }

  return { message: FORGOT_MESSAGE }
}

export async function resetPassword(body) {
  const token = String(body?.token || '').trim()
  const newPassword = body?.newPassword

  if (!token || !newPassword || String(newPassword).length < 8) {
    throw new AuthError(400, 'INVALID_RESET_TOKEN', 'El enlace de recuperación no es válido o expiró.')
  }

  const result = await pool.query(
    `SELECT id, user_id
     FROM password_reset_tokens
     WHERE token_hash = $1
       AND used_at IS NULL
       AND expires_at > NOW()`,
    [hashToken(token)],
  )
  const row = result.rows[0]
  if (!row) {
    throw new AuthError(400, 'INVALID_RESET_TOKEN', 'El enlace de recuperación no es válido o expiró.')
  }

  const passwordHash = await bcrypt.hash(String(newPassword), SALT_ROUNDS)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      passwordHash,
      row.user_id,
    ])
    await client.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [row.id])
    await client.query('DELETE FROM sessions WHERE user_id = $1', [row.user_id])
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }

  return { message: 'Contraseña actualizada.' }
}
