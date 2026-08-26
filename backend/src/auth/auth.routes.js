import { Router } from 'express'
import { sendError } from '../http.js'
import { AuthError, loginUser, registerUser } from './auth.service.js'

export const authRouter = Router()

authRouter.post('/register', async (req, res, next) => {
  try {
    const payload = await registerUser(req.body)
    res.status(201).json(payload)
  } catch (error) {
    if (error instanceof AuthError) {
      return sendError(res, error.status, error.code, error.message, error.details)
    }
    next(error)
  }
})

authRouter.post('/login', async (req, res, next) => {
  try {
    const payload = await loginUser(req.body)
    res.status(200).json(payload)
  } catch (error) {
    if (error instanceof AuthError) {
      return sendError(res, error.status, error.code, error.message, error.details)
    }
    next(error)
  }
})
