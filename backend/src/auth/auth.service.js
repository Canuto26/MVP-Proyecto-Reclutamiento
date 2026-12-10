import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { pool } from '../db.js'
import { hashToken, signAccessToken, toAuthEnvelope } from './jwt.js'
import { sendConfirmationCode, sendPasswordResetCode } from './mail.js'
import { ProfileError } from '../profile/errors.js'
import { getAspirantProfileSummary } from '../profile/profile.service.js'
import { passwordError } from './passwordPolicy.js'

export const PROGRAMA_FIJO = 'Ingeniería de Sistemas — Ubaté'
const PROGRAMAS = new Set([
  'Ingeniería de Sistemas',
  'Ingeniería de Sistemas y Computación',
  PROGRAMA_FIJO,
])
export const FORGOT_MESSAGE = 'Si el correo existe, recibirás instrucciones.'
export const REGISTER_MESSAGE =
  'Revisa tu correo e ingresa el código para empezar la sesión.'
const PERSON_NAME = /^[\p{L}]+(?:[ -][\p{L}]+)*$/u
const PERSON_NAME_MAX = 150
const EMAIL_MAX = 150
const COMPANY_NAME_MAX = 200
const CONTACT_ROLE_MAX = 120
const CONFIRMATION_CODE = 'El código no es válido o expiró.'
const CODE_ATTEMPTS = 5
const SALT_ROUNDS = 10

function personNameError(value, emptyMessage) {
  const name = String(value || '').trim()
  if (!name) return emptyMessage
  if (name.length > PERSON_NAME_MAX) return 'El nombre de la persona no puede superar 150 caracteres.'
  if (!PERSON_NAME.test(name)) return 'No se aceptan caracteres numéricos.'
  return null
}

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
  else if (email.length > EMAIL_MAX) {
    details.push(fieldError('email', 'El correo no puede superar 150 caracteres.'))
  }
  if (role !== 'aspirante' && role !== 'reclutador') {
    details.push(fieldError('role', 'El rol debe ser aspirante o reclutador.'))
  }
  if (!consentAccepted) {
    details.push(fieldError('consentAccepted', 'Debes aceptar el aviso de privacidad.'))
  }

  let profile = null
  let personName = ''
  let companyNameForPassword = ''
  if (role === 'aspirante') {
    const fullName = String(body?.aspirante?.fullName || '').trim()
    const academicStatus = body?.aspirante?.academicStatus
    let program = String(body?.aspirante?.program || '').trim()
    if (!program) program = PROGRAMA_FIJO
    else if (!PROGRAMAS.has(program)) {
      details.push(fieldError('aspirante.program', 'Selecciona el programa.'))
    }
    const fullNameError = personNameError(fullName, 'Ingresa tu nombre completo.')
    if (fullNameError) details.push(fieldError('aspirante.fullName', fullNameError))
    if (academicStatus !== 'estudiante' && academicStatus !== 'egresado') {
      details.push(fieldError('aspirante.academicStatus', 'Selecciona tu condición académica.'))
    }
    profile = { fullName, academicStatus, program }
    personName = fullName
  }

  if (role === 'reclutador') {
    const contactName = String(body?.reclutador?.contactName || '').trim()
    const companyName = String(body?.reclutador?.companyName || '').trim()
    const contactRole = String(body?.reclutador?.contactRole || '').trim() || null
    const contactNameError = personNameError(contactName, 'Ingresa el nombre del contacto.')
    if (contactNameError) details.push(fieldError('reclutador.contactName', contactNameError))
    if (!companyName) details.push(fieldError('reclutador.companyName', 'Ingresa el nombre de la empresa.'))
    else if (companyName.length > COMPANY_NAME_MAX) {
      details.push(fieldError('reclutador.companyName', 'El nombre de la empresa no puede superar 200 caracteres.'))
    }
    if (contactRole && contactRole.length > CONTACT_ROLE_MAX) {
      details.push(fieldError('reclutador.contactRole', 'El cargo no puede superar 120 caracteres.'))
    }
    profile = { contactName, companyName, contactRole }
    personName = contactName
    companyNameForPassword = companyName
  }

  const passwordMessage = passwordError(password, {
    email,
    name: personName,
    company: companyNameForPassword,
  })
  if (passwordMessage) details.push(fieldError('password', passwordMessage))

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
      `INSERT INTO users (email, password_hash, role, consent_accepted_at, email_confirmed)
       VALUES ($1, $2, $3, NOW(), FALSE)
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

    const code = await insertConfirmationCode(client, user.id)
    await client.query('COMMIT')
    return await finishConfirmation(email, code)
  } catch (error) {
    await client.query('ROLLBACK')
    if (error.code === '23505') {
      return resendPendingConfirmation(email, password)
    }
    throw error
  } finally {
    client.release()
  }
}

async function insertConfirmationCode(client, userId) {
  const code = String(randomInt(0, 1000000)).padStart(6, '0')
  await client.query(
    `UPDATE email_confirmation_tokens
     SET used_at = NOW()
     WHERE user_id = $1 AND used_at IS NULL`,
    [userId],
  )
  await client.query(
    `INSERT INTO email_confirmation_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
    [userId, hashToken(code)],
  )
  return code
}

async function finishConfirmation(email, code) {
  let sent = false
  try {
    sent = await sendConfirmationCode(email, code)
  } catch (error) {
    console.error('[auth] no se pudo enviar el código:', error.message)
  }

  if (!sent && process.env.NODE_ENV === 'production') {
    console.error('[auth] el código no salió. Revisa SMTP_HOST, SMTP_USER y SMTP_PASS en el servidor.')
    throw new AuthError(
      503,
      'MAIL_NOT_SENT',
      'No se pudo enviar el código de confirmación. Intenta de nuevo en unos minutos.',
    )
  }

  if (!sent && process.env.NODE_ENV !== 'test') {
    console.log(`[auth] código de confirmación (solo local) para ${email}: ${code}`)
  }

  const payload = { message: REGISTER_MESSAGE, email }
  if (!sent) payload.confirmationCode = code
  return payload
}

async function resendPendingConfirmation(email, password) {
  const result = await pool.query(
    `SELECT id, password_hash, email_confirmed, is_active
     FROM users
     WHERE email = $1`,
    [email],
  )
  const user = result.rows[0]
  if (!user || user.email_confirmed || user.is_active === false) {
    throw new AuthError(409, 'EMAIL_EXISTS', 'Ya existe una cuenta con ese correo.')
  }

  const passwordOk = await bcrypt.compare(password, user.password_hash)
  if (!passwordOk) {
    throw new AuthError(
      409,
      'EMAIL_EXISTS',
      'Ya existe una cuenta con ese correo. Si todavía no confirmaste el código, regístrate otra vez con la misma contraseña para recibir uno nuevo.',
    )
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const code = await insertConfirmationCode(client, user.id)
    await client.query('COMMIT')
    return await finishConfirmation(email, code)
  } catch (error) {
    await client.query('ROLLBACK')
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
    `SELECT id, email, role, password_hash, is_active, email_confirmed
     FROM users
     WHERE email = $1`,
    [email],
  )
  const user = result.rows[0]
  const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false

  if (!user || !user.is_active || !passwordOk) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.')
  }

  if (!user.email_confirmed) {
    throw new AuthError(
      403,
      'EMAIL_NOT_CONFIRMED',
      'Ingresa el código enviado a tu correo para empezar la sesión.',
    )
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
    try {
      profileSummary = await getAspirantProfileSummary(user)
    } catch (error) {
      if (!(error instanceof ProfileError) || error.status !== 404) throw error
      profileSummary = null
    }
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

function invalidCode() {
  return new AuthError(400, 'INVALID_CONFIRMATION_CODE', CONFIRMATION_CODE)
}

export async function confirmEmail(body) {
  const email = normalizeEmail(body?.email)
  const code = String(body?.code || '').trim()
  if (!email || !/^\d{6}$/.test(code)) throw invalidCode()

  const userResult = await pool.query(
    `SELECT id, email, role, email_confirmed
     FROM users
     WHERE email = $1`,
    [email],
  )
  const user = userResult.rows[0]
  if (!user || user.email_confirmed) throw invalidCode()

  const tokenResult = await pool.query(
    `SELECT id, token_hash, attempts
     FROM email_confirmation_tokens
     WHERE user_id = $1
       AND used_at IS NULL
       AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [user.id],
  )
  const row = tokenResult.rows[0]
  if (!row || row.attempts >= CODE_ATTEMPTS) throw invalidCode()

  if (row.token_hash !== hashToken(code)) {
    await pool.query(
      `UPDATE email_confirmation_tokens
       SET attempts = attempts + 1,
           used_at = CASE WHEN attempts + 1 >= $2 THEN NOW() ELSE used_at END
       WHERE id = $1 AND used_at IS NULL`,
      [row.id, CODE_ATTEMPTS],
    )
    throw invalidCode()
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const updated = await client.query(
      `UPDATE email_confirmation_tokens
       SET used_at = NOW()
       WHERE id = $1 AND used_at IS NULL AND token_hash = $2
       RETURNING user_id`,
      [row.id, hashToken(code)],
    )
    if (!updated.rows[0]) throw invalidCode()

    const confirmed = await client.query(
      `UPDATE users
       SET email_confirmed = TRUE
       WHERE id = $1
       RETURNING id, email, role`,
      [user.id],
    )
    const accessToken = signAccessToken(confirmed.rows[0])
    await persistSession(client, user.id, accessToken)
    await client.query('COMMIT')
    return toAuthEnvelope(confirmed.rows[0], accessToken)
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function logoutUser(token) {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)])
}

function invalidResetCode() {
  return new AuthError(400, 'INVALID_RESET_TOKEN', 'El código no es válido o expiró.')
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

  const code = String(randomInt(0, 1000000)).padStart(6, '0')
  await pool.query(
    `UPDATE password_reset_tokens
     SET used_at = NOW()
     WHERE user_id = $1 AND used_at IS NULL`,
    [user.id],
  )
  await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
    [user.id, hashToken(code)],
  )

  let sent = false
  try {
    sent = await sendPasswordResetCode(email, code)
  } catch (error) {
    console.error('[auth] no se pudo enviar el código de recuperación:', error.message)
  }

  if (!sent && process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
    console.log(`[auth] código de recuperación (solo local) para ${email}: ${code}`)
  }

  const payload = { message: FORGOT_MESSAGE }
  if (!sent && process.env.NODE_ENV !== 'production') payload.resetCode = code
  return payload
}

export async function resetPassword(body) {
  const email = normalizeEmail(body?.email)
  const code = String(body?.code || '').trim()
  const newPassword = body?.newPassword

  if (!email || !/^\d{6}$/.test(code)) throw invalidResetCode()
  const structureMessage = passwordError(newPassword)
  if (structureMessage) {
    throw new AuthError(400, 'VALIDATION_ERROR', structureMessage, [
      fieldError('newPassword', structureMessage),
    ])
  }

  const userResult = await pool.query(
    `SELECT users.id,
            aspirant_profiles.full_name,
            recruiter_profiles.contact_name,
            recruiter_profiles.company_name
     FROM users
     LEFT JOIN aspirant_profiles ON aspirant_profiles.user_id = users.id
     LEFT JOIN recruiter_profiles ON recruiter_profiles.user_id = users.id
     WHERE users.email = $1 AND users.is_active = TRUE`,
    [email],
  )
  const user = userResult.rows[0]
  if (!user) throw invalidResetCode()

  const tokenResult = await pool.query(
    `SELECT id, token_hash, attempts
     FROM password_reset_tokens
     WHERE user_id = $1
       AND used_at IS NULL
       AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [user.id],
  )
  const row = tokenResult.rows[0]
  if (!row || row.attempts >= CODE_ATTEMPTS) throw invalidResetCode()

  if (row.token_hash !== hashToken(code)) {
    await pool.query(
      `UPDATE password_reset_tokens
       SET attempts = attempts + 1,
           used_at = CASE WHEN attempts + 1 >= $2 THEN NOW() ELSE used_at END
       WHERE id = $1`,
      [row.id, CODE_ATTEMPTS],
    )
    throw invalidResetCode()
  }

  const personalMessage = passwordError(newPassword, {
    email,
    name: user.full_name || user.contact_name,
    company: user.company_name,
  })
  if (personalMessage) {
    throw new AuthError(400, 'VALIDATION_ERROR', personalMessage, [
      fieldError('newPassword', personalMessage),
    ])
  }

  const passwordHash = await bcrypt.hash(String(newPassword), SALT_ROUNDS)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      passwordHash,
      user.id,
    ])
    await client.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [row.id])
    await client.query('DELETE FROM sessions WHERE user_id = $1', [user.id])
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }

  return { message: 'Contraseña actualizada.' }
}
