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
const adminEmail = `grad.admin.${stamp}@apto.test`
const recentEmail = `grad.recent.${stamp}@apto.test`
const olderEmail = `grad.older.${stamp}@apto.test`
const studentEmail = `grad.student.${stamp}@apto.test`
const createdEmails = [adminEmail, recentEmail, olderEmail, studentEmail]

let server
let baseUrl
let adminToken
let recentToken
let studentToken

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

async function insertUser(email, role) {
  const hash = await bcrypt.hash(password, 10)
  await pool.query(
    `INSERT INTO users (email, password_hash, role, consent_accepted_at, email_confirmed)
     VALUES ($1, $2, $3, NOW(), TRUE)`,
    [email, hash, role],
  )
}

before(async () => {
  await insertUser(adminEmail, 'administrador')
  await insertUser(recentEmail, 'aspirante')
  await insertUser(olderEmail, 'aspirante')
  await insertUser(studentEmail, 'aspirante')

  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`

  const adminLogin = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: adminEmail, password },
  })
  assert.equal(adminLogin.status, 200, JSON.stringify(adminLogin.data))
  adminToken = adminLogin.data.token

  const recentLogin = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: recentEmail, password },
  })
  recentToken = recentLogin.data.token

  const studentLogin = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: studentEmail, password },
  })
  studentToken = studentLogin.data.token
})

after(async () => {
  await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails])
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

async function createProfile(email, fullName, academicStatus) {
  const user = await pool.query('SELECT id FROM users WHERE email = $1', [email])
  await pool.query(
    `INSERT INTO aspirant_profiles (user_id, full_name, academic_status, program)
     VALUES ($1, $2, $3, 'Ingeniería de Sistemas — Ubaté')`,
    [user.rows[0].id, fullName, academicStatus],
  )
}

describe('datos de egresado', { concurrency: false }, () => {
  test('el egresado guarda la caracterización y el estudiante no', async () => {
    await createProfile(recentEmail, 'Ana Rueda', 'egresado')
    await createProfile(studentEmail, 'Marta Pena', 'estudiante')
    await createProfile(olderEmail, 'Pedro Lama', 'egresado')

    const saved = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: recentToken,
      body: {
        graduationYear: 2024,
        employmentStatus: 'empleado_area',
        sector: 'software',
        technologies: [`Py${stamp}`, `Pg${stamp}`],
      },
    })
    assert.equal(saved.status, 200, JSON.stringify(saved.data))
    assert.equal(saved.data.profile.graduationYear, 2024)
    assert.equal(saved.data.profile.employmentStatus, 'empleado_area')
    assert.equal(saved.data.profile.sector, 'software')
    assert.deepEqual(saved.data.profile.technologies, [`Py${stamp}`, `Pg${stamp}`])

    const invalid = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: recentToken,
      body: { employmentStatus: 'mixto' },
    })
    assert.equal(invalid.status, 400)
    assert.equal(invalid.data.error.details[0].field, 'employmentStatus')

    const student = await request('/api/v1/aspirante/perfil', {
      method: 'PATCH',
      token: studentToken,
      body: {
        headline: 'Estudiante de sistemas',
        graduationYear: 2020,
        technologies: ['Python'],
      },
    })
    assert.equal(student.status, 200, JSON.stringify(student.data))
    assert.equal(student.data.profile.graduationYear, null)
    assert.deepEqual(student.data.profile.technologies, [])
  })

  test('el panel separa altas del mes y la última actualización del perfil', async () => {
    const olderUser = await pool.query('SELECT id FROM users WHERE email = $1', [olderEmail])
    await pool.query(
      `UPDATE users SET created_at = NOW() - interval '2 months' WHERE id = $1`,
      [olderUser.rows[0].id],
    )
    await pool.query(
      `UPDATE aspirant_profiles
       SET graduation_year = 2020,
           employment_status = 'buscando',
           sector = 'datos',
           technologies = ARRAY[$2],
           updated_at = NOW() - interval '2 months'
       WHERE user_id = $1`,
      [olderUser.rows[0].id, `Git${stamp}`],
    )

    const egresados = await request('/api/v1/admin/caracterizacion?academicStatus=egresado', {
      token: adminToken,
    })
    assert.equal(egresados.status, 200, JSON.stringify(egresados.data))
    const graduates = egresados.data.graduates
    assert.ok(graduates.registrations.month >= 1)
    assert.ok(graduates.registrations.history.length >= 2)

    const monthTech = graduates.characterization.month.technologies.map((item) => item.name)
    const historyTech = graduates.characterization.history.technologies.map((item) => item.name)
    assert.ok(monthTech.includes(`Py${stamp}`))
    assert.equal(monthTech.includes(`Git${stamp}`), false)
    assert.ok(historyTech.includes(`Py${stamp}`))
    assert.ok(historyTech.includes(`Git${stamp}`))

    const monthEmployment = graduates.characterization.month.employment.find(
      (item) => item.key === 'empleado_area',
    )
    assert.ok(monthEmployment.count >= 1)

    const text = JSON.stringify(egresados.data)
    for (const secret of [recentEmail, olderEmail, 'Ana Rueda', 'Pedro Lama']) {
      assert.equal(text.includes(secret), false, secret)
    }

    const estudiantes = await request('/api/v1/admin/caracterizacion?academicStatus=estudiante', {
      token: adminToken,
    })
    assert.equal(estudiantes.status, 200)
    assert.equal(estudiantes.data.graduates, undefined)

    const general = await request('/api/v1/admin/caracterizacion', { token: adminToken })
    assert.equal(general.data.graduates, undefined)
  })
})
