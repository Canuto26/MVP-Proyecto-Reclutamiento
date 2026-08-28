import { Router } from 'express'
import { sendError } from '../http.js'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import { ProfileError, listCandidates } from './dashboard.service.js'

export const dashboardRouter = Router()

function handleDashboardError(error, res, next) {
  if (error instanceof ProfileError) {
    return sendError(res, error.status, error.code, error.message, error.details)
  }
  return next(error)
}

function reclutador(handler) {
  return [
    requireAuth,
    requireRole('reclutador'),
    async (req, res, next) => {
      try {
        await handler(req, res)
      } catch (error) {
        handleDashboardError(error, res, next)
      }
    },
  ]
}

dashboardRouter.get(
  '/reclutador/candidatos',
  ...reclutador(async (req, res) => {
    res.json(await listCandidates(req.query))
  }),
)
