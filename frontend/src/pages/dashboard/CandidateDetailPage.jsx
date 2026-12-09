import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import { Award, Check, Copy, Download, Mail } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { PortfolioFrame } from '../../components/profile/PortfolioFrame.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ProfileLoadState } from '../../hooks/useAspirantProfile.jsx'
import { cancelInterest, downloadCandidateCv, getCandidate } from '../../lib/dashboard.js'
import { kycBadgeLabel, kycBadgeVariant, recruiterVerifiedLine } from '../../lib/kycLabels.js'
import { ACADEMIC_LABELS, availabilityLabel, levelLabel } from '../../lib/profileLabels.js'
import '../../styles/components/ficha.css'

const COMPATIBILITY_LABELS = [
  ['competencies', 'Competencias', 35],
  ['experience', 'Experiencia', 20],
  ['certifications', 'Certificaciones', 20],
  ['formation', 'Formación', 10],
  ['verification', 'Verificación', 15],
]

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'AP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function readableMonth(iso) {
  const match = String(iso || '').match(/^(\d{4})-(\d{2})/)
  if (!match) return ''
  const month = MONTHS[Number(match[2]) - 1]
  return month ? `${month} ${match[1]}` : ''
}

function readableRange(startDate, endDate) {
  const start = readableMonth(startDate)
  if (!start) return ''
  if (!endDate) return `${start} — Actualidad`
  return `${start} — ${readableMonth(endDate)}`
}

function availabilityVariant(status) {
  if (status === 'disponible' || status === 'abierto') return 'success'
  return 'neutral'
}

function verificationNote(status, points) {
  if (points > 0) return ''
  if (status === 'en_revision_interna' || status === 'pendiente' || status === 'requiere_correccion') {
    return 'En proceso de revisión'
  }
  if (status === 'rechazado') return 'No aprobado'
  return 'Sin verificación'
}

function ScoreRing({ score }) {
  const radius = 36
  const circ = 2 * Math.PI * radius
  const offset = circ * (1 - Math.max(0, Math.min(100, score)) / 100)
  return (
    <div className="ficha-ring" aria-hidden="true">
      <svg viewBox="0 0 88 88">
        <circle className="ficha-ring__track" cx="44" cy="44" r={radius} />
        <circle
          className="ficha-ring__value"
          cx="44"
          cy="44"
          r={radius}
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <strong>{score}</strong>
    </div>
  )
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2C6.48 2 2 6.58 2 12.26c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.87-.01-1.71-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.94.86.09-.67.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.3 9.3 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.04 10.04 0 0 0 22 12.26C22 6.58 17.52 2 12 2z"
      />
    </svg>
  )
}

function LinkedinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4.98 3.5A2.5 2.5 0 1 1 2.5 1a2.5 2.5 0 0 1 2.48 2.5zM.5 8.5h4V24h-4V8.5zM8.5 8.5h3.8v2.1h.06c.53-1 1.84-2.1 3.78-2.1 4.06 0 4.81 2.67 4.81 6.14V24h-4v-7.7c0-1.84-.03-4.2-2.56-4.2-2.56 0-2.95 2-2.95 4.06V24h-4V8.5z"
      />
    </svg>
  )
}

export function CandidateDetailPage() {
  const { profileId } = useParams()
  const [candidate, setCandidate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cvError, setCvError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [copied, setCopied] = useState(false)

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

  useEffect(() => {
    if (!copied) return undefined
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function handleCancelInterest() {
    setCancelling(true)
    setCvError('')
    try {
      await cancelInterest(profileId)
      const payload = await getCandidate(profileId)
      setCandidate(payload)
      setConfirmCancel(false)
    } catch (err) {
      setCvError(err.message || 'No se pudo cancelar el interés.')
    } finally {
      setCancelling(false)
    }
  }

  async function copyEmail() {
    const email = candidate?.email
    if (!email) return
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(email)
      else throw new Error('clipboard')
    } catch {
      const area = document.createElement('textarea')
      area.value = email
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.left = '-9999px'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      if (!ok) {
        setCvError('No se pudo copiar el correo.')
        return
      }
    }
    setCvError('')
    setCopied(true)
  }

  const academicLine = [
    candidate?.program,
    ACADEMIC_LABELS[candidate?.academicStatus],
    candidate?.primarySpecialty,
  ]
    .filter(Boolean)
    .join(' · ')
  const verifiedLine = recruiterVerifiedLine(
    candidate?.kycStatus,
    candidate?.kycSource,
    candidate?.kycResolvedAt,
  )
  const verified = candidate?.kycStatus === 'verificado'
  const score = candidate?.compatibility?.score
  const parts = candidate?.compatibility?.parts || {}

  return (
    <Shell wide>
      <div className="ficha">
        <Link className="ficha__back" to="/candidatos">
          ← Volver a candidatos
        </Link>
        <ProfileLoadState loading={loading} error={error}>
          <div className="ficha__grid">
            <div className="ficha__main">
              <section className="ficha-card ficha-hero">
                <div className="ficha-hero__who">
                  <div className="ficha-avatar" aria-hidden="true">
                    {initials(candidate?.fullName)}
                  </div>
                  <div>
                    <h1>{candidate?.fullName}</h1>
                    <p className="ficha-hero__headline">{candidate?.headline || 'Sin resumen aún.'}</p>
                    {academicLine ? <p className="ficha-hero__meta">{academicLine}</p> : null}
                    {verifiedLine ? <p className="ficha-hero__verified">{verifiedLine}</p> : null}
                  </div>
                </div>
                <div className="ficha-hero__badges">
                  <Badge variant={kycBadgeVariant(candidate?.kycStatus)}>
                    {kycBadgeLabel(candidate?.kycStatus)}
                  </Badge>
                  {candidate?.availabilityStatus ? (
                    <Badge variant={availabilityVariant(candidate.availabilityStatus)}>
                      {availabilityLabel(candidate.availabilityStatus)}
                    </Badge>
                  ) : null}
                </div>
              </section>

              <section className="ficha-card" aria-labelledby="ficha-evidencia">
                <h2 id="ficha-evidencia">Competencias</h2>
                {candidate?.competencies?.length > 0 ? (
                  <div className="ficha-skills">
                    {candidate.competencies.map((item) => (
                      <span className="ficha-skill" key={item.id}>
                        {verified ? <Check aria-hidden="true" /> : null}
                        {item.name}
                        <span>{levelLabel(item.level)}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="muted">Sin competencias aún.</p>
                )}

                <h2>Experiencia</h2>
                {candidate?.experiences?.length > 0 ? (
                  <ol className="ficha-timeline">
                    {candidate.experiences.map((item) => (
                      <li key={item.id}>
                        <h3>{item.title}</h3>
                        <p>
                          {[item.organization, readableRange(item.startDate, item.endDate)]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        {item.description ? <p>{item.description}</p> : null}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="muted">Sin entradas aún.</p>
                )}

                <h2>Certificaciones</h2>
                {candidate?.certifications?.length > 0 ? (
                  <div className="ficha-certs">
                    {candidate.certifications.map((item) => (
                      <article className="ficha-cert" key={item.id}>
                        <div className="ficha-cert__icon" aria-hidden="true">
                          <Award />
                        </div>
                        <div>
                          <h3>{item.name}</h3>
                          <p>
                            {[item.issuer, item.yearEarned].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="muted">Sin certificaciones aún.</p>
                )}
              </section>

              <section className="ficha-card" aria-labelledby="ficha-portafolio">
                <h2 id="ficha-portafolio">Portafolio y enlaces</h2>
                {candidate?.portfolioUrl ? (
                  <div className="ficha-portfolio">
                    <PortfolioFrame
                      url={candidate.portfolioUrl}
                      frameable={Boolean(candidate.portfolioFrameable)}
                    />
                    <a className="ficha-visit" href={candidate.portfolioUrl} target="_blank" rel="noreferrer">
                      Visitar portafolio ↗
                    </a>
                  </div>
                ) : null}
                {candidate?.githubUrl || candidate?.linkedinUrl ? (
                  <div className="ficha-links">
                    {candidate.githubUrl ? (
                      <a className="ficha-link" href={candidate.githubUrl} target="_blank" rel="noreferrer">
                        <GithubIcon />
                        GitHub ↗
                      </a>
                    ) : null}
                    {candidate.linkedinUrl ? (
                      <a className="ficha-link" href={candidate.linkedinUrl} target="_blank" rel="noreferrer">
                        <LinkedinIcon />
                        LinkedIn ↗
                      </a>
                    ) : null}
                  </div>
                ) : null}
                {!candidate?.portfolioUrl && !candidate?.githubUrl && !candidate?.linkedinUrl ? (
                  <p className="muted">Sin enlaces públicos.</p>
                ) : null}
              </section>
            </div>

            <aside className="ficha__side">
              <section className="ficha-card" aria-labelledby="ficha-indice">
                <div className="ficha-score__head">
                  {Number.isInteger(score) ? <ScoreRing score={score} /> : null}
                  <div>
                    <h2 id="ficha-indice">Índice de compatibilidad</h2>
                    <p>
                      {Number.isInteger(score) ? (
                        `${score}/100`
                      ) : (
                        <>
                          Define la búsqueda para ver el índice.{' '}
                          <Link to="/busqueda">Definir búsqueda</Link>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                {candidate?.compatibility ? (
                  <div className="ficha-meters">
                    {COMPATIBILITY_LABELS.map(([key, label, max]) => {
                      const value = parts[key] ?? 0
                      const pct = Math.round((value / max) * 100)
                      const note = key === 'verification' ? verificationNote(candidate.kycStatus, value) : ''
                      return (
                        <div className="ficha-meter" key={key}>
                          <div className="ficha-meter__label">
                            <span>{label}</span>
                            <span>
                              {value}/{max}
                            </span>
                          </div>
                          <div className="ficha-meter__track" aria-hidden="true">
                            <span
                              style={{ width: `${pct}%` }}
                              data-full={pct === 100}
                              data-empty={pct === 0}
                            />
                          </div>
                          {note ? <p>{note}</p> : null}
                        </div>
                      )
                    })}
                  </div>
                ) : null}
              </section>

              <section className="ficha-card" aria-labelledby="ficha-contacto">
                <h2 id="ficha-contacto">Contacto</h2>
                {candidate?.email ? (
                  <div className="ficha-contact">
                    <div className="ficha-mail">
                      <Mail aria-hidden="true" />
                      <a href={`mailto:${candidate.email}`}>{candidate.email}</a>
                      <button type="button" className="ficha-copy" onClick={copyEmail}>
                        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                        {copied ? '¡Copiado!' : 'Copiar'}
                      </button>
                    </div>
                    {candidate.cv ? (
                      <button
                        type="button"
                        className="ficha-download"
                        onClick={() =>
                          downloadCandidateCv(profileId).catch((err) => setCvError(err.message))
                        }
                      >
                        <Download aria-hidden="true" />
                        Descargar hoja de vida
                      </button>
                    ) : null}
                    {cvError ? <p className="field__error">{cvError}</p> : null}
                    <button type="button" className="ficha-cancel" onClick={() => setConfirmCancel(true)}>
                      Cancelar interés
                    </button>
                  </div>
                ) : (
                  <div className="ficha-unlock">
                    <p>Al registrar interés se desbloquea el correo y la hoja de vida.</p>
                    <Button variant="primary" to={`/candidatos/${profileId}/interes`}>
                      Registrar interés en este candidato
                    </Button>
                  </div>
                )}
              </section>
            </aside>
          </div>
        </ProfileLoadState>
      </div>

      {confirmCancel
        ? createPortal(
            <div className="modal-layer ficha-confirm" onClick={() => setConfirmCancel(false)}>
              <div
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ficha-cancelar"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 id="ficha-cancelar" className="modal__title">
                  Cancelar interés
                </h2>
                <p className="modal__lead">
                  Vas a retirar el interés en {candidate?.fullName}. Dejarás de ver su correo y su
                  hoja de vida en esta ficha.
                </p>
                {cvError ? <p className="field__error">{cvError}</p> : null}
                <div className="modal__actions">
                  <Button variant="secondary" onClick={() => setConfirmCancel(false)} disabled={cancelling}>
                    Volver
                  </Button>
                  <button
                    type="button"
                    className="ficha-confirm__go"
                    disabled={cancelling}
                    onClick={handleCancelInterest}
                  >
                    {cancelling ? 'Cancelando…' : 'Cancelar interés'}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </Shell>
  )
}
