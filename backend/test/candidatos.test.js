import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const recEmail = `rec.dash.${stamp}@apto.test`
const anaEmail = `ana.dash.${stamp}@apto.test`
const brunoEmail = `bruno.dash.${stamp}@apto.test`
const carlaEmail = `carla.dash.${stamp}@apto.test`
const diegoEmail = `diego.dash.${stamp}@apto.test`
const elenaEmail = `elena.dash.${stamp}@apto.test`
const franEmail = `fran.dash.${stamp}@apto.test`
const giselaEmail = `gisela.dash.${stamp}@apto.test`
const missingUuid = '00000000-0000-4000-8000-000000000000'
const createdEmails = [
  recEmail,
  anaEmail,
  brunoEmail,
  carlaEmail,
  diegoEmail,
  elenaEmail,
  franEmail,
  giselaEmail,
]

let server
let baseUrl
let recToken
let aspToken
let anaId
let brunoId
let carlaId
let diegoId
let elenaId
let franId
let giselaId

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

async function prepareAspirant(
  token,
  { headline, specialty, availability, workModality, skills = [], experiences, kyc } = {},
) {
  const patched = await request('/api/v1/aspirante/perfil', {
    method: 'PATCH',
    token,
    body: {
      headline,
      primarySpecialty: specialty,
      availabilityStatus: availability,
      workModality,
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

  const expList =
    experiences !== undefined
      ? experiences
      : kyc === 'verificado'
        ? [
            {
              title: 'Practicante',
              organization: 'UCundinamarca',
              startDate: '2025-01-15',
              endDate: null,
            },
          ]
        : []

  for (const exp of expList) {
    const created = await request('/api/v1/aspirante/experiencias', {
      method: 'POST',
      token,
      body: exp,
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
  }

  if (kyc === 'verificado') {
    const linked = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token,
      body: { githubUrl: 'https://github.com/apto-dash' },
    })
    assert.equal(linked.status, 200, JSON.stringify(linked.data))
    const inserted = await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source, resolved_at)
       VALUES ($1, 'verificado', 'github', NOW())
       RETURNING id`,
      [patched.data.profile.id],
    )
    assert.ok(inserted.rows[0].id)
  }

  if (kyc === 'pendiente' || kyc === 'en_revision_interna' || kyc === 'rechazado') {
    const inserted = await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source)
       VALUES ($1, $2, 'github')
       RETURNING id`,
      [patched.data.profile.id, kyc],
    )
    assert.ok(inserted.rows[0].id)
  }

  return patched.data.profile.id
}

function indexOfId(items, id) {
  return items.findIndex((item) => item.id === id)
}

function ourIds() {
  return [anaId, brunoId, carlaId, diegoId, elenaId, franId, giselaId]
}

function ourHits(items) {
  const allowed = new Set(ourIds())
  return items.filter((item) => allowed.has(item.id)).map((item) => item.id)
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
  recToken = await confirmRegistration(rec)

  aspToken = await registerAspirant(anaEmail, 'Ana Dashboard Verificada')
  anaId = await prepareAspirant(aspToken, {
    headline: 'Desarrolladora web · React',
    specialty: 'Desarrollo web',
    availability: 'disponible',
    workModality: 'remoto',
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
    workModality: 'hibrido',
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

  const elenaToken = await registerAspirant(elenaEmail, 'Elena Dashboard Junior')
  elenaId = await prepareAspirant(elenaToken, {
    headline: 'Soporte de mesa de ayuda',
    specialty: 'Soporte',
    availability: 'disponible',
    workModality: 'presencial',
    experiences: [
      {
        title: 'Auxiliar de sistemas',
        organization: 'Colegio Local',
        startDate: '2026-03-01',
        endDate: null,
      },
    ],
  })

  const franToken = await registerAspirant(franEmail, 'Fran Dashboard Senior')
  franId = await prepareAspirant(franToken, {
    headline: 'Analista de ciberseguridad',
    specialty: 'Ciberseguridad',
    availability: 'abierto',
    kyc: 'rechazado',
    experiences: [
      {
        title: 'Analista',
        organization: 'Empresa Demo',
        startDate: '2018-01-01',
        endDate: '2024-06-01',
      },
    ],
  })

  const giselaToken = await registerAspirant(giselaEmail, 'Gisela Dashboard Interna')
  giselaId = await prepareAspirant(giselaToken, {
    headline: 'Datos en formación',
    specialty: 'Datos',
    availability: 'disponible',
    kyc: 'en_revision_interna',
  })

  const search = await request('/api/v1/reclutador/busqueda', {
    method: 'PUT',
    token: recToken,
    body: {
      specialty: 'Desarrollo web',
      workModality: 'remoto',
      availabilityStatus: 'disponible',
      requiresExperience: true,
      requiresCertification: false,
      competencies: [
        { name: 'React', level: 'intermedio' },
        { name: 'Node.js', level: 'basico' },
        { name: 'Linux', level: 'basico' },
      ],
    },
  })
  assert.equal(search.status, 200, JSON.stringify(search.data))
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
    assert.equal(ana.compatibility.score, 88)
    assert.equal(ana.resultPayload, undefined)
    assert.equal(ana.userId, undefined)

    const diego = result.data.items.find((item) => item.id === diegoId)
    assert.equal(diego.kycStatus, 'no_solicitado')
    assert.equal(diego.kycSource, null)
    assert.deepEqual(diego.skills, [])
  })

  test('orden: índice de compatibilidad de mayor a menor', async () => {
    const result = await request('/api/v1/reclutador/candidatos?q=Dashboard&page=1&limit=50', {
      token: recToken,
    })
    assert.equal(result.status, 200)
    const items = result.data.items
    for (let i = 1; i < items.length; i += 1) {
      assert.ok(
        items[i - 1].compatibility.score >= items[i].compatibility.score,
        `${items[i - 1].fullName} (${items[i - 1].compatibility.score}) debería ir antes que ${items[i].fullName} (${items[i].compatibility.score})`,
      )
    }
    const anaPos = indexOfId(items, anaId)
    const brunoPos = indexOfId(items, brunoId)
    const elenaPos = indexOfId(items, elenaId)
    const franPos = indexOfId(items, franId)
    const diegoPos = indexOfId(items, diegoId)
    const giselaPos = indexOfId(items, giselaId)
    assert.ok(anaPos >= 0 && brunoPos >= 0 && elenaPos >= 0 && diegoPos >= 0)
    assert.equal(items[anaPos].compatibility.score, 88)
    assert.equal(items[brunoPos].compatibility.score, 67)
    assert.ok(anaPos < brunoPos)
    assert.equal(items[elenaPos].compatibility.score, 40)
    assert.equal(items[franPos].compatibility.score, 40)
    assert.ok(elenaPos < franPos, 'empate en 40: el nombre ordena')
    assert.ok(franPos < diegoPos)
    assert.equal(items[diegoPos].compatibility.score, 30)
    assert.ok(diegoPos < giselaPos)
  })

  test('sin búsqueda el índice queda vacío y el listado ordena por nombre', async () => {
    const email = `rec.sinbusqueda.${stamp}@apto.test`
    createdEmails.push(email)
    const registered = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email,
        password,
        role: 'reclutador',
        consentAccepted: true,
        reclutador: {
          contactName: 'Nora Sin Busqueda',
          companyName: 'Sin Busqueda SAS',
          contactRole: 'Talento',
        },
      },
    })
    const token = await confirmRegistration(registered)
    const list = await request('/api/v1/reclutador/candidatos?q=Dashboard&limit=50', { token })
    assert.equal(list.status, 200, JSON.stringify(list.data))
    assert.ok(list.data.items.length >= 2)
    assert.ok(list.data.items.every((item) => item.compatibility === null))
    for (let i = 1; i < list.data.items.length; i += 1) {
      assert.ok(list.data.items[i - 1].fullName.localeCompare(list.data.items[i].fullName) <= 0)
    }
    const ficha = await request(`/api/v1/reclutador/candidatos/${anaId}`, { token })
    assert.equal(ficha.status, 200)
    assert.equal(ficha.data.compatibility, null)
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
    assert.ok(
      page1.data.items[0].compatibility.score >= page2.data.items[0].compatibility.score,
    )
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

  test('filtros CA-D2: especialidad, disponibilidad, KYC, modalidad y q', async () => {
    const bySpecialty = await request(
      `/api/v1/reclutador/candidatos?specialty=${encodeURIComponent('Desarrollo web')}&limit=50`,
      { token: recToken },
    )
    assert.equal(bySpecialty.status, 200)
    const specialtyHits = ourHits(bySpecialty.data.items)
    assert.ok(specialtyHits.includes(anaId))
    assert.ok(specialtyHits.includes(diegoId))
    assert.ok(!specialtyHits.includes(brunoId))
    assert.ok(!specialtyHits.includes(carlaId))

    const byAvailability = await request(
      '/api/v1/reclutador/candidatos?availability=abierto&limit=50',
      { token: recToken },
    )
    const availabilityHits = ourHits(byAvailability.data.items)
    assert.ok(availabilityHits.includes(brunoId))
    assert.ok(availabilityHits.includes(franId))
    assert.ok(!availabilityHits.includes(anaId))

    const verified = await request('/api/v1/reclutador/candidatos?kycStatus=verificado&limit=50', {
      token: recToken,
    })
    const verifiedHits = ourHits(verified.data.items)
    assert.deepEqual(new Set(verifiedHits), new Set([anaId, brunoId]))

    const pending = await request('/api/v1/reclutador/candidatos?kycStatus=pendiente&limit=50', {
      token: recToken,
    })
    const pendingHits = ourHits(pending.data.items)
    assert.ok(pendingHits.includes(carlaId))
    assert.ok(pendingHits.includes(giselaId))
    assert.ok(!pendingHits.includes(anaId))
    assert.ok(!pendingHits.includes(diegoId))

    const none = await request('/api/v1/reclutador/candidatos?kycStatus=no_solicitado&limit=50', {
      token: recToken,
    })
    const noneHits = ourHits(none.data.items)
    assert.ok(noneHits.includes(diegoId))
    assert.ok(noneHits.includes(elenaId))
    assert.ok(!noneHits.includes(carlaId))

    const remoto = await request('/api/v1/reclutador/candidatos?modality=remoto&limit=50', {
      token: recToken,
    })
    assert.ok(ourHits(remoto.data.items).includes(anaId))
    assert.ok(!ourHits(remoto.data.items).includes(brunoId))

    const bySkill = await request('/api/v1/reclutador/candidatos?q=Linux&limit=50', {
      token: recToken,
    })
    assert.ok(ourHits(bySkill.data.items).includes(brunoId))
    assert.ok(!ourHits(bySkill.data.items).includes(anaId))
  })

  test('experiencia aproximada por filas de work_experiences', async () => {
    const none = await request('/api/v1/reclutador/candidatos?experience=sin&limit=50', {
      token: recToken,
    })
    const noneHits = ourHits(none.data.items)
    assert.ok(noneHits.includes(diegoId))
    assert.ok(noneHits.includes(carlaId))
    assert.ok(!noneHits.includes(anaId))
    assert.ok(!noneHits.includes(elenaId))

    const practica = await request('/api/v1/reclutador/candidatos?experience=practica&limit=50', {
      token: recToken,
    })
    const practicaHits = ourHits(practica.data.items)
    assert.ok(practicaHits.includes(anaId))
    assert.ok(practicaHits.includes(brunoId))
    assert.ok(!practicaHits.includes(elenaId))

    const junior = await request('/api/v1/reclutador/candidatos?experience=0-1&limit=50', {
      token: recToken,
    })
    const juniorHits = ourHits(junior.data.items)
    assert.ok(juniorHits.includes(elenaId))
    assert.ok(!juniorHits.includes(anaId))
    assert.ok(!juniorHits.includes(franId))

    const mid = await request('/api/v1/reclutador/candidatos?experience=1-3&limit=50', {
      token: recToken,
    })
    const midHits = ourHits(mid.data.items)
    assert.ok(midHits.includes(anaId))
    assert.ok(midHits.includes(brunoId))
    assert.ok(!midHits.includes(elenaId))

    const senior = await request('/api/v1/reclutador/candidatos?experience=3plus&limit=50', {
      token: recToken,
    })
    const seniorHits = ourHits(senior.data.items)
    assert.ok(seniorHits.includes(franId))
    assert.ok(!seniorHits.includes(elenaId))
  })

  test('filtros combinados AND; sin matches total 0; enum inválido 400', async () => {
    const combined = await request(
      `/api/v1/reclutador/candidatos?specialty=${encodeURIComponent('Desarrollo web')}&availability=disponible&kycStatus=verificado&limit=50`,
      { token: recToken },
    )
    assert.equal(combined.status, 200)
    const combinedHits = ourHits(combined.data.items)
    assert.deepEqual(combinedHits, [anaId])

    const empty = await request(
      `/api/v1/reclutador/candidatos?q=${encodeURIComponent(`zzznomatch${stamp}`)}`,
      { token: recToken },
    )
    assert.equal(empty.status, 200)
    assert.equal(empty.data.total, 0)
    assert.deepEqual(empty.data.items, [])

    const badKyc = await request('/api/v1/reclutador/candidatos?kycStatus=aprobado', {
      token: recToken,
    })
    assert.equal(badKyc.status, 400)
    assert.equal(badKyc.data.error.code, 'VALIDATION_ERROR')

    const badExp = await request('/api/v1/reclutador/candidatos?experience=mucho', {
      token: recToken,
    })
    assert.equal(badExp.status, 400)

    const badMod = await request('/api/v1/reclutador/candidatos?modality=office', {
      token: recToken,
    })
    assert.equal(badMod.status, 400)
  })

  test('GET ficha: 200 lectura + KYC; 404; aspirante 403', async () => {
    const ficha = await request(`/api/v1/reclutador/candidatos/${anaId}`, { token: recToken })
    assert.equal(ficha.status, 200, JSON.stringify(ficha.data))
    assert.equal(ficha.data.id, anaId)
    assert.equal(ficha.data.fullName, 'Ana Dashboard Verificada')
    assert.equal(ficha.data.kycStatus, 'verificado')
    assert.equal(ficha.data.kycSource, 'github')
    assert.ok(ficha.data.kycResolvedAt)
    assert.ok(ficha.data.competencies.some((item) => item.name === 'React'))
    assert.ok(ficha.data.experiences.length >= 1)
    assert.equal(ficha.data.email, undefined)
    assert.equal(ficha.data.compatibility.score, 88)
    assert.deepEqual(ficha.data.compatibility.parts, {
      competencies: 23,
      experience: 20,
      certifications: 20,
      formation: 10,
      verification: 15,
    })
    assert.equal(ficha.data.resultPayload, undefined)

    const missing = await request(`/api/v1/reclutador/candidatos/${missingUuid}`, {
      token: recToken,
    })
    assert.equal(missing.status, 404)
    assert.equal(missing.data.error.code, 'NOT_FOUND')

    const invalid = await request('/api/v1/reclutador/candidatos/no-uuid', { token: recToken })
    assert.equal(invalid.status, 404)

    const forbidden = await request(`/api/v1/reclutador/candidatos/${anaId}`, { token: aspToken })
    assert.equal(forbidden.status, 403)
  })

  test('POST interés 201; lista H-01; nota larga 400; 404', async () => {
    const created = await request(`/api/v1/reclutador/candidatos/${anaId}/interes`, {
      method: 'POST',
      token: recToken,
      body: { note: 'Perfil alineado a práctica frontend' },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
    assert.ok(created.data.id)
    assert.ok(created.data.createdAt)
    assert.equal(created.data.email, anaEmail)

    const listed = await request('/api/v1/reclutador/intereses', { token: recToken })
    assert.equal(listed.status, 200)
    assert.ok(listed.data.items.length >= 1)
    const first = listed.data.items.find((item) => item.id === created.data.id)
    assert.ok(first)
    assert.equal(first.note, 'Perfil alineado a práctica frontend')
    assert.equal(first.candidate.id, anaId)
    assert.equal(first.candidate.fullName, 'Ana Dashboard Verificada')
    assert.equal(first.candidate.email, anaEmail)

    const fichaAfter = await request(`/api/v1/reclutador/candidatos/${anaId}`, { token: recToken })
    assert.equal(fichaAfter.status, 200)
    assert.equal(fichaAfter.data.email, anaEmail)

    const emptyNote = await request(`/api/v1/reclutador/candidatos/${brunoId}/interes`, {
      method: 'POST',
      token: recToken,
      body: {},
    })
    assert.equal(emptyNote.status, 201)

    const tooLong = await request(`/api/v1/reclutador/candidatos/${anaId}/interes`, {
      method: 'POST',
      token: recToken,
      body: { note: 'x'.repeat(501) },
    })
    assert.equal(tooLong.status, 400)
    assert.equal(tooLong.data.error.code, 'VALIDATION_ERROR')

    const missing = await request(`/api/v1/reclutador/candidatos/${missingUuid}/interes`, {
      method: 'POST',
      token: recToken,
      body: {},
    })
    assert.equal(missing.status, 404)

    const forbidden = await request(`/api/v1/reclutador/candidatos/${anaId}/interes`, {
      method: 'POST',
      token: aspToken,
      body: {},
    })
    assert.equal(forbidden.status, 403)
  })

  test('hardening listado: rechazado, q comodín, specialty larga, page repetido', async () => {
    const rejected = await request('/api/v1/reclutador/candidatos?kycStatus=rechazado&limit=50', {
      token: recToken,
    })
    assert.equal(rejected.status, 200)
    const rejectedHits = ourHits(rejected.data.items)
    assert.ok(rejectedHits.includes(franId))
    assert.ok(!rejectedHits.includes(anaId))
    assert.ok(!rejectedHits.includes(diegoId))

    const wildcard = await request(`/api/v1/reclutador/candidatos?q=${encodeURIComponent('%')}`, {
      token: recToken,
    })
    assert.equal(wildcard.status, 400)
    assert.equal(wildcard.data.error.code, 'VALIDATION_ERROR')

    const longSpecialty = await request(
      `/api/v1/reclutador/candidatos?specialty=${encodeURIComponent('x'.repeat(81))}`,
      { token: recToken },
    )
    assert.equal(longSpecialty.status, 400)

    const repeatedPage = await request('/api/v1/reclutador/candidatos?page=1&page=2', {
      token: recToken,
    })
    assert.equal(repeatedPage.status, 400)
  })

  test('GET ficha tras interés muestra email; sin interés y secretos siguen ocultos (H-03)', async () => {
    const fichaAna = await request(`/api/v1/reclutador/candidatos/${anaId}`, { token: recToken })
    assert.equal(fichaAna.status, 200)
    assert.equal(fichaAna.data.email, anaEmail)
    assert.equal(fichaAna.data.userId, undefined)
    assert.equal(fichaAna.data.user_id, undefined)
    assert.equal(fichaAna.data.passwordHash, undefined)
    assert.equal(fichaAna.data.resultPayload, undefined)
    assert.equal(fichaAna.data.result_payload, undefined)
    assert.equal(fichaAna.data.kycStatus, 'verificado')

    const fichaElena = await request(`/api/v1/reclutador/candidatos/${elenaId}`, { token: recToken })
    assert.equal(fichaElena.status, 200)
    assert.equal(fichaElena.data.email, undefined)
  })

  test('DELETE interés quita el correo y un segundo intento responde 404', async () => {
    const created = await request(`/api/v1/reclutador/candidatos/${elenaId}/interes`, {
      method: 'POST',
      token: recToken,
      body: { note: 'Interés para cancelar' },
    })
    assert.equal(created.status, 201)

    const again = await request(`/api/v1/reclutador/candidatos/${elenaId}/interes`, {
      method: 'POST',
      token: recToken,
      body: {},
    })
    assert.equal(again.status, 201)

    const visible = await request(`/api/v1/reclutador/candidatos/${elenaId}`, { token: recToken })
    assert.equal(visible.data.email, elenaEmail)

    const removed = await request(`/api/v1/reclutador/candidatos/${elenaId}/interes`, {
      method: 'DELETE',
      token: recToken,
    })
    assert.equal(removed.status, 204)

    const hidden = await request(`/api/v1/reclutador/candidatos/${elenaId}`, { token: recToken })
    assert.equal(hidden.data.email, undefined)
    const listed = await request('/api/v1/reclutador/intereses', { token: recToken })
    assert.equal(listed.data.items.some((item) => item.candidate.id === elenaId), false)

    const missing = await request(`/api/v1/reclutador/candidatos/${elenaId}/interes`, {
      method: 'DELETE',
      token: recToken,
    })
    assert.equal(missing.status, 404)

    const forbidden = await request(`/api/v1/reclutador/candidatos/${elenaId}/interes`, {
      method: 'DELETE',
      token: aspToken,
    })
    assert.equal(forbidden.status, 403)

    const noAuth = await request(`/api/v1/reclutador/candidatos/${elenaId}/interes`, {
      method: 'DELETE',
    })
    assert.equal(noAuth.status, 401)
  })

  test('intereses: 401/403, aislamiento entre reclutadores, body inválido', async () => {
    const noAuth = await request('/api/v1/reclutador/intereses')
    assert.equal(noAuth.status, 401)

    const forbidden = await request('/api/v1/reclutador/intereses', { token: aspToken })
    assert.equal(forbidden.status, 403)
    assert.equal(forbidden.data.error.code, 'FORBIDDEN_ROLE')

    const rec2Email = `rec2.dash.${stamp}@apto.test`
    createdEmails.push(rec2Email)
    const rec2 = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: rec2Email,
        password,
        role: 'reclutador',
        consentAccepted: true,
        reclutador: {
          contactName: 'Marta Aislada',
          companyName: 'Otra SAS',
          contactRole: 'Talento',
        },
      },
    })
    const rec2Token = await confirmRegistration(rec2)

    const rec1Listed = await request('/api/v1/reclutador/intereses', { token: recToken })
    assert.equal(rec1Listed.status, 200)
    const rec1Ids = new Set(rec1Listed.data.items.map((item) => item.id))
    assert.ok(rec1Ids.size >= 1)

    const rec2ListedEmpty = await request('/api/v1/reclutador/intereses', { token: rec2Token })
    assert.equal(rec2ListedEmpty.status, 200)
    assert.equal(rec2ListedEmpty.data.items.length, 0)

    const rec2Created = await request(`/api/v1/reclutador/candidatos/${diegoId}/interes`, {
      method: 'POST',
      token: rec2Token,
      body: { note: 'Solo visible para rec2' },
    })
    assert.equal(rec2Created.status, 201, JSON.stringify(rec2Created.data))
    assert.equal(rec2Created.data.email, diegoEmail)

    const rec2FichaDiego = await request(`/api/v1/reclutador/candidatos/${diegoId}`, {
      token: rec2Token,
    })
    assert.equal(rec2FichaDiego.data.email, diegoEmail)

    const rec1FichaDiego = await request(`/api/v1/reclutador/candidatos/${diegoId}`, {
      token: recToken,
    })
    assert.equal(rec1FichaDiego.data.email, undefined)

    const rec2FichaAna = await request(`/api/v1/reclutador/candidatos/${anaId}`, {
      token: rec2Token,
    })
    assert.equal(rec2FichaAna.data.email, undefined)

    const rec2Listed = await request('/api/v1/reclutador/intereses', { token: rec2Token })
    assert.equal(rec2Listed.data.items.length, 1)
    assert.equal(rec2Listed.data.items[0].id, rec2Created.data.id)
    assert.equal(rec2Listed.data.items[0].candidate.id, diegoId)
    assert.equal(rec2Listed.data.items[0].candidate.email, diegoEmail)

    const rec1After = await request('/api/v1/reclutador/intereses', { token: recToken })
    const rec1IdsAfter = rec1After.data.items.map((item) => item.id)
    assert.ok(!rec1IdsAfter.includes(rec2Created.data.id))
    assert.ok(!rec1After.data.items.some((item) => item.note === 'Solo visible para rec2'))

    const arrayBody = await request(`/api/v1/reclutador/candidatos/${anaId}/interes`, {
      method: 'POST',
      token: recToken,
      body: [],
    })
    assert.equal(arrayBody.status, 400)

    const noteType = await request(`/api/v1/reclutador/candidatos/${anaId}/interes`, {
      method: 'POST',
      token: recToken,
      body: { note: ['no es texto'] },
    })
    assert.equal(noteType.status, 400)

    const whitespace = await request(`/api/v1/reclutador/candidatos/${carlaId}/interes`, {
      method: 'POST',
      token: recToken,
      body: { note: '   ' },
    })
    assert.equal(whitespace.status, 201)
    const afterWhitespace = await request('/api/v1/reclutador/intereses', { token: recToken })
    const carlaItem = afterWhitespace.data.items.find((item) => item.candidate.id === carlaId)
    assert.ok(carlaItem)
    assert.equal(carlaItem.note, null)
  })
})
