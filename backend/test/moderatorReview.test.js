import 'dotenv/config'
import { once } from 'node:events'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const modEmail = `mod.rev.${stamp}@apto.test`
const aspEmail = `asp.rev.${stamp}@apto.test`
const cvDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/cv')

let server
let baseUrl
let modToken
let aspToken
let profileId

async function request(pathName, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  return { status: response.status, data: text ? JSON.parse(text) : null, raw: response }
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

before(async () => {
  const hash = await bcrypt.hash(password, 10)
  await pool.query(
    `INSERT INTO users (email, password_hash, role, consent_accepted_at, email_confirmed)
     VALUES ($1, $2, 'moderador', NOW(), TRUE)`,
    [modEmail, hash],
  )
  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`

  const login = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: modEmail, password },
  })
  assert.equal(login.status, 200, JSON.stringify(login.data))
  modToken = login.data.token

  const registered = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: aspEmail,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName: 'Elena Revisión',
        academicStatus: 'estudiante',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  aspToken = await confirmRegistration(registered)
})

after(async () => {
  if (profileId) await unlink(path.join(cvDir, `${profileId}.pdf`)).catch(() => {})
  await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [[modEmail, aspEmail]])
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('revisión del moderador', { concurrency: false }, () => {
  test('la forma válida entra a la cola y solo el moderador puede verificar', async () => {
    const patched = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: aspToken,
      body: {
        headline: 'Desarrolla interfaces claras',
        primarySpecialty: 'Desarrollo web',
        availabilityStatus: 'disponible',
        portfolioUrl: 'https://elena.ejemplo.test',
      },
    })
    assert.equal(patched.status, 200, JSON.stringify(patched.data))
    profileId = patched.data.profile.id

    const skill = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token: aspToken,
      body: { name: 'React', level: 'intermedio' },
    })
    assert.equal(skill.status, 201)

    const exp = await request('/api/v1/aspirante/experiencias', {
      method: 'POST',
      token: aspToken,
      body: {
        title: 'Practicante',
        organization: 'UCundinamarca',
        startDate: '2025-01-15',
        endDate: null,
        description: 'Apoyó el sitio del programa.',
      },
    })
    assert.equal(exp.status, 201)

    const created = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: aspToken,
      body: {
        sources: ['linkedin', 'github'],
        linkedinUrl: 'https://www.linkedin.com/in/elena-revision',
        githubUrl: 'https://github.com/elena-revision',
      },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
    assert.equal(created.data.verification.status, 'en_revision_interna')
    const caseId = created.data.verification.id

    await mkdir(cvDir, { recursive: true })
    await writeFile(path.join(cvDir, `${profileId}.pdf`), Buffer.from('%PDF-1.4 revision'))
    await pool.query(
      `UPDATE aspirant_profiles
       SET cv_file_name = 'elena.pdf', cv_stored_name = $2, cv_size_bytes = 18
       WHERE id = $1`,
      [profileId, `${profileId}.pdf`],
    )

    const forbidden = await request('/api/v1/moderador/revisiones', { token: aspToken })
    assert.equal(forbidden.status, 403)

    const queue = await request('/api/v1/moderador/revisiones', { token: modToken })
    assert.equal(queue.status, 200)
    assert.ok(queue.data.items.some((item) => item.id === caseId && item.fullName === 'Elena Revisión'))

    const detail = await request(`/api/v1/moderador/revisiones/${caseId}`, { token: modToken })
    assert.equal(detail.status, 200)
    assert.equal(detail.data.review.profile.headline, 'Desarrolla interfaces claras')
    assert.equal(detail.data.review.profile.githubUrl, 'https://github.com/elena-revision')
    assert.equal(detail.data.review.experiences[0].description, 'Apoyó el sitio del programa.')
    assert.equal(detail.data.review.profile.cv.fileName, 'elena.pdf')

    const pdf = await fetch(`${baseUrl}/api/v1/moderador/revisiones/${caseId}/hoja-de-vida`, {
      headers: { Authorization: `Bearer ${modToken}` },
    })
    assert.equal(pdf.status, 200)
    assert.match(pdf.headers.get('content-type'), /pdf/)
    assert.match(pdf.headers.get('content-disposition'), /inline/)
    assert.ok((await pdf.text()).startsWith('%PDF-'))

    const missingNote = await request(`/api/v1/moderador/revisiones/${caseId}/decision`, {
      method: 'POST',
      token: modToken,
      body: { status: 'rechazado', note: '   ' },
    })
    assert.equal(missingNote.status, 400)
    assert.equal(missingNote.data.error.details[0].field, 'note')

    const approved = await request(`/api/v1/moderador/revisiones/${caseId}/decision`, {
      method: 'POST',
      token: modToken,
      body: { status: 'verificado', note: '' },
    })
    assert.equal(approved.status, 200, JSON.stringify(approved.data))
    assert.equal(approved.data.review.status, 'verificado')

    const gone = await request(`/api/v1/moderador/revisiones/${caseId}`, { token: modToken })
    assert.equal(gone.status, 404)

    const own = await request('/api/v1/aspirante/kyc', { token: aspToken })
    assert.equal(own.data.kycStatus, 'verificado')
    assert.ok(own.data.verification.resolvedAt)

    const closed = await pool.query(
      `SELECT reviewer_user_id, reviewed_at FROM kyc_verifications WHERE id = $1`,
      [caseId],
    )
    assert.ok(closed.rows[0].reviewer_user_id)
    assert.ok(closed.rows[0].reviewed_at)
  })

  test('un enlace fuera de GitHub no entra a la cola y la corrección reutiliza la solicitud', async () => {
    const email = `asp.corr.${stamp}@apto.test`
    const registered = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email,
        password,
        role: 'aspirante',
        consentAccepted: true,
        aspirante: {
          fullName: 'Nico Corrección',
          academicStatus: 'estudiante',
          program: 'Ingeniería de Sistemas — Ubaté',
        },
      },
    })
    const token = await confirmRegistration(registered)
    const patched = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token,
      body: {
        headline: 'Administra redes',
        primarySpecialty: 'Redes',
        availabilityStatus: 'abierto',
      },
    })
    assert.equal(patched.status, 200)
    const skill = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token,
      body: { name: 'Linux', level: 'basico' },
    })
    assert.equal(skill.status, 201)
    const cert = await request('/api/v1/aspirante/certificaciones', {
      method: 'POST',
      token,
      body: { name: 'CCNA', issuer: 'Cisco', yearEarned: 2023 },
    })
    assert.equal(cert.status, 201)

    const created = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token,
      body: { sources: ['github'], githubUrl: 'https://example.com/nico' },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
    assert.equal(created.data.verification.status, 'requiere_correccion')

    const queue = await request('/api/v1/moderador/revisiones', { token: modToken })
    assert.equal(queue.data.items.some((item) => item.id === created.data.verification.id), false)

    const retry = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token,
      body: { sources: ['github'], githubUrl: 'https://github.com/nico-correccion' },
    })
    assert.equal(retry.status, 201)
    assert.equal(retry.data.verification.id, created.data.verification.id)
    assert.equal(retry.data.verification.status, 'en_revision_interna')

    const corrected = await request(`/api/v1/moderador/revisiones/${retry.data.verification.id}/decision`, {
      method: 'POST',
      token: modToken,
      body: { status: 'requiere_correccion', note: 'Amplía la descripción de la certificación.' },
    })
    assert.equal(corrected.status, 200)

    const own = await request('/api/v1/aspirante/kyc', { token })
    assert.equal(own.data.kycStatus, 'requiere_correccion')
    assert.match(own.data.verification.rejectionReason, /certificación/)
    assert.equal(own.data.verification.resolvedAt, null)

    await pool.query('DELETE FROM users WHERE email = $1', [email])
  })
})
