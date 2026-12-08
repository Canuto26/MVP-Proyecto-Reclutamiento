import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { KycLayout } from '../../components/kyc/KycLayout.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ProfileLoadState } from '../../hooks/useAspirantProfile.jsx'
import { useKyc } from '../../hooks/useKyc.js'
import { requestKyc } from '../../lib/kyc.js'
import {
  formatKycWhen,
  isOpenKyc,
  isResolvedKyc,
  KYC_NONE,
  pathAfterKycRequest,
} from '../../lib/kycLabels.js'

function stepClass(state) {
  if (state === 'done') return 'timeline__item is-done'
  if (state === 'active') return 'timeline__item is-active'
  return 'timeline__item'
}

function timelineFor(status, requestedAt) {
  const requested = formatKycWhen(requestedAt) || 'Registrado'
  if (status === 'en_revision_interna') {
    return [
      { title: 'Solicitado', meta: requested, state: 'done' },
      { title: 'Forma aceptada', meta: 'El sistema revisó enlaces, fechas y archivos', state: 'done' },
      { title: 'En revisión', meta: 'Un moderador lee el contenido', state: 'active' },
      { title: 'Resultado', meta: 'Pendiente', state: 'idle' },
    ]
  }
  if (status === 'requiere_correccion') {
    return [
      { title: 'Solicitado', meta: requested, state: 'done' },
      { title: 'Requiere corrección', meta: 'Hay que ajustar la forma o el contenido', state: 'active' },
      { title: 'En revisión', meta: 'Pendiente', state: 'idle' },
      { title: 'Resultado', meta: 'Pendiente', state: 'idle' },
    ]
  }
  return [
    { title: 'Solicitado', meta: requested, state: 'done' },
    { title: 'Consultando fuentes', meta: 'LinkedIn / GitHub', state: 'active' },
    { title: 'Aplicando reglas', meta: 'Coherencia de perfil y evidencias', state: 'idle' },
    { title: 'Resultado', meta: 'Pendiente', state: 'idle' },
  ]
}

export function KycStatusPage() {
  const kyc = useKyc()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const status = kyc.data?.kycStatus || KYC_NONE
  const verification = kyc.data?.verification

  if (!kyc.loading && !kyc.error && isResolvedKyc(status)) {
    return <Navigate to="/kyc/resultado" replace />
  }
  if (!kyc.loading && !kyc.error && (!verification || status === KYC_NONE)) {
    return <Navigate to="/kyc" replace />
  }

  const steps = timelineFor(status, verification?.requestedAt)
  const showFallback =
    verification?.status === 'pendiente' && verification?.consultation?.fallbackSuggested

  return (
    <KycLayout status={status} backTo="/perfil/editor" backLabel="Perfil">
      <ProfileLoadState loading={kyc.loading} error={kyc.error}>
        <p className="screen-tag">K3 · Estado</p>
        <h1>Tu solicitud está en proceso</h1>
        <p className="muted">Puedes seguir editando tu perfil; los cambios pueden afectar el resultado.</p>

        <div className="status-panel" style={{ margin: 'var(--space-5) 0' }}>
          <ol className="timeline">
            {steps.map((step) => (
              <li className={stepClass(step.state)} key={step.title}>
                <span className="timeline__dot" aria-hidden="true" />
                <div>
                  <p className="timeline__title">{step.title}</p>
                  <p className="timeline__meta">{step.meta}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {status === 'requiere_correccion' ? (
          <div className="banner">
            <p style={{ whiteSpace: 'pre-line' }}>
              {verification?.rejectionReason || 'Hay correcciones pendientes.'}
            </p>
            <div className="btn-group" style={{ marginTop: 'var(--space-3)' }}>
              <Button variant="secondary" to="/perfil/editor">
                Corregir el perfil
              </Button>
              <Button
                variant="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  setActionError('')
                  try {
                    const result = await requestKyc({})
                    const next = pathAfterKycRequest(result.verification?.status)
                    if (next === '/kyc/estado') await kyc.reload()
                    else navigate(next)
                  } catch (err) {
                    setActionError(err.message || 'No se pudo volver a solicitar.')
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                Volver a solicitar
              </Button>
            </div>
          </div>
        ) : null}

        {actionError ? <p className="form-error">{actionError}</p> : null}

        {showFallback ? (
          <div className="banner">
            <p>
              ¿Falló la consulta externa?{' '}
              <Link to="/kyc/interna">Continuar con verificación interna</Link>
            </p>
          </div>
        ) : null}

        <div className="btn-group">
          <Button variant="primary" onClick={() => kyc.reload()} disabled={kyc.loading}>
            Actualizar estado
          </Button>
          <Button variant="secondary" to="/perfil/editor">
            Volver al perfil
          </Button>
        </div>
      </ProfileLoadState>
    </KycLayout>
  )
}
