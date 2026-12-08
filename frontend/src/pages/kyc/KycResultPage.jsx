import { Navigate } from 'react-router-dom'
import { KycLayout } from '../../components/kyc/KycLayout.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ProfileLoadState } from '../../hooks/useAspirantProfile.jsx'
import { useKyc } from '../../hooks/useKyc.js'
import {
  formatKycWhen,
  isOpenKyc,
  kycSourceLabel,
  KYC_NONE,
} from '../../lib/kycLabels.js'

export function KycResultPage() {
  const kyc = useKyc()
  const status = kyc.data?.kycStatus || KYC_NONE
  const verification = kyc.data?.verification

  if (!kyc.loading && !kyc.error && isOpenKyc(status)) {
    return <Navigate to="/kyc/estado" replace />
  }
  if (!kyc.loading && !kyc.error && (!verification || status === KYC_NONE)) {
    return <Navigate to="/kyc" replace />
  }

  const sourceLine = [
    kycSourceLabel(verification?.source),
    formatKycWhen(verification?.resolvedAt || verification?.requestedAt),
  ]
    .filter(Boolean)
    .join(' · ')

  const verified = status === 'verificado'

  return (
    <KycLayout status={status}>
      <ProfileLoadState loading={kyc.loading} error={kyc.error}>
        <p className="screen-tag">K5 · Resultado</p>
        {verified ? (
          <div className="status-panel status-panel--success">
            <h1>Perfil verificado</h1>
            <p>Tu perfil fue verificado. Los reclutadores podrán priorizarte en el dashboard.</p>
            {sourceLine ? <p className="hint">Fuente: {sourceLine}</p> : null}
            {verification?.rejectionReason ? (
              <p style={{ whiteSpace: 'pre-line' }}>{verification.rejectionReason}</p>
            ) : null}
            <div className="btn-group" style={{ marginTop: 'var(--space-5)' }}>
              <Button variant="primary" to="/perfil/vista-previa">
                Ver vista previa
              </Button>
              <Button variant="secondary" to="/perfil/editor">
                Volver al perfil
              </Button>
            </div>
          </div>
        ) : (
          <div className="status-panel status-panel--danger">
            <h1>No se pudo verificar</h1>
            <p>Revisa evidencias y enlaces, luego vuelve a intentar.</p>
            <ul className="checklist" style={{ margin: 'var(--space-4) 0' }}>
              <li>
                <span>Motivo</span>
                <span className="pending" style={{ whiteSpace: 'pre-line' }}>
                  {verification?.rejectionReason || 'No se cumplieron las reglas internas.'}
                </span>
              </li>
              <li>
                <span>Sugerencia</span>
                <span className="pending">Completa evidencias y URLs públicas</span>
              </li>
            </ul>
            <div className="btn-group">
              <Button variant="primary" to="/perfil/editor">
                Corregir perfil
              </Button>
              <Button variant="secondary" to="/kyc">
                Reintentar más tarde
              </Button>
            </div>
          </div>
        )}
      </ProfileLoadState>
    </KycLayout>
  )
}
