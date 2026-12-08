import { useState } from 'react'
import { Shell } from '../../components/layout/Shell.jsx'
import { KycBadge } from '../../components/kyc/KycBadge.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ProfileLoadState, useAspirantProfile } from '../../hooks/useAspirantProfile.jsx'
import { KYC_NONE } from '../../lib/kycLabels.js'
import { downloadAspirantCv } from '../../lib/profile.js'
import { PortfolioFrame } from '../../components/profile/PortfolioFrame.jsx'
import {
  ACADEMIC_LABELS,
  availabilityLabel,
  employmentLabel,
  formatMonthRange,
  levelLabel,
  sectorLabel,
} from '../../lib/profileLabels.js'

export function ProfilePreviewPage() {
  const { data, loading, error } = useAspirantProfile()
  const [cvError, setCvError] = useState('')
  const profile = data?.profile
  const competencies = data?.competencies || []
  const experiences = data?.experiences || []
  const certifications = data?.certifications || []
  const links = [profile?.linkedinUrl, profile?.githubUrl].filter(Boolean)

  return (
    <Shell
      nav={
        <Button variant="secondary" to="/perfil/editor">
          Editar
        </Button>
      }
    >
      <ProfileLoadState loading={loading} error={error}>
        <p className="screen-tag">P6 · Vista previa</p>
        <p className="muted">
          Tu perfil. El correo y la hoja de vida se ven aquí porque eres el dueño. El reclutador
          los ve después de registrar interés.
        </p>

        <article className="preview-sheet">
          <div className="preview-sheet__header">
            <div>
              <h1 style={{ marginBottom: '0.35rem' }}>{profile?.fullName}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {profile?.headline || 'Sin resumen aún.'}
              </p>
              <p className="hint" style={{ marginTop: '0.5rem' }}>
                {[
                  profile?.program,
                  ACADEMIC_LABELS[profile?.academicStatus],
                  profile?.primarySpecialty,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div className="stack stack--tight" style={{ alignItems: 'flex-end' }}>
              <KycBadge status={data?.kycStatus || KYC_NONE} />
              {profile?.availabilityStatus ? (
                <Badge variant="success">{availabilityLabel(profile.availabilityStatus)}</Badge>
              ) : null}
            </div>
          </div>

          {profile?.academicStatus === 'egresado' ? (
            <>
              <h3>Datos de egresado</h3>
              <p className="item__meta">
                {[
                  profile.graduationYear ? `Grado ${profile.graduationYear}` : 'Sin año de grado',
                  employmentLabel(profile.employmentStatus) || 'Sin situación laboral',
                  sectorLabel(profile.sector) || 'Sin sector',
                ].join(' · ')}
              </p>
              {profile.technologies?.length > 0 ? (
                <div className="chip-row">
                  {profile.technologies.map((item) => (
                    <span className="chip" key={item}>
                      {item}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="muted">Sin tecnologías aún.</p>
              )}
            </>
          ) : null}

          <h3>Competencias</h3>
          {competencies.length > 0 ? (
            <div className="chip-row">
              {competencies.map((item) => (
                <span className="chip" key={item.id}>
                  {item.name} <span className="chip__level">{levelLabel(item.level)}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="muted">Sin competencias aún.</p>
          )}

          <h3>Experiencia</h3>
          {experiences.length > 0 ? (
            <div className="item-list">
              {experiences.map((item) => (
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
          {certifications.length > 0 ? (
            <div className="item-list">
              {certifications.map((item) => (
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

          <h3>Correo</h3>
          {data?.user?.email ? (
            <p>
              <a href={`mailto:${data.user.email}`}>{data.user.email}</a>
            </p>
          ) : (
            <p className="muted">Sin correo en la sesión.</p>
          )}

          <h3>Hoja de vida</h3>
          {profile?.cv ? (
            <>
              <p className="hint" style={{ marginTop: 0 }}>
                {profile.cv.fileName}
              </p>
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

          <h3>Enlaces</h3>
          {links.length > 0 || profile?.portfolioUrl ? (
            <>
              <PortfolioFrame
                url={profile?.portfolioUrl}
                frameable={Boolean(profile?.portfolioFrameable)}
                showAddress
              />
              {links.length > 0 ? (
                <p>
                  {links.map((url) => (
                    <span key={url}>
                      <a href={url} target="_blank" rel="noreferrer">
                        {url}
                      </a>
                      <br />
                    </span>
                  ))}
                </p>
              ) : null}
            </>
          ) : (
            <p className="muted">Sin enlaces públicos.</p>
          )}
        </article>
      </ProfileLoadState>
    </Shell>
  )
}
