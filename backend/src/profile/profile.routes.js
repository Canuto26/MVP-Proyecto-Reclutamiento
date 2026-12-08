import { Router } from 'express'
import multer from 'multer'
import { sendError } from '../http.js'
import { requireAuth } from '../auth/requireAuth.js'
import { requireRole } from '../auth/requireRole.js'
import { reopenKycAfterProfileChange } from '../kyc/kyc.service.js'
import { CV_MAX_BYTES, cvContentDisposition, readAspirantCv, saveAspirantCv } from './cv.service.js'
import { fieldError } from './errors.js'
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

async function reviewed(user, payload) {
  const review = await reopenKycAfterProfileChange(user)
  if (!payload || !review) return payload
  return { ...payload, kycStatus: review.kycStatus }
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
    res.json(await getAspirantProfile(req.user, { includePortfolioPreview: true }))
  }),
)

profileRouter.patch(
  '/aspirante/perfil',
  ...aspirante(async (req, res) => {
    res.json(await patchAspirantProfile(req.user, req.body))
  }),
)

const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: CV_MAX_BYTES, files: 1 },
})

function sendPdf(res, file) {
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', cvContentDisposition(file.fileName))
  res.send(file.body)
}

profileRouter.post('/aspirante/perfil/hoja-de-vida', requireAuth, requireRole('aspirante'), (req, res, next) => {
  cvUpload.single('file')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 400, 'VALIDATION_ERROR', 'El PDF no puede superar 5 MB.', [
        fieldError('file', 'El PDF no puede superar 5 MB.'),
      ])
    }
    if (error) return next(error)
    return next()
  })
}, async (req, res, next) => {
  try {
    res.status(201).json(await reviewed(req.user, await saveAspirantCv(req.user, req.file)))
  } catch (error) {
    handleProfileError(error, res, next)
  }
})

profileRouter.get(
  '/aspirante/perfil/hoja-de-vida',
  ...aspirante(async (req, res) => {
    sendPdf(res, await readAspirantCv(req.user))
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
    res.status(201).json(await reviewed(req.user, await createCompetency(req.user, req.body)))
  }),
)

profileRouter.patch(
  '/aspirante/competencias/:id',
  ...aspirante(async (req, res) => {
    res.json(await reviewed(req.user, await patchCompetency(req.user, req.params.id, req.body)))
  }),
)

profileRouter.delete(
  '/aspirante/competencias/:id',
  ...aspirante(async (req, res) => {
    await deleteCompetency(req.user, req.params.id)
    await reopenKycAfterProfileChange(req.user)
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
    res.status(201).json(await reviewed(req.user, await createExperience(req.user, req.body)))
  }),
)

profileRouter.patch(
  '/aspirante/experiencias/:id',
  ...aspirante(async (req, res) => {
    res.json(await reviewed(req.user, await patchExperience(req.user, req.params.id, req.body)))
  }),
)

profileRouter.delete(
  '/aspirante/experiencias/:id',
  ...aspirante(async (req, res) => {
    await deleteExperience(req.user, req.params.id)
    await reopenKycAfterProfileChange(req.user)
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
    res.status(201).json(await reviewed(req.user, await createCertification(req.user, req.body)))
  }),
)

profileRouter.patch(
  '/aspirante/certificaciones/:id',
  ...aspirante(async (req, res) => {
    res.json(await reviewed(req.user, await patchCertification(req.user, req.params.id, req.body)))
  }),
)

profileRouter.delete(
  '/aspirante/certificaciones/:id',
  ...aspirante(async (req, res) => {
    await deleteCertification(req.user, req.params.id)
    await reopenKycAfterProfileChange(req.user)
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
