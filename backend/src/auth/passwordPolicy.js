const WEAK = [
  '12345',
  '123456',
  '12345678',
  '123456789',
  'qwerty',
  'asdfgh',
  'zxcvbn',
  'password',
  'contraseña',
  'admin',
  'usuario',
]

export const PASSWORD_MESSAGES = {
  min: 'La contraseña debe tener al menos 8 caracteres.',
  max: 'La contraseña no puede superar 72 bytes.',
  variety: 'La contraseña debe incluir una minúscula, una mayúscula, un número y un símbolo.',
  weak: 'La contraseña usa una secuencia o una palabra demasiado evidente.',
  personal: 'La contraseña no puede incluir tu nombre, tu correo ni el nombre de la empresa.',
}

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

function tokens(value) {
  return fold(value)
    .split(/[^a-z0-9]+/)
    .filter((part) => part.length >= 3)
}

function personalTokens(context = {}) {
  const collected = []
  if (context.email) collected.push(...tokens(String(context.email).split('@')[0]))
  if (context.name) collected.push(...tokens(context.name))
  if (context.company) collected.push(...tokens(context.company))
  return [...new Set(collected)]
}

export function passwordError(password, context = {}) {
  const value = String(password || '')
  const folded = fold(value)
  if (value.length < 8) return PASSWORD_MESSAGES.min
  if (Buffer.byteLength(value, 'utf8') > 72) return PASSWORD_MESSAGES.max
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    return PASSWORD_MESSAGES.variety
  }
  if (WEAK.some((item) => folded.includes(fold(item)))) return PASSWORD_MESSAGES.weak
  if (personalTokens(context).some((token) => folded.includes(token))) return PASSWORD_MESSAGES.personal
  return null
}
