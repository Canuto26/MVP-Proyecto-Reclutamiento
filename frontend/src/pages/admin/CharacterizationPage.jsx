import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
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
  employmentLabel,
  modalityLabel,
  sectorLabel,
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
            {item.to ? (
              <Link to={item.to} className="char-bars__button">
                {body}
              </Link>
            ) : onItem ? (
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

function monthLabel(value) {
  const [year, month] = String(value).split('-')
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1))
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function GraduateCuts({ graduates }) {
  const [cut, setCut] = useState('mes')
  const slice = cut === 'mes' ? graduates.characterization.month : graduates.characterization.history
  const registrations =
    cut === 'mes' ? graduates.registrations.month : graduates.registrations.history
  const yearItems = [
    ...slice.graduationYears.map((item) => ({
      label: String(item.year),
      count: item.count,
    })),
    ...(slice.graduationYearMissing
      ? [{ label: 'Sin año', count: slice.graduationYearMissing }]
      : []),
  ]

  return (
    <>
      <div className="btn-group">
        <Button type="button" variant={cut === 'mes' ? 'primary' : 'secondary'} onClick={() => setCut('mes')}>
          Mes en curso
        </Button>
        <Button
          type="button"
          variant={cut === 'historico' ? 'primary' : 'secondary'}
          onClick={() => setCut('historico')}
        >
          Histórico
        </Button>
      </div>
      <section className="char-section">
        <SectionTitle
          title={cut === 'mes' ? 'Registros del mes' : 'Registros históricos'}
          total={cut === 'mes' ? registrations : totalOf(registrations)}
        />
        <p className="hint">Cuentas de egresados según el mes en que se crearon en la plataforma.</p>
        {cut === 'historico' && registrations.length > 0 ? (
          <BarChart
            items={registrations.map((item) => ({
              label: monthLabel(item.month),
              count: item.count,
            }))}
          />
        ) : null}
        {cut === 'historico' && registrations.length === 0 ? (
          <p className="muted">Sin registros históricos.</p>
        ) : null}
      </section>
      <section className="char-section">
        <SectionTitle title="Año de grado" total={totalOf(yearItems)} />
        {yearItems.length === 0 ? (
          <p className="muted">Sin año de grado registrado.</p>
        ) : (
          <BarChart items={yearItems} />
        )}
      </section>
      <section className="char-section">
        <SectionTitle title="Situación laboral" total={totalOf(slice.employment)} />
        <BarChart
          items={slice.employment.map((item) => ({
            label: plainLabel(item.key, employmentLabel),
            count: item.count,
          }))}
        />
      </section>
      <section className="char-section">
        <SectionTitle title="Sector" total={totalOf(slice.sectors)} />
        <BarChart
          items={slice.sectors.map((item) => ({
            label: plainLabel(item.key, sectorLabel),
            count: item.count,
          }))}
        />
      </section>
      <section className="char-section">
        <SectionTitle title="Tecnologías" total={totalOf(slice.technologies)} />
        {slice.technologies.length === 0 ? (
          <p className="muted">Sin tecnologías registradas.</p>
        ) : (
          <BarChart
            items={slice.technologies.map((item) => ({
              label: item.name,
              count: item.count,
            }))}
          />
        )}
      </section>
    </>
  )
}

function GroupSections({ status, detail }) {
  const aspirants = detail.aspirants
  const title = ACADEMIC_LABELS[status] || status

  return (
    <>
            <SectionTitle title={title} total={aspirants.total} />
            {status === 'egresado' && detail.graduates ? <GraduateCuts graduates={detail.graduates} /> : null}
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
  )
}

function AdminNav({ back = false }) {
  const navigate = useNavigate()

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  return (
    <>
      {back ? (
        <Button variant="ghost" to="/inicio/administrador">
          Volver a la caracterización
        </Button>
      ) : null}
      <Badge>Administrador</Badge>
      <Button variant="ghost" onClick={handleLogout}>
        Cerrar sesión
      </Button>
    </>
  )
}

export function CharacterizationGroupPage() {
  const { academicStatus } = useParams()
  const valid = academicStatus === 'estudiante' || academicStatus === 'egresado'
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!valid) return undefined
    let cancelled = false
    fetchCharacterization(academicStatus)
      .then((payload) => {
        if (!cancelled) setDetail(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la caracterización.')
      })
    return () => {
      cancelled = true
    }
  }, [academicStatus, valid])

  if (!valid) return <Navigate to="/inicio/administrador" replace />

  const title = ACADEMIC_LABELS[academicStatus]
  const ready = detail?.academicStatus === academicStatus

  return (
    <Shell wide nav={<AdminNav back />}>
      <p className="screen-tag">Caracterización</p>
      <h1>{title}</h1>
      <p className="muted">Conteos de este grupo dentro del programa.</p>
      {error ? <p className="field__error">{error}</p> : null}
      {!ready && !error ? <p className="muted">Cargando la caracterización.</p> : null}
      {ready ? <GroupSections status={academicStatus} detail={detail} /> : null}
    </Shell>
  )
}

export function CharacterizationPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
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

  const aspirants = data?.aspirants
  const recruiters = data?.recruiters

  return (
    <Shell
      wide
      nav={<AdminNav />}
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
                to: `/inicio/administrador/${item.key}`,
              }))}
            />
            {academicHint ? (
              <p className="hint">Elige Estudiante o Egresado para abrir la caracterización de ese grupo.</p>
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
    </Shell>
  )
}
