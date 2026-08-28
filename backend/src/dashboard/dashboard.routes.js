import { Router } from 'express'
import { sendError } from '../http.js'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import {
  ProfileError,
  getCandidate,
  listCandidates,
  listInterests,
  registerInterest,
} from './dashboard.service.js'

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

dashboardRouter.get(
  '/reclutador/intereses',
  ...reclutador(async (req, res) => {
    res.json(await listInterests(req.user))
  }),
)

dashboardRouter.get(
  '/reclutador/candidatos/:profileId',
  ...reclutador(async (req, res) => {
    res.json(await getCandidate(req.user, req.params.profileId))
  }),
)

dashboardRouter.post(
  '/reclutador/candidatos/:profileId/interes',
  ...reclutador(async (req, res) => {
    res.status(201).json(await registerInterest(req.user, req.params.profileId, req.body))
  }),
)
