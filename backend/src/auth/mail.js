import { setDefaultResultOrder } from 'node:dns'

async function deliver(email, subject, text) {
  if (process.env.NODE_ENV === 'test') return false
  const host = String(process.env.SMTP_HOST || '').trim()
  if (!host) return false

  const user = String(process.env.SMTP_USER || '').trim()
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '')
  const port = Number(process.env.SMTP_PORT || 587)
  if (user && !user.includes('@')) {
    throw new Error(`SMTP_USER debe ser el correo completo (${host}:${port})`)
  }

  // Render llega a smtp.gmail.com por IPv6 y esa ruta se queda esperando hasta el timeout.
  setDefaultResultOrder('ipv4first')
  const nodemailer = await import('nodemailer')
  const secure = port === 465 || process.env.SMTP_SECURE === 'true'
  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    connectionTimeout: 20000,
    greetingTimeout: 20000,
    socketTimeout: 20000,
    auth: user ? { user, pass } : undefined,
    tls: { servername: host },
  })

  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || user,
      to: email,
      subject,
      text,
    })
  } catch (error) {
    throw new Error(`${error.message} (${host}:${port})`)
  }
  return true
}

export function sendConfirmationCode(email, code) {
  return deliver(
    email,
    'Código de confirmación de Apto.',
    `Tu código de confirmación es ${code}. Vence en 15 minutos. Escríbelo en la aplicación para empezar la sesión.`,
  )
}

export function sendPasswordResetCode(email, code) {
  return deliver(
    email,
    'Código para restablecer tu contraseña de Apto.',
    `Tu código para restablecer la contraseña es ${code}. Vence en 15 minutos. Escríbelo en la aplicación.`,
  )
}
