import { Link, Navigate } from 'react-router-dom'
import { KycLayout } from '../../components/kyc/KycLayout.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { useKyc } from '../../hooks/useKyc.js'
import { isOpenKyc, KYC_NONE } from '../../lib/kycLabels.js'
import { rememberPrivacyFrom } from '../../lib/registerDraft.js'

function CheckItem({ label, ready }) {
  return (
    <li>
      <span>{label}</span>
      <span className={ready ? 'ok' : 'pending'}>{ready ? 'Listo' : 'Pendiente'}</span>
    </li>
  )
}

export function KycStartPage() {
  const profile = useAspirantProfile()
  const kyc = useKyc()
  const loading = profile.loading || kyc.loading
  const error = profile.error || kyc.error
  const flags = profile.data?.flags || {}
  const status = kyc.data?.kycStatus || KYC_NONE

  if (!loading && !error && isOpenKyc(status)) {
    return <Navigate to="/kyc/estado" replace />
  }
  if (!loading && !error && status === 'verificado') {
    return <Navigate to="/kyc/resultado" replace />
  }

  return (
    <KycLayout status={status} backTo="/perfil/editor" backLabel="Volver al perfil">
      <ProfileLoadState loading={loading} error={error}>
        <p className="screen-tag">K1 · Inicio KYC</p>
        <h1>Verifica tu perfil profesional</h1>
        <p className="muted">
          Comprobaremos la coherencia de tu perfil y, si es posible, señales en LinkedIn o GitHub.
          No es biometría ni documento de identidad.
        </p>

        <div className="status-panel" style={{ margin: 'var(--space-5) 0' }}>
          <p className="hint" style={{ marginBottom: 'var(--space-3)' }}>
            Elegibilidad · perfil completo mínimo
          </p>
          <ul className="checklist">
            <CheckItem
              label="Resumen y especialidad"
              ready={Boolean(flags.hasHeadline && flags.hasSpecialty)}
            />
            <CheckItem label="Competencias" ready={Boolean(flags.hasCompetency)} />
            <CheckItem label="Disponibilidad" ready={Boolean(flags.hasAvailability)} />
            <CheckItem
              label="Experiencia o certificación"
              ready={Boolean(flags.hasEvidence)}
            />
          </ul>
        </div>

        {status === 'rechazado' ? (
          <div className="banner">
            <p>La solicitud anterior no se aprobó. Puedes corregir el perfil o volver a intentar.</p>
          </div>
        ) : null}

        <p className="hint">
          Al continuar se consultarán datos públicos o enlaces que declaraste. Consulta el{' '}
          <Link
            to="/aviso"
            state={{ from: '/kyc' }}
            onClick={() => rememberPrivacyFrom('/kyc')}
          >
            aviso de privacidad
          </Link>.
        </p>

        <div className="btn-group" style={{ marginTop: 'var(--space-5)' }}>
          <Button variant="primary" to="/kyc/fuentes">
            Continuar
          </Button>
          <Button variant="secondary" to="/perfil/editor">
            Cancelar
          </Button>
        </div>
      </ProfileLoadState>
    </KycLayout>
  )
}
