import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../src/db.js'

const sqlPath = join(dirname(fileURLToPath(import.meta.url)), '001_auth.sql')
const sql = readFileSync(sqlPath, 'utf8')

try {
  await pool.query(sql)
  console.log('Tablas Auth aplicadas (001_auth.sql).')
} catch (error) {
  console.error('No se pudo aplicar el esquema Auth:', error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
