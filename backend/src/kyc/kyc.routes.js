import { Router } from 'express'
import { sendError } from '../http.js'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import { ProfileError } from '../profile/errors.js'
import { cvInlineDisposition } from '../profile/cv.service.js'
import {
  decideReview,
  getReviewCase,
  listReviewQueue,
  readReviewCv,
} from './moderation.service.js'
import { getOwnKyc, getOwnKycById, requestInternalFallback, requestKyc } from './kyc.service.js'

export const kycRouter = Router()

function handleKycError(error, res, next) {
  if (error instanceof ProfileError) {
    return sendError(res, error.status, error.code, error.message, error.details)
  }
  return next(error)
}

function moderador(handler) {
  return [
    requireAuth,
    requireRole('moderador'),
    async (req, res, next) => {
      try {
        await handler(req, res)
      } catch (error) {
        handleKycError(error, res, next)
      }
    },
  ]
}

kycRouter.get(
  '/moderador/revisiones',
  ...moderador(async (_req, res) => {
    res.json(await listReviewQueue())
  }),
)

kycRouter.get(
  '/moderador/revisiones/:id/hoja-de-vida',
  ...moderador(async (req, res) => {
    const file = await readReviewCv(req.params.id)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', cvInlineDisposition(file.fileName))
    res.send(file.body)
  }),
)

kycRouter.get(
  '/moderador/revisiones/:id',
  ...moderador(async (req, res) => {
    res.json(await getReviewCase(req.params.id))
  }),
)

kycRouter.post(
  '/moderador/revisiones/:id/decision',
  ...moderador(async (req, res) => {
    res.json(await decideReview(req.user, req.params.id, req.body))
  }),
)

function aspirante(handler) {
  return [
    requireAuth,
    requireRole('aspirante'),
    async (req, res, next) => {
      try {
        await handler(req, res)
      } catch (error) {
        handleKycError(error, res, next)
      }
    },
  ]
}

kycRouter.post(
  '/aspirante/kyc/solicitar',
  ...aspirante(async (req, res) => {
    res.status(201).json(await requestKyc(req.user, req.body))
  }),
)

kycRouter.get(
  '/aspirante/kyc',
  ...aspirante(async (req, res) => {
    const history = req.query.history === 'true' || req.query.history === '1'
    res.json(await getOwnKyc(req.user, { history }))
  }),
)

kycRouter.post(
  '/aspirante/kyc/:id/fallback',
  ...aspirante(async (req, res) => {
    res.json(await requestInternalFallback(req.user, req.params.id))
  }),
)

kycRouter.get(
  '/aspirante/kyc/:id',
  ...aspirante(async (req, res) => {
    res.json(await getOwnKycById(req.user, req.params.id))
  }),
)
