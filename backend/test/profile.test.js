import 'dotenv/config'
import { once } from 'node:events'
import { unlink } from 'node:fs/promises'
import path from 'node:path'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'
import { MAX_COMPETENCIES } from '../src/profile/children.service.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'ClaveAuth15'
const aspEmail = `asp.prof.${stamp}@apto.test`
const asp2Email = `asp2.prof.${stamp}@apto.test`
const recEmail = `rec.prof.${stamp}@apto.test`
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

async function confirmRegistration(result) {
  assert.equal(result.status, 201, JSON.stringify(result.data))
  const confirmed = await request('/api/v1/auth/email/confirm', {
    method: 'POST',
    body: { email: result.data.email, code: result.data.confirmationCode },
  })
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data))
  return confirmed.data.token
}

async function uploadCv(token, bytes, name, type = 'application/pdf') {
  const form = new FormData()
  form.append('file', new Blob([bytes], { type }), name)
  const response = await fetch(`${baseUrl}/api/v1/aspirante/perfil/hoja-de-vida`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const text = await response.text()
  return { status: response.status, data: text ? JSON.parse(text) : null }
}

async function downloadFile(filePath, token) {
  const response = await fetch(`${baseUrl}${filePath}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return {
    status: response.status,
    type: response.headers.get('content-type'),
    body: Buffer.from(await response.arrayBuffer()),
  }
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
        fullName: 'Ana Prueba Perfil',
        academicStatus: 'estudiante',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  aspToken = await confirmRegistration(asp)

  const asp2 = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: asp2Email,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName: 'Bruno Prueba Perfil',
        academicStatus: 'egresado',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  asp2Token = await confirmRegistration(asp2)

  const rec = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: recEmail,
      password,
      role: 'reclutador',
      consentAccepted: true,
      reclutador: {
        contactName: 'Luis Prueba Perfil',
        companyName: 'Demo SAS',
        contactRole: 'Talento',
      },
    },
  })
  recToken = await confirmRegistration(rec)
})

after(async () => {
  if (createdEmails.length > 0) {
    const stored = await pool.query(
      `SELECT ap.cv_stored_name
       FROM aspirant_profiles ap
       JOIN users u ON u.id = ap.user_id
       WHERE u.email = ANY($1::text[]) AND ap.cv_stored_name IS NOT NULL`,
      [createdEmails],
    )
    for (const row of stored.rows) {
      await unlink(path.resolve('data/cv', path.basename(row.cv_stored_name))).catch(() => {})
    }
    await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails])
  }
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('API Perfiles', { concurrency: false }, () => {
  test('GET /aspirante/perfil vacío: 0%, flags, kyc no_solicitado y listas', async () => {
    const result = await request('/api/v1/aspirante/perfil', { token: aspToken })
    assert.equal(result.status, 200)
    assert.equal(result.data.completenessPct, 0)
    assert.equal(result.data.readyForKyc, false)
    assert.equal(result.data.tier, 'vacio')
    assert.equal(result.data.kycStatus, 'no_solicitado')
    assert.equal(result.data.flags.hasHeadline, false)
    assert.deepEqual(result.data.competencies, [])
    assert.deepEqual(result.data.experiences, [])
    assert.deepEqual(result.data.certifications, [])
    assert.equal(result.data.counts.competencies, 0)
  })

  test('GET /auth/me incluye completitud; ruta desconocida → 404 JSON', async () => {
    const me = await request('/api/v1/auth/me', { token: aspToken })
    assert.equal(me.status, 200)
    assert.equal(me.data.profileSummary.fullName, 'Ana Prueba Perfil')
    assert.equal(me.data.profileSummary.completenessPct, 0)
    assert.equal(me.data.profileSummary.kycStatus, 'no_solicitado')

    const missing = await request('/api/v1/no-existe')
    assert.equal(missing.status, 404)
    assert.equal(missing.data.error.code, 'NOT_FOUND')
  })

  test('PATCH aspirante: 60% con headline+especialidad+disponibilidad; vacío o URL mala → 400', async () => {
    const empty = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: aspToken,
      body: {},
    })
    assert.equal(empty.status, 400)

    const badUrl = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: aspToken,
      body: { githubUrl: 'github.com/ana' },
    })
    assert.equal(badUrl.status, 400)
    assert.equal(badUrl.data.error.code, 'VALIDATION_ERROR')

    const numericName = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: aspToken,
      body: { fullName: 'Ana 2' },
    })
    assert.equal(numericName.status, 400)
    assert.equal(numericName.data.error.details[0].field, 'fullName')
    assert.equal(numericName.data.error.details[0].message, 'El nombre de la persona no admite cifras.')

    const longName = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: aspToken,
      body: { fullName: 'A'.repeat(151) },
    })
    assert.equal(longName.status, 400)
    assert.equal(longName.data.error.details[0].field, 'fullName')
    assert.equal(longName.data.error.details[0].message, 'El nombre de la persona no puede superar 150 caracteres.')

    const patched = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: aspToken,
      body: {
        headline: 'Desarrolladora web',
        primarySpecialty: 'Desarrollo web',
        availabilityStatus: 'disponible',
        city: 'Ubaté',
        portfolioUrl: 'https://ejemplo.test/ana',
      },
    })
    assert.equal(patched.status, 200)
    assert.equal(patched.data.profile.portfolioUrl, 'https://ejemplo.test/ana')
    assert.equal(patched.data.completenessPct, 60)
    assert.equal(patched.data.readyForKyc, false)
    assert.equal(patched.data.flags.hasHeadline, true)
    assert.equal(patched.data.flags.hasSpecialty, true)
    assert.equal(patched.data.flags.hasAvailability, true)
  })

  test('roles: reclutador no accede a hijos; aspirante no a perfil empresa', async () => {
    const forbidden = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token: recToken,
      body: { name: 'React', level: 'intermedio' },
    })
    assert.equal(forbidden.status, 403)
    assert.equal(forbidden.data.error.code, 'FORBIDDEN_ROLE')

    const cross = await request('/api/v1/reclutador/perfil', { token: aspToken })
    assert.equal(cross.status, 403)
    assert.equal(cross.data.error.code, 'FORBIDDEN_ROLE')
  })

  test('competencias: 201, 80% básico, 409 duplicado, PATCH nivel', async () => {
    const created = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token: aspToken,
      body: { name: 'React', level: 'intermedio' },
    })
    assert.equal(created.status, 201)
    assert.equal(created.data.item.name, 'React')
    assert.equal(created.data.completenessPct, 80)
    assert.equal(created.data.tier, 'basico')
    assert.equal(created.data.readyForKyc, false)

    const dup = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token: aspToken,
      body: { name: 'react', level: 'basico' },
    })
    assert.equal(dup.status, 409)
    assert.equal(dup.data.error.code, 'COMPETENCY_EXISTS')

    const patched = await request(`/api/v1/aspirante/competencias/${created.data.item.id}`, {
      method: 'PATCH',
      token: aspToken,
      body: { level: 'avanzado' },
    })
    assert.equal(patched.status, 200)
    assert.equal(patched.data.item.level, 'avanzado')
  })

  test('experiencia vigente + certificación: 100% readyForKyc; fin < inicio → 400', async () => {
    const badDates = await request('/api/v1/aspirante/experiencias', {
      method: 'POST',
      token: aspToken,
      body: {
        title: 'Rol corto',
        organization: 'Demo',
        startDate: '2025-06-01',
        endDate: '2025-01-01',
      },
    })
    assert.equal(badDates.status, 400)

    const exp = await request('/api/v1/aspirante/experiencias', {
      method: 'POST',
      token: aspToken,
      body: {
        title: 'Practicante backend',
        organization: 'UCundinamarca',
        startDate: '2025-01-15',
        endDate: null,
        description: 'APIs internas',
      },
    })
    assert.equal(exp.status, 201)
    assert.equal(exp.data.item.startDate, '2025-01-15')
    assert.equal(exp.data.item.endDate, null)
    assert.equal(exp.data.completenessPct, 100)
    assert.equal(exp.data.readyForKyc, true)
    assert.equal(exp.data.tier, 'completo_minimo')

    const cert = await request('/api/v1/aspirante/certificaciones', {
      method: 'POST',
      token: aspToken,
      body: {
        name: 'AWS Cloud Practitioner',
        issuer: 'Amazon',
        yearEarned: 2024,
        evidenceUrl: 'https://example.com/badge',
      },
    })
    assert.equal(cert.status, 201)
    assert.equal(cert.data.item.yearEarned, 2024)

    const deletedExp = await request(`/api/v1/aspirante/experiencias/${exp.data.item.id}`, {
      method: 'DELETE',
      token: aspToken,
    })
    assert.equal(deletedExp.status, 204)
    assert.equal(deletedExp.data, null)

    const afterExp = await request('/api/v1/aspirante/perfil', { token: aspToken })
    assert.equal(afterExp.data.readyForKyc, true)
    assert.equal(afterExp.data.counts.experiences, 0)
    assert.equal(afterExp.data.counts.certifications, 1)

    const deletedCert = await request(`/api/v1/aspirante/certificaciones/${cert.data.item.id}`, {
      method: 'DELETE',
      token: aspToken,
    })
    assert.equal(deletedCert.status, 204)

    const emptyEvidence = await request('/api/v1/aspirante/perfil', { token: aspToken })
    assert.equal(emptyEvidence.data.readyForKyc, false)
    assert.equal(emptyEvidence.data.completenessPct, 80)
    assert.equal(emptyEvidence.data.tier, 'basico')
  })

  test('404 de hijas ajenas o UUID inválido; 422 al superar 15 competencias', async () => {
    const listed = await request('/api/v1/aspirante/competencias', { token: aspToken })
    assert.equal(listed.status, 200)
    const firstId = listed.data.items[0].id

    const foreign = await request(`/api/v1/aspirante/competencias/${firstId}`, {
      method: 'DELETE',
      token: asp2Token,
    })
    assert.equal(foreign.status, 404)
    assert.equal(foreign.data.error.code, 'NOT_FOUND')

    const missing = await request(`/api/v1/aspirante/experiencias/${missingUuid}`, {
      method: 'PATCH',
      token: aspToken,
      body: { title: 'No existe' },
    })
    assert.equal(missing.status, 404)

    const invalid = await request('/api/v1/aspirante/certificaciones/not-a-uuid', {
      method: 'DELETE',
      token: aspToken,
    })
    assert.equal(invalid.status, 404)

    for (let i = listed.data.items.length + 1; i <= MAX_COMPETENCIES; i += 1) {
      const extra = await request('/api/v1/aspirante/competencias', {
        method: 'POST',
        token: aspToken,
        body: { name: `Skill ${i}`, level: 'basico' },
      })
      assert.equal(extra.status, 201, `skill ${i}: ${JSON.stringify(extra.data)}`)
    }

    const over = await request('/api/v1/aspirante/competencias', {
      method: 'POST',
      token: aspToken,
      body: { name: 'Skill extra', level: 'basico' },
    })
    assert.equal(over.status, 422)
    assert.equal(over.data.error.code, 'COMPETENCY_LIMIT')
  })

  test('GET/PATCH reclutador: descripción máx. 280; PATCH válido 200', async () => {
    const tooLong = await request('/api/v1/reclutador/perfil', {
      method: 'PATCH',
      token: recToken,
      body: { description: 'x'.repeat(281) },
    })
    assert.equal(tooLong.status, 400)

    const numericContact = await request('/api/v1/reclutador/perfil', {
      method: 'PATCH',
      token: recToken,
      body: { contactName: 'Luis 2' },
    })
    assert.equal(numericContact.status, 400)
    assert.equal(numericContact.data.error.details[0].field, 'contactName')

    const patched = await request('/api/v1/reclutador/perfil', {
      method: 'PATCH',
      token: recToken,
      body: {
        zone: 'Ubaté',
        orgType: 'startup',
        companyName: 'Demo 2 SAS',
        description: 'Buscamos talento del programa.',
        websiteUrl: 'https://example.com',
      },
    })
    assert.equal(patched.status, 200)
    assert.equal(patched.data.profile.zone, 'Ubaté')
    assert.equal(patched.data.profile.orgType, 'startup')
    assert.equal(patched.data.profile.companyName, 'Demo 2 SAS')
    assert.equal(patched.data.profile.websiteUrl, 'https://example.com')
  })

  test('kycStatus se deriva de la última fila; sin filas sigue no_solicitado', async () => {
    const empty = await request('/api/v1/aspirante/perfil', { token: asp2Token })
    assert.equal(empty.data.kycStatus, 'no_solicitado')

    const profile = await pool.query(
      `SELECT ap.id
       FROM aspirant_profiles ap
       JOIN users u ON u.id = ap.user_id
       WHERE u.email = $1`,
      [asp2Email],
    )
    await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source)
       VALUES ($1, 'pendiente', 'interna')`,
      [profile.rows[0].id],
    )

    const pending = await request('/api/v1/aspirante/perfil', { token: asp2Token })
    assert.equal(pending.status, 200)
    assert.equal(pending.data.kycStatus, 'pendiente')

    const me = await request('/api/v1/auth/me', { token: asp2Token })
    assert.equal(me.data.profileSummary.kycStatus, 'pendiente')
  })

  test('hoja de vida: el aspirante adjunta el PDF y el reclutador lo baja tras el interés', async () => {
    const profile = await request('/api/v1/aspirante/perfil', { token: aspToken })
    const profileId = profile.data.profile.id
    assert.equal(profile.data.profile.cv, null)

    const missing = await downloadFile(`/api/v1/aspirante/perfil/hoja-de-vida`, aspToken)
    assert.equal(missing.status, 404)

    const notPdf = await uploadCv(aspToken, Buffer.from('esto no es un pdf'), 'notas.txt', 'text/plain')
    assert.equal(notPdf.status, 400)
    assert.equal(notPdf.data.error.code, 'VALIDATION_ERROR')

    const first = Buffer.from('%PDF-1.4\n% primero\ntrailer<<>>\n%%EOF')
    const uploaded = await uploadCv(aspToken, first, 'Ana Perez.pdf')
    assert.equal(uploaded.status, 201)
    assert.equal(uploaded.data.cv.fileName, 'Ana Perez.pdf')

    const saved = await request('/api/v1/aspirante/perfil', { token: aspToken })
    assert.equal(saved.data.profile.cv.fileName, 'Ana Perez.pdf')

    const own = await downloadFile('/api/v1/aspirante/perfil/hoja-de-vida', aspToken)
    assert.equal(own.status, 200)
    assert.equal(own.type, 'application/pdf')
    assert.equal(own.body.subarray(0, 5).toString(), '%PDF-')
    assert.match(own.body.toString(), /primero/)

    const hidden = await downloadFile(`/api/v1/reclutador/candidatos/${profileId}/hoja-de-vida`, recToken)
    assert.equal(hidden.status, 404)
    const beforeInterest = await request(`/api/v1/reclutador/candidatos/${profileId}`, { token: recToken })
    assert.equal(beforeInterest.status, 200)
    assert.equal(beforeInterest.data.cv, undefined)
    assert.equal(beforeInterest.data.email, undefined)

    const second = Buffer.from('%PDF-1.4\n% segundo\ntrailer<<>>\n%%EOF')
    const replaced = await uploadCv(aspToken, second, 'Ana Perez actualizada.pdf')
    assert.equal(replaced.status, 201)
    const ownAgain = await downloadFile('/api/v1/aspirante/perfil/hoja-de-vida', aspToken)
    assert.match(ownAgain.body.toString(), /segundo/)
    assert.doesNotMatch(ownAgain.body.toString(), /primero/)

    const interest = await request(`/api/v1/reclutador/candidatos/${profileId}/interes`, {
      method: 'POST',
      token: recToken,
      body: { note: 'Quiero ver la hoja de vida' },
    })
    assert.equal(interest.status, 201)

    const ficha = await request(`/api/v1/reclutador/candidatos/${profileId}`, { token: recToken })
    assert.equal(ficha.data.email, aspEmail)
    assert.equal(ficha.data.cv.fileName, 'Ana Perez actualizada.pdf')

    const shared = await downloadFile(`/api/v1/reclutador/candidatos/${profileId}/hoja-de-vida`, recToken)
    assert.equal(shared.status, 200)
    assert.match(shared.body.toString(), /segundo/)

    const recruiterUpload = await uploadCv(recToken, first, 'no.pdf')
    assert.equal(recruiterUpload.status, 403)
    const aspirantDownload = await downloadFile(`/api/v1/reclutador/candidatos/${profileId}/hoja-de-vida`, aspToken)
    assert.equal(aspirantDownload.status, 403)

    const oversized = await uploadCv(aspToken, Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(5 * 1024 * 1024)]), 'grande.pdf')
    assert.equal(oversized.status, 400)
  })
})
