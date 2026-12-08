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
const email = `mod.${stamp}@apto.test`

let server
let baseUrl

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
     VALUES ($1, $2, 'moderador', NOW(), TRUE)`,
    [email, hash],
  )
  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await pool.query('DELETE FROM users WHERE email = $1', [email])
  if (server) await new Promise((resolve) => server.close(resolve))
  await pool.end()
})

describe('acceso del moderador', { concurrency: false }, () => {
  test('el registro público rechaza el rol moderador', async () => {
    const result = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: `mod-alta.${stamp}@apto.test`,
        password,
        role: 'moderador',
        consentAccepted: true,
      },
    })
    assert.equal(result.status, 400)
    assert.equal(result.data.error.details[0].field, 'role')
  })

  test('el moderador inicia sesión y no consulta la caracterización', async () => {
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    assert.equal(login.status, 200, JSON.stringify(login.data))
    assert.equal(login.data.user.role, 'moderador')

    const me = await request('/api/v1/auth/me', { token: login.data.token })
    assert.equal(me.status, 200)
    assert.equal(me.data.user.role, 'moderador')
    assert.equal(me.data.profileSummary, null)

    const report = await request('/api/v1/admin/caracterizacion', { token: login.data.token })
    assert.equal(report.status, 403)
  })
})
