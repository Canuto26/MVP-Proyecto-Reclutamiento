import { Router } from 'express'
import { sendError } from '../http.js'
import {
  AuthError,
  confirmEmail,
  forgotPassword,
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  resetPassword,
} from './auth.service.js'
import { requireAuth } from './requireAuth.js'

export const authRouter = Router()

function handleAuthError(error, res, next) {
  if (error instanceof AuthError) {
    return sendError(res, error.status, error.code, error.message, error.details)
  }
  return next(error)
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const payload = await registerUser(req.body)
    res.status(201).json(payload)
  } catch (error) {
    handleAuthError(error, res, next)
  }
})

authRouter.post('/email/confirm', async (req, res, next) => {
  try {
    const payload = await confirmEmail(req.body)
    res.status(200).json(payload)
  } catch (error) {
    handleAuthError(error, res, next)
  }
})

authRouter.post('/login', async (req, res, next) => {
  try {
    const payload = await loginUser(req.body)
    res.status(200).json(payload)
  } catch (error) {
    handleAuthError(error, res, next)
  }
})

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const payload = await getMe(req.user)
    res.json(payload)
  } catch (error) {
    handleAuthError(error, res, next)
  }
})

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await logoutUser(req.accessToken)
    res.status(204).send()
  } catch (error) {
    handleAuthError(error, res, next)
  }
})

authRouter.post('/password/forgot', async (req, res, next) => {
  try {
    const payload = await forgotPassword(req.body?.email)
    res.json(payload)
  } catch (error) {
    handleAuthError(error, res, next)
  }
})

authRouter.post('/password/reset', async (req, res, next) => {
  try {
    const payload = await resetPassword(req.body)
    res.json(payload)
  } catch (error) {
    handleAuthError(error, res, next)
  }
})
