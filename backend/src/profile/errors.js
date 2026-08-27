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
