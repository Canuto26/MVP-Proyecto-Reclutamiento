import { Router } from 'express'
import { sendError } from '../http.js'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import {
  ProfileError,
  getCandidate,
  listCandidates,
  listAspirantInterests,
  listInterests,
  registerInterest,
  cancelInterest,
} from './dashboard.service.js'
import { getSearch, saveSearch } from './search.service.js'
import { recommendCandidates } from './recommendation.service.js'
import { cvContentDisposition, readCandidateCv } from '../profile/cv.service.js'

export const dashboardRouter = Router()

function handleDashboardError(error, res, next) {
  if (error instanceof ProfileError) {
    return sendError(res, error.status, error.code, error.message, error.details)
  }
  return next(error)
}

function aspirante(handler) {
  return [
    requireAuth,
    requireRole('aspirante'),
    async (req, res, next) => {
      try {
        await handler(req, res)
      } catch (error) {
        handleDashboardError(error, res, next)
      }
    },
  ]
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
  '/aspirante/intereses',
  ...aspirante(async (req, res) => {
    res.json(await listAspirantInterests(req.user))
  }),
)

dashboardRouter.get(
  '/reclutador/busqueda',
  ...reclutador(async (req, res) => {
    res.json(await getSearch(req.user))
  }),
)

dashboardRouter.put(
  '/reclutador/busqueda',
  ...reclutador(async (req, res) => {
    res.json(await saveSearch(req.user, req.body))
  }),
)

dashboardRouter.post(
  '/reclutador/recomendaciones',
  ...reclutador(async (req, res) => {
    res.json(await recommendCandidates(req.user, req.body ?? {}))
  }),
)

dashboardRouter.get(
  '/reclutador/candidatos',
  ...reclutador(async (req, res) => {
    res.json(await listCandidates(req.user, req.query))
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

dashboardRouter.get(
  '/reclutador/candidatos/:profileId/hoja-de-vida',
  ...reclutador(async (req, res) => {
    const file = await readCandidateCv(req.user, req.params.profileId)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', cvContentDisposition(file.fileName))
    res.send(file.body)
  }),
)

dashboardRouter.post(
  '/reclutador/candidatos/:profileId/interes',
  ...reclutador(async (req, res) => {
    res.status(201).json(await registerInterest(req.user, req.params.profileId, req.body))
  }),
)

dashboardRouter.delete(
  '/reclutador/candidatos/:profileId/interes',
  ...reclutador(async (req, res) => {
    await cancelInterest(req.user, req.params.profileId)
    res.status(204).end()
  }),
)
