import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const recEmail = `rec.busqueda.${stamp}@apto.test`
const aspEmail = `asp.busqueda.${stamp}@apto.test`

let server
let baseUrl
let recToken
let aspToken

const searchBody = {
  specialty: 'Ingeniería de software',
  workModality: 'remoto',
  availabilityStatus: 'disponible',
  requiresExperience: true,
  requiresCertification: false,
  competencies: [{ name: 'SQL', level: 'intermedio' }],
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

describe('Perfil de búsqueda del reclutador', () => {
  before(async () => {
    const app = createApp()
    server = app.listen(0)
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${server.address().port}`

    const recruiter = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: recEmail,
        password,
        role: 'reclutador',
        consentAccepted: true,
        reclutador: { contactName: 'Laura Cano', companyName: 'Taller Norte', contactRole: 'Lider' },
      },
    })
    recToken = await confirmRegistration(recruiter)

    const aspirant = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: aspEmail,
        password,
        role: 'aspirante',
        consentAccepted: true,
        aspirante: {
          fullName: 'Ana Rueda',
          academicStatus: 'estudiante',
          program: 'Ingeniería de Sistemas — Ubaté',
        },
      },
    })
    aspToken = await confirmRegistration(aspirant)
  })

  after(async () => {
    await pool.query(`DELETE FROM users WHERE email = ANY($1::text[])`, [[recEmail, aspEmail]])
    if (server) await new Promise((resolve) => server.close(resolve))
    await pool.end()
  })

  test('sin búsqueda guardada responde vacío', async () => {
    const result = await request('/api/v1/reclutador/busqueda', { token: recToken })
    assert.equal(result.status, 200)
    assert.equal(result.data.search, null)
  })

  test('guarda la búsqueda y la reemplaza', async () => {
    const created = await request('/api/v1/reclutador/busqueda', {
      method: 'PUT',
      token: recToken,
      body: searchBody,
    })
    assert.equal(created.status, 200, JSON.stringify(created.data))
    assert.equal(created.data.search.specialty, 'Ingeniería de software')
    assert.deepEqual(created.data.search.competencies, [{ name: 'SQL', level: 'intermedio' }])

    const replaced = await request('/api/v1/reclutador/busqueda', {
      method: 'PUT',
      token: recToken,
      body: { ...searchBody, competencies: [{ name: 'Python', level: 'basico' }] },
    })
    assert.equal(replaced.status, 200)
    assert.deepEqual(replaced.data.search.competencies, [{ name: 'Python', level: 'basico' }])

    const loaded = await request('/api/v1/reclutador/busqueda', { token: recToken })
    assert.equal(loaded.data.search.requiresExperience, true)
    assert.deepEqual(loaded.data.search.competencies, [{ name: 'Python', level: 'basico' }])
  })

  test('una modalidad inválida responde 400 y el aspirante no consulta la búsqueda', async () => {
    const invalid = await request('/api/v1/reclutador/busqueda', {
      method: 'PUT',
      token: recToken,
      body: { ...searchBody, workModality: 'mixto' },
    })
    assert.equal(invalid.status, 400)
    assert.equal(invalid.data.error.details[0].field, 'workModality')

    const forbidden = await request('/api/v1/reclutador/busqueda', { token: aspToken })
    assert.equal(forbidden.status, 403)

    const anonymous = await request('/api/v1/reclutador/busqueda')
    assert.equal(anonymous.status, 401)
  })
})
