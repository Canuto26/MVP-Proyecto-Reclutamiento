async function deliver(email, subject, text) {
  if (process.env.NODE_ENV === 'test') return false
  const host = process.env.SMTP_HOST
  if (!host) return false

  const nodemailer = await import('nodemailer')
  const port = Number(process.env.SMTP_PORT || 587)
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465 || process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
      : undefined,
  })

  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject,
    text,
  })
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
