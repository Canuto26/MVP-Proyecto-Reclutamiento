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

export function foldPasswordText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

function tokens(value) {
  return foldPasswordText(value)
    .split(/[^a-z0-9]+/)
    .filter((part) => part.length >= 3)
}

export function personalTokens(context = {}) {
  const collected = []
  if (context.email) collected.push(...tokens(String(context.email).split('@')[0]))
  if (context.name) collected.push(...tokens(context.name))
  if (context.company) collected.push(...tokens(context.company))
  return [...new Set(collected)]
}

export function inspectPassword(password, context = {}) {
  const value = String(password || '')
  const folded = foldPasswordText(value)
  const bytes = new TextEncoder().encode(value).length
  const checks = {
    min: value.length >= 8,
    long: value.length > 12,
    lower: /[a-z]/.test(value),
    upper: /[A-Z]/.test(value),
    digit: /[0-9]/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
    max: bytes <= 72,
    clean: !WEAK.some((item) => folded.includes(foldPasswordText(item))),
    personal: !personalTokens(context).some((token) => folded.includes(token)),
  }

  const items = [
    { id: 'min', label: 'Al menos 8 caracteres', met: checks.min, required: true },
    { id: 'lower', label: 'Una letra minúscula', met: checks.lower, required: true },
    { id: 'upper', label: 'Una letra mayúscula', met: checks.upper, required: true },
    { id: 'digit', label: 'Un número', met: checks.digit, required: true },
    { id: 'symbol', label: 'Un símbolo', met: checks.symbol, required: true },
    { id: 'clean', label: 'Sin secuencias ni palabras evidentes', met: checks.clean, required: true },
    {
      id: 'personal',
      label: 'No incluir nombre, correo, ni empresa',
      met: checks.personal,
      required: true,
    },
  ]

  let error = null
  if (!checks.min) error = PASSWORD_MESSAGES.min
  else if (!checks.max) error = PASSWORD_MESSAGES.max
  else if (!checks.lower || !checks.upper || !checks.digit || !checks.symbol) error = PASSWORD_MESSAGES.variety
  else if (!checks.clean) error = PASSWORD_MESSAGES.weak
  else if (!checks.personal) error = PASSWORD_MESSAGES.personal

  let strength = null
  if (value.length > 0) {
    if (error) strength = 'debil'
    else if (checks.long) strength = 'fuerte'
    else strength = 'media'
  }

  return { items, strength, error }
}

export const PASSWORD_HELP = {
  aspirante:
    'Usa una frase de tres o cuatro palabras de ingeniería de sistemas, con mayúsculas, un número y símbolos. Por ejemplo, pila!Nodo#datos?redes8. La primera letra de una frase tuya sobre sistemas ayuda a recordarla sin anotarla.',
  reclutador:
    'Usa una frase de tres o cuatro palabras de tu oficio, con mayúsculas, un número y símbolos. Por ejemplo, meta!Equipo#cliente?obra8. La primera letra de una frase sobre tu actividad ayuda a recordarla sin anotarla.',
  neutral:
    'Usa una frase de tres o cuatro palabras no relacionadas, con mayúsculas, un número y símbolos. Por ejemplo, vaca!Quemar#mover?piano8.',
}
