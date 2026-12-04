import { Router } from 'express'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import { getCharacterization } from './characterization.service.js'

export const characterizationRouter = Router()

characterizationRouter.get(
  '/admin/caracterizacion',
  requireAuth,
  requireRole('administrador'),
  async (_req, res, next) => {
    try {
      res.json(await getCharacterization())
    } catch (error) {
      next(error)
    }
  },
)
