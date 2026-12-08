import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { PortfolioFrame } from '../../components/profile/PortfolioFrame.jsx'
import { KycBadge } from '../../components/kyc/KycBadge.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ProfileLoadState } from '../../hooks/useAspirantProfile.jsx'
import { cancelInterest, downloadCandidateCv, getCandidate } from '../../lib/dashboard.js'
import { recruiterVerifiedLine } from '../../lib/kycLabels.js'
import {
  ACADEMIC_LABELS,
  availabilityLabel,
  formatMonthRange,
  levelLabel,
} from '../../lib/profileLabels.js'

const COMPATIBILITY_LABELS = [
  ['competencies', 'Competencias', 35],
  ['experience', 'Experiencia', 20],
  ['certifications', 'Certificaciones', 20],
  ['formation', 'Formación', 10],
  ['verification', 'Verificación', 15],
]

export function CandidateDetailPage() {
  const { profileId } = useParams()
  const [candidate, setCandidate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cvError, setCvError] = useState('')
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getCandidate(profileId)
      .then((payload) => {
        if (cancelled) return
        setCandidate(payload)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se encontró este candidato.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [profileId])

  async function handleCancelInterest() {
    setCancelling(true)
    setCvError('')
    try {
      await cancelInterest(profileId)
      const payload = await getCandidate(profileId)
      setCandidate(payload)
    } catch (err) {
      setCvError(err.message || 'No se pudo cancelar el interés.')
    } finally {
      setCancelling(false)
    }
  }

  const links = [
    candidate?.githubUrl ? { href: candidate.githubUrl, label: 'GitHub' } : null,
    candidate?.linkedinUrl ? { href: candidate.linkedinUrl, label: 'LinkedIn' } : null,
  ].filter(Boolean)

  const verifiedLine = recruiterVerifiedLine(
    candidate?.kycStatus,
    candidate?.kycSource,
    candidate?.kycResolvedAt,
  )

  return (
    <Shell
      nav={
        <Button variant="ghost" to="/candidatos">
          Volver al listado
        </Button>
      }
    >
      <ProfileLoadState loading={loading} error={error}>
        <p className="screen-tag">D2 · Ficha detalle</p>
        <article className="preview-sheet">
          <div className="preview-sheet__header">
            <div>
              <h1 style={{ marginBottom: '0.35rem' }}>{candidate?.fullName}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {candidate?.headline || 'Sin resumen aún.'}
              </p>
              <p className="hint" style={{ marginTop: '0.5rem' }}>
                {[
                  candidate?.program,
                  ACADEMIC_LABELS[candidate?.academicStatus],
                  candidate?.primarySpecialty,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div className="stack stack--tight" style={{ alignItems: 'flex-end' }}>
              <KycBadge status={candidate?.kycStatus} />
              {candidate?.availabilityStatus ? (
                <Badge variant="success">{availabilityLabel(candidate.availabilityStatus)}</Badge>
              ) : null}
            </div>
          </div>

          {verifiedLine ? <p className="hint">{verifiedLine}</p> : null}

          <h3>Índice de compatibilidad</h3>
          {candidate?.compatibility ? (
            <>
              <p style={{ marginTop: 0 }}>
                <strong>{candidate.compatibility.score}/100</strong>
              </p>
              <ul className="checklist">
                {COMPATIBILITY_LABELS.map(([key, label, max]) => (
                  <li key={key}>
                    <span>{label}</span>
                    <span>
                      {candidate.compatibility.parts?.[key] ?? 0}/{max}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="hint">Compara esta ficha con la búsqueda del reclutador.</p>
            </>
          ) : (
            <p className="hint">
              Define la búsqueda para ver el índice. <Link to="/busqueda">Definir búsqueda</Link>
            </p>
          )}

          <h3>Competencias</h3>
          {candidate?.competencies?.length > 0 ? (
            <div className="chip-row">
              {candidate.competencies.map((item) => (
                <span className="chip" key={item.id}>
                  {item.name} <span className="chip__level">{levelLabel(item.level)}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="muted">Sin competencias aún.</p>
          )}

          <h3>Experiencia</h3>
          {candidate?.experiences?.length > 0 ? (
            <div className="item-list">
              {candidate.experiences.map((item) => (
                <article className="item" key={item.id}>
                  <p className="item__title">{item.title}</p>
                  <p className="item__meta">
                    {item.organization} · {formatMonthRange(item.startDate, item.endDate)}
                  </p>
                  {item.description ? <p className="item__body">{item.description}</p> : null}
                </article>
              ))}
            </div>
          ) : (
            <p className="muted">Sin entradas aún.</p>
          )}

          <h3>Certificaciones</h3>
          {candidate?.certifications?.length > 0 ? (
            <div className="item-list">
              {candidate.certifications.map((item) => (
                <article className="item" key={item.id}>
                  <p className="item__title">{item.name}</p>
                  <p className="item__meta">
                    {item.issuer} · {item.yearEarned}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="muted">Sin certificaciones aún.</p>
          )}

          <h3>Portafolio</h3>
          {links.length > 0 || candidate?.portfolioUrl ? (
            <>
              <PortfolioFrame
                url={candidate?.portfolioUrl}
                frameable={Boolean(candidate?.portfolioFrameable)}
              />
              {links.length > 0 ? (
                <p>
                  {links.map((link, index) => (
                    <span key={link.href}>
                      {index > 0 ? ' · ' : null}
                      <a href={link.href} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    </span>
                  ))}
                </p>
              ) : null}
            </>
          ) : (
            <p className="muted">Sin enlaces públicos.</p>
          )}

          {candidate?.email ? (
            <>
              <h3>Contacto (tras interés)</h3>
              <p>
                <a href={`mailto:${candidate.email}`}>{candidate.email}</a>
              </p>
              {candidate.cv ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => downloadCandidateCv(profileId).catch((err) => setCvError(err.message))}
                >
                  Descargar hoja de vida
                </Button>
              ) : null}
              {cvError ? <p className="field__error">{cvError}</p> : null}
            </>
          ) : null}

          <div className="btn-group" style={{ marginTop: 'var(--space-6)' }}>
            {candidate?.email ? (
              <Button
                type="button"
                variant="secondary"
                disabled={cancelling}
                onClick={handleCancelInterest}
              >
                {cancelling ? 'Cancelando…' : 'Cancelar interés'}
              </Button>
            ) : (
              <Button variant="primary" to={`/candidatos/${profileId}/interes`}>
                Registrar interés
              </Button>
            )}
            <Button variant="secondary" to="/candidatos">
              Volver
            </Button>
          </div>
        </article>
      </ProfileLoadState>
    </Shell>
  )
}
