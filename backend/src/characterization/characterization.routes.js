import { Router } from 'express'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import { sendError } from '../http.js'
import { getCharacterization } from './characterization.service.js'

const ACADEMIC_STATUSES = new Set(['estudiante', 'egresado'])

export const characterizationRouter = Router()

characterizationRouter.get(
  '/admin/caracterizacion',
  requireAuth,
  requireRole('administrador'),
  async (req, res, next) => {
    try {
      const academicStatus = String(req.query.academicStatus || '').trim()
      if (academicStatus && !ACADEMIC_STATUSES.has(academicStatus)) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'El grupo académico no es válido.')
      }
      res.json(await getCharacterization(academicStatus || null))
    } catch (error) {
      next(error)
    }
  },
)
