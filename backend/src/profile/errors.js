export class ProfileError extends Error {
  constructor(status, code, message, details = []) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function fieldError(field, message) {
  return { field, message }
}

export function requireJsonObject(body) {
  if (body == null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.')
  }
}
