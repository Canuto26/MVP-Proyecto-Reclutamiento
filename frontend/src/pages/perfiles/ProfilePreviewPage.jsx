import { useState } from 'react'
import { Award, Eye, Lock } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { kycBadgeLabel, KYC_NONE } from '../../lib/kycLabels.js'
import { downloadAspirantCv } from '../../lib/profile.js'
import {
  ACADEMIC_LABELS,
  availabilityLabel,
  employmentLabel,
  levelLabel,
  modalityLabel,
  sectorLabel,
} from '../../lib/profileLabels.js'
import '../../styles/components/preview.css'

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
  if (!endDate) return `${start} – vigente`
  return `${start} – ${readableMonth(endDate)}`
}

function availabilityVariant(status) {
  if (status === 'disponible' || status === 'abierto') return 'success'
  return 'neutral'
}

function statusMark(status) {
  if (status === 'verificado') return '✓'
  if (status === 'pendiente' || status === 'en_revision_interna') return '●'
  return ''
}

function statusVariant(status) {
  if (status === 'verificado') return 'success'
  if (status === 'pendiente' || status === 'en_revision_interna') return 'warning'
  if (status === 'rechazado' || status === 'requiere_correccion') return 'danger'
  return 'neutral'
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

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 9h-3.1a15.4 15.4 0 0 0-1.2-5 8.1 8.1 0 0 1 4.3 5zM12 4c.8 1.1 1.6 3 1.9 5H10c.3-2 1.1-3.9 2-5zM4.1 13h3.1a15.4 15.4 0 0 0 1.2 5 8.1 8.1 0 0 1-4.3-5zM7.2 11H4.1A8.1 8.1 0 0 1 8.4 6a15.4 15.4 0 0 0-1.2 5zM12 20c-.8-1.1-1.6-3-1.9-5h3.8c-.3 2-1.1 3.9-1.9 5zm2.4-2a15.4 15.4 0 0 0 1.2-5h3.1a8.1 8.1 0 0 1-4.3 5z"
      />
    </svg>
  )
}

function ProfileLink({ href, label, icon }) {
  return (
    <a className="preview-pill" href={href} target="_blank" rel="noreferrer">
      {icon}
      <span>{label}</span>
      <span aria-hidden="true">↗</span>
    </a>
  )
}

export function ProfilePreviewPage() {
  const { data, loading, error } = useAspirantProfile()
  const [cvError, setCvError] = useState('')
  const profile = data?.profile
  const competencies = data?.competencies || []
  const experiences = data?.experiences || []
  const certifications = data?.certifications || []
  const kycStatus = data?.kycStatus || KYC_NONE
  const isGraduate = profile?.academicStatus === 'egresado'
  const mark = statusMark(kycStatus)
  const academicLine = [
    profile?.program,
    ACADEMIC_LABELS[profile?.academicStatus],
    profile?.primarySpecialty ? `Especialidad: ${profile.primarySpecialty}` : '',
  ]
    .filter(Boolean)
    .join(' • ')
  const facts = [
    isGraduate && profile?.graduationYear ? ['Año de grado', String(profile.graduationYear)] : null,
    isGraduate ? ['Situación laboral', employmentLabel(profile?.employmentStatus)] : null,
    isGraduate ? ['Sector', sectorLabel(profile?.sector)] : null,
    ['Modalidad', modalityLabel(profile?.workModality)],
  ].filter((item) => item && item[1])

  return (
    <Shell>
      <ProfileLoadState loading={loading} error={error}>
        <div className="preview">
          <div className="preview-banner">
            <p className="preview-banner__copy">
              <Eye aria-hidden="true" />
              <span>
                Estás viendo la vista previa de tu perfil. Los datos privados tienen un candado y
                solo los ve el reclutador al registrar interés.
              </span>
            </p>
            <Button variant="secondary" to="/perfil/editor">
              ← Volver a editar
            </Button>
          </div>

          <article className="preview-sheet preview-sheet--portfolio">
            <header className="preview-head">
              <div className="preview-identity">
                <div className="preview-avatar" aria-hidden="true">
                  {initials(profile?.fullName)}
                </div>
                <div>
                  <h1>{profile?.fullName}</h1>
                  <p className="preview-headline">{profile?.headline || 'Sin resumen aún.'}</p>
                  {academicLine ? <p className="preview-meta">{academicLine}</p> : null}
                </div>
              </div>
              <div className="preview-statuses">
                <Badge variant={statusVariant(kycStatus)}>
                  {mark ? <span aria-hidden="true">{mark}</span> : null}
                  {kycBadgeLabel(kycStatus)}
                </Badge>
                {profile?.availabilityStatus ? (
                  <Badge variant={availabilityVariant(profile.availabilityStatus)}>
                    {availabilityLabel(profile.availabilityStatus)}
                  </Badge>
                ) : null}
              </div>
            </header>

            {facts.length > 0 || profile?.linkedinUrl || profile?.githubUrl || profile?.portfolioUrl ? (
              <div className="preview-split">
                {facts.length > 0 ? (
                  <section className="preview-block" aria-label={isGraduate ? 'Datos de egresado' : 'Perfil'}>
                    <h2>{isGraduate ? 'Datos de egresado' : 'Perfil'}</h2>
                    <dl className="preview-facts">
                      {facts.map(([label, value]) => (
                        <div className="preview-fact" key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ) : null}
                <section className="preview-block" aria-label="Enlaces profesionales">
                  <h2>Enlaces profesionales</h2>
                  {profile?.linkedinUrl || profile?.githubUrl || profile?.portfolioUrl ? (
                    <div className="preview-links">
                      {profile.linkedinUrl ? (
                        <ProfileLink href={profile.linkedinUrl} label="LinkedIn" icon={<LinkedinIcon />} />
                      ) : null}
                      {profile.githubUrl ? (
                        <ProfileLink href={profile.githubUrl} label="GitHub" icon={<GithubIcon />} />
                      ) : null}
                      {profile.portfolioUrl ? (
                        <ProfileLink href={profile.portfolioUrl} label="Portafolio" icon={<GlobeIcon />} />
                      ) : null}
                    </div>
                  ) : (
                    <p className="muted">Sin enlaces públicos.</p>
                  )}
                </section>
              </div>
            ) : null}

            <section className="preview-block">
              <h2>Competencias</h2>
              {competencies.length > 0 ? (
                <div className="preview-skills">
                  {competencies.map((item) => (
                    <span className="preview-skill" key={item.id}>
                      {item.name}
                      <span>{levelLabel(item.level)}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="muted">Sin competencias aún.</p>
              )}
              {profile?.technologies?.length > 0 ? (
                <div className="preview-tech" style={{ marginTop: '0.75rem' }}>
                  {profile.technologies.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              ) : null}
            </section>

            <section className="preview-block">
              <h2>Experiencia</h2>
              {experiences.length > 0 ? (
                <ol className="preview-timeline">
                  {experiences.map((item) => (
                    <li key={item.id}>
                      <h3>
                        {item.title}
                        {item.organization ? ` · ${item.organization}` : ''}
                      </h3>
                      <p className="hint">{readableRange(item.startDate, item.endDate)}</p>
                      {item.description ? <p className="item__body">{item.description}</p> : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="muted">Sin entradas aún.</p>
              )}
            </section>

            <section className="preview-block">
              <h2>Certificaciones</h2>
              {certifications.length > 0 ? (
                <div className="preview-certs">
                  {certifications.map((item) => (
                    <article className="preview-cert" key={item.id}>
                      <div className="preview-cert__icon" aria-hidden="true">
                        <Award />
                      </div>
                      <div className="preview-cert__body">
                        <h3>{item.name}</h3>
                        <p className="hint">
                          {[item.issuer, item.yearEarned].filter(Boolean).join(' · ')}
                        </p>
                        {item.evidenceUrl ? <Badge variant="success">Evidencia adjunta</Badge> : null}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted">Sin certificaciones aún.</p>
              )}
            </section>

            <section className="preview-private" aria-label="Datos privados">
              <p className="preview-private__label">
                <Lock aria-hidden="true" />
                Visible solo para reclutadores interesados
              </p>
              <div className="preview-private__grid">
                <div>
                  <h3>Correo electrónico</h3>
                  {data?.user?.email ? (
                    <p>
                      <a href={`mailto:${data.user.email}`}>{data.user.email}</a>
                    </p>
                  ) : (
                    <p className="muted">Sin correo en la sesión.</p>
                  )}
                </div>
                <div>
                  <h3>Hoja de vida</h3>
                  {profile?.cv ? (
                    <>
                      <p className="hint">{profile.cv.fileName}</p>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => downloadAspirantCv().catch((err) => setCvError(err.message))}
                      >
                        Descargar PDF
                      </Button>
                      {cvError ? <p className="field__error">{cvError}</p> : null}
                    </>
                  ) : (
                    <p className="muted">Todavía no hay un PDF.</p>
                  )}
                </div>
              </div>
            </section>
          </article>
        </div>
      </ProfileLoadState>
    </Shell>
  )
}
