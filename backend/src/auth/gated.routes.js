import { Router } from 'express'
import { getMe } from '../auth/auth.service.js'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'

export const gatedRouter = Router()

gatedRouter.get(
  '/aspirante/perfil',
  requireAuth,
  requireRole('aspirante'),
  async (req, res, next) => {
    try {
      res.json(await getMe(req.user))
    } catch (error) {
      next(error)
    }
  },
)

gatedRouter.get(
  '/reclutador/perfil',
  requireAuth,
  requireRole('reclutador'),
  async (req, res, next) => {
    try {
      res.json(await getMe(req.user))
    } catch (error) {
      next(error)
    }
  },
)
