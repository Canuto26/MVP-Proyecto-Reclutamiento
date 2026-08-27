import { Router } from 'express'
import { sendError } from '../http.js'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import {
  ProfileError,
  getAspirantProfile,
  getRecruiterProfile,
  patchAspirantProfile,
  patchRecruiterProfile,
} from './profile.service.js'

export const profileRouter = Router()

function handleProfileError(error, res, next) {
  if (error instanceof ProfileError) {
    return sendError(res, error.status, error.code, error.message, error.details)
  }
  return next(error)
}

profileRouter.get(
  '/aspirante/perfil',
  requireAuth,
  requireRole('aspirante'),
  async (req, res, next) => {
    try {
      res.json(await getAspirantProfile(req.user))
    } catch (error) {
      handleProfileError(error, res, next)
    }
  },
)

profileRouter.patch(
  '/aspirante/perfil',
  requireAuth,
  requireRole('aspirante'),
  async (req, res, next) => {
    try {
      res.json(await patchAspirantProfile(req.user, req.body))
    } catch (error) {
      handleProfileError(error, res, next)
    }
  },
)

profileRouter.get(
  '/reclutador/perfil',
  requireAuth,
  requireRole('reclutador'),
  async (req, res, next) => {
    try {
      res.json(await getRecruiterProfile(req.user))
    } catch (error) {
      handleProfileError(error, res, next)
    }
  },
)

profileRouter.patch(
  '/reclutador/perfil',
  requireAuth,
  requireRole('reclutador'),
  async (req, res, next) => {
    try {
      res.json(await patchRecruiterProfile(req.user, req.body))
    } catch (error) {
      handleProfileError(error, res, next)
    }
  },
)
