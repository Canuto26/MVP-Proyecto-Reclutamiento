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
    case 'requiere_correccion':
      return 'Requiere corrección'
    default:
      return 'No verificado'
  }
}

export function kycBadgeVariant(status) {
  if (status === 'verificado') return 'success'
  if (status === 'pendiente') return 'warning'
  if (status === 'en_revision_interna') return 'gold'
  if (status === 'rechazado' || status === 'requiere_correccion') return 'danger'
  return 'neutral'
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
  return status === 'pendiente' || status === 'en_revision_interna' || status === 'requiere_correccion'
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

export function formatKycDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function recruiterKycHint(status, source) {
  if (status === 'verificado') {
    if (source === 'interna') return 'Fuente KYC: revisión interna'
    const label = kycSourceLabel(source)
    return label ? `Fuente KYC: ${label}` : 'Verificado'
  }
  if (status === 'en_revision_interna') return 'Fuente KYC: revisión interna'
  if (status === 'pendiente') return 'Solicitud en proceso'
  if (status === 'rechazado') return 'No aprobado'
  if (status === 'requiere_correccion') return 'Requiere corrección'
  return 'Sin solicitud de verificación'
}

export function recruiterVerifiedLine(status, source, resolvedAt) {
  if (status !== 'verificado') return ''
  const src =
    source === 'interna' ? 'revisión interna' : kycSourceLabel(source) || 'el perfil'
  const when = formatKycDate(resolvedAt)
  return when ? `Verificado con ${src} · ${when}` : `Verificado con ${src}`
}
