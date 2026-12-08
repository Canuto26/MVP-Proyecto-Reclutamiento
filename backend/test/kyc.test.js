import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const aspEmail = `asp.kyc.${stamp}@apto.test`
const asp2Email = `asp2.kyc.${stamp}@apto.test`
const asp3Email = `asp3.kyc.${stamp}@apto.test`
const asp4Email = `asp4.kyc.${stamp}@apto.test`
const asp5Email = `asp5.kyc.${stamp}@apto.test`
const recEmail = `rec.kyc.${stamp}@apto.test`
const createdEmails = [aspEmail, asp2Email, asp3Email, asp4Email, asp5Email, recEmail]
const missingUuid = '00000000-0000-4000-8000-000000000000'

let server
let baseUrl
let aspToken
let asp2Token
let asp3Token
let asp4Token
let asp5Token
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
  aspToken = await confirmRegistration(asp)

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
  asp2Token = await confirmRegistration(asp2)

  const asp3 = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: asp3Email,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName: 'Carla Prueba KYC',
        academicStatus: 'estudiante',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  asp3Token = await confirmRegistration(asp3)

  const asp4 = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: asp4Email,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName: 'Diego Prueba KYC',
        academicStatus: 'egresado',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  asp4Token = await confirmRegistration(asp4)

  const asp5 = await request('/api/v1/auth/register', {
    method: 'POST',
    body: {
      email: asp5Email,
      password,
      role: 'aspirante',
      consentAccepted: true,
      aspirante: {
        fullName: 'Elena Prueba KYC',
        academicStatus: 'estudiante',
        program: 'Ingeniería de Sistemas — Ubaté',
      },
    },
  })
  asp5Token = await confirmRegistration(asp5)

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
  recToken = await confirmRegistration(rec)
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

    const noAuthGet = await request('/api/v1/aspirante/kyc')
    assert.equal(noAuthGet.status, 401)
  })

  test('GET /kyc sin solicitudes → verification null y no_solicitado', async () => {
    const result = await request('/api/v1/aspirante/kyc', { token: aspToken })
    assert.equal(result.status, 200)
    assert.equal(result.data.verification, null)
    assert.equal(result.data.kycStatus, 'no_solicitado')
  })

  test('POST listo: 201 en revisión, GET propio, duplicado 409, fallback 422', async () => {
    await makeReadyForKyc(aspToken)

    const badUrl = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: aspToken,
      body: { githubUrl: 'github.com/ana' },
    })
    assert.equal(badUrl.status, 400)
    assert.equal(badUrl.data.error.code, 'VALIDATION_ERROR')

    const badSources = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: aspToken,
      body: { sources: ['twitter'] },
    })
    assert.equal(badSources.status, 400)
    assert.equal(badSources.data.error.code, 'VALIDATION_ERROR')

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
    assert.equal(created.data.verification.status, 'en_revision_interna')
    assert.equal(created.data.verification.source, 'mixta')
    assert.equal(created.data.verification.rejectionReason, null)
    assert.equal(created.data.verification.resolvedAt, null)
    assert.equal(created.data.verification.resultPayload, undefined)
    assert.equal(created.data.verification.consultation.linkedin, 'ok')
    assert.equal(created.data.verification.consultation.github, 'ok')
    assert.equal(created.data.verification.consultation.fallbackSuggested, false)
    assert.ok(created.data.verification.checks.every((item) => item.passed))
    assert.ok(created.data.verification.id)

    const listed = await request('/api/v1/aspirante/kyc', { token: aspToken })
    assert.equal(listed.status, 200)
    assert.equal(listed.data.kycStatus, 'en_revision_interna')
    assert.equal(listed.data.verification.id, created.data.verification.id)
    assert.equal(listed.data.verification.resultPayload, undefined)

    const byId = await request(`/api/v1/aspirante/kyc/${created.data.verification.id}`, {
      token: aspToken,
    })
    assert.equal(byId.status, 200)
    assert.equal(byId.data.verification.id, created.data.verification.id)

    const profile = await request('/api/v1/aspirante/perfil', { token: aspToken })
    assert.equal(profile.data.kycStatus, 'en_revision_interna')
    assert.equal(profile.data.profile.linkedinUrl, 'https://linkedin.com/in/ana-kyc')

    const me = await request('/api/v1/auth/me', { token: aspToken })
    assert.equal(me.status, 200)
    assert.equal(me.data.profileSummary.kycStatus, 'en_revision_interna')

    const again = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: aspToken,
      body: {},
    })
    assert.equal(again.status, 409)
    assert.equal(again.data.error.code, 'KYC_ALREADY_PENDING')

    const fallback = await request(
      `/api/v1/aspirante/kyc/${created.data.verification.id}/fallback`,
      { method: 'POST', token: aspToken },
    )
    assert.equal(fallback.status, 422)
    assert.equal(fallback.data.error.code, 'KYC_NOT_FALLBACK_ELIGIBLE')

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

  test('preferInternal con evidencias → en revisión por vía interna', async () => {
    await makeReadyForKyc(asp2Token)
    const created = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: asp2Token,
      body: { preferInternal: true },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
    assert.equal(created.data.verification.status, 'en_revision_interna')
    assert.equal(created.data.verification.source, 'interna')
    assert.equal(created.data.verification.consultation.linkedin, 'skipped')
    assert.equal(created.data.verification.consultation.github, 'skipped')
    assert.equal(created.data.verification.resolvedAt, null)

    const withHistory = await request('/api/v1/aspirante/kyc?history=true', { token: asp2Token })
    assert.equal(withHistory.status, 200)
    assert.equal(withHistory.data.history.length, 1)
    assert.equal(withHistory.data.kycStatus, 'en_revision_interna')
  })

  test('stubs caídos degradan a interna y dejan el caso en revisión', async () => {
    await makeReadyForKyc(asp3Token)

    const failed = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: asp3Token,
      body: {
        sources: ['linkedin', 'github'],
        linkedinUrl: 'https://linkedin.com/in/stub-fail-carla',
        githubUrl: 'https://github.com/stub-unavailable',
      },
    })
    assert.equal(failed.status, 201, JSON.stringify(failed.data))
    assert.equal(failed.data.verification.status, 'en_revision_interna')
    assert.equal(failed.data.verification.source, 'interna')
    assert.equal(failed.data.verification.consultation.externalUnavailable, true)
    assert.equal(failed.data.verification.consultation.fallbackSuggested, true)
    assert.equal(failed.data.verification.resultPayload, undefined)
  })

  test('GitHub fuera de github.com pide corrección; el reintento actualiza la misma solicitud', async () => {
    await makeReadyForKyc(asp4Token)

    const rejected = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: asp4Token,
      body: {
        sources: ['github'],
        githubUrl: 'https://example.com/diego',
      },
    })
    assert.equal(rejected.status, 201, JSON.stringify(rejected.data))
    assert.equal(rejected.data.verification.status, 'requiere_correccion')
    assert.equal(rejected.data.verification.source, 'github')
    assert.match(rejected.data.verification.rejectionReason, /github\.com/)
    assert.equal(rejected.data.verification.resolvedAt, null)
    assert.equal(rejected.data.verification.resultPayload, undefined)
    assert.ok(rejected.data.verification.checks.some((item) => item.code === 'github_host' && !item.passed))

    const profile = await request('/api/v1/aspirante/perfil', { token: asp4Token })
    assert.equal(profile.data.kycStatus, 'requiere_correccion')

    const retry = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: asp4Token,
      body: {
        sources: ['github'],
        githubUrl: 'https://github.com/diego-kyc',
      },
    })
    assert.equal(retry.status, 201, JSON.stringify(retry.data))
    assert.equal(retry.data.verification.status, 'en_revision_interna')
    assert.equal(retry.data.verification.source, 'github')
    assert.equal(retry.data.verification.id, rejected.data.verification.id)

    const history = await request('/api/v1/aspirante/kyc?history=true', { token: asp4Token })
    assert.equal(history.status, 200)
    assert.equal(history.data.kycStatus, 'en_revision_interna')
    assert.equal(history.data.history.length, 1)
  })

  test('solicitud abierta heredada: 409 KYC_ALREADY_PENDING; el respaldo interno deja el caso en revisión', async () => {
    await makeReadyForKyc(asp5Token)
    const profile = await request('/api/v1/aspirante/perfil', { token: asp5Token })
    assert.equal(profile.status, 200)

    const inserted = await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source)
       VALUES ($1, 'pendiente', 'mixta')
       RETURNING id`,
      [profile.data.profile.id],
    )
    const openId = inserted.rows[0].id

    const listed = await request('/api/v1/aspirante/kyc', { token: asp5Token })
    assert.equal(listed.status, 200)
    assert.equal(listed.data.kycStatus, 'pendiente')
    assert.equal(listed.data.verification.resultPayload, undefined)

    const blocked = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token: asp5Token,
      body: { preferInternal: true },
    })
    assert.equal(blocked.status, 409)
    assert.equal(blocked.data.error.code, 'KYC_ALREADY_PENDING')

    const fallback = await request(`/api/v1/aspirante/kyc/${openId}/fallback`, {
      method: 'POST',
      token: asp5Token,
    })
    assert.equal(fallback.status, 200, JSON.stringify(fallback.data))
    assert.equal(fallback.data.verification.status, 'en_revision_interna')
    assert.equal(fallback.data.verification.source, 'interna')
    assert.equal(fallback.data.verification.resolvedAt, null)
    assert.equal(fallback.data.verification.resultPayload, undefined)

    const after = await request('/api/v1/aspirante/perfil', { token: asp5Token })
    assert.equal(after.data.kycStatus, 'en_revision_interna')
  })

  test('solo LinkedIn con stub OK → en revisión, fuente linkedin', async () => {
    const email = `asp.li.${stamp}@apto.test`
    createdEmails.push(email)
    const registered = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email,
        password,
        role: 'aspirante',
        consentAccepted: true,
        aspirante: {
          fullName: 'Laura LinkedIn KYC',
          academicStatus: 'estudiante',
          program: 'Ingeniería de Sistemas — Ubaté',
        },
      },
    })
    const token = await confirmRegistration(registered)
    await makeReadyForKyc(token)

    const created = await request('/api/v1/aspirante/kyc/solicitar', {
      method: 'POST',
      token,
      body: {
        sources: ['linkedin'],
        linkedinUrl: 'https://linkedin.com/in/laura-kyc',
      },
    })
    assert.equal(created.status, 201, JSON.stringify(created.data))
    assert.equal(created.data.verification.status, 'en_revision_interna')
    assert.equal(created.data.verification.source, 'linkedin')
    assert.equal(created.data.verification.consultation.linkedin, 'ok')
    assert.equal(created.data.verification.consultation.github, 'not_requested')
  })

  test('guardar un apartado vuelve a solicitar la verificación', async () => {
    const email = `asp.reopen.${stamp}@apto.test`
    createdEmails.push(email)
    const registered = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email,
        password,
        role: 'aspirante',
        consentAccepted: true,
        aspirante: {
          fullName: 'Nora Reapertura',
          academicStatus: 'estudiante',
          program: 'Ingeniería de Sistemas — Ubaté',
        },
      },
    })
    const token = await confirmRegistration(registered)
    await makeReadyForKyc(token)

    const before = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token,
      body: { headline: 'Perfil todavía sin solicitud' },
    })
    assert.equal(before.status, 200, JSON.stringify(before.data))
    assert.equal(before.data.kycStatus, 'no_solicitado')

    const profileId = before.data.profile.id
    await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source, resolved_at)
       VALUES ($1, 'verificado', 'interna', NOW())`,
      [profileId],
    )

    const edited = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token,
      body: { headline: 'Perfil corregido después de verificado' },
    })
    assert.equal(edited.status, 200, JSON.stringify(edited.data))
    assert.equal(edited.data.kycStatus, 'en_revision_interna')

    const history = await request('/api/v1/aspirante/kyc?history=true', { token })
    assert.equal(history.data.kycStatus, 'en_revision_interna')
    assert.equal(history.data.history.length, 2)
    const openId = history.data.verification.id
    assert.notEqual(openId, history.data.history[1].id)

    const experienceId = edited.data.experiences[0].id
    const experience = await request(`/api/v1/aspirante/experiencias/${experienceId}`, {
      method: 'PATCH',
      token,
      body: { description: 'Se actualizó la descripción de la práctica.' },
    })
    assert.equal(experience.status, 200, JSON.stringify(experience.data))
    assert.equal(experience.data.kycStatus, 'en_revision_interna')

    const certification = await request('/api/v1/aspirante/certificaciones', {
      method: 'POST',
      token,
      body: { name: 'Redes', issuer: 'Cisco', yearEarned: 2024 },
    })
    assert.equal(certification.status, 201, JSON.stringify(certification.data))
    assert.equal(certification.data.kycStatus, 'en_revision_interna')

    const stillOpen = await request('/api/v1/aspirante/kyc', { token })
    assert.equal(stillOpen.data.verification.id, openId)
    assert.equal(stillOpen.data.verification.status, 'en_revision_interna')
    assert.equal(stillOpen.data.verification.resolvedAt, null)
  })
})
