import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { pingDb } from './db.js'

const app = express()
const port = process.env.PORT || 3001

app.use(cors({ origin: process.env.CORS_ORIGIN }))
app.use(express.json())

app.get('/api/v1/health', async (_req, res) => {
  try {
    const db = await pingDb()
    res.json({
      status: 'ok',
      db: db ? 'up' : 'down',
    })
  } catch (error) {
    res.status(503).json({
      status: 'error',
      db: 'down',
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'No se pudo conectar a PostgreSQL',
      },
    })
  }
})

app.listen(port, () => {
  console.log(`API lista en http://localhost:${port}`)
})