import express from 'express'
import cors from 'cors'
import { authRouter } from './auth/auth.routes.js'
import { characterizationRouter } from './characterization/characterization.routes.js'
import { dashboardRouter } from './dashboard/dashboard.routes.js'
import { kycRouter } from './kyc/kyc.routes.js'
import { profileRouter } from './profile/profile.routes.js'
import { pingDb } from './db.js'
import { sendError } from './http.js'

export function createApp() {
  const app = express()

  const corsOrigin = String(process.env.CORS_ORIGIN || '').replace(/\/$/, '')
  app.use(cors({ origin: corsOrigin || false }))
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
  app.use('/api/v1', kycRouter)
  app.use('/api/v1', profileRouter)
  app.use('/api/v1', dashboardRouter)
  app.use('/api/v1', characterizationRouter)

  app.use((req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'No se encontró el recurso.')
  })

  app.use((error, _req, res, _next) => {
    if (error.status === 400 || error.statusCode === 400 || error.type === 'entity.parse.failed') {
      return sendError(res, 400, 'VALIDATION_ERROR', 'El cuerpo de la petición no es JSON válido.')
    }
    console.error(error)
    sendError(res, 500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado.')
  })

  return app
}
