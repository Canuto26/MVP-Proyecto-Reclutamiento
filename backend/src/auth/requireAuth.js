import { sendError } from '../http.js'
import { findActiveSession, getUserById } from './auth.service.js'
import { verifyAccessToken } from './jwt.js'

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''

  if (!token) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Debes iniciar sesión.')
  }

  try {
    const payload = verifyAccessToken(token)
    const session = await findActiveSession(token)
    if (!session || String(session.user_id) !== String(payload.sub)) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Debes iniciar sesión.')
    }

    const user = await getUserById(payload.sub)
    if (!user || !user.is_active) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Debes iniciar sesión.')
    }

    req.user = user
    req.accessToken = token
    next()
  } catch {
    return sendError(res, 401, 'UNAUTHORIZED', 'Debes iniciar sesión.')
  }
}
