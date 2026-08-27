import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { KycLayout } from '../../components/kyc/KycLayout.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Input } from '../../components/ui/Input.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { useKyc } from '../../hooks/useKyc.js'
import { requestKyc } from '../../lib/kyc.js'
import { isOpenKyc, KYC_NONE, pathAfterKycRequest } from '../../lib/kycLabels.js'
import { fieldErrorsFromApi } from '../../lib/profile.js'

export function KycSourcesPage() {
  const navigate = useNavigate()
  const profile = useAspirantProfile()
  const kyc = useKyc()
  const loading = profile.loading || kyc.loading
  const error = profile.error || kyc.error
  const status = kyc.data?.kycStatus || KYC_NONE

  const [path, setPath] = useState('external')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [hydrated, setHydrated] = useState(false)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (loading || error || hydrated) return
    setLinkedinUrl(profile.data?.profile?.linkedinUrl || '')
    setGithubUrl(profile.data?.profile?.githubUrl || '')
    setHydrated(true)
  }, [loading, error, hydrated, profile.data])

  if (!loading && !error && isOpenKyc(status)) {
    return <Navigate to="/kyc/estado" replace />
  }
  if (!loading && !error && status === 'verificado') {
    return <Navigate to="/kyc/resultado" replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (path === 'internal') {
      navigate('/kyc/interna')
      return
    }

    const linkedin = linkedinUrl.trim()
    const github = githubUrl.trim()
    if (!linkedin && !github) {
      setErrors({
        form: 'Usa al menos una fuente externa, o continúa por verificación interna.',
      })
      return
    }

    const sources = []
    if (linkedin) sources.push('linkedin')
    if (github) sources.push('github')

    setSaving(true)
    try {
      const payload = await requestKyc({
        sources,
        linkedinUrl: linkedin || null,
        githubUrl: github || null,
      })
      navigate(pathAfterKycRequest(payload.verification?.status), { replace: true })
    } catch (err) {
      if (err.code === 'KYC_ALREADY_VERIFIED') {
        navigate('/kyc/resultado', { replace: true })
        return
      }
      if (err.code === 'KYC_ALREADY_PENDING') {
        navigate('/kyc/estado', { replace: true })
        return
      }
      setErrors({
        ...fieldErrorsFromApi(err),
        form: err.message || 'No se pudo enviar la solicitud.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <KycLayout status={status} backTo="/kyc" backLabel="Volver">
      <ProfileLoadState loading={loading || (!hydrated && !error)} error={error}>
        <p className="screen-tag">K2 · Fuentes</p>
        <h1>Confirma tus fuentes</h1>
        <p className="muted">Usa al menos una fuente externa, o continúa por verificación interna.</p>

        <form className="stack" style={{ marginTop: 'var(--space-5)' }} onSubmit={handleSubmit} noValidate>
          <Field label="LinkedIn" htmlFor="li" error={errors.linkedinUrl}>
            <Input
              id="li"
              type="url"
              placeholder="https://linkedin.com/in/…"
              value={linkedinUrl}
              onChange={(event) => setLinkedinUrl(event.target.value)}
            />
          </Field>
          <Field label="GitHub" htmlFor="gh" error={errors.githubUrl}>
            <Input
              id="gh"
              type="url"
              placeholder="https://github.com/…"
              value={githubUrl}
              onChange={(event) => setGithubUrl(event.target.value)}
            />
          </Field>

          <div className="source-options">
            <label className="source-option">
              <input
                type="radio"
                name="fuente"
                checked={path === 'external'}
                onChange={() => setPath('external')}
              />
              <div>
                <strong>Usar LinkedIn y/o GitHub</strong>
                <span>Intentaremos señales públicas de tus perfiles.</span>
              </div>
            </label>
            <label className="source-option">
              <input
                type="radio"
                name="fuente"
                checked={path === 'internal'}
                onChange={() => setPath('internal')}
              />
              <div>
                <strong>No tengo / falló antes → verificación interna</strong>
                <span>Usaremos evidencias ya cargadas en tu perfil (experiencia, certificaciones).</span>
              </div>
            </label>
          </div>

          {errors.form ? <p className="field__error">{errors.form}</p> : null}

          <div className="btn-group">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Enviando…' : 'Enviar solicitud'}
            </Button>
            <Button variant="secondary" to="/kyc/interna">
              Ir a verificación interna
            </Button>
          </div>
        </form>
      </ProfileLoadState>
    </KycLayout>
  )
}
