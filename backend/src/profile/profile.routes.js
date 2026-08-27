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
import {
  createCertification,
  createCompetency,
  createExperience,
  deleteCertification,
  deleteCompetency,
  deleteExperience,
  listCertifications,
  listCompetencies,
  listExperiences,
  patchCertification,
  patchCompetency,
  patchExperience,
} from './children.service.js'

export const profileRouter = Router()

function handleProfileError(error, res, next) {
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
        handleProfileError(error, res, next)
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
        handleProfileError(error, res, next)
      }
    },
  ]
}

profileRouter.get(
  '/aspirante/perfil',
  ...aspirante(async (req, res) => {
    res.json(await getAspirantProfile(req.user))
  }),
)

profileRouter.patch(
  '/aspirante/perfil',
  ...aspirante(async (req, res) => {
    res.json(await patchAspirantProfile(req.user, req.body))
  }),
)

profileRouter.get(
  '/aspirante/competencias',
  ...aspirante(async (req, res) => {
    res.json(await listCompetencies(req.user))
  }),
)

profileRouter.post(
  '/aspirante/competencias',
  ...aspirante(async (req, res) => {
    res.status(201).json(await createCompetency(req.user, req.body))
  }),
)

profileRouter.patch(
  '/aspirante/competencias/:id',
  ...aspirante(async (req, res) => {
    res.json(await patchCompetency(req.user, req.params.id, req.body))
  }),
)

profileRouter.delete(
  '/aspirante/competencias/:id',
  ...aspirante(async (req, res) => {
    await deleteCompetency(req.user, req.params.id)
    res.status(204).end()
  }),
)

profileRouter.get(
  '/aspirante/experiencias',
  ...aspirante(async (req, res) => {
    res.json(await listExperiences(req.user))
  }),
)

profileRouter.post(
  '/aspirante/experiencias',
  ...aspirante(async (req, res) => {
    res.status(201).json(await createExperience(req.user, req.body))
  }),
)

profileRouter.patch(
  '/aspirante/experiencias/:id',
  ...aspirante(async (req, res) => {
    res.json(await patchExperience(req.user, req.params.id, req.body))
  }),
)

profileRouter.delete(
  '/aspirante/experiencias/:id',
  ...aspirante(async (req, res) => {
    await deleteExperience(req.user, req.params.id)
    res.status(204).end()
  }),
)

profileRouter.get(
  '/aspirante/certificaciones',
  ...aspirante(async (req, res) => {
    res.json(await listCertifications(req.user))
  }),
)

profileRouter.post(
  '/aspirante/certificaciones',
  ...aspirante(async (req, res) => {
    res.status(201).json(await createCertification(req.user, req.body))
  }),
)

profileRouter.patch(
  '/aspirante/certificaciones/:id',
  ...aspirante(async (req, res) => {
    res.json(await patchCertification(req.user, req.params.id, req.body))
  }),
)

profileRouter.delete(
  '/aspirante/certificaciones/:id',
  ...aspirante(async (req, res) => {
    await deleteCertification(req.user, req.params.id)
    res.status(204).end()
  }),
)

profileRouter.get(
  '/reclutador/perfil',
  ...reclutador(async (req, res) => {
    res.json(await getRecruiterProfile(req.user))
  }),
)

profileRouter.patch(
  '/reclutador/perfil',
  ...reclutador(async (req, res) => {
    res.json(await patchRecruiterProfile(req.user, req.body))
  }),
)
