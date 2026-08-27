export const KYC_NONE = 'no_solicitado'

export function kycBadgeLabel(status) {
  switch (status) {
    case 'verificado':
      return 'Verificado'
    case 'rechazado':
      return 'No aprobado'
    case 'pendiente':
      return 'Pendiente'
    case 'en_revision_interna':
      return 'En revisión'
    default:
      return 'No verificado'
  }
}

export function kycBadgeVariant(status) {
  if (status === 'verificado') return 'success'
  if (status === 'pendiente' || status === 'en_revision_interna') return 'neutral'
  return 'warning'
}

export function kycSourceLabel(source) {
  switch (source) {
    case 'linkedin':
      return 'LinkedIn'
    case 'github':
      return 'GitHub'
    case 'mixta':
      return 'LinkedIn y GitHub'
    case 'interna':
      return 'verificación interna'
    default:
      return ''
  }
}

export function isOpenKyc(status) {
  return status === 'pendiente' || status === 'en_revision_interna'
}

export function isResolvedKyc(status) {
  return status === 'verificado' || status === 'rechazado'
}

export function kycEntryPath(status) {
  if (isOpenKyc(status)) return '/kyc/estado'
  if (isResolvedKyc(status)) return '/kyc/resultado'
  return '/kyc'
}

export function kycCtaLabel(status) {
  if (status && status !== KYC_NONE) return 'Ver estado'
  return 'Solicitar verificación'
}

export function pathAfterKycRequest(status) {
  if (isResolvedKyc(status)) return '/kyc/resultado'
  if (isOpenKyc(status)) return '/kyc/estado'
  return '/kyc'
}

export function formatKycWhen(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const time = date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
  const today = new Date()
  if (date.toDateString() === today.toDateString()) return `Hoy · ${time}`
  return `${date.toLocaleDateString('es-CO')} · ${time}`
}
