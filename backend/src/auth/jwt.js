import jwt from 'jsonwebtoken'

const EXPIRES_IN = '8h'

export function signAccessToken(user) {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET no está configurado')
  }

  return jwt.sign({ role: user.role }, secret, {
    subject: user.id,
    expiresIn: EXPIRES_IN,
  })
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
