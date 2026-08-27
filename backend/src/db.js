import pg from 'pg'

const { Pool, types } = pg
types.setTypeParser(1082, (value) => value)

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export async function pingDb() {
  const result = await pool.query('SELECT 1 AS ok')
  return result.rows[0].ok === 1
}