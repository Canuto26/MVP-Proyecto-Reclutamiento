import pg from 'pg'

const { Pool, types } = pg
types.setTypeParser(1082, (value) => value)

const useSsl =
  process.env.NODE_ENV === 'production' ||
  /sslmode=require/i.test(String(process.env.DATABASE_URL || ''))

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
})

export async function pingDb() {
  const result = await pool.query('SELECT 1 AS ok')
  return result.rows[0].ok === 1
}
