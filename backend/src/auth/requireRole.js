import { sendError } from '../http.js'

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Debes iniciar sesión.')
    }
    if (!roles.includes(req.user.role)) {
      return sendError(
        res,
        403,
        'FORBIDDEN_ROLE',
        'No tienes permiso para esta acción.',
      )
    }
    next()
  }
}
