import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'ClaveAuth15'
const recEmail = `rec.dash.${stamp}@apto.test`
const anaEmail = `ana.dash.${stamp}@apto.test`
const brunoEmail = `bruno.dash.${stamp}@apto.test`
const carlaEmail = `carla.dash.${stamp}@apto.test`
const diegoEmail = `diego.dash.${stamp}@apto.test`
const createdEmails = [recEmail, anaEmail, brunoEmail, carlaEmail, diegoEmail]

let server
let baseUrl
let recToken
let aspToken
let anaId
let brunoId
let carlaId
let diegoId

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
  assert.equal(result.status, 201, JSON.stringify(result.data))
  return result.data.token
}

async function prepareAspirant(token, { headline, specialty, availability, skills = [], kyc } = {}) {
  const patched = await request('/api/v1/aspirante/perfil', {
    method: 'PATCH',
    token,
    body: {
      headline,
      primarySpecialty: specialty,
      availabilityStatus: availability,
    },
  })
  assert.equal(patched.status, 200, JSON.stringify(patched.data))

  for (const skill of skills) {
    const created = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token,
      body: skill,
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
  }

  if (kyc === 'verificado') {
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
    const requested = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token,
      body: {
        sources: ['github'],
        githubUrl: 'https://github.com/apto-dash',
      },
    })
    assert.equal(requested.status, 201, JSON.stringify(requested.data))
    assert.equal(requested.data.verification.status, 'verificado')
  }

  if (kyc === 'pendiente') {
    const inserted = await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source)
       VALUES ($1, 'pendiente', 'github')
       RETURNING id`,
      [patched.data.profile.id],
    )
    assert.ok(inserted.rows[0].id)
  }

  return patched.data.profile.id
}

function indexOfId(items, id) {
  return items.findIndex((item) => item.id === id)
}

before(async () => {
  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`

  const rec = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: recEmail,
      password,
      role: 'reclutador',
      consentAccepted: true,
      reclutador: {
        contactName: 'Luis Dashboard',
        companyName: 'Demo SAS',
        contactRole: 'Talento',
      },
    },
  })
  assert.equal(rec.status, 201, JSON.stringify(rec.data))
  recToken = rec.data.token

  aspToken = await registerAspirant(anaEmail, 'Ana Dashboard Verificada')
  anaId = await prepareAspirant(aspToken, {
    headline: 'Desarrolladora web · React',
    specialty: 'Desarrollo web',
    availability: 'disponible',
    skills: [
      { name: 'React', level: 'intermedio' },
      { name: 'Node.js', level: 'basico' },
    ],
    kyc: 'verificado',
  })

  const brunoToken = await registerAspirant(brunoEmail, 'Bruno Dashboard Abierto')
  brunoId = await prepareAspirant(brunoToken, {
    headline: 'Soporte TI',
    specialty: 'Redes',
    availability: 'abierto',
    skills: [{ name: 'Linux', level: 'basico' }],
    kyc: 'verificado',
  })

  const carlaToken = await registerAspirant(carlaEmail, 'Carla Dashboard Pendiente')
  carlaId = await prepareAspirant(carlaToken, {
    headline: 'Análisis de datos',
    specialty: 'Datos',
    availability: 'disponible',
    skills: [{ name: 'Python', level: 'intermedio' }],
    kyc: 'pendiente',
  })

  const diegoToken = await registerAspirant(diegoEmail, 'Diego Dashboard Sin KYC')
  diegoId = await prepareAspirant(diegoToken, {
    headline: 'Estudiante de sistemas',
    specialty: 'Desarrollo web',
    availability: 'no_disponible',
  })
})

after(async () => {
  if (createdEmails.length > 0) {
    await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails])
  }
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('API listado candidatos', { concurrency: false }, () => {
  test('sin Bearer → 401; aspirante → 403 FORBIDDEN_ROLE', async () => {
    const noAuth = await request('/api/v1/reclutador/candidatos')
    assert.equal(noAuth.status, 401)
    assert.equal(noAuth.data.error.code, 'UNAUTHORIZED')

    const forbidden = await request('/api/v1/reclutador/candidatos', { token: aspToken })
    assert.equal(forbidden.status, 403)
    assert.equal(forbidden.data.error.code, 'FORBIDDEN_ROLE')
  })

  test('reclutador recibe envelope paginado y la forma de cada ítem (CA-D3)', async () => {
    const result = await request('/api/v1/reclutador/candidatos?page=1&limit=50', {
      token: recToken,
    })
    assert.equal(result.status, 200, JSON.stringify(result.data))
    assert.equal(result.data.page, 1)
    assert.equal(result.data.limit, 50)
    assert.ok(result.data.total >= 4)
    assert.ok(Array.isArray(result.data.items))
    assert.equal(result.data.items.length, Math.min(50, result.data.total))

    const ana = result.data.items.find((item) => item.id === anaId)
    assert.ok(ana, 'Ana debería aparecer en el listado')
    assert.equal(ana.fullName, 'Ana Dashboard Verificada')
    assert.equal(ana.headline, 'Desarrolladora web · React')
    assert.equal(ana.primarySpecialty, 'Desarrollo web')
    assert.equal(ana.availabilityStatus, 'disponible')
    assert.equal(ana.kycStatus, 'verificado')
    assert.equal(ana.kycSource, 'github')
    assert.deepEqual(ana.skills, ['React', 'Node.js'])
    assert.equal(ana.email, undefined)
    assert.equal(ana.resultPayload, undefined)
    assert.equal(ana.userId, undefined)

    const diego = result.data.items.find((item) => item.id === diegoId)
    assert.equal(diego.kycStatus, 'no_solicitado')
    assert.equal(diego.kycSource, null)
    assert.deepEqual(diego.skills, [])
  })

  test('orden: verificado disponible → verificado abierto → pendiente → resto', async () => {
    const result = await request('/api/v1/reclutador/candidatos?page=1&limit=50', {
      token: recToken,
    })
    assert.equal(result.status, 200)
    const items = result.data.items
    const anaPos = indexOfId(items, anaId)
    const brunoPos = indexOfId(items, brunoId)
    const carlaPos = indexOfId(items, carlaId)
    const diegoPos = indexOfId(items, diegoId)
    assert.ok(anaPos >= 0 && brunoPos >= 0 && carlaPos >= 0 && diegoPos >= 0)
    assert.ok(anaPos < brunoPos, 'verificado+disponible antes que verificado+abierto')
    assert.ok(brunoPos < carlaPos, 'verificado+abierto antes que pendiente')
    assert.ok(carlaPos < diegoPos, 'pendiente antes que no_solicitado')
  })

  test('paginación page/limit; query inválida → 400', async () => {
    const page1 = await request('/api/v1/reclutador/candidatos?page=1&limit=1', {
      token: recToken,
    })
    assert.equal(page1.status, 200)
    assert.equal(page1.data.page, 1)
    assert.equal(page1.data.limit, 1)
    assert.equal(page1.data.items.length, 1)
    assert.ok(page1.data.total >= 4)

    const page2 = await request('/api/v1/reclutador/candidatos?page=2&limit=1', {
      token: recToken,
    })
    assert.equal(page2.status, 200)
    assert.equal(page2.data.items.length, 1)
    assert.notEqual(page2.data.items[0].id, page1.data.items[0].id)
    assert.equal(page2.data.total, page1.data.total)

    const defaults = await request('/api/v1/reclutador/candidatos', { token: recToken })
    assert.equal(defaults.status, 200)
    assert.equal(defaults.data.page, 1)
    assert.equal(defaults.data.limit, 20)

    const badPage = await request('/api/v1/reclutador/candidatos?page=0', { token: recToken })
    assert.equal(badPage.status, 400)
    assert.equal(badPage.data.error.code, 'VALIDATION_ERROR')

    const badLimit = await request('/api/v1/reclutador/candidatos?limit=51', { token: recToken })
    assert.equal(badLimit.status, 400)
    assert.equal(badLimit.data.error.code, 'VALIDATION_ERROR')
  })
})
