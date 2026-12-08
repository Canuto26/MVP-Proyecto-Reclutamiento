import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'
import { extractCvText } from '../src/profile/cv.service.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const recEmail = `rec.reco.${stamp}@apto.test`
const anaEmail = `ana.reco.${stamp}@apto.test`
const brunoEmail = `bruno.reco.${stamp}@apto.test`
const elenaEmail = `elena.reco.${stamp}@apto.test`
const franEmail = `fran.reco.${stamp}@apto.test`
const giselaEmail = `gisela.reco.${stamp}@apto.test`
const createdEmails = [recEmail, anaEmail, brunoEmail, elenaEmail, franEmail, giselaEmail]

let server
let baseUrl
let recToken
let aspToken
let anaId
let brunoId
let elenaId
let franId
let giselaId

function tinyPdf(text) {
  const stream = `BT /F1 24 Tf 72 720 Td (${text}) Tj ET`
  const objects = [
    '1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n',
    '2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n',
    `3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n`,
    `4 0 obj<< /Length ${Buffer.byteLength(stream)} >>stream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n',
  ]
  let body = '%PDF-1.4\n'
  const offsets = [0]
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body))
    body += object
  }
  const xref = Buffer.byteLength(body)
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let index = 1; index < offsets.length; index += 1) {
    body += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`
  }
  body += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(body)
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

async function prepareAspirant(token, { headline, specialty, skills = [], experience = false, certification = false, verified = false, cvText = null } = {}) {
  const patched = await request('/api/v1/aspirante/perfil', {
    method: 'PATCH',
    token,
    body: {
      headline,
      primarySpecialty: specialty,
      availabilityStatus: 'disponible',
      workModality: 'remoto',
    },
  })
  assert.equal(patched.status, 200, JSON.stringify(patched.data))
  const profileId = patched.data.profile.id

  for (const skill of skills) {
    const created = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token,
      body: skill,
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
  }

  if (experience) {
    const created = await request('/api/v1/aspirante/experiencias', {
      method: 'POST',
      token,
      body: {
        title: 'Practicante de redes',
        organization: 'UCundinamarca',
        startDate: '2025-01-15',
        endDate: null,
        description: 'Soporte de laboratorio',
      },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
  }

  if (certification) {
    const created = await request('/api/v1/aspirante/certificaciones', {
      method: 'POST',
      token,
      body: { name: 'Fundamentos de redes', issuer: 'Cisco', yearEarned: 2025 },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
  }

  if (verified) {
    const inserted = await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source, resolved_at)
       VALUES ($1, 'verificado', 'github', NOW())`,
      [profileId],
    )
    assert.equal(inserted.rowCount, 1)
  } else {
    await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source)
       VALUES ($1, 'en_revision_interna', 'github')`,
      [profileId],
    )
  }

  if (cvText !== null) {
    await pool.query(`UPDATE aspirant_profiles SET cv_text = $2 WHERE id = $1`, [profileId, cvText])
  }

  return profileId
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
      reclutador: { contactName: 'Luis Recomienda', companyName: 'Nodo SAS', contactRole: 'Talento' },
    },
  })
  recToken = await confirmRegistration(rec)
  const described = await request('/api/v1/reclutador/perfil', {
    method: 'PATCH',
    token: recToken,
    body: { description: 'Buscamos React para el equipo' },
  })
  assert.equal(described.status, 200, JSON.stringify(described.data))
  const search = await request('/api/v1/reclutador/busqueda', {
    method: 'PUT',
    token: recToken,
    body: {
      specialty: 'Desarrollo web',
      workModality: 'remoto',
      availabilityStatus: 'disponible',
      requiresExperience: true,
      requiresCertification: true,
      competencies: [
        { name: 'React', level: 'intermedio' },
        { name: 'Node.js', level: 'basico' },
      ],
    },
  })
  assert.equal(search.status, 200, JSON.stringify(search.data))

  aspToken = await registerAspirant(anaEmail, 'Ana Recomienda Alta')
  anaId = await prepareAspirant(aspToken, {
    headline: 'Soporte de mesadeayuda cohorte recoorden',
    specialty: 'Desarrollo web',
    skills: [
      { name: 'React', level: 'intermedio' },
      { name: 'Node.js', level: 'basico' },
    ],
    experience: true,
    certification: true,
    verified: true,
    cvText: 'Experiencia con kubernetes en el laboratorio',
  })

  const brunoToken = await registerAspirant(brunoEmail, 'Bruno Recomienda Bajo')
  brunoId = await prepareAspirant(brunoToken, {
    headline: 'Estudiante cohorte recoorden brunodatos',
    specialty: 'Datos',
    verified: true,
  })

  const elenaToken = await registerAspirant(elenaEmail, 'Elena Recomienda Baja')
  elenaId = await prepareAspirant(elenaToken, {
    headline: 'Estudiante de soporte cohorte recoorden',
    specialty: 'Soporte',
    verified: true,
  })

  const franToken = await registerAspirant(franEmail, 'Fran Recomienda Baja')
  franId = await prepareAspirant(franToken, {
    headline: 'Estudiante de software cohorte recoorden',
    specialty: 'Software',
    verified: true,
  })

  const giselaToken = await registerAspirant(giselaEmail, 'Gisela Recomienda Revision')
  giselaId = await prepareAspirant(giselaToken, {
    headline: 'palabra pendienteunica en revision',
    specialty: 'Desarrollo web',
    skills: [
      { name: 'React', level: 'intermedio' },
      { name: 'Node.js', level: 'basico' },
    ],
    experience: true,
    certification: true,
    verified: false,
    cvText: 'kubernetes',
  })
})

after(async () => {
  if (createdEmails.length > 0) {
    await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails])
  }
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('recomendación del reclutador', { concurrency: false }, () => {
  test('extrae texto de un PDF simple', async () => {
    const text = await extractCvText(tinyPdf('kubernetes'))
    assert.match(text, /kubernetes/)
  })

  test('sin búsqueda responde 422 y el aspirante no puede pedirla', async () => {
    const email = `rec.sinreco.${stamp}@apto.test`
    createdEmails.push(email)
    const registered = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email,
        password,
        role: 'reclutador',
        consentAccepted: true,
        reclutador: { contactName: 'Nora Sin', companyName: 'Sin Busqueda SAS', contactRole: 'Talento' },
      },
    })
    const token = await confirmRegistration(registered)
    const missing = await request('/api/v1/reclutador/recomendaciones', { method: 'POST', token, body: {} })
    assert.equal(missing.status, 422)
    assert.equal(missing.data.error.code, 'SEARCH_REQUIRED')

    const forbidden = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: aspToken,
      body: {},
    })
    assert.equal(forbidden.status, 403)
  })

  test('ordena por el índice, excluye al no verificado y no devuelve el correo', async () => {
    const result = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'recoorden' },
    })
    assert.equal(result.status, 200, JSON.stringify(result.data))
    assert.equal(result.data.items.length, 3)
    assert.equal(result.data.items[0].id, anaId)
    assert.equal(result.data.items[0].compatibility.score, 100)
    assert.equal(result.data.items[1].id, brunoId)
    assert.equal(result.data.items[2].id, elenaId)
    assert.ok(result.data.items[0].compatibility.score >= result.data.items[1].compatibility.score)
    assert.ok(!result.data.items.some((item) => item.id === franId))
    assert.ok(!result.data.items.some((item) => item.id === giselaId))
    assert.equal(result.data.items[0].email, undefined)
    assert.equal(result.data.items[0].cvText, undefined)
    assert.equal(JSON.stringify(result.data).includes(anaEmail), false)
    assert.match(result.data.items[0].phrase, /100\/100/)
    assert.match(result.data.items[0].phrase.toLowerCase(), /react/)
    assert.match(result.data.items[0].phrase, /competencias/)
  })

  test('el texto agregado filtra por resumen, experiencia, certificación y hoja de vida', async () => {
    const byCv = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'kubernetes' },
    })
    assert.equal(byCv.status, 200, JSON.stringify(byCv.data))
    assert.deepEqual(byCv.data.items.map((item) => item.id), [anaId])
    assert.match(byCv.data.items[0].phrase, /hoja de vida/)

    const byHeadline = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'mesadeayuda' },
    })
    assert.deepEqual(byHeadline.data.items.map((item) => item.id), [anaId])
    assert.match(byHeadline.data.items[0].phrase, /resumen/)

    const byExperience = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'laboratorio' },
    })
    assert.deepEqual(byExperience.data.items.map((item) => item.id), [anaId])

    const byCertification = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'Cisco' },
    })
    assert.deepEqual(byCertification.data.items.map((item) => item.id), [anaId])

    const hidden = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'pendienteunica' },
    })
    assert.equal(hidden.status, 200)
    assert.deepEqual(hidden.data.items, [])
    assert.equal(hidden.data.reason, 'no_match')

    const phrase = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'Busco aspirantes con manejo de kubernetes' },
    })
    assert.equal(phrase.status, 200, JSON.stringify(phrase.data))
    assert.deepEqual(phrase.data.terms, ['kubernetes'])
    assert.deepEqual(phrase.data.items.map((item) => item.id), [anaId])

    const partial = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'kubernetes pendienteunica' },
    })
    assert.equal(partial.status, 200, JSON.stringify(partial.data))
    assert.deepEqual(partial.data.items.map((item) => item.id), [anaId])

    const byOverlap = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'brunodatos recoorden' },
    })
    assert.equal(byOverlap.status, 200, JSON.stringify(byOverlap.data))
    assert.deepEqual(byOverlap.data.items.map((item) => item.id), [brunoId, anaId, elenaId])
  })

  test('un texto demasiado largo responde 400', async () => {
    const result = await request('/api/v1/reclutador/recomendaciones', {
      method: 'POST',
      token: recToken,
      body: { query: 'a'.repeat(201) },
    })
    assert.equal(result.status, 400)
    assert.equal(result.data.error.code, 'VALIDATION_ERROR')
  })
})
