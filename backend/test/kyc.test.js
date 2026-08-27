import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'ClaveAuth15'
const aspEmail = `asp.kyc.${stamp}@apto.test`
const asp2Email = `asp2.kyc.${stamp}@apto.test`
const recEmail = `rec.kyc.${stamp}@apto.test`
const createdEmails = [aspEmail, asp2Email, recEmail]
const missingUuid = '00000000-0000-4000-8000-000000000000'

let server
let baseUrl
let aspToken
let asp2Token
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

async function makeReadyForKyc(token) {
  const patched = await request('/api/v1/aspirante/perfil', {
    method: 'PATCH',
    token,
    body: {
      headline: 'Desarrolladora web',
      primarySpecialty: 'Desarrollo web',
      availabilityStatus: 'disponible',
    },
  })
  assert.equal(patched.status, 200)

  const skill = await request('/api/v1/aspirante/competencias', {
    method: 'POST',
    token,
    body: { name: 'React', level: 'intermedio' },
  })
  assert.equal(skill.status, 201)

  const exp = await request('/api/v1/aspirante/experiencias', {
    method: 'POST',
    token,
    body: {
      title: 'Practicante',
      organization: 'UCundinamarca',
      startDate: '2025-01-15',
      endDate: null,
    },
  })
  assert.equal(exp.status, 201)
}

before(async () => {
  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`

  const asp = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: aspEmail,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName: 'Ana Prueba KYC',
        academicStatus: 'estudiante',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  assert.equal(asp.status, 201)
  aspToken = asp.data.token

  const asp2 = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: asp2Email,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName: 'Bruno Prueba KYC',
        academicStatus: 'egresado',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  assert.equal(asp2.status, 201)
  asp2Token = asp2.data.token

  const rec = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: recEmail,
      password,
      role: 'reclutador',
      consentAccepted: true,
      reclutador: {
        contactName: 'Luis Prueba KYC',
        companyName: 'Demo SAS',
        contactRole: 'Talento',
      },
    },
  })
  assert.equal(rec.status, 201)
  recToken = rec.data.token
})

after(async () => {
  if (createdEmails.length > 0) {
    await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails])
  }
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('API KYC', { concurrency: false }, () => {
  test('POST /kyc/solicitar con perfil incompleto → 422 PROFILE_INCOMPLETE', async () => {
    const result = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: aspToken,
      body: {},
    })
    assert.equal(result.status, 422)
    assert.equal(result.data.error.code, 'PROFILE_INCOMPLETE')
    assert.ok(result.data.error.details.length >= 1)
  })

  test('reclutador no solicita ni consulta KYC → 403; sin Bearer → 401', async () => {
    const forbidden = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: recToken,
      body: {},
    })
    assert.equal(forbidden.status, 403)
    assert.equal(forbidden.data.error.code, 'FORBIDDEN_ROLE')

    const peek = await request('/api/v1/aspirante/kyc', { token: recToken })
    assert.equal(peek.status, 403)

    const noAuth = await request('/api/v1/aspirante/kyc/solicitar', { method: 'POST', body: {} })
    assert.equal(noAuth.status, 401)
  })

  test('GET /kyc sin solicitudes → verification null y no_solicitado', async () => {
    const result = await request('/api/v1/aspirante/kyc', { token: aspToken })
    assert.equal(result.status, 200)
    assert.equal(result.data.verification, null)
    assert.equal(result.data.kycStatus, 'no_solicitado')
  })

  test('POST listo: 201 pendiente, GET propio, perfil deriva pendiente, duplicado 409', async () => {
    await makeReadyForKyc(aspToken)

    const created = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: aspToken,
      body: {
        sources: ['linkedin', 'github'],
        linkedinUrl: 'https://linkedin.com/in/ana-kyc',
        githubUrl: 'https://github.com/ana-kyc',
      },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
    assert.equal(created.data.verification.status, 'pendiente')
    assert.equal(created.data.verification.source, 'mixta')
    assert.equal(created.data.verification.resultPayload, undefined)
    assert.ok(created.data.verification.id)

    const listed = await request('/api/v1/aspirante/kyc', { token: aspToken })
    assert.equal(listed.status, 200)
    assert.equal(listed.data.kycStatus, 'pendiente')
    assert.equal(listed.data.verification.id, created.data.verification.id)
    assert.equal(listed.data.verification.resultPayload, undefined)

    const byId = await request(`/api/v1/aspirante/kyc/${created.data.verification.id}`, {
      token: aspToken,
    })
    assert.equal(byId.status, 200)
    assert.equal(byId.data.verification.id, created.data.verification.id)

    const profile = await request('/api/v1/aspirante/perfil', { token: aspToken })
    assert.equal(profile.data.kycStatus, 'pendiente')
    assert.equal(profile.data.profile.linkedinUrl, 'https://linkedin.com/in/ana-kyc')

    const again = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: aspToken,
      body: {},
    })
    assert.equal(again.status, 409)
    assert.equal(again.data.error.code, 'KYC_ALREADY_PENDING')

    const foreign = await request(`/api/v1/aspirante/kyc/${created.data.verification.id}`, {
      token: asp2Token,
    })
    assert.equal(foreign.status, 404)
    assert.equal(foreign.data.error.code, 'NOT_FOUND')

    const invalid = await request('/api/v1/aspirante/kyc/not-a-uuid', { token: aspToken })
    assert.equal(invalid.status, 404)

    const missing = await request(`/api/v1/aspirante/kyc/${missingUuid}`, { token: aspToken })
    assert.equal(missing.status, 404)
  })

  test('preferInternal crea en_revision_interna', async () => {
    await makeReadyForKyc(asp2Token)
    const created = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: asp2Token,
      body: { preferInternal: true },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
    assert.equal(created.data.verification.status, 'en_revision_interna')
    assert.equal(created.data.verification.source, 'interna')

    const withHistory = await request('/api/v1/aspirante/kyc?history=true', { token: asp2Token })
    assert.equal(withHistory.status, 200)
    assert.equal(withHistory.data.history.length, 1)
    assert.equal(withHistory.data.kycStatus, 'en_revision_interna')
  })
})
