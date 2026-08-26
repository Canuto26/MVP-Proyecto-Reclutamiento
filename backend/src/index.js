import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { authRouter } from './auth/auth.routes.js'
import { gatedRouter } from './auth/gated.routes.js'
import { pingDb } from './db.js'
import { sendError } from './http.js'

const app = express()
const port = process.env.PORT || 3001

if (!process.env.JWT_SECRET) {
  console.warn('JWT_SECRET no está definido. Configúralo en backend/.env')
}

app.use(cors({ origin: process.env.CORS_ORIGIN }))
app.use(express.json())

app.get('/api/v1/health', async (_req, res) => {
  try {
    const db = await pingDb()
    res.json({
      status: 'ok',
      db: db ? 'up' : 'down',
    })
  } catch {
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

app.use('/api/v1/auth', authRouter)
app.use('/api/v1', gatedRouter)

app.use((error, _req, res, _next) => {
  if (error.status === 400 || error.statusCode === 400 || error.type === 'entity.parse.failed') {
    return sendError(res, 400, 'VALIDATION_ERROR', 'El cuerpo de la petición no es JSON válido.')
  }
  console.error(error)
  sendError(res, 500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado.')
})

app.listen(port, () => {
  console.log(`API lista en http://localhost:${port}`)
})
