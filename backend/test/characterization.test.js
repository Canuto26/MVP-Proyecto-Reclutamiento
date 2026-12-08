import 'dotenv/config'
import { once } from 'node:events'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

process.env.NODE_ENV = 'test'

const stamp = Date.now()
const password = 'Ruta!Nube#Solar9'
const adminEmail = `admin.${stamp}@apto.test`
const aspEmail = `admin-asp.${stamp}@apto.test`
const recEmail = `admin-rec.${stamp}@apto.test`
const secretName = `Nombre Secreto ${stamp}`
const secretCompany = `Empresa Secreta ${stamp}`
const secretUrl = `https://www.linkedin.com/in/secreto-${stamp}`
const secretFile = `hoja-secreta-${stamp}.pdf`
const secretNote = `nota secreta ${stamp}`
const zoneName = `Zona Caracterizacion ${stamp}`
const competencyName = `Competencia Caracterizacion ${stamp}`
const specialtyName = `Especialidad Caracterizacion ${stamp}`
const certificationName = `Certificacion Caracterizacion ${stamp}`
const experienceTitle = `Cargo Caracterizacion ${stamp}`
const demandedName = `Demanda Caracterizacion ${stamp}`
const secretIssuer = `Emisor Secreto ${stamp}`
const secretOrganization = `Organizacion Secreta ${stamp}`

let server
let baseUrl
let adminToken
let aspToken

function countOf(list, key) {
  return list.find((item) => item.key === key)?.count ?? 0
}

function named(list, name) {
  return list.find((item) => item.name === name)?.count ?? 0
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
  return { status: response.status, data: text ? JSON.parse(text) : null }
}

before(async () => {
  const hash = await bcrypt.hash(password, 10)
  await pool.query(
    `INSERT INTO users (email, password_hash, role, consent_accepted_at, email_confirmed)
     VALUES ($1, $2, 'administrador', NOW(), TRUE),
            ($3, $2, 'aspirante', NOW(), TRUE),
            ($4, $2, 'reclutador', NOW(), TRUE)`,
    [adminEmail, hash, aspEmail, recEmail],
  )

  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`

  const adminLogin = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: adminEmail, password },
  })
  assert.equal(adminLogin.status, 200)
  adminToken = adminLogin.data.token

  const aspLogin = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: aspEmail, password },
  })
  assert.equal(aspLogin.status, 200)
  aspToken = aspLogin.data.token
})

after(async () => {
  await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [
    [adminEmail, aspEmail, recEmail],
  ])
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('Caracterización del administrador', { concurrency: false }, () => {
  test('el registro público rechaza el rol administrador', async () => {
    const result = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: `admin-alta.${stamp}@apto.test`,
        password,
        role: 'administrador',
        consentAccepted: true,
      },
    })
    assert.equal(result.status, 400)
    assert.equal(result.data.error.details[0].field, 'role')
  })

  test('GET /admin/caracterizacion suma conteos y omite datos de persona', async () => {
    const beforeData = await request('/api/v1/admin/caracterizacion', { token: adminToken })
    assert.equal(beforeData.status, 200)
    const base = beforeData.data

    const aspUser = await pool.query('SELECT id FROM users WHERE email = $1', [aspEmail])
    const recUser = await pool.query('SELECT id FROM users WHERE email = $1', [recEmail])
    const profile = await pool.query(
      `INSERT INTO aspirant_profiles (
         user_id, full_name, academic_status, program, primary_specialty,
         availability_status, work_modality, linkedin_url, github_url, portfolio_url,
         completeness_pct, cv_file_name, cv_stored_name
       )
       VALUES ($1, $2, 'egresado', $3, $4, 'disponible', 'remoto', $5, $5, $5, 40, $6, $6)
       RETURNING id`,
      [aspUser.rows[0].id, secretName, base.program, specialtyName, secretUrl, secretFile],
    )
    const company = await pool.query(
      `INSERT INTO recruiter_profiles (user_id, contact_name, company_name, org_type, zone)
       VALUES ($1, $2, $3, 'startup', $4)
       RETURNING id`,
      [recUser.rows[0].id, secretName, secretCompany, zoneName],
    )
    await pool.query(
      `INSERT INTO aspirant_competencies (aspirant_profile_id, name, level)
       VALUES ($1, $2, 'basico')`,
      [profile.rows[0].id, competencyName],
    )
    await pool.query(
      `INSERT INTO kyc_verifications (aspirant_profile_id, status, source, resolved_at)
       VALUES ($1, 'verificado', 'interna', NOW())`,
      [profile.rows[0].id],
    )
    await pool.query(
      `INSERT INTO recruiter_interests (recruiter_profile_id, aspirant_profile_id, note)
       VALUES ($1, $2, $3)`,
      [company.rows[0].id, profile.rows[0].id, secretNote],
    )
    await pool.query(
      `INSERT INTO certifications (aspirant_profile_id, name, issuer, year_earned, evidence_url)
       VALUES ($1, $2, $3, 2024, $4)`,
      [profile.rows[0].id, certificationName, secretIssuer, secretUrl],
    )
    await pool.query(
      `INSERT INTO work_experiences (aspirant_profile_id, title, organization, start_date, description)
       VALUES ($1, $2, $3, '2024-01-01', $4)`,
      [profile.rows[0].id, experienceTitle, secretOrganization, secretNote],
    )
    const search = await pool.query(
      `INSERT INTO recruiter_searches (
         recruiter_profile_id, specialty, work_modality, availability_status,
         requires_experience, requires_certification
       )
       VALUES ($1, $2, 'remoto', 'disponible', FALSE, FALSE)
       RETURNING id`,
      [company.rows[0].id, specialtyName],
    )
    await pool.query(
      `INSERT INTO recruiter_search_competencies (search_id, name, level)
       VALUES ($1, $2, 'basico')`,
      [search.rows[0].id, demandedName],
    )

    const afterData = await request('/api/v1/admin/caracterizacion', { token: adminToken })
    assert.equal(afterData.status, 200)
    const data = afterData.data
    const text = JSON.stringify(data)

    assert.equal(data.aspirants.total, base.aspirants.total + 1)
    assert.equal(countOf(data.aspirants.academicStatus, 'egresado'), countOf(base.aspirants.academicStatus, 'egresado') + 1)
    assert.equal(countOf(data.aspirants.availability, 'disponible'), countOf(base.aspirants.availability, 'disponible') + 1)
    assert.equal(countOf(data.aspirants.modality, 'remoto'), countOf(base.aspirants.modality, 'remoto') + 1)
    assert.equal(named(data.aspirants.specialties, specialtyName), 1)
    assert.equal(data.aspirants.completeness.find((item) => item.pct === 40).count, base.aspirants.completeness.find((item) => item.pct === 40).count + 1)
    assert.equal(countOf(data.aspirants.kyc, 'verificado'), countOf(base.aspirants.kyc, 'verificado') + 1)
    assert.equal(data.aspirants.published.linkedin, base.aspirants.published.linkedin + 1)
    assert.equal(data.aspirants.published.github, base.aspirants.published.github + 1)
    assert.equal(data.aspirants.published.portfolio, base.aspirants.published.portfolio + 1)
    assert.equal(data.aspirants.published.cv, base.aspirants.published.cv + 1)
    assert.equal(named(data.aspirants.competencies, competencyName), 1)
    assert.equal(data.recruiters.total, base.recruiters.total + 1)
    assert.equal(countOf(data.recruiters.orgType, 'startup'), countOf(base.recruiters.orgType, 'startup') + 1)
    assert.equal(named(data.recruiters.zones, zoneName), 1)
    assert.equal(data.interests.total, base.interests.total + 1)
    assert.equal(data.trends, undefined)

    const secrets = [
      secretName,
      secretCompany,
      aspEmail,
      recEmail,
      adminEmail,
      secretUrl,
      secretFile,
      secretNote,
      secretIssuer,
      secretOrganization,
    ]
    for (const secret of secrets) {
      assert.equal(text.includes(secret), false, secret)
    }

    const egresados = await request('/api/v1/admin/caracterizacion?academicStatus=egresado', { token: adminToken })
    assert.equal(egresados.status, 200)
    assert.equal(egresados.data.academicStatus, 'egresado')
    assert.equal(egresados.data.aspirants.total, countOf(egresados.data.aspirants.academicStatus, 'egresado'))
    assert.equal(countOf(egresados.data.aspirants.academicStatus, 'estudiante'), 0)
    assert.equal(named(egresados.data.aspirants.specialties, specialtyName), 1)
    assert.equal(named(egresados.data.aspirants.competencies, competencyName), 1)
    assert.ok(egresados.data.interests.total >= 1)
    assert.ok(egresados.data.interests.total <= data.interests.total)
    assert.equal(named(egresados.data.trends.certifications, certificationName), 1)
    assert.equal(named(egresados.data.trends.experiences, experienceTitle), 1)
    assert.equal(named(egresados.data.trends.demandedCompetencies, demandedName), 1)
    assert.equal(Number.isInteger(egresados.data.trends.compatibilityAverage), true)
    assert.ok(egresados.data.trends.compatibilityAverage >= 0)
    assert.ok(egresados.data.trends.compatibilityAverage <= 100)

    const estudiantes = await request('/api/v1/admin/caracterizacion?academicStatus=estudiante', { token: adminToken })
    assert.equal(estudiantes.status, 200)
    assert.equal(named(estudiantes.data.aspirants.specialties, specialtyName), 0)
    assert.equal(named(estudiantes.data.aspirants.competencies, competencyName), 0)
    assert.equal(named(estudiantes.data.trends.certifications, certificationName), 0)
    assert.equal(named(estudiantes.data.trends.experiences, experienceTitle), 0)
    assert.equal(named(estudiantes.data.trends.demandedCompetencies, demandedName), 1)
    assert.equal(Number.isInteger(estudiantes.data.trends.compatibilityAverage), true)

    const invalid = await request('/api/v1/admin/caracterizacion?academicStatus=administrador', { token: adminToken })
    assert.equal(invalid.status, 400)

    const filteredText = JSON.stringify(egresados.data)
    for (const secret of secrets) {
      assert.equal(filteredText.includes(secret), false, secret)
    }
  })

  test('aspirante y anónimo no consultan la caracterización', async () => {
    const forbidden = await request('/api/v1/admin/caracterizacion', { token: aspToken })
    assert.equal(forbidden.status, 403)
    assert.equal(forbidden.data.error.code, 'FORBIDDEN_ROLE')

    const anonymous = await request('/api/v1/admin/caracterizacion')
    assert.equal(anonymous.status, 401)
  })
})
