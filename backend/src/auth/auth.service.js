import bcrypt from 'bcryptjs'
import { pool } from '../db.js'
import { signAccessToken, toAuthEnvelope } from './jwt.js'

export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'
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

    await client.query('COMMIT')
    const token = signAccessToken(user)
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

  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id])
  const token = signAccessToken(user)
  return toAuthEnvelope(user, token)
}
