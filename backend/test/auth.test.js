import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'
import { FORGOT_MESSAGE, REGISTER_MESSAGE } from '../src/auth/auth.service.js'
process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const aspEmail = `asp.${stamp}@apto.test`
const recEmail = `rec.${stamp}@apto.test`
const resetEmail = `reset.${stamp}@apto.test`
const createdEmails = [aspEmail, recEmail, resetEmail]

let server
let baseUrl

function aspiranteBody(email) {
  return {
    email,
    password,
    role: 'aspirante',
    consentAccepted: true,
    aspirante: {
      fullName: 'Ana Prueba Auth',
      academicStatus: 'estudiante',
      program: 'Ingeniería de Sistemas — Ubaté',
    },
  }
}

function reclutadorBody(email) {
  return {
    email,
    password,
    role: 'reclutador',
    consentAccepted: true,
    reclutador: {
      contactName: 'Luis Prueba Auth',
      companyName: 'Demo SAS',
      contactRole: 'Talento',
    },
  }
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const text = await response.text()
  let data = null
  if (text) {
    data = JSON.parse(text)
  }

  return { status: response.status, data }
}

before(async () => {
  server = createApp().listen(0)
  await once(server, 'listening')
  const { port } = server.address()
  baseUrl = `http://127.0.0.1:${port}`
})

after(async () => {
  if (createdEmails.length > 0) {
    await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails])
  }
  await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('API Auth', { concurrency: false }, () => {
async function confirmRegistration(result) {
  assert.equal(result.status, 201, JSON.stringify(result.data))
  assert.equal(result.data.message, REGISTER_MESSAGE)
  assert.equal(result.data.token, undefined)
  const confirmed = await request('/api/v1/auth/email/confirm', {
    method: 'POST',
    body: { email: result.data.email, code: result.data.confirmationCode },
  })
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data))
  assert.ok(confirmed.data.token)
  return confirmed.data
}

test('POST /auth/register deja la cuenta pendiente hasta que coincida el código', async () => {
  const asp = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(aspEmail),
  })
  assert.equal(asp.status, 201)
  assert.equal(asp.data.message, REGISTER_MESSAGE)
  assert.equal(asp.data.token, undefined)

  const pending = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: aspEmail, password },
  })
  assert.equal(pending.status, 403)
  assert.equal(pending.data.error.code, 'EMAIL_NOT_CONFIRMED')

  const wrongCode = asp.data.confirmationCode === '000000' ? '000001' : '000000'
  const wrong = await request('/api/v1/auth/email/confirm', {
    method: 'POST',
    body: { email: aspEmail, code: wrongCode },
  })
  assert.equal(wrong.status, 400)
  assert.equal(wrong.data.error.code, 'INVALID_CONFIRMATION_CODE')

  const stillPending = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: aspEmail, password },
  })
  assert.equal(stillPending.status, 403)

  const confirmed = await confirmRegistration(asp)
  assert.equal(confirmed.user.role, 'aspirante')
  assert.equal(confirmed.user.email, aspEmail)

  const reused = await request('/api/v1/auth/email/confirm', {
    method: 'POST',
    body: { email: aspEmail, code: asp.data.confirmationCode },
  })
  assert.equal(reused.status, 400)
  assert.equal(reused.data.error.code, 'INVALID_CONFIRMATION_CODE')

  const numericName = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      ...aspiranteBody(`num.${stamp}@apto.test`),
      aspirante: { ...aspiranteBody(aspEmail).aspirante, fullName: 'Ana 2' },
    },
  })
  assert.equal(numericName.status, 400)
  assert.equal(numericName.data.error.code, 'VALIDATION_ERROR')
  assert.equal(numericName.data.error.details[0].field, 'aspirante.fullName')

  const numericContact = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      ...reclutadorBody(`contacto.${stamp}@apto.test`),
      reclutador: { ...reclutadorBody(recEmail).reclutador, contactName: 'Luis 2' },
    },
  })
  assert.equal(numericContact.status, 400)
  assert.equal(numericContact.data.error.details[0].field, 'reclutador.contactName')

  const longName = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      ...aspiranteBody(`largo.${stamp}@apto.test`),
      aspirante: { ...aspiranteBody(aspEmail).aspirante, fullName: 'A'.repeat(151) },
    },
  })
  assert.equal(longName.status, 400)
  assert.equal(longName.data.error.details[0].field, 'aspirante.fullName')
  assert.equal(
    longName.data.error.details[0].message,
    'El nombre de la persona no puede superar 150 caracteres.',
  )

  const longPassword = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { ...aspiranteBody(`clave.${stamp}@apto.test`), password: 'a'.repeat(73) },
  })
  assert.equal(longPassword.status, 400)
  assert.equal(longPassword.data.error.details[0].field, 'password')
  assert.equal(longPassword.data.error.details[0].message, 'La contraseña no puede superar 72 bytes.')

  const rec = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      ...reclutadorBody(recEmail),
      reclutador: { ...reclutadorBody(recEmail).reclutador, companyName: 'Demo 2 SAS' },
    },
  })
  const confirmedRec = await confirmRegistration(rec)
  assert.equal(confirmedRec.user.role, 'reclutador')

  const resetUser = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(resetEmail),
  })
  await confirmRegistration(resetUser)
})

test('POST /auth/register sin consentimiento o contraseña corta → 400', async () => {
  const noConsent = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { ...aspiranteBody(`nocon.${stamp}@apto.test`), consentAccepted: false },
  })
  assert.equal(noConsent.status, 400)
  assert.equal(noConsent.data.error.code, 'VALIDATION_ERROR')

  const shortPass = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { ...aspiranteBody(`short.${stamp}@apto.test`), password: 'corta' },
  })
  assert.equal(shortPass.status, 400)
  assert.equal(shortPass.data.error.details[0].message, 'La contraseña debe tener al menos 8 caracteres.')

  const plainPass = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { ...aspiranteBody(`plain.${stamp}@apto.test`), password: 'Clave1234' },
  })
  assert.equal(plainPass.status, 400)
  assert.equal(
    plainPass.data.error.details[0].message,
    'La contraseña debe incluir una minúscula, una mayúscula, un número y un símbolo.',
  )
})

test('POST /auth/register correo duplicado → 409 EMAIL_EXISTS', async () => {
  const again = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(aspEmail),
  })
  assert.equal(again.status, 409)
  assert.equal(again.data.error.code, 'EMAIL_EXISTS')
})

test('un correo sin confirmar recibe otro código con la misma contraseña', async () => {
  const email = `pend.${stamp}@apto.test`
  createdEmails.push(email)
  const first = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(email),
  })
  assert.equal(first.status, 201)
  assert.match(first.data.confirmationCode, /^\d{6}$/)

  const otherPassword = await request('/api/v1/auth/register', {
    method: 'POST',
    body: { ...aspiranteBody(email), password: 'Otra!Clave#2026' },
  })
  assert.equal(otherPassword.status, 409)
  assert.equal(otherPassword.data.error.code, 'EMAIL_EXISTS')

  const again = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(email),
  })
  assert.equal(again.status, 201)
  assert.match(again.data.confirmationCode, /^\d{6}$/)

  const expired = await request('/api/v1/auth/email/confirm', {
    method: 'POST',
    body: { email, code: first.data.confirmationCode },
  })
  assert.equal(expired.status, 400)
  assert.equal(expired.data.error.code, 'INVALID_CONFIRMATION_CODE')

  const confirmed = await confirmRegistration(again)
  assert.equal(confirmed.user.email, email)
})

test('el alta persiste hash bcrypt y perfil mínimo', async () => {
  const user = await pool.query(
    'SELECT id, password_hash, role FROM users WHERE email = $1',
    [aspEmail],
  )
  assert.equal(user.rows.length, 1)
  assert.ok(user.rows[0].password_hash.startsWith('$2b$'))
  assert.notEqual(user.rows[0].password_hash, password)

  const profile = await pool.query(
    'SELECT full_name FROM aspirant_profiles WHERE user_id = $1',
    [user.rows[0].id],
  )
  assert.equal(profile.rows[0].full_name, 'Ana Prueba Auth')

  const rec = await pool.query(
    `SELECT rp.company_name
     FROM users u
     JOIN recruiter_profiles rp ON rp.user_id = u.id
     WHERE u.email = $1`,
    [recEmail],
  )
  assert.equal(rec.rows[0].company_name, 'Demo 2 SAS')
})

test('POST /auth/login OK emite JWT con sub, role y exp', async () => {
  const login = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: aspEmail, password },
  })
  assert.equal(login.status, 200)
  const claims = jwt.decode(login.data.token)
  assert.equal(claims.role, 'aspirante')
  assert.ok(claims.sub)
  assert.ok(claims.exp)
})

test('POST /auth/login credenciales malas → 401 INVALID_CREDENTIALS genérico', async () => {
  const bad = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: aspEmail, password: 'no-es-la-clave' },
  })
  assert.equal(bad.status, 401)
  assert.equal(bad.data.error.code, 'INVALID_CREDENTIALS')
  assert.equal(bad.data.error.message, 'Correo o contraseña incorrectos.')
})

test('GET /auth/me con Bearer → 200; sin token o token inválido → 401', async () => {
  const login = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: aspEmail, password },
  })

  const me = await request('/api/v1/auth/me', { token: login.data.token })
  assert.equal(me.status, 200)
  assert.equal(me.data.user.email, aspEmail)
  assert.equal(me.data.profileSummary.fullName, 'Ana Prueba Auth')

  const noToken = await request('/api/v1/auth/me')
  assert.equal(noToken.status, 401)

  const badToken = await request('/api/v1/auth/me', { token: 'token-invalido' })
  assert.equal(badToken.status, 401)
})

test('POST /auth/logout → 204 e invalida el token', async () => {
  const login = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: recEmail, password },
  })
  const token = login.data.token

  const logout = await request('/api/v1/auth/logout', { method: 'POST', token })
  assert.equal(logout.status, 204)
  assert.equal(logout.data, null)

  const me = await request('/api/v1/auth/me', { token })
  assert.equal(me.status, 401)
})

test('POST /auth/password/forgot siempre 200 y mensaje neutro', async () => {
  const existing = await request('/api/v1/auth/password/forgot', {
    method: 'POST',
    body: { email: aspEmail },
  })
  const missing = await request('/api/v1/auth/password/forgot', {
    method: 'POST',
    body: { email: `noexiste.${stamp}@apto.test` },
  })

  assert.equal(existing.status, 200)
  assert.equal(missing.status, 200)
  assert.equal(existing.data.message, FORGOT_MESSAGE)
  assert.equal(missing.data.message, FORGOT_MESSAGE)
  assert.match(existing.data.resetCode, /^\d{6}$/)
  assert.equal(missing.data.resetCode, undefined)
})

test('POST /auth/password/reset código válido → 200; inválido → 400', async () => {
  const forgot = await request('/api/v1/auth/password/forgot', {
    method: 'POST',
    body: { email: resetEmail },
  })
  assert.equal(forgot.status, 200)
  assert.match(forgot.data.resetCode, /^\d{6}$/)

  const ok = await request('/api/v1/auth/password/reset', {
    method: 'POST',
    body: { email: resetEmail, code: forgot.data.resetCode, newPassword: 'NuevaClave15!' },
  })
  assert.equal(ok.status, 200)

  const loginOld = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: resetEmail, password },
  })
  assert.equal(loginOld.status, 401)

  const loginNew = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: resetEmail, password: 'NuevaClave15!' },
  })
  assert.equal(loginNew.status, 200)

  const reused = await request('/api/v1/auth/password/reset', {
    method: 'POST',
    body: { email: resetEmail, code: forgot.data.resetCode, newPassword: 'OtraClave15!' },
  })
  assert.equal(reused.status, 400)
  assert.equal(reused.data.error.code, 'INVALID_RESET_TOKEN')
})

test('GET perfil propio 200; rol contrario 403 FORBIDDEN_ROLE; sin Bearer 401', async () => {
  const asp = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: aspEmail, password },
  })
  const rec = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: recEmail, password },
  })

  const ownAsp = await request('/api/v1/aspirante/perfil', { token: asp.data.token })
  assert.equal(ownAsp.status, 200)
  assert.equal(ownAsp.data.user.role, 'aspirante')

  const ownRec = await request('/api/v1/reclutador/perfil', { token: rec.data.token })
  assert.equal(ownRec.status, 200)
  assert.equal(ownRec.data.user.role, 'reclutador')

  const crossAsp = await request('/api/v1/reclutador/perfil', { token: asp.data.token })
  assert.equal(crossAsp.status, 403)
  assert.equal(crossAsp.data.error.code, 'FORBIDDEN_ROLE')

  const crossRec = await request('/api/v1/aspirante/perfil', { token: rec.data.token })
  assert.equal(crossRec.status, 403)
  assert.equal(crossRec.data.error.code, 'FORBIDDEN_ROLE')

  const noAuth = await request('/api/v1/aspirante/perfil')
  assert.equal(noAuth.status, 401)
})
})
