import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'
import { FORGOT_MESSAGE } from '../src/auth/auth.service.js'
import { hashToken } from '../src/auth/jwt.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'ClaveAuth15'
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
test('POST /auth/register crea aspirante y reclutador (201)', async () => {
  const asp = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(aspEmail),
  })
  assert.equal(asp.status, 201)
  assert.equal(asp.data.user.role, 'aspirante')
  assert.ok(asp.data.token)
  assert.equal(asp.data.user.email, aspEmail)

  const rec = await request('/api/v1/auth/register', {
    method: 'POST',
    body: reclutadorBody(recEmail),
  })
  assert.equal(rec.status, 201)
  assert.equal(rec.data.user.role, 'reclutador')
  assert.ok(rec.data.token)

  const resetUser = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(resetEmail),
  })
  assert.equal(resetUser.status, 201)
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
  assert.equal(shortPass.data.error.code, 'VALIDATION_ERROR')
})

test('POST /auth/register correo duplicado → 409 EMAIL_EXISTS', async () => {
  const again = await request('/api/v1/auth/register', {
    method: 'POST',
    body: aspiranteBody(aspEmail),
  })
  assert.equal(again.status, 409)
  assert.equal(again.data.error.code, 'EMAIL_EXISTS')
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
  assert.equal(rec.rows[0].company_name, 'Demo SAS')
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
})

test('POST /auth/password/reset token válido → 200; inválido → 400', async () => {
  const user = await pool.query('SELECT id FROM users WHERE email = $1', [resetEmail])
  const rawToken = `reset-${stamp}`
  await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
    [user.rows[0].id, hashToken(rawToken)],
  )

  const ok = await request('/api/v1/auth/password/reset', {
    method: 'POST',
    body: { token: rawToken, newPassword: 'NuevaClave15' },
  })
  assert.equal(ok.status, 200)

  const loginNew = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: resetEmail, password: 'NuevaClave15' },
  })
  assert.equal(loginNew.status, 200)

  const bad = await request('/api/v1/auth/password/reset', {
    method: 'POST',
    body: { token: 'token-que-no-existe', newPassword: 'OtraClave15' },
  })
  assert.equal(bad.status, 400)
  assert.equal(bad.data.error.code, 'INVALID_RESET_TOKEN')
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
