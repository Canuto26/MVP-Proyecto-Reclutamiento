import { createHash } from 'node:crypto'
import jwt from 'jsonwebtoken'

export const ACCESS_EXPIRES = '8h'

function getSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET no está configurado')
  }
  return secret
}

export function hashToken(value) {
  return createHash('sha256').update(value).digest('hex')
}

export function signAccessToken(user) {
  return jwt.sign({ role: user.role }, getSecret(), {
    subject: String(user.id),
    expiresIn: ACCESS_EXPIRES,
  })
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getSecret())
}

export function toAuthEnvelope(user, token) {
  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
  }
}
