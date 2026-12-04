import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { fetchCharacterization } from '../../lib/characterization.js'
import { logoutAccount } from '../../lib/auth.js'
import { kycBadgeLabel } from '../../lib/kycLabels.js'
import {
  ACADEMIC_LABELS,
  ORG_TYPE_OPTIONS,
  availabilityLabel,
  modalityLabel,
} from '../../lib/profileLabels.js'

function optionLabel(options, value) {
  return options.find((item) => item.value === value)?.label || value
}

function plainLabel(value, lookup) {
  if (value === 'sin_dato') return 'Sin dato'
  return lookup(value)
}

function totalOf(items) {
  return items.reduce((sum, item) => sum + (Number(item.count) || 0), 0)
}

function SectionTitle({ title, total, onHelp, helpOpen = false }) {
  return (
    <div className="char-section__head">
      <div className="char-section__title">
        <h2>{title}</h2>
        {onHelp ? (
          <button
            type="button"
            className="char-help"
            aria-expanded={helpOpen}
            aria-label={`Ayuda: ${title}`}
            onClick={onHelp}
          >
            ?
          </button>
        ) : null}
      </div>
      <p className="char-section__total">{total}</p>
    </div>
  )
}

function BarChart({ items, onItem }) {
  const max = Math.max(1, ...items.map((item) => Number(item.count) || 0))
  return (
    <ul className="char-bars">
      {items.map((item) => {
        const count = Number(item.count) || 0
        const body = (
          <>
            <div className="char-bars__meta">
              <span>{item.label}</span>
              <strong>{count}</strong>
            </div>
            <div className="char-bars__track">
              <div className="char-bars__fill" style={{ width: `${(count / max) * 100}%` }} />
            </div>
          </>
        )
        return (
          <li key={item.key || item.label}>
            {onItem ? (
              <button type="button" className="char-bars__button" onClick={() => onItem(item)}>
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        )
      })}
    </ul>
  )
}

function namedBars(items, missingLabel, missingCount) {
  return [
    { label: missingLabel, count: missingCount },
    ...items.map((item) => ({ label: item.name, count: item.count })),
  ]
}

function GroupModal({ status, detail, error, onClose }) {
  const matches = detail?.academicStatus === status
  const aspirants = matches ? detail.aspirants : null
  const title = ACADEMIC_LABELS[status] || status

  return createPortal(
    <div
      className="modal-layer"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal modal--wide" role="dialog" aria-modal="true" aria-labelledby="char-group-title">
        <p className="screen-tag">Caracterización</p>
        <h2 id="char-group-title" className="modal__title">{title}</h2>
        <p className="modal__lead muted">Conteos de este grupo dentro del programa.</p>
        {error ? <p className="field__error">{error}</p> : null}
        {!aspirants && !error ? <p className="muted">Cargando la caracterización.</p> : null}
        {aspirants ? (
          <>
            <SectionTitle title={title} total={aspirants.total} />
            <section className="char-section">
              <SectionTitle title="Disponibilidad" total={totalOf(aspirants.availability)} />
              <BarChart
                items={aspirants.availability.map((item) => ({
                  label: plainLabel(item.key, availabilityLabel),
                  count: item.count,
                }))}
              />
            </section>
            <section className="char-section">
              <SectionTitle title="Modalidad" total={totalOf(aspirants.modality)} />
              <BarChart
                items={aspirants.modality.map((item) => ({
                  label: plainLabel(item.key, modalityLabel),
                  count: item.count,
                }))}
              />
            </section>
            <section className="char-section">
              <SectionTitle
                title="Especialidad"
                total={aspirants.specialtyMissing + totalOf(aspirants.specialties)}
              />
              {aspirants.total === 0 ? (
                <p className="muted">Ningún perfil tiene especialidad registrada.</p>
              ) : (
                <BarChart items={namedBars(aspirants.specialties, 'Sin especialidad', aspirants.specialtyMissing)} />
              )}
            </section>
            <section className="char-section">
              <SectionTitle title="Completitud de perfil" total={totalOf(aspirants.completeness)} />
              <BarChart
                items={aspirants.completeness.map((item) => ({
                  label: `${item.pct} %`,
                  count: item.count,
                }))}
              />
            </section>
            <section className="char-section">
              <SectionTitle title="Verificación" total={totalOf(aspirants.kyc)} />
              <BarChart
                items={aspirants.kyc.map((item) => ({
                  label: kycBadgeLabel(item.key),
                  count: item.count,
                }))}
              />
            </section>
            <section className="char-section">
              <SectionTitle
                title="Enlaces y hoja de vida"
                total={
                  aspirants.published.linkedin
                  + aspirants.published.github
                  + aspirants.published.portfolio
                  + aspirants.published.cv
                }
              />
              <BarChart
                items={[
                  { label: 'LinkedIn', count: aspirants.published.linkedin },
                  { label: 'GitHub', count: aspirants.published.github },
                  { label: 'Portafolio', count: aspirants.published.portfolio },
                  { label: 'Hoja de vida', count: aspirants.published.cv },
                ]}
              />
            </section>
            <section className="char-section">
              <SectionTitle title="Competencias" total={totalOf(aspirants.competencies)} />
              {aspirants.competencies.length === 0 ? (
                <p className="muted">Ningún perfil tiene competencias registradas.</p>
              ) : (
                <BarChart
                  items={aspirants.competencies.map((item) => ({
                    label: item.name,
                    count: item.count,
                  }))}
                />
              )}
            </section>
            <section className="char-section">
              <SectionTitle title="Intereses" total={detail.interests.total} />
            </section>
          </>
        ) : null}
        <div className="modal__actions">
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function CharacterizationPage() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [detailStatus, setDetailStatus] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailError, setDetailError] = useState('')
  const [academicHint, setAcademicHint] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchCharacterization()
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la caracterización.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!detailStatus) return undefined
    let cancelled = false
    setDetail(null)
    setDetailError('')
    fetchCharacterization(detailStatus)
      .then((payload) => {
        if (!cancelled) setDetail(payload)
      })
      .catch((err) => {
        if (!cancelled) setDetailError(err.message || 'No se pudo cargar la caracterización.')
      })
    function onKeyDown(event) {
      if (event.key === 'Escape') setDetailStatus('')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      cancelled = true
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [detailStatus])

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  const aspirants = data?.aspirants
  const recruiters = data?.recruiters

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Administrador</Badge>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <p className="screen-tag">Caracterización</p>
      <h1>Caracterización del programa</h1>
      <p className="muted">
        {data?.program || 'Ingeniería de Sistemas — Ubaté'}. Esta pantalla resume el programa con conteos.
      </p>

      {error ? <p className="field__error">{error}</p> : null}
      {!data && !error ? <p className="muted">Cargando la caracterización.</p> : null}

      {aspirants && recruiters ? (
        <>
          <section className="char-section">
            <SectionTitle title="Aspirantes" total={aspirants.total} />
          </section>

          <section className="char-section">
            <SectionTitle
              title="Situación académica"
              total={totalOf(aspirants.academicStatus)}
              helpOpen={academicHint}
              onHelp={() => setAcademicHint((open) => !open)}
            />
            <BarChart
              items={aspirants.academicStatus.map((item) => ({
                key: item.key,
                label: ACADEMIC_LABELS[item.key] || item.key,
                count: item.count,
              }))}
              onItem={(item) => setDetailStatus(item.key)}
            />
            {academicHint ? (
              <p className="hint">Elige Estudiante o Egresado para ver la caracterización de ese grupo.</p>
            ) : null}
          </section>

          <section className="char-section">
            <SectionTitle title="Disponibilidad" total={totalOf(aspirants.availability)} />
            <BarChart
              items={aspirants.availability.map((item) => ({
                label: plainLabel(item.key, availabilityLabel),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <SectionTitle title="Modalidad" total={totalOf(aspirants.modality)} />
            <BarChart
              items={aspirants.modality.map((item) => ({
                label: plainLabel(item.key, modalityLabel),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <SectionTitle
              title="Especialidad"
              total={aspirants.specialtyMissing + totalOf(aspirants.specialties)}
            />
            {aspirants.total === 0 ? (
              <p className="muted">Ningún perfil tiene especialidad registrada.</p>
            ) : (
              <BarChart items={namedBars(aspirants.specialties, 'Sin especialidad', aspirants.specialtyMissing)} />
            )}
          </section>

          <section className="char-section">
            <SectionTitle title="Completitud de perfil" total={totalOf(aspirants.completeness)} />
            <BarChart
              items={aspirants.completeness.map((item) => ({
                label: `${item.pct} %`,
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <SectionTitle title="Verificación" total={totalOf(aspirants.kyc)} />
            <BarChart
              items={aspirants.kyc.map((item) => ({
                label: kycBadgeLabel(item.key),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <SectionTitle
              title="Enlaces y hoja de vida"
              total={
                aspirants.published.linkedin
                + aspirants.published.github
                + aspirants.published.portfolio
                + aspirants.published.cv
              }
            />
            <BarChart
              items={[
                { label: 'LinkedIn', count: aspirants.published.linkedin },
                { label: 'GitHub', count: aspirants.published.github },
                { label: 'Portafolio', count: aspirants.published.portfolio },
                { label: 'Hoja de vida', count: aspirants.published.cv },
              ]}
            />
          </section>

          <section className="char-section">
            <SectionTitle title="Competencias" total={totalOf(aspirants.competencies)} />
            {aspirants.competencies.length === 0 ? (
              <p className="muted">Ningún perfil tiene competencias registradas.</p>
            ) : (
              <BarChart
                items={aspirants.competencies.map((item) => ({
                  label: item.name,
                  count: item.count,
                }))}
              />
            )}
          </section>

          <section className="char-section">
            <SectionTitle title="Reclutadores" total={recruiters.total} />
          </section>

          <section className="char-section">
            <SectionTitle title="Tipo de organización" total={totalOf(recruiters.orgType)} />
            <BarChart
              items={recruiters.orgType.map((item) => ({
                label: item.key === 'sin_dato' ? 'Sin dato' : optionLabel(ORG_TYPE_OPTIONS, item.key),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <SectionTitle title="Zona" total={recruiters.zoneMissing + totalOf(recruiters.zones)} />
            {recruiters.total === 0 ? (
              <p className="muted">Ninguna empresa tiene zona registrada.</p>
            ) : (
              <BarChart items={namedBars(recruiters.zones, 'Sin zona', recruiters.zoneMissing)} />
            )}
          </section>

          <section className="char-section">
            <SectionTitle title="Intereses" total={data.interests.total} />
          </section>
        </>
      ) : null}
      {detailStatus ? (
        <GroupModal
          status={detailStatus}
          detail={detail}
          error={detailError}
          onClose={() => setDetailStatus('')}
        />
      ) : null}
    </Shell>
  )
}
