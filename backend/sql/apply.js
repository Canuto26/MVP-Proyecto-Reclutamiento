import 'dotenv/config'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../src/db.js'

const sqlDir = dirname(fileURLToPath(import.meta.url))
const files = readdirSync(sqlDir)
  .filter((name) => name.endsWith('.sql'))
  .sort()

try {
  for (const name of files) {
    const sql = readFileSync(join(sqlDir, name), 'utf8')
    await pool.query(sql)
    console.log(`Aplicado ${name}`)
  }
} catch (error) {
    console.error('No se pudo aplicar el esquema SQL:', error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
