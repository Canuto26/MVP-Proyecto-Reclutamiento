export const PROFILE_KYC_NONE = 'no_solicitado'

export const KYC_ROW_STATUSES = [
  'pendiente',
  'en_revision_interna',
  'verificado',
  'rechazado',
  'requiere_correccion',
]

export const KYC_SOURCES = ['linkedin', 'github', 'interna', 'mixta']

export function kycStatusFromLatest(row) {
  if (!row?.status) return PROFILE_KYC_NONE
  return row.status
}
