export function sendError(res, status, code, message, details = []) {
  return res.status(status).json({
    error: { code, message, details },
  })
}

export function sendValidationError(res, details) {
  return sendError(res, 400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
}
