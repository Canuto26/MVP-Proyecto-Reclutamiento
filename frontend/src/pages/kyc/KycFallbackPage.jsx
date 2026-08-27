import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { KycLayout } from '../../components/kyc/KycLayout.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Checkbox } from '../../components/ui/Checkbox.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Textarea } from '../../components/ui/Input.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { useKyc } from '../../hooks/useKyc.js'
import { requestKyc, requestKycFallback } from '../../lib/kyc.js'
import { KYC_NONE, pathAfterKycRequest } from '../../lib/kycLabels.js'

export function KycFallbackPage() {
  const navigate = useNavigate()
  const profile = useAspirantProfile()
  const kyc = useKyc()
  const loading = profile.loading || kyc.loading
  const error = profile.error || kyc.error
  const status = kyc.data?.kycStatus || KYC_NONE
  const verification = kyc.data?.verification
  const experiences = profile.data?.experiences || []
  const certifications = profile.data?.certifications || []
  const hasLinks = Boolean(
    profile.data?.profile?.linkedinUrl || profile.data?.profile?.githubUrl,
  )

  const [truthful, setTruthful] = useState(true)
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  if (!loading && !error && status === 'verificado') {
    return <Navigate to="/kyc/resultado" replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!truthful) {
      setFormError('Debes declarar que la información de tu perfil es veraz.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      let payload
      if (verification?.status === 'pendiente' && verification.id) {
        payload = await requestKycFallback(verification.id)
      } else {
        payload = await requestKyc({ preferInternal: true })
      }
      navigate(pathAfterKycRequest(payload.verification?.status), { replace: true })
    } catch (err) {
      if (err.code === 'KYC_ALREADY_VERIFIED') {
        navigate('/kyc/resultado', { replace: true })
        return
      }
      setFormError(err.message || 'No se pudo enviar a verificación interna.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <KycLayout status={status} backTo="/kyc/fuentes" backLabel="Volver">
      <ProfileLoadState loading={loading} error={error}>
        <p className="screen-tag">K4 · Fallback interno</p>
        <h1>Verificación interna</h1>
        <p className="muted">
          No pudimos usar LinkedIn/GitHub. Continúa con verificación interna usando tus evidencias.
        </p>

        <div className="status-panel status-panel--warn" style={{ margin: 'var(--space-5) 0' }}>
          <p className="hint" style={{ marginBottom: 'var(--space-3)' }}>
            Evidencias del perfil
          </p>
          <ul className="checklist">
            {experiences.map((item) => (
              <li key={item.id}>
                <span>Experiencia · {item.title}</span>
                <span className="ok">Cargada</span>
              </li>
            ))}
            {certifications.map((item) => (
              <li key={item.id}>
                <span>Certificación · {item.name}</span>
                <span className="ok">Cargada</span>
              </li>
            ))}
            {experiences.length === 0 && certifications.length === 0 ? (
              <li>
                <span>Experiencia o certificación</span>
                <span className="pending">Pendiente</span>
              </li>
            ) : null}
            <li>
              <span>Portafolio / enlaces</span>
              <span className={hasLinks ? 'ok' : 'pending'}>
                {hasLinks ? 'Cargado' : 'Opcional'}
              </span>
            </li>
          </ul>
        </div>

        <form className="stack" onSubmit={handleSubmit} noValidate>
          <Checkbox
            id="kyc-truth"
            checked={truthful}
            onChange={(event) => setTruthful(event.target.checked)}
          >
            Declaro que la información y evidencias de mi perfil son veraces.
          </Checkbox>
          <Field
            label="Nota corta"
            htmlFor="nota"
            hint="Opcional, máx. 300"
          >
            <Textarea
              id="nota"
              maxLength={300}
              placeholder="Contexto adicional para la revisión…"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          {formError ? <p className="field__error">{formError}</p> : null}
          <div className="btn-group">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Enviando…' : 'Enviar a revisión interna'}
            </Button>
            <Button variant="secondary" to="/perfil/editor">
              Corregir perfil
            </Button>
          </div>
        </form>
      </ProfileLoadState>
    </KycLayout>
  )
}
