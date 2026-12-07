import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const anaEmail = `ana.msg.${stamp}@apto.test`
const martaEmail = `marta.msg.${stamp}@apto.test`
const recEmail = `rec.msg.${stamp}@apto.test`
const rec2Email = `rec2.msg.${stamp}@apto.test`
const createdEmails = [anaEmail, martaEmail, recEmail, rec2Email]

let server
let baseUrl
let anaToken
let martaToken
let recToken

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
  if (text) data = JSON.parse(text)
  return { status: response.status, data }
}

async function confirmRegistration(result) {
  assert.equal(result.status, 201, JSON.stringify(result.data))
  const confirmed = await request('/api/v1/auth/email/confirm', {
    method: 'POST',
    body: { email: result.data.email, code: result.data.confirmationCode },
  })
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data))
  return confirmed.data.token
}

async function registerAspirant(email, fullName) {
  const result = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName,
        academicStatus: 'estudiante',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  return confirmRegistration(result)
}

async function registerRecruiter(email, contactName, companyName) {
  const result = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email,
      password,
      role: 'reclutador',
      consentAccepted: true,
      reclutador: {
        contactName,
        companyName,
        contactRole: 'Talento',
      },
    },
  })
  return confirmRegistration(result)
}

before(async () => {
  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
  anaToken = await registerAspirant(anaEmail, 'Ana Rueda')
  martaToken = await registerAspirant(martaEmail, 'Marta Pena')
  recToken = await registerRecruiter(recEmail, 'Laura Cano', 'Taller Norte')
  await registerRecruiter(rec2Email, 'Pedro Lama', 'Obra Sur')
})

after(async () => {
  if (createdEmails.length > 0) {
    await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails])
  }
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('mensajes de interés del aspirante', { concurrency: false }, () => {
  test('el aspirante ve la empresa y el mensaje, y otro aspirante no', async () => {
    const empty = await request('/api/v1/aspirante/intereses', { token: anaToken })
    assert.equal(empty.status, 200)
    assert.deepEqual(empty.data.items, [])

    const profile = await request('/api/v1/aspirante/perfil', { token: anaToken })
    assert.equal(profile.status, 200)
    const profileId = profile.data.profile.id

    const created = await request(`/api/v1/reclutador/candidatos/${profileId}/interes`, {
      method: 'POST',
      token: recToken,
      body: { note: 'Nos interesa tu práctica en frontend.' },
    })
    assert.equal(created.status, 201)

    const listed = await request('/api/v1/aspirante/intereses', { token: anaToken })
    assert.equal(listed.status, 200)
    assert.equal(listed.items ? listed.items.length : listed.data.items.length, 1)
    const item = listed.data.items[0]
    assert.equal(item.companyName, 'Taller Norte')
    assert.equal(item.note, 'Nos interesa tu práctica en frontend.')
    assert.ok(item.createdAt)
    assert.deepEqual(Object.keys(item).sort(), ['companyName', 'createdAt', 'id', 'note'])
    assert.equal(JSON.stringify(listed.data).includes(anaEmail), false)
    assert.equal(JSON.stringify(listed.data).includes('Laura Cano'), false)

    const other = await request('/api/v1/aspirante/intereses', { token: martaToken })
    assert.equal(other.status, 200)
    assert.deepEqual(other.data.items, [])
  })

  test('sin mensaje igual muestra la empresa; reclutador y anónimo no entran', async () => {
    const profile = await request('/api/v1/aspirante/perfil', { token: anaToken })
    const profileId = profile.data.profile.id
    const rec2 = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: rec2Email, password },
    })
    assert.equal(rec2.status, 200, JSON.stringify(rec2.data))

    const created = await request(`/api/v1/reclutador/candidatos/${profileId}/interes`, {
      method: 'POST',
      token: rec2.data.token,
      body: { note: '   ' },
    })
    assert.equal(created.status, 201)

    const listed = await request('/api/v1/aspirante/intereses', { token: anaToken })
    assert.equal(listed.status, 200)
    const blank = listed.data.items.find((item) => item.companyName === 'Obra Sur')
    assert.ok(blank)
    assert.equal(blank.note, null)
    assert.equal(listed.data.items[0].companyName, 'Obra Sur')

    const forbidden = await request('/api/v1/aspirante/intereses', { token: recToken })
    assert.equal(forbidden.status, 403)
    assert.equal(forbidden.data.error.code, 'FORBIDDEN_ROLE')

    const anonymous = await request('/api/v1/aspirante/intereses')
    assert.equal(anonymous.status, 401)
    assert.equal(anonymous.data.error.code, 'UNAUTHORIZED')
  })
})
